import { ResumeData, AnalysisResult, JobMatch, JobDescription, LoginResponse, AdminStats, CandidateRecord, RecruiterCandidateMatch } from '../types';

/**
 * Java Backend API Service
 * Communicates with the Spring Boot backend (SmartResumeApplication.java)
 * running at http://localhost:8080/api
 */

// Use Vite's same-origin proxy in development so browser requests do not depend on a fixed port/CORS allowlist.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const getToken = (): string | null => {
  return localStorage.getItem('smart_resume_token');
};

const getAuthHeaders = (): Record<string, string> => {
  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
};

// ============ LOCAL FALLBACK AUTH ============
// Demo accounts that mirror the Java backend seeds, used when backend is offline.
const LOCAL_DEMO_USERS: { username: string; password: string; role: string; name: string }[] = [
  { username: 'user', password: 'user123', role: 'user', name: 'Demo Candidate' },
  { username: 'admin', password: 'admin123', role: 'admin', name: 'Demo Recruiter' }
];

const LOCAL_REGISTERED_USERS = new Map<string, { username: string; password: string; role: string; name: string }>();

const localAuthLogin = (username: string, password: string): LoginResponse | null => {
  const user = LOCAL_DEMO_USERS.find(u => u.username === username);
  if (user && user.password === password) {
    return {
      token: `local-jwt-${username}-${Date.now()}`,
      username: user.username,
      role: user.role,
      name: user.name,
      message: 'Local login successful'
    };
  }
  const registered = LOCAL_REGISTERED_USERS.get(username);
  if (registered && registered.password === password) {
    return {
      token: `local-jwt-${username}-${Date.now()}`,
      username: registered.username,
      role: registered.role,
      name: registered.name,
      message: 'Local login successful'
    };
  }
  return null;
};

// ============ AUTH ============

export const login = async (username: string, password: string): Promise<LoginResponse> => {
  try {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Login failed');
    return data as LoginResponse;
  } catch (error: any) {
    console.warn('Java backend login failed, using local fallback:', error.message);
    const localResult = localAuthLogin(username, password);
    if (localResult) return localResult;
    throw new Error('Invalid username or password');
  }
};

export const register = async (username: string, password: string, name: string, email: string): Promise<LoginResponse> => {
  try {
    const response = await fetch(`${BASE_URL}/auth/register?name=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Registration failed');
    return data as LoginResponse;
  } catch (error: any) {
    console.warn('Java backend registration failed, using local fallback:', error.message);
    if (LOCAL_DEMO_USERS.some(u => u.username === username) || LOCAL_REGISTERED_USERS.has(username)) {
      throw new Error('Username already exists');
    }
    const newUser = { username, password, role: 'user' as const, name: name || username };
    LOCAL_REGISTERED_USERS.set(username, newUser);
    return {
      token: `local-jwt-${username}-${Date.now()}`,
      username,
      role: 'user',
      name: name || username,
      message: 'Local registration successful'
    };
  }
};

// ============ RESUME ANALYSIS ============

export const analyzeResumeText = async (text: string): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  try {
    const response = await fetch(`${BASE_URL}/resume/analyze`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Analysis failed');
    return data as { resumeData: ResumeData, analysis: AnalysisResult };
  } catch (error: any) {
    console.warn('Java backend analysis failed:', error.message);
    throw error;
  }
};

export const analyzeResumePdf = async (file: File): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  try {
    const formData = new FormData();
    formData.append('file', file);

    console.info('[Resume analysis] POST /api/resume/analyze/document', { filename: file.name });
    const response = await fetch(`${BASE_URL}/resume/analyze/document`, {
      method: 'POST',
      headers: getToken() ? { 'Authorization': `Bearer ${getToken()}` } : {},
      body: formData
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'PDF analysis failed');
    return normalizeAnalysisResponse(data);
  } catch (error: any) {
    console.warn('Java backend PDF analysis failed:', error.message);
    throw error;
  }
};

const normalizeAnalysisResponse = (data: any): { resumeData: ResumeData, analysis: AnalysisResult } => {
  const resumeData = data?.resumeData || {};
  const analysis = data?.analysis || {};
  const score = Number(analysis.atsScore);
  return {
    resumeData: {
      name: typeof resumeData.name === 'string' ? resumeData.name : '',
      email: typeof resumeData.email === 'string' ? resumeData.email : '',
      phone: typeof resumeData.phone === 'string' ? resumeData.phone : '',
      skills: Array.isArray(resumeData.skills) ? resumeData.skills.filter((item: unknown): item is string => typeof item === 'string') : [],
      education: Array.isArray(resumeData.education) ? resumeData.education : [],
      experience: Array.isArray(resumeData.experience) ? resumeData.experience : [],
      summary: typeof resumeData.summary === 'string' ? resumeData.summary : ''
    },
    analysis: {
      atsScore: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0,
      formattingScore: Number.isFinite(Number(analysis.formattingScore)) ? Number(analysis.formattingScore) : 0,
      keywordMatchScore: Number.isFinite(Number(analysis.keywordMatchScore)) ? Number(analysis.keywordMatchScore) : 0,
      strengths: Array.isArray(analysis.strengths) ? analysis.strengths : [],
      weaknesses: Array.isArray(analysis.weaknesses) ? analysis.weaknesses : [],
      suggestions: Array.isArray(analysis.suggestions) ? analysis.suggestions : [],
      missingKeywords: Array.isArray(analysis.missingKeywords) ? analysis.missingKeywords : []
      , contactScore: Number(analysis.contactScore) || 0
      , sectionScore: Number(analysis.sectionScore) || 0
      , skillsScore: Number(analysis.skillsScore) || 0
      , keywordsScore: Number(analysis.keywordsScore) || 0
      , experienceScore: Number(analysis.experienceScore) || 0
      , readabilityScore: Number(analysis.readabilityScore) || 0
      , contentQualityScore: Number(analysis.contentQualityScore) || 0
      , jobAlignmentScore: Number(analysis.jobAlignmentScore) || 0
      , keywordsFound: Array.isArray(analysis.keywordsFound) ? analysis.keywordsFound : []
      , improvements: Array.isArray(analysis.improvements) ? analysis.improvements : []
      , priorityActions: Array.isArray(analysis.priorityActions) ? analysis.priorityActions : []
      , jobMatch: analysis.jobMatch ?? null
    }
  };
};

export const analyzeResumeImageViaJava = async (file: File): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  const formData = new FormData();
  formData.append('file', file);
  console.info('[Resume analysis] POST /api/resume/analyze/image', { filename: file.name });
  const response = await fetch(`${BASE_URL}/resume/analyze/image`, {
    method: 'POST',
    headers: getToken() ? { 'Authorization': `Bearer ${getToken()}` } : {},
    body: formData
  });
  const responseText = await response.text();
  let data: { error?: string } = {};
  try {
    data = JSON.parse(responseText);
  } catch {
    data = { error: responseText || 'Image analysis failed' };
  }
  if (!response.ok) throw new Error(data.error || 'Image analysis failed');
  return data as { resumeData: ResumeData, analysis: AnalysisResult };
};

export const analyzeResumeWithAI = async (text: string): Promise<{ resumeData: ResumeData, analysis: AnalysisResult }> => {
  try {
    const response = await fetch(`${BASE_URL}/resume/analyze/ai`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'AI analysis failed');
    return data as { resumeData: ResumeData, analysis: AnalysisResult };
  } catch (error: any) {
    console.warn('Java backend AI analysis failed:', error.message);
    throw error;
  }
};

// ============ JOB MATCHING ============

export const matchJobsViaJava = async (resumeText: string): Promise<JobMatch[]> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs/match`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ resumeText })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Job matching failed');
    return data as JobMatch[];
  } catch (error: any) {
    console.warn('Java backend job matching failed:', error.message);
    throw error;
  }
};

