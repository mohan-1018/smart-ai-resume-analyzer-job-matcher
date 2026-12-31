import { JobApplication, ApplicationStatus, InterviewDetails, JobDescription, ResumeData, AnalysisResult } from '../types';
import { notifyRecruiterHighMatchCandidate, notifyApplicationStatusChanged, notifyInterviewScheduled, getNtfyConfig } from './ntfyService';

const STORAGE_KEY_APPLICATIONS = 'smart_resume_applications';

const INITIAL_DEMO_APPLICATIONS: JobApplication[] = [
  {
    id: 'app-demo-1',
    jobId: '1',
    jobTitle: 'Senior Frontend Engineer',
    company: 'TechFlow Solutions',
    candidateUsername: 'user',
    candidateName: 'Alex River',
    candidateEmail: 'alex.river@example.com',
    candidatePhone: '555-0123',
    matchScore: 92,
    atsScore: 94,
    matchingSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Testing (Jest/Cypress)'],
    missingSkills: ['5+ years experience'],
    status: 'Shortlisted',
    appliedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    notes: 'Strong candidate with extensive React and state management background.',
    interview: {
      date: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
      time: '14:30',
      format: 'Video Call',
      round: 'Technical Round 1',
      meetingLinkOrLocation: 'https://meet.google.com/abc-defg-hij',
      notes: 'Prepare coding exercise on modern React hooks and architecture.',
      updatedAt: new Date(Date.now() - 86400000).toISOString()
    }
  },
  {
    id: 'app-demo-2',
    jobId: '2',
    jobTitle: 'AI/ML Researcher',
    company: 'Neural Labs',
    candidateUsername: 'user',
    candidateName: 'Alex River',
    candidateEmail: 'alex.river@example.com',
    candidatePhone: '555-0123',
    matchScore: 78,
    atsScore: 88,
    matchingSkills: ['Python', 'NLP', 'Vector Databases'],
    missingSkills: ['PyTorch', 'PhD in CS or similar'],
    status: 'Under Review',
    appliedAt: new Date(Date.now() - 86400000).toISOString()
  }
];

export const getAllApplications = (): JobApplication[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_APPLICATIONS);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Failed to load applications from localStorage:', err);
  }
  // Initialize with initial demo applications so recruiter and candidate have data right away
  saveAllApplications(INITIAL_DEMO_APPLICATIONS);
  return INITIAL_DEMO_APPLICATIONS;
};

const saveAllApplications = (applications: JobApplication[]) => {
  try {
    localStorage.setItem(STORAGE_KEY_APPLICATIONS, JSON.stringify(applications));
    window.dispatchEvent(new CustomEvent('smartresume:applications_updated', { detail: applications }));
  } catch (err) {
    console.warn('Failed to save applications:', err);
  }
};

export const getApplicationsForCandidate = (username: string): JobApplication[] => {
  const all = getAllApplications();
  return all.filter(app => app.candidateUsername === username || !username);
};

export const getApplicationsForCompany = (company: string): JobApplication[] => {
  const all = getAllApplications();
  if (!company || company === 'all') return all;
  return all.filter(app => app.company.toLowerCase().trim() === company.toLowerCase().trim());
};

export const submitJobApplication = async (params: {
  job: JobDescription;
  candidateUsername: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  resumeData?: ResumeData | null;
  analysis?: AnalysisResult | null;
  matchScore: number;
  matchingSkills?: string[];
  missingSkills?: string[];
}): Promise<{ application: JobApplication; notifiedRecruiter: boolean }> => {
  const all = getAllApplications();

  // Check if candidate already applied
  const existing = all.find(a => a.jobId === params.job.id && a.candidateUsername === params.candidateUsername);
  if (existing) {
    return { application: existing, notifiedRecruiter: false };
  }

  const atsScore = params.analysis?.atsScore || 85;
  const matchScore = params.matchScore || 80;

  const newApp: JobApplication = {
    id: `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    jobId: params.job.id,
    jobTitle: params.job.title,
    company: params.job.company,
    candidateUsername: params.candidateUsername,
    candidateName: params.candidateName || 'Candidate',
    candidateEmail: params.candidateEmail || 'candidate@example.com',
    candidatePhone: params.candidatePhone || '',
    matchScore,
    atsScore,
    matchingSkills: params.matchingSkills || [],
    missingSkills: params.missingSkills || [],
    status: 'Submitted',
    appliedAt: new Date().toISOString()
  };

  const updatedList = [newApp, ...all];
  saveAllApplications(updatedList);

  // Requirement 5:
  // Notify company officials/recruiters when a high-quality or best-matching resume is submitted for their job vacancy.
  // Include candidate's name, relevant job title and resume match score so they can review the application.
  // Ensure company officials receive notifications only for resumes relevant to their own job postings.
  const config = getNtfyConfig();
  let notifiedRecruiter = false;

  const isHighQuality = matchScore >= config.minMatchScoreForRecruiterAlert || atsScore >= 85;
  if (isHighQuality) {
    try {
      await notifyRecruiterHighMatchCandidate({
        company: params.job.company,
        jobTitle: params.job.title,
        candidateName: newApp.candidateName,
        candidateEmail: newApp.candidateEmail,
        matchScore: newApp.matchScore,
        atsScore: newApp.atsScore,
        matchingSkills: newApp.matchingSkills
      });
      notifiedRecruiter = true;
    } catch (err) {
      console.warn('Failed to send recruiter ntfy push notification:', err);
    }
  }

  return { application: newApp, notifiedRecruiter };
};

export const updateApplicationStatus = async (
  applicationId: string, 
  newStatus: ApplicationStatus
): Promise<JobApplication | null> => {
  const all = getAllApplications();
  const index = all.findIndex(a => a.id === applicationId);
  if (index === -1) return null;

  const current = all[index];
  const oldStatus = current.status;
  if (oldStatus === newStatus) return current;

  const updated: JobApplication = {
    ...current,
    status: newStatus
  };

  all[index] = updated;
  saveAllApplications([...all]);

  // Requirement 3:
  // Notify users when their application status changes
  try {
    await notifyApplicationStatusChanged({
      candidateUsername: updated.candidateUsername,
      candidateName: updated.candidateName,
      jobTitle: updated.jobTitle,
      company: updated.company,
      oldStatus,
      newStatus
    });
  } catch (err) {
    console.warn('Failed to send application status ntfy notification:', err);
  }

  return updated;
};

export const scheduleOrUpdateInterview = async (
  applicationId: string, 
  interview: InterviewDetails
): Promise<JobApplication | null> => {
  const all = getAllApplications();
  const index = all.findIndex(a => a.id === applicationId);
  if (index === -1) return null;

  const current = all[index];
  const isUpdate = !!current.interview;

  const updated: JobApplication = {
    ...current,
    status: current.status === 'Submitted' || current.status === 'Under Review' ? 'Interview Scheduled' : current.status,
    interview
  };

  all[index] = updated;
  saveAllApplications([...all]);

  // Requirement 4:
  // Notify users about interview scheduling and updates
  try {
    await notifyInterviewScheduled({
      candidateUsername: updated.candidateUsername,
      candidateName: updated.candidateName,
      jobTitle: updated.jobTitle,
      company: updated.company,
      interview,
      isUpdate
    });
  } catch (err) {
    console.warn('Failed to send interview ntfy notification:', err);
  }

  return updated;
};
