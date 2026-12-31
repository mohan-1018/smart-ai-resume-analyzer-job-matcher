import { NtfyNotificationItem, NtfyConfig, InterviewDetails } from '../types';

const STORAGE_KEY_NOTIFICATIONS = 'smart_resume_notifications';
const STORAGE_KEY_CONFIG = 'smart_resume_ntfy_config';

const DEFAULT_CONFIG: NtfyConfig = {
  serverUrl: 'https://ntfy.sh',
  userTopicPrefix: 'smartresume_candidate_',
  recruiterTopicPrefix: 'smartresume_recruiter_',
  enabled: true,
  minMatchScoreForRecruiterAlert: 75
};

export const sanitizeTopic = (input: string): string => {
  if (!input) return 'general';
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
};

export const getNtfyConfig = (): NtfyConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch (err) {
    console.warn('Failed to load ntfy config from localStorage:', err);
  }
  return DEFAULT_CONFIG;
};

export const saveNtfyConfig = (config: Partial<NtfyConfig>): NtfyConfig => {
  const current = getNtfyConfig();
  const updated = { ...current, ...config };
  localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(updated));
  return updated;
};

export const getCandidateTopic = (username?: string): string => {
  const config = getNtfyConfig();
  if (config.customCandidateTopic && config.customCandidateTopic.trim()) {
    return sanitizeTopic(config.customCandidateTopic);
  }
  const cleanUser = sanitizeTopic(username || 'user');
  return `${config.userTopicPrefix}${cleanUser}`;
};

export const getRecruiterTopicForCompany = (company: string, recruiterUsername?: string): string => {
  const config = getNtfyConfig();
  if (config.customRecruiterTopic && config.customRecruiterTopic.trim()) {
    return sanitizeTopic(config.customRecruiterTopic);
  }
  const cleanCompany = sanitizeTopic(company || recruiterUsername || 'admin');
  return `${config.recruiterTopicPrefix}${cleanCompany}`;
};

export const getNtfyTopicUrl = (topic: string): string => {
  const config = getNtfyConfig();
  return `${config.serverUrl.replace(/\/+$/, '')}/${encodeURIComponent(topic)}`;
};

export const getNotificationHistory = (): NtfyNotificationItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn('Failed to load notifications history:', err);
  }
  return [];
};

const saveNotificationItem = (item: NtfyNotificationItem) => {
  try {
    const history = getNotificationHistory();
    const updated = [item, ...history].slice(0, 50); // keep recent 50
    localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('smartresume:notification', { detail: item }));
  } catch (err) {
    console.warn('Failed to save notification item:', err);
  }
};

export const clearNotificationHistory = () => {
  localStorage.removeItem(STORAGE_KEY_NOTIFICATIONS);
  window.dispatchEvent(new CustomEvent('smartresume:notification', { detail: null }));
};

export interface SendNtfyOptions {
  topic: string;
  title: string;
  message: string;
  priority?: 'min' | 'low' | 'default' | 'high' | 'urgent' | number;
  tags?: string[];
  clickUrl?: string;
  event: NtfyNotificationItem['event'];
  targetRole: 'user' | 'admin' | 'both';
  targetUsername?: string;
  targetCompany?: string;
}

