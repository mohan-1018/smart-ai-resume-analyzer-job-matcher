import React, { useState, useMemo, useEffect } from 'react';
import { JobDescription, AdminTab, JobApplication, ApplicationStatus, InterviewDetails } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area 
} from 'recharts';
import { 
  getAllApplications, 
  updateApplicationStatus, 
  scheduleOrUpdateInterview 
} from '../services/applicationService';
import { 
  getRecruiterTopicForCompany, 
  getNtfyTopicUrl, 
  sendTestNtfyNotification,
  getNotificationHistory 
} from '../services/ntfyService';

interface AdminPanelProps {
  jobs: JobDescription[];
  totalUsers: number;
  resumesAnalyzed: number;
  onAddJob: (job: JobDescription) => void;
  onUpdateJob: (job: JobDescription) => void;
  onDeleteJob: (id: string) => void;
}

interface AdminSettings {
  maintenanceMode: boolean;
  atsThreshold: number;
  emailNotifications: boolean;
  aiModel: 'gemini-3-flash' | 'gemini-3-pro';
}

const AdminPanel: React.FC<AdminPanelProps> = ({ jobs, totalUsers, resumesAnalyzed, onAddJob, onUpdateJob, onDeleteJob }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(AdminTab.OVERVIEW);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [actionToast, setActionToast] = useState<string>('');
  const isDark = document.documentElement.classList.contains('dark');
  
  // Settings State
  const [settings, setSettings] = useState<AdminSettings>({
    maintenanceMode: false,
    atsThreshold: 75,
    emailNotifications: true,
    aiModel: 'gemini-3-flash'
  });

  // Applications & Interview State
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState<string>('all');
  const [schedulingApp, setSchedulingApp] = useState<JobApplication | null>(null);
  const [isSendingRecruiterTest, setIsSendingRecruiterTest] = useState(false);
  const [interviewForm, setInterviewForm] = useState<InterviewDetails>({
    date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    time: '11:00',
    format: 'Video Call',
    round: 'Technical Interview',
    meetingLinkOrLocation: 'https://meet.google.com/xyz-recruiter-demo',
    notes: 'Please review candidate GitHub and discuss scalable system architecture.',
    updatedAt: new Date().toISOString()
  });

  const reloadApps = () => {
    setApplications(getAllApplications());
  };

  useEffect(() => {
    reloadApps();
    const handleUpdate = () => reloadApps();
    window.addEventListener('smartresume:applications_updated', handleUpdate);
    window.addEventListener('smartresume:notification', handleUpdate);
    return () => {
      window.removeEventListener('smartresume:applications_updated', handleUpdate);
      window.removeEventListener('smartresume:notification', handleUpdate);
    };
  }, []);

  // Job Management State
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<JobDescription>>({
    title: '', company: '', location: '', description: '', requirements: [], salary: ''
  });

  const uniqueCompanies = useMemo(() => {
    const set = new Set(jobs.map(j => j.company).filter(Boolean));
    return Array.from(set);
  }, [jobs]);

  const activeRecruiterCompany = selectedCompanyFilter === 'all' 
    ? (uniqueCompanies[0] || 'TechFlow Solutions') 
    : selectedCompanyFilter;

  const recruiterTopic = getRecruiterTopicForCompany(activeRecruiterCompany);
  const recruiterTopicUrl = getNtfyTopicUrl(recruiterTopic);

  const analyticsData = useMemo(() => {
    return {
      totalUsers: totalUsers,
      totalJobs: jobs.length,
      resumesProcessed: resumesAnalyzed,
      totalApplications: applications.length,
      topSkills: [
        { name: 'React/Next.js', count: 8200 },
        { name: 'Python/AI', count: 7500 },
        { name: 'Cloud', count: 6100 },
        { name: 'TypeScript', count: 5800 },
      ],
      growthData: [
        { month: 'Jan', resumes: Math.floor(resumesAnalyzed * 0.2) },
        { month: 'Feb', resumes: Math.floor(resumesAnalyzed * 0.4) },
        { month: 'Mar', resumes: Math.floor(resumesAnalyzed * 0.6) },
        { month: 'Apr', resumes: Math.floor(resumesAnalyzed * 0.8) },
        { month: 'May', resumes: resumesAnalyzed }
      ]
    };
  }, [jobs, totalUsers, resumesAnalyzed, applications]);

  const handleEdit = (job: JobDescription) => {
    setEditingId(job.id);
    setFormData({ ...job });
    setIsAdding(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const requirements = formData.requirements ? formData.requirements.map(r => r.trim()).filter(r => r !== '') : [];
    if (editingId) {
      onUpdateJob({ ...formData as JobDescription, id: editingId, requirements });
    } else {
      onAddJob({ ...formData as JobDescription, id: Date.now().toString(), requirements });
    }
    closeForm();
  };

  const closeForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({ title: '', company: '', location: '', description: '', requirements: [], salary: '' });
  };

  // Requirement 3: Notify users when their application status changes
  const handleStatusChange = async (appId: string, newStatus: ApplicationStatus) => {
    const updated = await updateApplicationStatus(appId, newStatus);
    if (updated) {
      reloadApps();
      setActionToast(`Application status updated to "${newStatus}"! Push notification sent to ${updated.candidateName} via ntfy.sh.`);
      setTimeout(() => setActionToast(''), 6000);
    }
  };

  // Requirement 4: Notify users about interview scheduling and updates
  const handleOpenInterviewModal = (app: JobApplication) => {
    setSchedulingApp(app);
    if (app.interview) {
      setInterviewForm({ ...app.interview });
    } else {
      setInterviewForm({
        date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
        time: '11:00',
        format: 'Video Call',
        round: 'Technical Round 1',
        meetingLinkOrLocation: 'https://meet.google.com/xyz-recruiter-demo',
        notes: `Interview for ${app.jobTitle} position.`,
        updatedAt: new Date().toISOString()
      });
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingApp) return;
    const isUpdate = !!schedulingApp.interview;
    const updated = await scheduleOrUpdateInterview(schedulingApp.id, {
      ...interviewForm,
      updatedAt: new Date().toISOString()
    });
    if (updated) {
      reloadApps();
      setSchedulingApp(null);
      setActionToast(`${isUpdate ? 'Interview updated' : 'Interview scheduled'}! Candidate ${updated.candidateName} notified via ntfy.sh push.`);
      setTimeout(() => setActionToast(''), 6000);
    }
  };

  const handleSendRecruiterTest = async () => {
    setIsSendingRecruiterTest(true);
    try {
      await sendTestNtfyNotification('admin', activeRecruiterCompany);
      setActionToast(`Test push alert dispatched to ${activeRecruiterCompany}'s ntfy channel (${recruiterTopic})!`);
      setTimeout(() => setActionToast(''), 5000);
    } catch (err: any) {
      setActionToast(`Error sending test: ${err.message}`);
    } finally {
      setIsSendingRecruiterTest(false);
    }
  };

  const renderTabButton = (tab: AdminTab, label: string, icon: string, badge?: number) => (
    <button
      onClick={() => { setActiveTab(tab); setSearchQuery(''); }}
      className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-bold transition-all w-full ${
        activeTab === tab 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-indigo-900/20' 
        : 'text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors'
      }`}
    >
      <div className="flex items-center space-x-3">
        <i className={`fas ${icon} w-5`}></i>
        <span>{label}</span>
      </div>
      {badge !== undefined && badge > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
          activeTab === tab ? 'bg-white/20 text-white' : 'bg-indigo-100 dark:bg-slate-700 text-indigo-600 dark:text-indigo-400'
        }`}>
          {badge}
        </span>
      )}
    </button>
  );

  const renderOverview = () => (
    <div className="space-y-8 animate-fadeIn">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Platform Users', value: analyticsData.totalUsers.toLocaleString(), icon: 'fa-users', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Live Jobs', value: analyticsData.totalJobs.toLocaleString(), icon: 'fa-briefcase', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
          { label: 'Applications', value: analyticsData.totalApplications.toLocaleString(), icon: 'fa-file-signature', color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/20' },
          { label: 'Resumes Analyzed', value: analyticsData.resumesProcessed.toLocaleString(), icon: 'fa-file-alt', color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' }
        ].map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-colors">
            <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center text-xl`}>
              <i className={`fas ${stat.icon}`}></i>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-slate-500 tracking-wider">{stat.label}</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm transition-colors">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
            <i className="fas fa-chart-line mr-3 text-indigo-600 dark:text-indigo-400"></i> Platform Usage Trend
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analyticsData.growthData}>
                <defs>
                  <linearGradient id="colorRes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#334155' : '#F3F4F6'} />
                <XAxis dataKey="month" stroke={isDark ? '#64748B' : '#9CA3AF'} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={isDark ? '#64748B' : '#9CA3AF'} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E5E7EB', borderRadius: '12px', color: isDark ? '#F1F5F9' : '#111827' }} 
                />
                <Area type="monotone" dataKey="resumes" stroke="#4F46E5" strokeWidth={3} fillOpacity={1} fill="url(#colorRes)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm transition-colors">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
            <i className="fas fa-bullseye mr-3 text-indigo-600 dark:text-indigo-400"></i> High-Demand Skills
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData.topSkills} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#334155' : '#F3F4F6'} />
                <XAxis type="number" stroke={isDark ? '#64748B' : '#9CA3AF'} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="name" type="category" stroke={isDark ? '#64748B' : '#9CA3AF'} fontSize={12} tickLine={false} axisLine={false} width={100} />
                <Tooltip 
                  contentStyle={{ backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? '#334155' : '#E5E7EB', borderRadius: '12px', color: isDark ? '#F1F5F9' : '#111827' }} 
                />
                <Bar dataKey="count" fill="#6366F1" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );

  const filteredJobs = jobs.filter(j => 
    j.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    j.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderJobs = () => (
    <div className="space-y-6 animate-fadeIn">
      {!isAdding ? (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Active Job Postings</h2>
            <p className="text-sm text-gray-500 dark:text-slate-400">Currently managing {jobs.length} open roles.</p>
          </div>
          <button onClick={() => setIsAdding(true)} className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold shadow-lg hover:bg-indigo-700 transition-all">
            <i className="fas fa-plus mr-2"></i> Post New Job
          </button>
        </div>
      ) : (
        <button onClick={closeForm} className="text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200 mb-6 flex items-center font-bold">
          <i className="fas fa-arrow-left mr-2"></i> Back to Job List
        </button>
      )}

      {isAdding ? (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-indigo-100 dark:border-slate-800 shadow-xl space-y-6 transition-colors">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Role Title</label>
              <input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none" placeholder="e.g. Senior Software Engineer" required />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Company Name</label>
              <input value={formData.company} onChange={e => setFormData({...formData, company: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none" placeholder="e.g. Google" required />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Location</label>
              <input value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none" placeholder="e.g. Mountain View, CA" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Salary Range</label>
              <input value={formData.salary} onChange={e => setFormData({...formData, salary: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none" placeholder="e.g. $120k - $160k" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Detailed Description</label>
            <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none h-32" placeholder="Responsibilities and culture..."></textarea>
          </div>
          <button type="submit" className="w-full bg-indigo-600 dark:bg-indigo-700 text-white py-4 rounded-2xl font-black text-lg hover:bg-indigo-700 dark:hover:bg-indigo-600 transition-all shadow-xl dark:shadow-indigo-900/20">
            {editingId ? 'Update Listing' : 'Publish Job Listing'}
          </button>
        </form>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-gray-100 dark:border-slate-800 shadow-sm transition-colors">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-slate-800/50 border-b border-gray-100 dark:border-slate-800 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
              <tr><th className="px-8 py-5">Job Details</th><th className="px-8 py-5">Location</th><th className="px-8 py-5 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
              {filteredJobs.map(job => (
                <tr key={job.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-8 py-5">
                    <div className="font-bold text-gray-900 dark:text-white">{job.title}</div>
                    <div className="text-indigo-600 dark:text-indigo-400 text-xs font-semibold">{job.company}</div>
                  </td>
                  <td className="px-8 py-5 text-sm text-gray-500 dark:text-slate-400">
                    <i className="fas fa-map-marker-alt mr-2 opacity-30 dark:opacity-20"></i> {job.location}
                  </td>
                  <td className="px-8 py-5 text-right space-x-2">
                    <button onClick={() => handleEdit(job)} className="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"><i className="fas fa-edit"></i></button>
                    <button onClick={() => onDeleteJob(job.id)} className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"><i className="fas fa-trash"></i></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  // Requirement 3 & 4: Recruiter Applications & Candidate Management
  const filteredApplications = applications.filter(app => {
    const matchesSearch = 
      app.candidateName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.jobTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.company.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (selectedCompanyFilter === 'all') return matchesSearch;
    return matchesSearch && app.company.toLowerCase() === selectedCompanyFilter.toLowerCase();
  });

  const renderApplications = () => (
    <div className="space-y-6 animate-fadeIn">
      {/* Header bar with company filter */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-xl font-black text-gray-900 dark:text-white">
            Received Candidate Applications
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            Review submitted profiles, update status, and schedule interviews. Candidates are notified via ntfy.sh.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest shrink-0">Company Posting:</label>
          <select 
            value={selectedCompanyFilter}
            onChange={(e) => setSelectedCompanyFilter(e.target.value)}
            className="p-2.5 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold dark:text-white outline-none focus:border-indigo-500"
          >
            <option value="all">All Postings ({applications.length})</option>
            {uniqueCompanies.map(comp => (
              <option key={comp} value={comp}>{comp}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredApplications.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-gray-100 dark:border-slate-800 space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-slate-800 text-indigo-500 mx-auto flex items-center justify-center text-2xl">
            <i className="fas fa-inbox"></i>
          </div>
          <h3 className="text-base font-bold text-gray-800 dark:text-white">No Applications Received for this Filter</h3>
          <p className="text-xs text-gray-400 dark:text-slate-500 max-w-sm mx-auto">
            Candidates can submit their analyzed resumes directly via the Job Matches portal.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-gray-100 dark:border-slate-800 shadow-sm transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 dark:bg-slate-800/50 border-b border-gray-100 dark:border-slate-800 text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-4">Candidate</th>
                  <th className="px-6 py-4">Job Vacancy</th>
                  <th className="px-6 py-4">Match & ATS</th>
                  <th className="px-6 py-4">Application Status</th>
                  <th className="px-6 py-4">Interview Schedule</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-slate-800 text-xs">
                {filteredApplications.map(app => (
                  <tr key={app.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    {/* Candidate */}
                    <td className="px-6 py-5">
                      <div className="font-black text-gray-900 dark:text-white flex items-center gap-2">
                        <span>{app.candidateName}</span>
                        {app.matchScore >= 75 && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            High Match
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-400 dark:text-slate-500">{app.candidateEmail}</div>
                      <div className="text-[10px] text-gray-400 font-mono mt-0.5">Applied: {new Date(app.appliedAt).toLocaleDateString()}</div>
                    </td>

                    {/* Job Vacancy */}
                    <td className="px-6 py-5">
                      <div className="font-bold text-gray-900 dark:text-white">{app.jobTitle}</div>
                      <div className="text-indigo-600 dark:text-indigo-400 font-semibold text-[11px]">{app.company}</div>
                    </td>

                    {/* Match Score */}
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                          app.matchScore >= 75
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                        }`}>
                          {app.matchScore}% Match
                        </span>
                        <span className="text-[10px] text-gray-400">ATS: {app.atsScore}</span>
                      </div>
                    </td>

                    {/* Status Dropdown (Requirement 3: Notify users on status change) */}
                    <td className="px-6 py-5">
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                        className="p-2 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold dark:text-white outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                      >
                        <option value="Submitted">Submitted</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Shortlisted">Shortlisted</option>
                        <option value="Interview Scheduled">Interview Scheduled</option>
                        <option value="Offered">Offered</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </td>

                    {/* Interview Info (Requirement 4: Notify users about interview scheduling/updates) */}
                    <td className="px-6 py-5">
                      {app.interview ? (
                        <div className="space-y-0.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 w-fit">
                            <i className="fas fa-check-circle text-[8px]"></i>
                            {app.interview.round}
                          </span>
                          <p className="text-[11px] font-bold text-gray-700 dark:text-slate-300">
                            {app.interview.date} at {app.interview.time}
                          </p>
                          <p className="text-[10px] text-gray-400">{app.interview.format}</p>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic text-[11px]">Not scheduled</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-5 text-right">
                      <button
                        onClick={() => handleOpenInterviewModal(app)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 font-bold text-xs transition flex items-center gap-1.5 ml-auto"
                      >
                        <i className="fas fa-calendar-alt text-[10px]"></i>
                        <span>{app.interview ? 'Update Interview' : 'Schedule Interview'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  // Requirement 5: Recruiter ntfy.sh Channel Monitor
  const renderNotifications = () => {
    const history = getNotificationHistory().filter(n => n.targetRole === 'admin' || n.targetRole === 'both');

    return (
      <div className="space-y-8 animate-fadeIn">
        {/* Company Channel Overview */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-gray-100 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  Event 5 Architecture
                </span>
                <h2 className="text-xl font-black text-gray-900 dark:text-white">
                  Recruiter ntfy.sh Notification Channel
                </h2>
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 max-w-xl">
                Company officials receive push notifications <strong>only for resumes relevant to their own job postings</strong> when candidates submit high-quality (match score &ge; {settings.atsThreshold}%) resumes.
              </p>
            </div>

            <button
              onClick={handleSendRecruiterTest}
              disabled={isSendingRecruiterTest}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition flex items-center gap-2 self-start md:self-auto disabled:opacity-50"
            >
              <i className={`fas ${isSendingRecruiterTest ? 'fa-circle-notch animate-spin' : 'fa-paper-plane'}`}></i>
              <span>{isSendingRecruiterTest ? 'Testing...' : 'Test Recruiter Push'}</span>
            </button>
          </div>

          {/* Active Company Channel Info */}
          <div className="bg-gradient-to-r from-indigo-50/60 via-purple-50/40 to-indigo-50/60 dark:from-slate-800/80 dark:via-indigo-950/40 dark:to-slate-800/80 p-5 rounded-2xl border border-indigo-100 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                Channel for {activeRecruiterCompany}
              </span>
              <div className="flex items-center gap-2">
                <code className="text-xs font-mono font-bold text-gray-900 dark:text-white bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-indigo-200 dark:border-slate-700">
                  {recruiterTopic}
                </code>
              </div>
            </div>

            <a
              href={recruiterTopicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold hover:shadow-sm transition flex items-center gap-1.5"
            >
              <span>Subscribe on ntfy.sh</span>
              <i className="fas fa-external-link-alt text-[10px] opacity-70"></i>
            </a>
          </div>
        </div>

        {/* Recent High-Match Alerts Stream */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 border border-gray-100 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
            <i className="fas fa-bell text-indigo-600"></i>
            Recent High-Match Candidate Alert Logs
          </h3>

          {history.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-slate-500 italic py-6 text-center">
              No recruiter push alerts dispatched yet. Test by submitting a high-match resume or clicking "Test Recruiter Push".
            </p>
          ) : (
            <div className="space-y-3">
              {history.map(item => (
                <div 
                  key={item.id}
                  className="p-4 rounded-2xl bg-gray-50/70 dark:bg-slate-800/40 border border-gray-100 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                        {item.event}
                      </span>
                      <span className="text-xs font-bold text-gray-900 dark:text-white">
                        {item.title}
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-slate-300">
                    {item.message}
                  </p>
                  <div className="text-[10px] font-mono text-gray-400 pt-1">
                    Delivered to ntfy topic: <strong>{item.topic}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 animate-fadeIn relative">
      {/* Toast Banner */}
      {actionToast && (
        <div className="fixed top-20 right-8 z-[130] p-4 bg-indigo-600 text-white rounded-2xl shadow-2xl flex items-center gap-3 animate-fadeIn text-xs font-bold max-w-md">
          <i className="fas fa-bell text-base animate-bounce"></i>
          <span>{actionToast}</span>
          <button onClick={() => setActionToast('')} className="text-indigo-200 hover:text-white ml-auto">
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Interview Scheduling Modal (Requirement 4) */}
      {schedulingApp && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-8 border border-gray-100 dark:border-slate-800 shadow-2xl space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
                  ntfy.sh Push Dispatch
                </span>
                <h3 className="text-xl font-black text-gray-900 dark:text-white mt-1">
                  Schedule Interview
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Candidate: <strong>{schedulingApp.candidateName}</strong> for <strong>{schedulingApp.jobTitle}</strong>
                </p>
              </div>
              <button onClick={() => setSchedulingApp(null)} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Date</label>
                  <input
                    type="date"
                    value={interviewForm.date}
                    onChange={(e) => setInterviewForm({ ...interviewForm, date: e.target.value })}
                    required
                    className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500 font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Time</label>
                  <input
                    type="time"
                    value={interviewForm.time}
                    onChange={(e) => setInterviewForm({ ...interviewForm, time: e.target.value })}
                    required
                    className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Format</label>
                  <select
                    value={interviewForm.format}
                    onChange={(e) => setInterviewForm({ ...interviewForm, format: e.target.value as any })}
                    className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500 font-bold"
                  >
                    <option value="Video Call">Video Call</option>
                    <option value="In-Person">In-Person</option>
                    <option value="Phone">Phone</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Interview Round</label>
                  <input
                    type="text"
                    value={interviewForm.round}
                    onChange={(e) => setInterviewForm({ ...interviewForm, round: e.target.value })}
                    placeholder="e.g. Technical Round 1"
                    required
                    className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Meeting Link / Location</label>
                <input
                  type="text"
                  value={interviewForm.meetingLinkOrLocation}
                  onChange={(e) => setInterviewForm({ ...interviewForm, meetingLinkOrLocation: e.target.value })}
                  placeholder="https://meet.google.com/... or Office Address"
                  className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-500 dark:text-slate-400 uppercase text-[10px]">Instructions / Notes</label>
                <textarea
                  value={interviewForm.notes}
                  onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
                  placeholder="Additional instructions for the candidate..."
                  className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500 h-20"
                />
              </div>

              <div className="p-3 bg-indigo-50 dark:bg-slate-800 rounded-xl text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold flex items-center gap-2">
                <i className="fas fa-bell"></i>
                <span>Candidate will receive an urgent push notification on their phone/desktop via ntfy.sh.</span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSchedulingApp(null)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-500/20"
                >
                  Confirm & Notify via ntfy.sh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-all">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] p-10 border border-gray-100 dark:border-slate-800 shadow-2xl animate-fadeIn relative">
            <button 
              onClick={() => setIsSettingsOpen(false)}
              className="absolute top-8 right-8 text-gray-400 hover:text-red-500 transition-colors"
            >
              <i className="fas fa-times text-2xl"></i>
            </button>
            
            <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-8 flex items-center">
              <i className="fas fa-cog mr-3 text-indigo-600"></i> Platform Configuration
            </h2>

            <div className="space-y-8">
              {/* Maintenance Mode */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">Maintenance Mode</h4>
                  <p className="text-xs text-gray-500 dark:text-slate-400">Lock the candidate portal for updates</p>
                </div>
                <button 
                  onClick={() => setSettings({...settings, maintenanceMode: !settings.maintenanceMode})}
                  className={`w-12 h-6 rounded-full transition-all relative ${settings.maintenanceMode ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-slate-700'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${settings.maintenanceMode ? 'right-1' : 'left-1'}`}></div>
                </button>
              </div>

              {/* ATS Threshold */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">ATS Strictness Threshold</h4>
                  <span className="text-indigo-600 font-black text-xs">{settings.atsThreshold}%</span>
                </div>
                <input 
                  type="range" 
                  min="50" 
                  max="100" 
                  value={settings.atsThreshold}
                  onChange={(e) => setSettings({...settings, atsThreshold: parseInt(e.target.value)})}
                  className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <p className="text-[10px] text-gray-400 italic">Minimum score required for a candidate to be flagged as "High Match" and trigger Recruiter ntfy push.</p>
              </div>

              {/* AI Model */}
              <div className="space-y-4">
                <h4 className="font-bold text-gray-900 dark:text-white text-sm">Default AI Reasoning Engine</h4>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => setSettings({...settings, aiModel: 'gemini-3-flash'})}
                    className={`p-4 rounded-2xl border text-left transition-all ${settings.aiModel === 'gemini-3-flash' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'border-gray-100 dark:border-slate-800'}`}
                  >
                    <p className="font-bold text-xs dark:text-white">Gemini 3 Flash</p>
                    <p className="text-[10px] text-gray-500">Fast & Efficient</p>
                  </button>
                  <button 
                    onClick={() => setSettings({...settings, aiModel: 'gemini-3-pro'})}
                    className={`p-4 rounded-2xl border text-left transition-all ${settings.aiModel === 'gemini-3-pro' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'border-gray-100 dark:border-slate-800'}`}
                  >
                    <p className="font-bold text-xs dark:text-white">Gemini 3 Pro</p>
                    <p className="text-[10px] text-gray-500">Maximum Precision</p>
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={() => {
                setIsSettingsOpen(false);
              }}
              className="w-full mt-10 bg-indigo-600 text-white py-4 rounded-2xl font-black text-sm hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 dark:shadow-indigo-900/20"
            >
              Apply Changes
            </button>
          </div>
        </div>
      )}

      <aside className="w-full lg:w-72 space-y-4 shrink-0">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-gray-100 dark:border-slate-800 shadow-xl flex flex-col items-center transition-colors">
          <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-2xl mb-4 rotate-3">
             <i className="fas fa-user-shield text-3xl"></i>
          </div>
          <h2 className="text-xl font-black text-gray-900 dark:text-white">Recruiter Console</h2>
          <div className="h-px bg-gray-50 dark:bg-slate-800 w-full my-6"></div>
          <div className="w-full space-y-2">
            {renderTabButton(AdminTab.OVERVIEW, 'Overview', 'fa-grid-2')}
            {renderTabButton(AdminTab.JOBS, 'Job Postings', 'fa-briefcase')}
            {renderTabButton(AdminTab.APPLICATIONS, 'Applications', 'fa-file-signature', applications.length)}
            {renderTabButton(AdminTab.NOTIFICATIONS, 'Push Alerts (ntfy)', 'fa-bell')}
            {renderTabButton(AdminTab.AI_CONTROL, 'AI Center', 'fa-brain')}
          </div>
        </div>
      </aside>

      <div className="flex-grow min-w-0">
        <header className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 transition-colors">
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white capitalize">
              {activeTab === AdminTab.APPLICATIONS ? 'Candidate Applications' : activeTab === AdminTab.NOTIFICATIONS ? 'ntfy.sh Recruiter Channel' : activeTab}
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400">
              {activeTab === AdminTab.APPLICATIONS
                ? 'Review candidates, update status, and manage interview rounds.'
                : activeTab === AdminTab.NOTIFICATIONS
                ? 'High-match resume notifications relevant only to your job vacancies.'
                : 'Manage your recruitment platform live.'}
            </p>
          </div>
          <div className="flex items-center space-x-3 w-full sm:w-auto">
             <div className="relative flex-grow sm:flex-grow-0">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 text-xs"></i>
                <input 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl py-2 pl-10 pr-4 text-xs w-full sm:w-64 outline-none focus:border-indigo-300 dark:focus:border-indigo-500 dark:text-white transition-colors" 
                  placeholder="Search metadata..." 
                />
             </div>
             <button 
               onClick={() => setIsSettingsOpen(true)}
               className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-slate-800 text-gray-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shrink-0"
             >
                <i className="fas fa-gear"></i>
             </button>
          </div>
        </header>

        {activeTab === AdminTab.OVERVIEW ? renderOverview() : 
         activeTab === AdminTab.JOBS ? renderJobs() : 
         activeTab === AdminTab.APPLICATIONS ? renderApplications() :
         activeTab === AdminTab.NOTIFICATIONS ? renderNotifications() :
         <div className="text-center py-20 text-gray-400 dark:text-slate-600 italic">Advanced controls coming soon...</div>}
      </div>
    </div>
  );
};

export default AdminPanel;
