
import React, { useState, useEffect, useRef } from 'react';
import { AppView, ResumeData, AnalysisResult, JobMatch, JobDescription, UserRole } from './types';
import { INITIAL_JOBS } from './constants';
import Layout from './components/Layout';
import FileUploader from './components/FileUploader';
import AnalysisDashboard from './components/AnalysisDashboard';
import JobMatcher from './components/JobMatcher';
import AdminPanel from './components/AdminPanel';
import ProjectInfo from './components/ProjectInfo';
import ResumeTemplates from './components/ResumeTemplates';
import AIChatBox from './components/AIChatBox';
import CandidateApplications from './components/CandidateApplications';
import { extractTextFromPdf } from './services/pdfService';
import { analyzeResumeContent, analyzeResumeImage, matchJobs, fetchLiveJobs } from './services/geminiService';
import { login, register } from './services/javaBackendService';
import { notifyResumeAnalysisCompleted, notifyMatchingJobsFound } from './services/ntfyService';

const App: React.FC = () => {
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [currentView, setCurrentView] = useState<AppView>(AppView.LOGIN);
  const [resumeData, setResumeData] = useState<ResumeData | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [jobMatches, setJobMatches] = useState<JobMatch[]>([]);
  const [liveJobs, setLiveJobs] = useState<JobDescription[]>([]);
  const [liveJobsLastUpdated, setLiveJobsLastUpdated] = useState<string>('');
  const [jobSearchError, setJobSearchError] = useState<string>('');
  const [isJobsLoading, setIsJobsLoading] = useState<boolean>(false);
  const [activeJobSearchQuery, setActiveJobSearchQuery] = useState<string>('');
  const [activeJobSearchLocation, setActiveJobSearchLocation] = useState<string>('');
  const [jobs, setJobs] = useState<JobDescription[]>(INITIAL_JOBS);
  const [isLoading, setIsLoading] = useState(false);
  const isAbortedRef = useRef(false);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('smart_resume_theme');
    return saved === 'dark';
  });

  // Persistence for "Real" stats
  const [stats, setStats] = useState({
    totalUsers: 14282,
    resumesAnalyzed: 52401
  });

  // Load and initialize stats from localStorage
  useEffect(() => {
    const savedStats = localStorage.getItem('smart_resume_stats');
    if (savedStats) {
      setStats(JSON.parse(savedStats));
    } else {
      localStorage.setItem('smart_resume_stats', JSON.stringify(stats));
    }
  }, []);

  // Sync theme with HTML class
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('smart_resume_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('smart_resume_theme', 'light');
    }
  }, [isDarkMode]);

  const updateStats = (key: 'totalUsers' | 'resumesAnalyzed') => {
    const newStats = { ...stats, [key]: stats[key] + 1 };
    setStats(newStats);
    localStorage.setItem('smart_resume_stats', JSON.stringify(newStats));
  };

  const toggleDarkMode = () => setIsDarkMode(!isDarkMode);

  const handleStopScanning = () => {
    isAbortedRef.current = true;
    setIsLoading(false);
  };

  // Strict view enforcement based on role
  useEffect(() => {
    if (userRole === 'admin') {
      setCurrentView(AppView.ADMIN);
    } else if (userRole === 'user') {
      setCurrentView(AppView.LANDING);
    } else {
      setCurrentView(AppView.LOGIN);
    }
  }, [userRole]);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]);
      };
      reader.onerror = error => reject(error);
    });
  };

  const buildSearchQuery = (data: ResumeData): string => {
    if (data.experience && data.experience[0]?.role) {
      return data.experience[0].role;
    }
    if (data.skills && data.skills.length > 0) {
      return data.skills.slice(0, 2).join(' ') + ' Developer';
    }
    return 'Software Engineer';
  };

  const performLiveJobSearchAndMatch = async (
    currentResumeData: ResumeData, 
    rawResumeText: string, 
    customQuery?: string, 
    customLocation?: string
  ) => {
    setIsJobsLoading(true);
    setJobSearchError('');

    const query = customQuery?.trim() || buildSearchQuery(currentResumeData);
    const location = customLocation?.trim() || '';
    setActiveJobSearchQuery(query);
    setActiveJobSearchLocation(location);

    try {
      const fetchResult = await fetchLiveJobs(query, location);
      if (isAbortedRef.current) return;

      if (fetchResult.error) {
        setJobSearchError(fetchResult.error);
      }
      if (fetchResult.lastUpdated) {
        setLiveJobsLastUpdated(fetchResult.lastUpdated);
      }

      const fetched = fetchResult.jobs || [];
      setLiveJobs(fetched);

      if (fetched.length > 0) {
        const matchingText = rawResumeText || `Name: ${currentResumeData.name}\nSkills: ${currentResumeData.skills.join(', ')}\nSummary: ${currentResumeData.summary}`;
        const matches = await matchJobs(matchingText, fetched);
        if (isAbortedRef.current) return;
        setJobMatches(matches);

        // Requirement 2: Notify users when new matching jobs are found
        if (matches.length > 0) {
          const storedUser = localStorage.getItem('smart_resume_user');
          const currentUsername = storedUser ? JSON.parse(storedUser).username : 'user';
          notifyMatchingJobsFound({
            username: currentUsername,
            candidateName: currentResumeData.name,
            totalJobs: matches.length,
            topJobTitle: matches[0].job.title,
            topCompany: matches[0].job.company,
            topMatchPercentage: matches[0].matchPercentage
          }).catch(err => console.warn('ntfy push failed for matching jobs:', err));
        }
      } else {
        setJobMatches([]);
      }
    } catch (err: any) {
      if (!isAbortedRef.current) {
        setJobSearchError(`Failed to load live jobs: ${err.message || err}`);
        setJobMatches([]);
      }
    } finally {
      if (!isAbortedRef.current) {
        setIsJobsLoading(false);
      }
    }
  };

  const handleRefreshJobs = async (keyword?: string, location?: string) => {
    if (!resumeData) return;
    const resumeTextForMatching = `Name: ${resumeData.name}\nSkills: ${resumeData.skills.join(', ')}\nSummary: ${resumeData.summary}`;
    await performLiveJobSearchAndMatch(resumeData, resumeTextForMatching, keyword, location);
  };

  const handleSampleTry = async (templateId: string) => {
    if (userRole !== 'user') return;
    setIsLoading(true);
    isAbortedRef.current = false;
    await new Promise(r => setTimeout(r, 1500));
    if (isAbortedRef.current) return;

    const mockResume: ResumeData = {
      name: templateId === 'tech' ? 'Alex River' : templateId === 'exec' ? 'Sarah Jenkins' : 'Jordan Art',
      email: 'hello@example.com',
      phone: '555-0123',
      summary: templateId === 'tech' 
        ? 'Full-stack developer with 8 years of experience building scalable web apps with React and Node.js.'
        : 'Strategic Executive with 15+ years of experience leading cross-functional teams and driving multi-million dollar revenue growth.',
      skills: templateId === 'tech' 
        ? ['React', 'TypeScript', 'Next.js', 'AWS', 'Docker', 'Kubernetes', 'PostgreSQL', 'System Design']
        : ['Strategic Planning', 'P&L Management', 'Team Leadership', 'Stakeholder Management', 'Public Speaking'],
      education: [{ degree: 'B.S. Computer Science', institution: 'Tech University', year: '2016' }],
      experience: [
        {
          role: templateId === 'tech' ? 'Senior Software Engineer' : 'Chief Operating Officer',
          company: 'Nexus Innovations',
          duration: '2019 - Present',
          description: 'Leading the development of a real-time analytics platform serving 1M+ users daily.'
        }
      ]
    };

    const mockAnalysis: AnalysisResult = {
      atsScore: 92,
      formattingScore: 95,
      keywordMatchScore: 88,
      strengths: [
        'Strong use of action verbs throughout experience section.',
        'Perfect balance of white space and content density.',
        'High relevance of technical keywords for selected industry.'
      ],
      weaknesses: [
        'LinkedIn profile link is missing.',
        'Some bullet points lack quantifiable metrics.'
      ],
      suggestions: [
        'Add a link to your portfolio or GitHub profile.',
        'Include more specific ROI numbers in your recent experience.'
      ],
      missingKeywords: ['CI/CD', 'Cloud Architecture', 'Agile Methodology']
    };

    setResumeData(mockResume);
    setAnalysis(mockAnalysis);
    updateStats('resumesAnalyzed');

    // Requirement 1: Notify users when resume analysis is completed
    const storedUserSample = localStorage.getItem('smart_resume_user');
    const currentUsernameSample = storedUserSample ? JSON.parse(storedUserSample).username : 'user';
    notifyResumeAnalysisCompleted({
      username: currentUsernameSample,
      candidateName: mockResume.name,
      atsScore: mockAnalysis.atsScore,
      strengthsCount: mockAnalysis.strengths.length,
      suggestionsCount: mockAnalysis.suggestions.length
    }).catch(err => console.warn('ntfy push failed for sample analysis:', err));
    
    const resumeTextForMatching = `Name: ${mockResume.name}\nSkills: ${mockResume.skills.join(', ')}\nSummary: ${mockResume.summary}`;
    await performLiveJobSearchAndMatch(mockResume, resumeTextForMatching);

    if (!isAbortedRef.current) {
      setIsLoading(false);
      setCurrentView(AppView.DASHBOARD);
    }
  };

  const handleUpload = async (file: File) => {
    if (userRole !== 'user') return;
    setIsLoading(true);
    isAbortedRef.current = false;
    try {
      let result: { resumeData: ResumeData, analysis: AnalysisResult } | null = null;
      let resumeTextForMatching = "";

      if (file.type === "application/pdf") {
        const text = await extractTextFromPdf(file);
        if (isAbortedRef.current) return;
        resumeTextForMatching = text;
        result = await analyzeResumeContent(text);
      } else {
        const base64 = await fileToBase64(file);
        if (isAbortedRef.current) return;
        result = await analyzeResumeImage(base64, file.type);
      }
      
      if (isAbortedRef.current) return;
      if (!result) throw new Error("AI Analysis returned no results.");

      setResumeData(result.resumeData);
      setAnalysis(result.analysis);
      updateStats('resumesAnalyzed');

      // Requirement 1: Notify users when resume analysis is completed
      const storedUserUpload = localStorage.getItem('smart_resume_user');
      const currentUsernameUpload = storedUserUpload ? JSON.parse(storedUserUpload).username : 'user';
      notifyResumeAnalysisCompleted({
        username: currentUsernameUpload,
        candidateName: result.resumeData.name,
        atsScore: result.analysis.atsScore,
        strengthsCount: result.analysis.strengths.length,
        suggestionsCount: result.analysis.suggestions.length
      }).catch(err => console.warn('ntfy push failed for resume upload analysis:', err));
      
      if (!resumeTextForMatching) {
        resumeTextForMatching = `Name: ${result.resumeData.name}\nSummary: ${result.resumeData.summary}\nSkills: ${result.resumeData.skills.join(', ')}`;
      }
      
      await performLiveJobSearchAndMatch(result.resumeData, resumeTextForMatching);
      if (isAbortedRef.current) return;
      
      setCurrentView(AppView.DASHBOARD);
    } catch (error: any) {
      if (!isAbortedRef.current) alert(`⚠️ Analysis Error: ${error.message}`);
    } finally {
      if (!isAbortedRef.current) setIsLoading(false);
    }
  };

  const handleReset = () => {
    setResumeData(null);
    setAnalysis(null);
    setJobMatches([]);
    setLiveJobs([]);
    setJobSearchError('');
    setCurrentView(AppView.LANDING);
  };

  // Login State
  const [activeLoginTab, setActiveLoginTab] = useState<'user' | 'recruiter'>('user');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [userUsername, setUserUsername] = useState('user');
  const [userPassword, setUserPassword] = useState('user123');
  const [recruiterUsername, setRecruiterUsername] = useState('admin');
  const [recruiterPassword, setRecruiterPassword] = useState('admin123');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginInfo, setLoginInfo] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('smart_resume_token');
    localStorage.removeItem('smart_resume_user');
    setUserRole(null);
    setResumeData(null);
    setAnalysis(null);
    setJobMatches([]);
    setLiveJobs([]);
    setJobSearchError('');
    setLoginError('');
    setLoginInfo('');
    setIsRegisterMode(false);
    setCurrentView(AppView.LOGIN);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginInfo('');
    setLoginLoading(true);

    try {
      // 1. Candidate Registration Mode
      if (isRegisterMode) {
        if (!regName.trim()) {
          setLoginError('Please enter your full name');
          setLoginLoading(false);
          return;
        }
        if (!regUsername.trim()) {
          setLoginError('Please choose a username');
          setLoginLoading(false);
          return;
        }
        if (!regPassword) {
          setLoginError('Please enter a password');
          setLoginLoading(false);
          return;
        }

        const res = await register(regUsername.trim(), regPassword, regName.trim(), regEmail.trim());
        localStorage.setItem('smart_resume_token', res.token);
        localStorage.setItem('smart_resume_user', JSON.stringify({
          username: res.username,
          role: 'user',
          name: res.name || regName.trim()
        }));
        setLoginInfo('Registration successful! Directing to candidate portal...');
        setTimeout(() => {
          setUserRole('user');
          updateStats('totalUsers');
        }, 600);
        return;
      }

      // 2. User Login
      if (activeLoginTab === 'user') {
        const u = userUsername.trim();
        const p = userPassword;
        if (!u) {
          setLoginError('Please enter username');
          setLoginLoading(false);
          return;
        }
        if (!p) {
          setLoginError('Please enter password');
          setLoginLoading(false);
          return;
        }

        try {
          const res = await login(u, p);
          localStorage.setItem('smart_resume_token', res.token);
          localStorage.setItem('smart_resume_user', JSON.stringify({
            username: res.username,
            role: 'user',
            name: res.name || 'Candidate'
          }));
          setUserRole('user');
          updateStats('totalUsers');
        } catch (err: any) {
          if (u === 'user' && p === 'user123') {
            localStorage.setItem('smart_resume_token', `local-jwt-user-${Date.now()}`);
            localStorage.setItem('smart_resume_user', JSON.stringify({
              username: 'user',
              role: 'user',
              name: 'Demo Candidate'
            }));
            setUserRole('user');
            updateStats('totalUsers');
          } else {
            setLoginError(err.message || 'Invalid username or password (Demo: user / user123)');
          }
        }
        return;
      }

      // 3. Recruiter Login
      if (activeLoginTab === 'recruiter') {
        const u = recruiterUsername.trim();
        const p = recruiterPassword;
        if (!u) {
          setLoginError('Please enter recruiter username');
          setLoginLoading(false);
          return;
        }
        if (!p) {
          setLoginError('Please enter recruiter password');
          setLoginLoading(false);
          return;
        }

        try {
          const res = await login(u, p);
          if (res.role !== 'admin') {
            throw new Error('Access denied: Recruiter privileges required');
          }
          localStorage.setItem('smart_resume_token', res.token);
          localStorage.setItem('smart_resume_user', JSON.stringify({
            username: res.username,
            role: 'admin',
            name: res.name || 'Recruiter'
          }));
          setUserRole('admin');
        } catch (err: any) {
          if (u === 'admin' && p === 'admin123') {
            localStorage.setItem('smart_resume_token', `local-jwt-admin-${Date.now()}`);
            localStorage.setItem('smart_resume_user', JSON.stringify({
              username: 'admin',
              role: 'admin',
              name: 'Demo Recruiter'
            }));
            setUserRole('admin');
          } else {
            setLoginError(err.message || 'Invalid recruiter credentials (Demo: admin / admin123)');
          }
        }
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const renderLogin = () => (
    <div className="min-h-screen bg-white dark:bg-slate-950 flex flex-col items-center justify-center animate-fadeIn p-6 transition-colors duration-300">
      
      {/* Branding Header */}
      <div className="text-center mb-8">
        <div className="bg-indigo-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 text-white shadow-2xl shadow-indigo-200 dark:shadow-none rotate-3">
          <i className="fas fa-robot text-4xl"></i>
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white mb-3 tracking-tight">
          SmartResume<span className="text-indigo-600">AI</span>
        </h1>
        <p className="text-gray-500 dark:text-slate-400 max-w-md mx-auto text-base leading-relaxed">
          Sign in to access the AI-powered career management platform.
        </p>
      </div>

      {/* Centered Login Card */}
      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-gray-100 dark:border-slate-800 shadow-xl shadow-gray-100/50 dark:shadow-none p-8 md:p-10 transition-colors">
          
          {/* Two Separate Login Options Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-gray-50 dark:bg-slate-800 rounded-2xl p-1.5 mb-8 border border-gray-100 dark:border-slate-700/60">
            <button
              type="button"
              id="tab-user-login"
              onClick={() => {
                setActiveLoginTab('user');
                setIsRegisterMode(false);
                setLoginError('');
                setLoginInfo('');
              }}
              className={`py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                activeLoginTab === 'user' && !isRegisterMode
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-gray-100 dark:border-slate-700'
                  : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-user text-xs"></i>
              User Login
            </button>
            <button
              type="button"
              id="tab-recruiter-login"
              onClick={() => {
                setActiveLoginTab('recruiter');
                setIsRegisterMode(false);
                setLoginError('');
                setLoginInfo('');
              }}
              className={`py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                activeLoginTab === 'recruiter' && !isRegisterMode
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-gray-100 dark:border-slate-700'
                  : 'text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <i className="fas fa-user-tie text-xs"></i>
              Recruiter Login
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-5">
            {/* REGISTER MODE FORM */}
            {isRegisterMode ? (
              <>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                    Full Name
                  </label>
                  <div className="relative">
                    <i className="fas fa-user absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      id="register-name-input"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="John Doe"
                      className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                    Email (optional)
                  </label>
                  <div className="relative">
                    <i className="fas fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      id="register-email-input"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="john@example.com"
                      className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                    Username
                  </label>
                  <div className="relative">
                    <i className="fas fa-id-badge absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      id="register-username-input"
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="Choose username"
                      className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                    Password
                  </label>
                  <div className="relative">
                    <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      id="register-password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create password"
                      className="w-full p-3.5 pl-11 pr-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                    >
                      <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* LOGIN FORMS */
              <>
                {/* 1. USER LOGIN FORM */}
                {activeLoginTab === 'user' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                        Username
                      </label>
                      <div className="relative">
                        <i className="fas fa-id-badge absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                        <input
                          id="user-username-input"
                          type="text"
                          value={userUsername}
                          onChange={(e) => setUserUsername(e.target.value)}
                          placeholder="Enter username"
                          className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                        Password
                      </label>
                      <div className="relative">
                        <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                        <input
                          id="user-password-input"
                          type={showPassword ? 'text' : 'password'}
                          value={userPassword}
                          onChange={(e) => setUserPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full p-3.5 pl-11 pr-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                        >
                          <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                        </button>
                      </div>
                    </div>

                    {/* Auto-fill demo helper */}
                    <div className="flex items-center justify-between text-xs text-gray-400 dark:text-slate-500 pt-0.5">
                      <span>
                        Demo: <span className="font-mono font-medium text-gray-600 dark:text-slate-300">user / user123</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setUserUsername('user');
                          setUserPassword('user123');
                          setLoginError('');
                        }}
                        className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        <i className="fas fa-magic text-[10px]"></i> Fill Demo
                      </button>
                    </div>
                  </>
                )}

                {/* 2. RECRUITER LOGIN FORM */}
                {activeLoginTab === 'recruiter' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                        Username
                      </label>
                      <div className="relative">
                        <i className="fas fa-user-shield absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                        <input
                          id="recruiter-username-input"
                          type="text"
                          value={recruiterUsername}
                          onChange={(e) => setRecruiterUsername(e.target.value)}
                          placeholder="Enter username"
                          className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                        Password
                      </label>
                      <div className="relative">
                        <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                        <input
                          id="recruiter-password-input"
                          type={showPassword ? 'text' : 'password'}
                          value={recruiterPassword}
                          onChange={(e) => setRecruiterPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full p-3.5 pl-11 pr-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                        >
                          <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                        </button>
                      </div>
                    </div>

                    {/* Auto-fill demo helper */}
                    <div className="flex items-center justify-between text-xs text-gray-400 dark:text-slate-500 pt-0.5">
                      <span>
                        Demo: <span className="font-mono font-medium text-gray-600 dark:text-slate-300">admin / admin123</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRecruiterUsername('admin');
                          setRecruiterPassword('admin123');
                          setLoginError('');
                        }}
                        className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        <i className="fas fa-magic text-[10px]"></i> Fill Demo
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {/* Error Message */}
            {loginError && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold p-3.5 rounded-2xl flex items-start gap-2">
                <i className="fas fa-exclamation-circle mt-0.5"></i>
                <span>{loginError}</span>
              </div>
            )}

            {/* Success Info */}
            {loginInfo && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-900/30 text-green-600 dark:text-green-400 text-xs font-bold p-3.5 rounded-2xl flex items-start gap-2">
                <i className="fas fa-check-circle mt-0.5"></i>
                <span>{loginInfo}</span>
              </div>
            )}

            {/* Primary Sign In / Create Account Button */}
            <button
              id={isRegisterMode ? 'register-submit-btn' : activeLoginTab === 'user' ? 'user-signin-btn' : 'recruiter-signin-btn'}
              type="submit"
              disabled={loginLoading}
              className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold text-sm hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 dark:shadow-indigo-900/20 active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loginLoading ? (
                <>
                  <i className="fas fa-circle-notch animate-spin"></i>
                  <span>{isRegisterMode ? 'Creating Account...' : 'Signing In...'}</span>
                </>
              ) : (
                <>
                  <i className={`fas ${isRegisterMode ? 'fa-user-plus' : 'fa-sign-in-alt'}`}></i>
                  <span>{isRegisterMode ? 'Create Account' : 'Sign In'}</span>
                </>
              )}
            </button>
          </form>

          {/* Register / Back Link (Only for User Login) */}
          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-slate-800 text-center">
            {isRegisterMode ? (
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(false);
                    setLoginError('');
                    setLoginInfo('');
                  }}
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Sign In
                </button>
              </p>
            ) : activeLoginTab === 'user' ? (
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(true);
                    setLoginError('');
                    setLoginInfo('');
                  }}
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Register
                </button>
              </p>
            ) : (
              <p className="text-xs text-gray-400 dark:text-slate-500">
                Recruiter portal requires pre-authorized credentials
              </p>
            )}
          </div>

        </div>
      </div>

      {/* Dark mode toggle */}
      <button 
        onClick={toggleDarkMode}
        className="fixed bottom-6 right-6 p-4 rounded-full bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 shadow-xl text-gray-600 dark:text-indigo-400 hover:scale-110 transition-transform z-50"
      >
        <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-xl`}></i>
      </button>

      {userRole === 'user' && <AIChatBox />}
    </div>
  );

  const renderContent = () => {
    if (userRole === null) return renderLogin();

    if (userRole === 'admin') {
      return (
        <AdminPanel 
          jobs={jobs} 
          totalUsers={stats.totalUsers}
          resumesAnalyzed={stats.resumesAnalyzed}
          onAddJob={(j) => setJobs(prev => [...prev, j])} 
          onUpdateJob={(uj) => setJobs(prev => prev.map(j => j.id === uj.id ? uj : j))} 
          onDeleteJob={(id) => setJobs(prev => prev.filter(j => j.id !== id))} 
        />
      );
    }

    switch (currentView) {
      case AppView.LANDING:
        return (
          <div className="flex flex-col items-center justify-center py-12 md:py-20 space-y-24">
            <div className="text-center max-w-3xl space-y-6">
              <span className="px-4 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full text-sm font-bold tracking-wide uppercase border border-blue-100 dark:border-blue-800">
                Powered by Gemini 3 Flash
              </span>
              <h1 className="text-5xl md:text-7xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-tight">
                Get Your Dream Job with <span className="text-blue-600">AI Intelligence.</span>
              </h1>
              <p className="text-xl text-gray-500 dark:text-slate-400 leading-relaxed max-w-2xl mx-auto">
                Upload your resume to receive a real-time ATS audit, skill mapping, and instant job matching.
              </p>
            </div>
            
            <FileUploader onUpload={handleUpload} onStop={handleStopScanning} isLoading={isLoading} />
            <ResumeTemplates onSelectSample={handleSampleTry} />
          </div>
        );

      case AppView.DASHBOARD:
        return resumeData && analysis ? (
          <AnalysisDashboard resumeData={resumeData} analysis={analysis} onReset={handleReset} />
        ) : <div className="text-center py-20"><button onClick={() => setCurrentView(AppView.LANDING)} className="text-blue-600 underline">Start Analysis</button></div>;

      case AppView.APPLICATIONS:
        return (
          <CandidateApplications 
            currentUsername={(() => {
              try {
                const s = localStorage.getItem('smart_resume_user');
                return s ? JSON.parse(s).username : 'user';
              } catch {
                return 'user';
              }
            })()} 
            onNavigateToJobs={() => setCurrentView(AppView.JOBS)} 
          />
        );

      case AppView.JOBS:
        return (
          <JobMatcher 
            matches={jobMatches} 
            isLoading={isJobsLoading || isLoading} 
            onRefresh={handleRefreshJobs}
            onStop={handleStopScanning}
            lastUpdated={liveJobsLastUpdated}
            errorMessage={jobSearchError}
            searchQuery={activeJobSearchQuery}
            searchLocation={activeJobSearchLocation}
            resumeData={resumeData}
            analysis={analysis}
            currentUsername={(() => {
              try {
                const s = localStorage.getItem('smart_resume_user');
                return s ? JSON.parse(s).username : 'user';
              } catch {
                return 'user';
              }
            })()}
          />
        );
      
      case AppView.EXPO_INFO:
        return <ProjectInfo />;

      default:
        return <div className="text-center py-20 text-gray-400">View Not Available</div>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 transition-colors duration-300 selection:bg-indigo-100 dark:selection:bg-indigo-900 selection:text-indigo-900 dark:selection:text-indigo-100">
      {userRole ? (
        <Layout 
          activeView={currentView} 
          setView={setCurrentView} 
          userRole={userRole} 
          onLogout={handleLogout}
          isDarkMode={isDarkMode}
          toggleDarkMode={toggleDarkMode}
        >
          {renderContent()}
          {userRole === 'user' && <AIChatBox />}
        </Layout>
      ) : renderContent()}
    </div>
  );
};

export default App;