export const sendNtfyNotification = async (options: SendNtfyOptions): Promise<boolean> => {
  const config = getNtfyConfig();
  if (!config.enabled) {
    console.info('[ntfy.sh] Notifications globally disabled in settings');
    return false;
  }

  const cleanTopic = sanitizeTopic(options.topic);
  const targetUrl = `${config.serverUrl.replace(/\/+$/, '')}/${cleanTopic}`;

  const headers: Record<string, string> = {
    'Title': options.title,
    'Priority': String(options.priority || 'default')
  };

  if (options.tags && options.tags.length > 0) {
    headers['Tags'] = options.tags.join(',');
  }

  if (options.clickUrl) {
    headers['Click'] = options.clickUrl;
  }

  let sentSuccessfully = false;
  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: options.message
    });
    sentSuccessfully = res.ok;
    if (!res.ok) {
      console.warn(`[ntfy.sh] HTTP error: ${res.status} ${res.statusText}`);
    } else {
      console.info(`[ntfy.sh] Push notification sent to topic "${cleanTopic}": "${options.title}"`);
    }
  } catch (err: any) {
    console.warn('[ntfy.sh] Network error sending push notification:', err.message || err);
    sentSuccessfully = false;
  }

  const notificationRecord: NtfyNotificationItem = {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    topic: cleanTopic,
    title: options.title,
    message: options.message,
    tags: options.tags,
    priority: options.priority || 'default',
    timestamp: new Date().toISOString(),
    sentSuccessfully,
    event: options.event,
    targetRole: options.targetRole,
    targetUsername: options.targetUsername,
    targetCompany: options.targetCompany,
    clickUrl: options.clickUrl
  };

  saveNotificationItem(notificationRecord);
  return sentSuccessfully;
};

// ==========================================
// 1. Notify users when resume analysis is completed
// ==========================================
export const notifyResumeAnalysisCompleted = async (params: {
  username?: string;
  candidateName: string;
  atsScore: number;
  strengthsCount: number;
  suggestionsCount?: number;
}): Promise<boolean> => {
  const topic = getCandidateTopic(params.username);
  const title = 'Resume Analysis Completed';
  const message = `Resume analysis for ${params.candidateName || 'your profile'} is ready! ATS Score: ${params.atsScore}/100 with ${params.strengthsCount} key strengths and ${params.suggestionsCount || 0} suggestions identified.`;

  return sendNtfyNotification({
    topic,
    title,
    message,
    priority: 'default',
    tags: ['clipboard', 'white_check_mark', 'sparkles'],
    event: 'RESUME_ANALYSIS_COMPLETED',
    targetRole: 'user',
    targetUsername: params.username
  });
};

// ==========================================
// 2. Notify users when new matching jobs are found
// ==========================================
export const notifyMatchingJobsFound = async (params: {
  username?: string;
  candidateName?: string;
  totalJobs: number;
  topJobTitle?: string;
  topCompany?: string;
  topMatchPercentage?: number;
}): Promise<boolean> => {
  const topic = getCandidateTopic(params.username);
  const title = 'New Matching Jobs Found';
  const topInfo = params.topJobTitle 
    ? ` Top match: ${params.topJobTitle} at ${params.topCompany || 'Partner'} (${params.topMatchPercentage || 0}% match score).` 
    : '';
  const message = `We found ${params.totalJobs} relevant job opening(s) matching your profile!${topInfo} Check your Job Matches tab to explore and apply.`;

  return sendNtfyNotification({
    topic,
    title,
    message,
    priority: 'high',
    tags: ['briefcase', 'mag', 'tada'],
    event: 'MATCHING_JOBS_FOUND',
    targetRole: 'user',
    targetUsername: params.username
  });
};

// ==========================================
// 3. Notify users when their application status changes
// ==========================================
export const notifyApplicationStatusChanged = async (params: {
  candidateUsername: string;
  candidateName: string;
  jobTitle: string;
  company: string;
  oldStatus?: string;
  newStatus: string;
}): Promise<boolean> => {
  const topic = getCandidateTopic(params.candidateUsername);
  const title = `Application Status: ${params.jobTitle}`;
  const message = `Hello ${params.candidateName}, your application status for "${params.jobTitle}" at ${params.company} has been updated to "${params.newStatus}".`;

  return sendNtfyNotification({
    topic,
    title,
    message,
    priority: 'high',
    tags: ['inbox_tray', 'bell', 'round_pushpin'],
    event: 'APPLICATION_STATUS_CHANGED',
    targetRole: 'user',
    targetUsername: params.candidateUsername,
    targetCompany: params.company
  });
};

