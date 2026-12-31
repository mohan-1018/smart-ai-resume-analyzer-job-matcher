import React, { useState, useEffect } from 'react';
import { JobApplication, ApplicationStatus } from '../types';
import { getApplicationsForCandidate } from '../services/applicationService';
import { getCandidateTopic, getNtfyTopicUrl } from '../services/ntfyService';

interface CandidateApplicationsProps {
  currentUsername?: string;
  onNavigateToJobs?: () => void;
}

const CandidateApplications: React.FC<CandidateApplicationsProps> = ({ 
  currentUsername = 'user',
  onNavigateToJobs 
}) => {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const topic = getCandidateTopic(currentUsername);
  const topicUrl = getNtfyTopicUrl(topic);

  const loadApps = () => {
    setApplications(getApplicationsForCandidate(currentUsername));
  };

  useEffect(() => {
    loadApps();
    const handleUpdate = () => loadApps();
    window.addEventListener('smartresume:applications_updated', handleUpdate);
    return () => window.removeEventListener('smartresume:applications_updated', handleUpdate);
  }, [currentUsername]);

  const filteredApps = applications.filter(app => {
    if (filterStatus === 'all') return true;
    if (filterStatus === 'interview') return !!app.interview;
    return app.status.toLowerCase() === filterStatus.toLowerCase();
  });

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'Submitted':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'Under Review':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'Shortlisted':
        return 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'Interview Scheduled':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 animate-pulse';
      case 'Offered':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700';
      case 'Rejected':
        return 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300';
    }
  };

  const scheduledInterviewsCount = applications.filter(a => !!a.interview).length;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-colors">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xl shadow-sm border border-indigo-100 dark:border-slate-700">
              <i className="fas fa-file-signature"></i>
            </div>
            <div>
              <h1 className="text-2xl font-black text-gray-900 dark:text-white">
                My Job Applications & Interviews
              </h1>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Track status updates and scheduled interview rounds in real-time.
              </p>
            </div>
          </div>
        </div>

        {/* Push Notification Channel Badge */}
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-slate-800 dark:to-slate-800/60 p-4 rounded-2xl border border-indigo-100 dark:border-slate-700 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-base shrink-0 shadow-md">
            <i className="fas fa-bell"></i>
          </div>
          <div className="text-xs">
            <p className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <span>Push Channel:</span>
              <code className="text-indigo-600 dark:text-indigo-400 font-mono font-black">{topic}</code>
            </p>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              Instant alerts sent via ntfy.sh on every status change or interview update.
            </p>
          </div>
          <a
            href={topicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold hover:shadow-sm transition shrink-0"
          >
            Open Feed
          </a>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Submitted</span>
          <p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{applications.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <span className="text-[10px] font-bold text-purple-500 uppercase tracking-widest">Shortlisted</span>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
            {applications.filter(a => a.status === 'Shortlisted').length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">Interviews</span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{scheduledInterviewsCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest">Avg Match</span>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {applications.length > 0 
              ? Math.round(applications.reduce((acc, a) => acc + a.matchScore, 0) / applications.length)
              : 0}%
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap items-center">
        {[
          { key: 'all', label: 'All Applications' },
          { key: 'interview', label: `Interviews Scheduled (${scheduledInterviewsCount})` },
          { key: 'shortlisted', label: 'Shortlisted' },
          { key: 'under review', label: 'Under Review' },
          { key: 'submitted', label: 'Submitted' }
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterStatus === tab.key
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : 'bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-400 border border-gray-100 dark:border-slate-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Applications List */}
      {filteredApps.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-gray-100 dark:border-slate-800 space-y-4">
          <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-slate-800 text-indigo-500 mx-auto flex items-center justify-center text-2xl">
            <i className="fas fa-folder-open"></i>
          </div>
          <h3 className="text-lg font-bold text-gray-800 dark:text-white">No Applications Found</h3>
          <p className="text-xs text-gray-400 dark:text-slate-500 max-w-sm mx-auto">
            Explore your live job matches and apply with your analyzed resume in 1 click!
          </p>
          {onNavigateToJobs && (
            <button
              onClick={onNavigateToJobs}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition"
            >
              Browse Job Matches
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredApps.map((app) => (
            <div
              key={app.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-gray-100 dark:border-slate-800 shadow-sm space-y-6 hover:border-indigo-200 dark:hover:border-slate-700 transition"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="text-lg font-black text-gray-900 dark:text-white">
                      {app.jobTitle}
                    </h3>
                    <span className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${getStatusBadge(app.status)}`}>
                      {app.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    {app.company}
                  </p>
                  <p className="text-[11px] text-gray-400 dark:text-slate-500">
                    Applied on {new Date(app.appliedAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-slate-500">Match Score</span>
                    <div className="text-xl font-black text-indigo-600 dark:text-indigo-400">
                      {app.matchScore}%
                    </div>
                  </div>
                  <div className="h-8 w-px bg-gray-100 dark:bg-slate-800"></div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-slate-500">ATS Score</span>
                    <div className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                      {app.atsScore}/100
                    </div>
                  </div>
                </div>
              </div>

              {/* Scheduled Interview Highlight Card */}
              {app.interview && (
                <div className="bg-gradient-to-r from-emerald-50/80 via-teal-50/60 to-emerald-50/80 dark:from-emerald-950/40 dark:via-slate-800 dark:to-emerald-950/40 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-sm shadow-sm">
                        <i className="fas fa-calendar-check"></i>
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-gray-900 dark:text-white">
                          Interview Scheduled: {app.interview.round}
                        </h4>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                          Format: {app.interview.format}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-gray-900 dark:text-white">
                      <i className="fas fa-clock text-emerald-500"></i>
                      <span>{app.interview.date} at {app.interview.time}</span>
                    </div>
                  </div>

                  {app.interview.meetingLinkOrLocation && (
                    <div className="text-xs text-gray-700 dark:text-slate-300 flex items-center gap-2 bg-white/60 dark:bg-slate-900/60 p-2.5 rounded-xl">
                      <i className="fas fa-video text-emerald-600"></i>
                      <span className="font-semibold">Link/Location:</span>
                      {app.interview.meetingLinkOrLocation.startsWith('http') ? (
                        <a 
                          href={app.interview.meetingLinkOrLocation} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-indigo-600 dark:text-indigo-400 underline font-bold truncate"
                        >
                          {app.interview.meetingLinkOrLocation}
                        </a>
                      ) : (
                        <span>{app.interview.meetingLinkOrLocation}</span>
                      )}
                    </div>
                  )}

                  {app.interview.notes && (
                    <p className="text-xs text-gray-600 dark:text-slate-400 italic">
                      "Note: {app.interview.notes}"
                    </p>
                  )}
                </div>
              )}

              {/* Skills matched tags */}
              {app.matchingSkills && app.matchingSkills.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Skills Matched:</span>
                  {app.matchingSkills.map((sk, idx) => (
                    <span 
                      key={idx}
                      className="px-2 py-0.5 rounded-md bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-300 text-[10px] font-bold border border-gray-200 dark:border-slate-700"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CandidateApplications;
