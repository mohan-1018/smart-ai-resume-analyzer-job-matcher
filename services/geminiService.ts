
import { GoogleGenAI, Type } from "@google/genai";
import { ResumeData, AnalysisResult, JobMatch, JobDescription } from '../types';

const getAI = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing. Please ensure your environment is configured correctly.");
  }
  return new GoogleGenAI({ apiKey });
};

const ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    resumeData: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        education: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              degree: { type: Type.STRING },
              institution: { type: Type.STRING },
              year: { type: Type.STRING }
            }
          }
        },
        experience: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              role: { type: Type.STRING },
              company: { type: Type.STRING },
              duration: { type: Type.STRING },
              description: { type: Type.STRING }
            }
          }
        },
        summary: { type: Type.STRING }
      }
    },
    analysis: {
      type: Type.OBJECT,
      properties: {
        atsScore: { type: Type.NUMBER },
        formattingScore: { type: Type.NUMBER },
        keywordMatchScore: { type: Type.NUMBER },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
        suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } }
      }
    }
  },
  required: ["resumeData", "analysis"]
};

function validateAndParseAnalysis(text: string | undefined): { resumeData: ResumeData, analysis: AnalysisResult } {
  if (!text) {
    throw new Error("The AI returned an empty response. Please try again.");
  }

  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    console.error("JSON Parse Error. Raw text:", text);
    throw new Error("The AI response was not in a valid format. Please ensure your resume is legible.");
  }

  parsed.resumeData.skills = parsed.resumeData.skills || [];
  parsed.resumeData.education = parsed.resumeData.education || [];
  parsed.resumeData.experience = parsed.resumeData.experience || [];
  parsed.analysis.strengths = parsed.analysis.strengths || [];
  parsed.analysis.weaknesses = parsed.analysis.weaknesses || [];
  parsed.analysis.suggestions = parsed.analysis.suggestions || [];
  parsed.analysis.missingKeywords = parsed.analysis.missingKeywords || [];

  return parsed;
}