// ==========================================
// 4. Notify users about interview scheduling and updates
// ==========================================
export const notifyInterviewScheduled = async (params: {
  candidateUsername: string;
  candidateName: string;
  jobTitle: string;
  company: string;
  interview: InterviewDetails;
  isUpdate?: boolean;
}): Promise<boolean> => {
  const topic = getCandidateTopic(params.candidateUsername);
  const actionWord = params.isUpdate ? 'Interview Updated' : 'Interview Scheduled';
  const title = `${actionWord}: ${params.jobTitle}`;
  const linkText = params.interview.meetingLinkOrLocation ? ` Location/Link: ${params.interview.meetingLinkOrLocation}.` : '';
  const notesText = params.interview.notes ? ` Notes: "${params.interview.notes}".` : '';
  const message = `Hello ${params.candidateName}, your interview for "${params.jobTitle}" at ${params.company} is scheduled on ${params.interview.date} at ${params.interview.time} (${params.interview.format} - ${params.interview.round}).${linkText}${notesText}`;

  return sendNtfyNotification({
    topic,
    title,
    message,
    priority: 'urgent',
    tags: ['calendar', 'alarm_clock', 'star'],
    event: 'INTERVIEW_UPDATED',
    targetRole: 'user',
    targetUsername: params.candidateUsername,
    targetCompany: params.company
  });
};

// ==========================================
// 5. Notify company officials/recruiters when a high-quality or best-matching resume is submitted
// ==========================================
export const notifyRecruiterHighMatchCandidate = async (params: {
  company: string;
  jobTitle: string;
  candidateName: string;
  candidateEmail?: string;
  matchScore: number;
  atsScore: number;
  matchingSkills?: string[];
  recruiterUsername?: string;
}): Promise<boolean> => {
  // Company officials receive notifications only for resumes relevant to their own job postings
  const companyTopic = getRecruiterTopicForCompany(params.company, params.recruiterUsername);
  const title = `High-Match Candidate: ${params.jobTitle}`;
  const skillsSnippet = params.matchingSkills && params.matchingSkills.length > 0 
    ? ` Key matching skills: ${params.matchingSkills.slice(0, 4).join(', ')}.` 
    : '';
  const message = `Candidate ${params.candidateName} submitted a high-quality resume for your job vacancy "${params.jobTitle}" at ${params.company}! Resume Match Score: ${params.matchScore}% (ATS: ${params.atsScore}/100).${skillsSnippet} Please review the application in your recruiter console.`;

  return sendNtfyNotification({
    topic: companyTopic,
    title,
    message,
    priority: 'urgent',
    tags: ['star', 'trophy', 'bust_in_silhouette'],
    event: 'RECRUITER_HIGH_MATCH_SUBMITTED',
    targetRole: 'admin',
    targetCompany: params.company
  });
};

// ==========================================
// Test Notification Generator
// ==========================================
export const sendTestNtfyNotification = async (targetRole: 'user' | 'admin', identifier?: string): Promise<boolean> => {
  const topic = targetRole === 'admin' 
    ? getRecruiterTopicForCompany(identifier || 'TechFlow Solutions') 
    : getCandidateTopic(identifier || 'user');

  const title = `ntfy.sh Test Alert (${targetRole === 'admin' ? 'Recruiter' : 'Candidate'})`;
  const message = `This is a test push notification sent via ntfy.sh from SmartResumeAI. Push notifications are active and ready! Topic: ${topic}`;

  return sendNtfyNotification({
    topic,
    title,
    message,
    priority: 'high',
    tags: ['bell', 'white_check_mark', 'rocket'],
    event: 'TEST_NOTIFICATION',
    targetRole,
    targetUsername: targetRole === 'user' ? identifier : undefined,
    targetCompany: targetRole === 'admin' ? identifier : undefined
  });
};