export const getJobsFromJava = async (): Promise<JobDescription[]> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch jobs');
    return data as JobDescription[];
  } catch (error: any) {
    console.warn('Java backend fetch jobs failed:', error.message);
    throw error;
  }
};

export const addJobViaJava = async (job: JobDescription): Promise<JobDescription> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(job)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to add job');
    return data as JobDescription;
  } catch (error: any) {
    console.warn('Java backend add job failed:', error.message);
    throw error;
  }
};

export const updateJobViaJava = async (job: JobDescription): Promise<JobDescription> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs/${job.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(job)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to update job');
    return data as JobDescription;
  } catch (error: any) {
    console.warn('Java backend update job failed:', error.message);
    throw error;
  }
};

export const deleteJobViaJava = async (id: string): Promise<void> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to delete job');
    }
  } catch (error: any) {
    console.warn('Java backend delete job failed:', error.message);
    throw error;
  }
};

/**
 * Match resume against REAL live jobs fetched by the Java backend
 * from public job APIs (no preloaded/fake jobs).
 */
export const matchRealJobsViaJava = async (resumeText: string): Promise<JobMatch[]> => {
  try {
    const response = await fetch(`${BASE_URL}/jobs/match/real`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ resumeText })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Real job matching failed');
    return data as JobMatch[];
  } catch (error: any) {
    console.warn('Java backend real job matching failed:', error.message);
    throw error;
  }
};

/**
 * Fetch REAL admin analytics from the Java backend
 * (no fake/hardcoded numbers).
 */
export const getAdminStats = async (): Promise<AdminStats> => {
  try {
    const response = await fetch(`${BASE_URL}/admin/stats`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch admin stats');
    return data as AdminStats;
  } catch (error: any) {
    console.warn('Java backend admin stats failed:', error.message);
    throw error;
  }
};

export const getCandidatesFromJava = async (): Promise<CandidateRecord[]> => {
  try {
    const response = await fetch(`${BASE_URL}/candidates`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch candidates');
    return data as CandidateRecord[];
  } catch (error: any) {
    console.warn('Java backend fetch candidates failed:', error.message);
    return [];
  }
};

export const getCandidateDetailsFromJava = async (id: string): Promise<CandidateRecord | null> => {
  try {
    const response = await fetch(`${BASE_URL}/candidates/${id}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch candidate details');
    return data as CandidateRecord;
  } catch (error: any) {
    console.warn('Java backend fetch candidate details failed:', error.message);
    return null;
  }
};

export const matchCandidatesViaJava = async (jobDescription: string): Promise<RecruiterCandidateMatch[]> => {
  try {
    const response = await fetch(`${BASE_URL}/candidates/match`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ jobDescription })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Recruiter candidate matching failed');
    return data as RecruiterCandidateMatch[];
  } catch (error: any) {
    console.warn('Java backend candidate matching failed:', error.message);
    return [];
  }
};

// ============ HEALTH CHECK ============

export const checkJavaBackendHealth = async (): Promise<boolean> => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`${BASE_URL}/resume/health`, { signal: controller.signal });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
};

