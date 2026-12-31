
export type UserRole = 'user' | 'admin' | null;

export interface ResumeData {
  name: string;
  email: string;
  phone: string;
  skills: string[];
  education: {
    degree: string;
    institution: string;
    year: string;
  }[];
  experience: {
    role: string;
    company: string;
    duration: string;
    description: string;
  }[];
  summary: string;
}

export interface AnalysisResult {
  atsScore: number;
  formattingScore: number;
  keywordMatchScore: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  missingKeywords: string[];
}

export interface JobDescription {
  id: string;
  title: string;
  company: string;
  description: string;
  requirements: string[];
  location: string;
  salary?: string;
  source?: string;
  applyUrl?: string;
  postedDate?: string;
  scheduleType?: string;
  workType?: string;
  experienceLevel?: string;
  thumbnail?: string;
}

export interface JobMatch {
  job: JobDescription;
  matchPercentage: number;
  reasoning: string;
  matchingSkills?: string[];
  missingSkills?: string[];
}

export enum AppView {
  LOGIN = 'LOGIN',
  LANDING = 'LANDING',
  DASHBOARD = 'DASHBOARD',
  ANALYSIS = 'ANALYSIS',
  JOBS = 'JOBS',
  APPLICATIONS = 'APPLICATIONS',
  ADMIN = 'ADMIN',
  EXPO_INFO = 'EXPO_INFO',
  TEMPLATES = 'TEMPLATES'
}

export enum AdminTab {
  OVERVIEW = 'OVERVIEW',
  JOBS = 'JOBS',
  APPLICATIONS = 'APPLICATIONS',
  NOTIFICATIONS = 'NOTIFICATIONS',
  AI_CONTROL = 'AI_CONTROL',
  RECRUITERS = 'RECRUITERS',
  SECURITY = 'SECURITY',
  ROLES = 'ROLES'
}

export type ApplicationStatus = 
  | 'Submitted' 
  | 'Under Review' 
  | 'Shortlisted' 
  | 'Interview Scheduled' 
  | 'Offered' 
  | 'Rejected';

export interface InterviewDetails {
  date: string;
  time: string;
  format: 'Video Call' | 'In-Person' | 'Phone';
  round: string;
  meetingLinkOrLocation?: string;
  notes?: string;
  updatedAt: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  candidateUsername: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  matchScore: number;
  atsScore: number;
  matchingSkills?: string[];
  missingSkills?: string[];
  status: ApplicationStatus;
  appliedAt: string;
  notes?: string;
  interview?: InterviewDetails;
}

export interface NtfyNotificationItem {
  id: string;
  topic: string;
  title: string;
  message: string;
  tags?: string[];
  priority?: 'min' | 'low' | 'default' | 'high' | 'urgent' | number;
  timestamp: string;
  sentSuccessfully: boolean;
  event: 
    | 'RESUME_ANALYSIS_COMPLETED' 
    | 'MATCHING_JOBS_FOUND' 
    | 'APPLICATION_STATUS_CHANGED' 
    | 'INTERVIEW_UPDATED' 
    | 'RECRUITER_HIGH_MATCH_SUBMITTED'
    | 'TEST_NOTIFICATION';
  targetRole: 'user' | 'admin' | 'both';
  targetUsername?: string;
  targetCompany?: string;
  clickUrl?: string;
}

export interface NtfyConfig {
  serverUrl: string;
  userTopicPrefix: string;
  recruiterTopicPrefix: string;
  customCandidateTopic?: string;
  customRecruiterTopic?: string;
  enabled: boolean;
  minMatchScoreForRecruiterAlert: number;
}
