import React, { useState, useMemo, useEffect } from 'react';
import { JobMatch, ResumeData, AnalysisResult } from '../types';
import { submitJobApplication, getAllApplications } from '../services/applicationService';

interface JobMatcherProps {
  matches: JobMatch[];
  isLoading: boolean;
  onRefresh?: (keyword?: string, location?: string) => void;
  onStop?: () => void;
  lastUpdated?: string;
  errorMessage?: string;
  searchQuery?: string;
  searchLocation?: string;
  resumeData?: ResumeData | null;
  analysis?: AnalysisResult | null;
  currentUsername?: string;
}

const JobMatcher: React.FC<JobMatcherProps> = ({ 
  matches, 
  isLoading, 
  onRefresh, 
  onStop, 
  lastUpdated, 
  errorMessage,
  searchQuery = '',
  searchLocation = '',
  resumeData,
  analysis,
  currentUsername = 'user'
}) => {
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);
  
  // Local Filter States
  const [keywordFilter, setKeywordFilter] = useState(searchQuery);
  const [locationFilter, setLocationFilter] = useState(searchLocation);
  const [workTypeFilter, setWorkTypeFilter] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [expFilter, setExpFilter] = useState<'all' | 'entry' | 'mid' | 'senior'>('all');
  const [minMatchFilter, setMinMatchFilter] = useState<number>(0);

  useEffect(() => {
    const existing = getAllApplications();
    const applied = new Set(existing.filter(a => a.candidateUsername === currentUsername).map(a => a.jobId));
    setAppliedJobIds(applied);
  }, [currentUsername]);

  const toggleExpand = (jobId: string) => {
    setExpandedMatchId(expandedMatchId === jobId ? null : jobId);
  };

  const handleApply = (applyUrl?: string, title?: string, company?: string) => {
    if (applyUrl && applyUrl !== 'Not specified' && applyUrl.startsWith('http')) {
      window.open(applyUrl, '_blank', 'noopener,noreferrer');
    } else {
      // Fallback search link if applyUrl is missing
      const query = encodeURIComponent(`${title || ''} at ${company || ''} jobs`);
      window.open(`https://www.google.com/search?q=${query}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDirectApply = async (match: JobMatch) => {
    const job = match.job;
    setApplyingJobId(job.id);
    setApplyFeedback(null);

    try {
      const res = await submitJobApplication({
        job,
        candidateUsername: currentUsername,
        candidateName: resumeData?.name || 'Alex River',
        candidateEmail: resumeData?.email || 'alex.river@example.com',
        candidatePhone: resumeData?.phone || '555-0123',
        resumeData,
        analysis,
        matchScore: match.matchPercentage,
        matchingSkills: match.matchingSkills,
        missingSkills: match.missingSkills
      });

      setAppliedJobIds(prev => new Set(prev).add(job.id));
      if (res.notifiedRecruiter) {
        setApplyFeedback(`Application submitted! ${job.company} recruiters received an instant high-match push alert via ntfy.sh (${match.matchPercentage}% match).`);
      } else {
        setApplyFeedback(`Application for "${job.title}" at ${job.company} submitted successfully! Status: Under Review.`);
      }
      setTimeout(() => setApplyFeedback(null), 6000);
    } catch (err: any) {
      setApplyFeedback(`Application error: ${err.message}`);
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleRefreshClick = () => {
    if (onRefresh) {
      onRefresh(keywordFilter.trim(), locationFilter.trim());
    }
  };

  // Client-side filtering of matches
  const filteredMatches = useMemo(() => {
    return matches.filter(m => {
      const job = m.job;

      // Work Type Filter
      if (workTypeFilter === 'remote' && job.workType !== 'Remote') return false;
      if (workTypeFilter === 'hybrid' && job.workType !== 'Hybrid') return false;
      if (workTypeFilter === 'onsite' && job.workType !== 'On-site') return false;

      // Experience Level Filter
      if (expFilter === 'entry' && !/entry|junior/i.test(job.experienceLevel || '')) return false;
      if (expFilter === 'mid' && !/mid/i.test(job.experienceLevel || '')) return false;
      if (expFilter === 'senior' && !/senior|lead|principal/i.test(job.experienceLevel || '')) return false;

      // Match Score Filter
      if (m.matchPercentage < minMatchFilter) return false;

      // Text Search Filter
      if (keywordFilter.trim()) {
        const q = keywordFilter.toLowerCase();
        const text = `${job.title} ${job.company} ${job.description} ${(job.requirements || []).join(' ')}`.toLowerCase();
        if (!text.includes(q)) return false;
      }

      // Location Filter
      if (locationFilter.trim() && locationFilter !== 'All Locations') {
        const loc = locationFilter.toLowerCase();
        if (!job.location.toLowerCase().includes(loc)) return false;
      }

      return true;
    });
  }, [matches, workTypeFilter, expFilter, minMatchFilter, keywordFilter, locationFilter]);

  const formattedTime = useMemo(() => {
    if (!lastUpdated) return 'Just now';
    try {
      const d = new Date(lastUpdated);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recently';
    }
  }, [lastUpdated]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800 p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 dark:border-indigo-400 mb-2"></div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Retrieving Live Job Openings</h3>
        <p className="text-gray-500 dark:text-slate-400 text-sm max-w-md text-center">
          Querying real job databases and comparing requirements with your resume skills using Gemini AI...
        </p>
        {onStop && (
          <button 
            onClick={onStop}
            className="text-red-500 dark:text-red-400 font-bold text-sm hover:underline flex items-center gap-2 mt-2"
          >
            <i className="fas fa-stop-circle"></i> Cancel Scan
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Top Header & Refresh Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
              Real Job Opportunities
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 rounded-full text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Feed
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
            Real current openings matched against your analyzed skills and experience
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-xs text-gray-400 dark:text-slate-500 flex items-center gap-1.5">
            <i className="fas fa-clock"></i>
            <span>Updated: <strong className="text-gray-600 dark:text-slate-300">{formattedTime}</strong></span>
          </div>

          <button
            id="refresh-jobs-btn"
            onClick={handleRefreshClick}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center gap-2 transition-all border border-indigo-200/60 dark:border-indigo-800/60 active:scale-95"
          >
            <i className={`fas fa-rotate ${isLoading ? 'animate-spin' : ''}`}></i>
            <span>Refresh Jobs</span>
          </button>
        </div>
      </div>

      {/* Error Alert if any */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-sm flex items-start gap-3">
          <i className="fas fa-triangle-exclamation text-lg mt-0.5 text-amber-600 dark:text-amber-400 flex-shrink-0"></i>
          <div className="flex-grow">
            <p className="font-bold">Live Job Search Notice</p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Filter Controls Bar */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Keyword Search */}
          <div className="relative">
            <i className="fas fa-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
            <input
              id="job-keyword-filter"
              type="text"
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              placeholder="Search title, company, skill..."
              className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Location Search */}
          <div className="relative">
            <i className="fas fa-location-dot absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
            <input
              id="job-location-filter"
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Location (e.g. Remote, NY, SF)..."
              className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Work Type Filter */}
          <select
            id="job-worktype-filter"
            value={workTypeFilter}
            onChange={(e) => setWorkTypeFilter(e.target.value as any)}
            className="w-full px-3 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
          >
            <option value="all">Work Type: All</option>
            <option value="remote">Remote Only</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>

          {/* Experience Filter */}
          <select
            id="job-experience-filter"
            value={expFilter}
            onChange={(e) => setExpFilter(e.target.value as any)}
            className="w-full px-3 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
          >
            <option value="all">Experience: All Levels</option>
            <option value="entry">Entry / Junior</option>
            <option value="mid">Mid Level</option>
            <option value="senior">Senior / Lead</option>
          </select>
        </div>

        {/* Filter Summary & Active count */}
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400 pt-1 border-t border-gray-50 dark:border-slate-800">
          <span>Showing <strong className="text-gray-900 dark:text-white">{filteredMatches.length}</strong> of {matches.length} matching opportunities</span>
          {(keywordFilter || locationFilter || workTypeFilter !== 'all' || expFilter !== 'all') && (
            <button
              onClick={() => {
                setKeywordFilter('');
                setLocationFilter('');
                setWorkTypeFilter('all');
                setExpFilter('all');
                setMinMatchFilter(0);
              }}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredMatches.length === 0 && (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800 p-8 space-y-3">
          <div className="w-16 h-16 bg-gray-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto text-gray-400 text-2xl">
            <i className="fas fa-briefcase"></i>
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">No Matching Jobs Found</h3>
          <p className="text-gray-500 dark:text-slate-400 text-sm max-w-md mx-auto">
            {matches.length === 0 
              ? 'No live job listings currently available. Try clicking "Refresh Jobs" to re-query current openings.'
              : 'None of the live openings matched your current filter criteria. Try broadening your keyword or location.'}
          </p>
          {matches.length === 0 && (
            <button
              onClick={handleRefreshClick}
              className="mt-4 px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition"
            >
              Fetch Live Jobs
            </button>
          )}
        </div>
      )}

      {/* Apply Feedback Alert */}
      {applyFeedback && (
        <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 text-xs font-bold flex items-center justify-between shadow-sm animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-sm shrink-0">
              <i className="fas fa-paper-plane"></i>
            </div>
            <span>{applyFeedback}</span>
          </div>
          <button onClick={() => setApplyFeedback(null)} className="text-indigo-500 hover:text-indigo-700 ml-2">
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Live Job Cards Grid */}
      <div className="grid grid-cols-1 gap-6">
        {filteredMatches.map((match, idx) => {
          const job = match.job;
          const isExpanded = expandedMatchId === job.id;

          const workTypeBadge = job.workType === 'Remote' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50'
            : job.workType === 'Hybrid'
            ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800/50'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

          return (
            <div 
              key={job.id || idx} 
              className={`bg-white dark:bg-slate-900 rounded-3xl shadow-sm border transition-all duration-300 overflow-hidden ${
                isExpanded 
                  ? 'border-indigo-400 dark:border-indigo-500 ring-4 ring-indigo-50 dark:ring-indigo-900/20' 
                  : 'border-gray-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
              }`}
            >
              <div className="p-6">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  
                  {/* Left: Job Meta info */}
                  <div className="flex items-start space-x-4">
                    <div className="h-14 w-14 rounded-2xl bg-indigo-50 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden border border-indigo-100 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 text-xl font-bold">
                      {job.thumbnail ? (
                        <img src={job.thumbnail} alt={job.company} className="w-full h-full object-cover" />
                      ) : (
                        <i className="fas fa-building"></i>
                      )}
                    </div>
                    
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                          {job.title}
                        </h3>
                        {job.workType && job.workType !== 'Not specified' && (
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${workTypeBadge}`}>
                            {job.workType}
                          </span>
                        )}
                        {job.source && job.source !== 'Not specified' && (
                          <span className="px-2 py-0.5 bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 rounded-md text-[10px] font-bold">
                            {job.source}
                          </span>
                        )}
                      </div>

                      <p className="text-indigo-600 dark:text-indigo-400 font-semibold text-sm">
                        {job.company}
                      </p>

                      <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400 dark:text-slate-500 font-medium flex-wrap gap-y-1">
                        <span className="flex items-center">
                          <i className="fas fa-map-marker-alt mr-1.5 text-gray-300 dark:text-slate-600"></i>
                          {job.location}
                        </span>
                        {job.salary && job.salary !== 'Not specified' && (
                          <span className="flex items-center">
                            <i className="fas fa-money-bill-wave mr-1.5 text-gray-300 dark:text-slate-600"></i>
                            {job.salary}
                          </span>
                        )}
                        {job.postedDate && job.postedDate !== 'Not specified' && (
                          <span className="flex items-center">
                            <i className="fas fa-calendar-alt mr-1.5 text-gray-300 dark:text-slate-600"></i>
                            {job.postedDate}
                          </span>
                        )}
                        {job.experienceLevel && job.experienceLevel !== 'Not specified' && (
                          <span className="flex items-center">
                            <i className="fas fa-layer-group mr-1.5 text-gray-300 dark:text-slate-600"></i>
                            {job.experienceLevel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Match Score & Action */}
                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between shrink-0 gap-2">
                    <div className={`flex items-center space-x-2 px-4 py-2 rounded-full border ${
                      match.matchPercentage >= 75
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                        : match.matchPercentage >= 50
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-800'
                        : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-100 dark:border-amber-800'
                    }`}>
                      <span className="text-lg font-black">{match.matchPercentage}%</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider">Match</span>
                    </div>

                    <button 
                      onClick={() => toggleExpand(job.id)}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center transition-colors"
                    >
                      {isExpanded ? 'Hide Details' : 'View Details'}
                      <i className={`fas fa-chevron-down ml-1.5 text-[10px] transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}></i>
                    </button>
                  </div>
                </div>

                {/* AI Reasoning Summary */}
                <div className="mt-5 pt-4 border-t border-gray-100 dark:border-slate-800">
                  <p className="text-xs text-gray-600 dark:text-slate-400 italic leading-relaxed">
                    <span className="font-bold text-gray-700 dark:text-slate-200 not-italic">Match Analysis:</span> "{match.reasoning}"
                  </p>
                </div>
                
                {/* Skills Breakdown Tags */}
                <div className="mt-3.5 flex flex-wrap gap-2 items-center">
                  {/* Matching Skills */}
                  {match.matchingSkills && match.matchingSkills.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5 mr-2">
                      <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Matched:</span>
                      {match.matchingSkills.slice(0, 4).map((skill, i) => (
                        <span key={i} className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-md text-[10px] font-bold border border-emerald-200 dark:border-emerald-800/40 inline-flex items-center gap-1">
                          <i className="fas fa-check text-[8px]"></i>
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Missing Skills */}
                  {match.missingSkills && match.missingSkills.length > 0 && (
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 tracking-wider">Gap:</span>
                      {match.missingSkills.slice(0, 3).map((skill, i) => (
                        <span key={i} className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 rounded-md text-[10px] font-bold border border-amber-200 dark:border-amber-800/40">
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Inline Expansion Area */}
              <div 
                className={`transition-all duration-300 ease-in-out border-t border-gray-100 dark:border-slate-800 overflow-hidden ${
                  isExpanded ? 'opacity-100 bg-gray-50/50 dark:bg-slate-950/20' : 'opacity-0 pointer-events-none'
                }`}
                style={{ maxHeight: isExpanded ? '2000px' : '0px' }}
              >
                <div className="p-6 md:p-8 space-y-6">
                  
                  {/* Two column description + requirements */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wider">
                        <i className="fas fa-align-left mr-2 text-indigo-500 dark:text-indigo-400"></i>
                        Job Description
                      </h4>
                      <p className="text-gray-600 dark:text-slate-400 leading-relaxed text-xs whitespace-pre-wrap bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm max-h-60 overflow-y-auto">
                        {job.description}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-gray-900 dark:text-white mb-3 flex items-center text-xs uppercase tracking-wider">
                        <i className="fas fa-list-check mr-2 text-indigo-500 dark:text-indigo-400"></i>
                        Key Requirements & Skills
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {job.requirements && job.requirements.map((req, i) => (
                          <span key={i} className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-xl text-xs font-semibold shadow-sm">
                            {req}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Apply Action Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center space-x-6 text-xs">
                      <div>
                        <p className="uppercase font-bold text-gray-400 dark:text-slate-500 tracking-wider text-[10px]">Job Source</p>
                        <p className="font-bold text-gray-700 dark:text-slate-300">{job.source || 'Direct'}</p>
                      </div>
                      <div className="h-6 w-px bg-gray-200 dark:bg-slate-800"></div>
                      <div>
                        <p className="uppercase font-bold text-gray-400 dark:text-slate-500 tracking-wider text-[10px]">Schedule</p>
                        <p className="font-bold text-gray-700 dark:text-slate-300">{job.scheduleType || 'Full-time'}</p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                      <button
                        disabled={appliedJobIds.has(job.id) || applyingJobId === job.id}
                        onClick={() => handleDirectApply(match)}
                        className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                          appliedJobIds.has(job.id)
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 cursor-default'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 active:scale-95'
                        }`}
                      >
                        {applyingJobId === job.id ? (
                          <>
                            <i className="fas fa-circle-notch animate-spin"></i>
                            <span>Submitting Application...</span>
                          </>
                        ) : appliedJobIds.has(job.id) ? (
                          <>
                            <i className="fas fa-check-circle text-emerald-500"></i>
                            <span>Applied (Under Review)</span>
                          </>
                        ) : (
                          <>
                            <i className="fas fa-paper-plane text-xs"></i>
                            <span>1-Click AI Apply</span>
                          </>
                        )}
                      </button>

                      <button 
                        onClick={() => handleApply(job.applyUrl, job.title, job.company)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-bold text-xs active:scale-95 transition-all flex items-center justify-center gap-2 group"
                      >
                        <span>Original Posting</span>
                        <i className="fas fa-external-link-alt text-[10px] opacity-70 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"></i>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default JobMatcher;