export const analyzeResumeContent = async (text: string): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this resume and provide a deep ATS breakdown:\n\n${text}`,
      config: {
        systemInstruction: "Extract resume details and provide a comprehensive analysis. Return strictly JSON following the provided schema.",
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_SCHEMA
      }
    });

    return validateAndParseAnalysis(response.text);
  } catch (error: any) {
    if (error.message?.includes("API Key")) throw error;
    throw new Error(error.message || "An unexpected error occurred during resume analysis.");
  }
};

export const analyzeResumeImage = async (base64Data: string, mimeType: string): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          { inlineData: { data: base64Data, mimeType } },
          { text: "OCR this resume image and perform a detailed ATS analysis based on the extracted text." }
        ]
      },
      config: {
        systemInstruction: "Extract resume details from the image and provide a comprehensive analysis. Return strictly JSON following the provided schema.",
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_SCHEMA
      }
    });

    return validateAndParseAnalysis(response.text);
  } catch (error: any) {
    if (error.message?.includes("API Key")) throw error;
    throw new Error("Failed to process the resume image. Please ensure the photo is clear and well-lit.");
  }
};

// ============ LIVE JOB SEARCH & MATCHING ============

export const fetchLiveJobs = async (
  query: string, 
  location?: string
): Promise<{ jobs: JobDescription[], error?: string, lastUpdated?: string }> => {
  try {
    const params = new URLSearchParams();
    if (query && query.trim()) params.set('q', query.trim());
    if (location && location !== 'All Locations' && location !== 'Remote') {
      params.set('location', location.trim());
    }

    const res = await fetch(`/api/live-jobs?${params.toString()}`);
    const data = await res.json();

    if (!res.ok || data.error) {
      return {
        jobs: [],
        error: data.error || `HTTP ${res.status}: Failed to fetch live job listings.`,
        lastUpdated: data.lastUpdated || new Date().toISOString()
      };
    }

    return {
      jobs: data.jobs || [],
      lastUpdated: data.lastUpdated || new Date().toISOString()
    };
  } catch (err: any) {
    return {
      jobs: [],
      error: `Network error: ${err.message || 'Unable to connect to live job search service.'}`,
      lastUpdated: new Date().toISOString()
    };
  }
};

const calculateLocalMatch = (resumeText: string, job: JobDescription): JobMatch => {
  const resumeLower = resumeText.toLowerCase();
  const reqs = job.requirements || [];
  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  const tokensToCheck = new Set<string>();
  reqs.forEach(r => {
    r.split(/[,/;•\n]+/).forEach(s => {
      const clean = s.trim();
      if (clean.length > 2 && clean.length < 30 && !clean.toLowerCase().includes('not specified')) {
        tokensToCheck.add(clean);
      }
    });
  });

  tokensToCheck.forEach(skill => {
    const sLower = skill.toLowerCase();
    if (resumeLower.includes(sLower)) {
      matchingSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  });

  let score = 55;
  if (tokensToCheck.size > 0) {
    score = Math.round((matchingSkills.length / tokensToCheck.size) * 60) + 30;
  }
  
  const titleWords = job.title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const matchedTitleWords = titleWords.filter(w => resumeLower.includes(w));
  if (matchedTitleWords.length > 0) {
    score += Math.round((matchedTitleWords.length / titleWords.length) * 15);
  }

  score = Math.min(98, Math.max(30, score));

  return {
    job,
    matchPercentage: score,
    matchingSkills: matchingSkills.slice(0, 6),
    missingSkills: missingSkills.slice(0, 4),
    reasoning: matchingSkills.length > 0 
      ? `Strong alignment on ${matchingSkills.slice(0, 3).join(', ')}.` 
      : 'General alignment based on candidate background.'
  };
};

export const matchJobs = async (resumeText: string, jobs: JobDescription[]): Promise<JobMatch[]> => {
  if (!jobs || jobs.length === 0) return [];

  try {
    const ai = getAI();
    const jobSummaries = jobs.map(j => ({
      id: j.id,
      title: j.title,
      company: j.company,
      location: j.location,
      requirements: j.requirements?.slice(0, 6) || [],
      description: j.description?.slice(0, 300) || ''
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Candidate Resume Content:\n${resumeText.slice(0, 3000)}\n\nReal Job Listings:\n${JSON.stringify(jobSummaries)}`,
      config: {
        systemInstruction: `You are an expert technical recruiter and career coach.
Analyze the candidate's actual resume against each real job posting.
For each job, evaluate:
- matchPercentage: an integer from 0 to 100 based on role requirements, skills, and experience
- matchingSkills: string array of candidate skills that match this job requirement
- missingSkills: string array of required skills the candidate does not appear to possess
- reasoning: a concise 1-2 sentence explanation of compatibility

Return ONLY a JSON array matching the schema.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              jobId: { type: Type.STRING },
              matchPercentage: { type: Type.NUMBER },
              matchingSkills: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              missingSkills: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              reasoning: { type: Type.STRING }
            },
            required: ["jobId", "matchPercentage", "matchingSkills", "missingSkills", "reasoning"]
          }
        }
      }
    });

    const cleaned = (response.text || '[]').replace(/```json/g, '').replace(/```/g, '').trim();
    const rawMatches = JSON.parse(cleaned);

    const matchMap = new Map<string, any>();
    if (Array.isArray(rawMatches)) {
      rawMatches.forEach((m: any) => {
        if (m && m.jobId) matchMap.set(String(m.jobId), m);
      });
    }

    return jobs.map(job => {
      const matchData = matchMap.get(String(job.id));
      if (matchData) {
        return {
          job,
          matchPercentage: Math.min(100, Math.max(0, Math.round(matchData.matchPercentage || 0))),
          reasoning: matchData.reasoning || "Compatibility analyzed based on candidate qualifications.",
          matchingSkills: Array.isArray(matchData.matchingSkills) ? matchData.matchingSkills : [],
          missingSkills: Array.isArray(matchData.missingSkills) ? matchData.missingSkills : []
        };
      }
      return calculateLocalMatch(resumeText, job);
    }).sort((a, b) => b.matchPercentage - a.matchPercentage);

  } catch (e: any) {
    console.warn("AI matching fallback engaged:", e.message);
    return jobs.map(job => calculateLocalMatch(resumeText, job)).sort((a, b) => b.matchPercentage - a.matchPercentage);
  }
};

/**
 * Creates a new chat session for the career assistant.
 */
export const createCareerChat = () => {
  const ai = getAI();
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: `You are 'SmartAI Career Coach'. 
      Your goal is to help job seekers optimize their resumes, prepare for interviews, and understand the platform.
      Be encouraging, professional, and concise. 
      If a user asks about the platform, explain that we provide ATS scoring, skill gap analysis, and job matching.
      Do not give medical, legal, or financial advice.
      Keep your answers formatting with clean markdown.`,
    },
  });
};
