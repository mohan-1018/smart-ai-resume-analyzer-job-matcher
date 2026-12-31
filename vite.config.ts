import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const jobSearchApiKey = env.JOB_SEARCH_API_KEY || process.env.JOB_SEARCH_API_KEY || '';

    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        {
          name: 'serpapi-live-jobs-proxy',
          configureServer(server) {
            server.middlewares.use(async (req: any, res: any, next: any) => {
              const urlObj = new URL(req.url, 'http://localhost');
              if (urlObj.pathname !== '/api/live-jobs') {
                return next();
              }

              res.setHeader('Content-Type', 'application/json');

              // Reload env in case user updated .env.local while server is running
              const currentEnv = loadEnv(mode, '.', '');
              const currentApiKey = currentEnv.JOB_SEARCH_API_KEY || process.env.JOB_SEARCH_API_KEY || jobSearchApiKey;

              if (!currentApiKey || !currentApiKey.trim()) {
                res.statusCode = 400;
                res.end(JSON.stringify({
                  error: 'JOB_SEARCH_API_KEY is not configured in .env.local. Please add your SerpApi key as JOB_SEARCH_API_KEY=your_key in .env.local',
                  code: 'MISSING_API_KEY',
                  jobs: []
                }));
                return;
              }

              const q = urlObj.searchParams.get('q') || urlObj.searchParams.get('query') || 'Software Engineer';
              const location = urlObj.searchParams.get('location') || '';

              try {
                const serpUrl = new URL('https://serpapi.com/search.json');
                serpUrl.searchParams.set('engine', 'google_jobs');
                serpUrl.searchParams.set('q', q);
                if (location && location !== 'All Locations' && location !== 'Remote') {
                  serpUrl.searchParams.set('location', location);
                }
                serpUrl.searchParams.set('api_key', currentApiKey.trim());

                const apiRes = await fetch(serpUrl.toString(), {
                  headers: { 'Accept': 'application/json' }
                });

                const data: any = await apiRes.json();

                if (data.error) {
                  res.statusCode = apiRes.status === 200 ? 502 : apiRes.status;
                  res.end(JSON.stringify({
                    error: typeof data.error === 'string' ? data.error : 'SerpApi returned an error',
                    code: 'SERPAPI_ERROR',
                    jobs: []
                  }));
                  return;
                }

                const rawList = data.jobs_results || [];
                const jobs = rawList.map((item: any, idx: number) => {
                  let reqs: string[] = [];
                  if (item.job_highlights) {
                    for (const h of item.job_highlights) {
                      if (h.title && /qualification|requirement|skill/i.test(h.title) && Array.isArray(h.items)) {
                        reqs.push(...h.items);
                      }
                    }
                  }
                  if (reqs.length === 0 && Array.isArray(item.extensions)) {
                    reqs = item.extensions.slice(0, 5);
                  }
                  if (reqs.length === 0) {
                    reqs = ['Not specified'];
                  }

                  const isRemote = Boolean(
                    item.detected_extensions?.work_from_home ||
                    /remote|work from home/i.test(item.location || '') ||
                    item.extensions?.some((e: string) => /remote|work from home/i.test(e))
                  );
                  const isHybrid = /hybrid/i.test(item.location || '') || item.extensions?.some((e: string) => /hybrid/i.test(e));
                  const workType = isRemote ? 'Remote' : isHybrid ? 'Hybrid' : 'On-site';

                  let exp = 'Not specified';
                  if (/senior|lead|principal|architect|director|head of/i.test(item.title || '')) {
                    exp = 'Senior Level';
                  } else if (/junior|entry|intern|trainee|associate/i.test(item.title || '')) {
                    exp = 'Entry Level';
                  } else if (/mid|intermediate/i.test(item.title || '')) {
                    exp = 'Mid Level';
                  }

                  const salary = item.detected_extensions?.salary ||
                    item.extensions?.find((e: string) => /[\$€£₹]/.test(e)) ||
                    'Not specified';

                  const postedDate = item.detected_extensions?.posted_at ||
                    item.extensions?.find((e: string) => /ago|yesterday|today|hour|day|week|month/i.test(e)) ||
                    'Not specified';

                  const scheduleType = item.detected_extensions?.schedule_type ||
                    item.extensions?.find((e: string) => /full-time|part-time|contract|internship/i.test(e)) ||
                    'Not specified';

                  const source = item.via ? item.via.replace(/^via\s+/i, '') : 'Google Jobs';

                  const applyUrl = (Array.isArray(item.apply_options) && item.apply_options.length > 0 && item.apply_options[0].link)
                    ? item.apply_options[0].link
                    : item.share_link || (Array.isArray(item.related_links) && item.related_links[0]?.link) || '';

                  return {
                    id: item.job_id || `serp-${idx}-${Date.now()}`,
                    title: item.title || 'Not specified',
                    company: item.company_name || 'Not specified',
                    location: item.location || 'Not specified',
                    description: item.description || 'Not specified',
                    requirements: reqs.slice(0, 8),
                    salary,
                    source,
                    applyUrl,
                    postedDate,
                    scheduleType,
                    workType,
                    experienceLevel: exp,
                    thumbnail: item.thumbnail || undefined
                  };
                });

                res.statusCode = 200;
                res.end(JSON.stringify({
                  jobs,
                  total: jobs.length,
                  lastUpdated: new Date().toISOString()
                }));
              } catch (err: any) {
                res.statusCode = 500;
                res.end(JSON.stringify({
                  error: `Network error connecting to job provider: ${err.message || err}`,
                  code: 'NETWORK_ERROR',
                  jobs: []
                }));
              }
            });
          }
        }
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
