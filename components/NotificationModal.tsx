import React, { useState, useEffect } from 'react';
import { NtfyNotificationItem, UserRole } from '../types';
import { 
  getNotificationHistory, 
  clearNotificationHistory, 
  getCandidateTopic, 
  getRecruiterTopicForCompany, 
  getNtfyTopicUrl, 
  sendTestNtfyNotification,
  getNtfyConfig,
  saveNtfyConfig
} from '../services/ntfyService';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole: UserRole;
  currentUsername?: string;
  selectedCompany?: string;
}

const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  userRole,
  currentUsername = 'user',
  selectedCompany = 'TechFlow Solutions'
}) => {
  const [notifications, setNotifications] = useState<NtfyNotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState<'feed' | 'settings'>('feed');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testSuccessMessage, setTestSuccessMessage] = useState('');
  const [copiedTopic, setCopiedTopic] = useState(false);

  // Settings
  const [config, setConfig] = useState(getNtfyConfig());
  const [customTopic, setCustomTopic] = useState('');

  const activeTopic = userRole === 'admin' 
    ? getRecruiterTopicForCompany(selectedCompany, currentUsername) 
    : getCandidateTopic(currentUsername);

  const topicUrl = getNtfyTopicUrl(activeTopic);

  const reloadNotifications = () => {
    setNotifications(getNotificationHistory());
  };

  useEffect(() => {
    if (isOpen) {
      reloadNotifications();
      const currentConfig = getNtfyConfig();
      setConfig(currentConfig);
      setCustomTopic(userRole === 'admin' ? (currentConfig.customRecruiterTopic || '') : (currentConfig.customCandidateTopic || ''));
    }
  }, [isOpen, userRole]);

  useEffect(() => {
    const handleNotification = () => {
      reloadNotifications();
    };
    window.addEventListener('smartresume:notification', handleNotification);
    return () => window.removeEventListener('smartresume:notification', handleNotification);
  }, []);

  if (!isOpen) return null;

  const handleCopyTopic = () => {
    navigator.clipboard.writeText(activeTopic);
    setCopiedTopic(true);
    setTimeout(() => setCopiedTopic(false), 2000);
  };

  const handleSendTest = async () => {
    setIsSendingTest(true);
    setTestSuccessMessage('');
    try {
      const ok = await sendTestNtfyNotification(userRole === 'admin' ? 'admin' : 'user', userRole === 'admin' ? selectedCompany : currentUsername);
      if (ok) {
        setTestSuccessMessage(`Test notification sent to "${activeTopic}"! Check ntfy.sh or your subscribed device.`);
      } else {
        setTestSuccessMessage('Notification logged in-app (check internet connection for public ntfy.sh server).');
      }
      reloadNotifications();
    } catch (err: any) {
      setTestSuccessMessage(`Error: ${err.message}`);
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveNtfyConfig({
      customCandidateTopic: userRole === 'user' ? customTopic.trim() : config.customCandidateTopic,
      customRecruiterTopic: userRole === 'admin' ? customTopic.trim() : config.customRecruiterTopic,
      minMatchScoreForRecruiterAlert: config.minMatchScoreForRecruiterAlert
    });
    setConfig(updated);
    setTestSuccessMessage('Notification topic preferences saved!');
    setTimeout(() => setTestSuccessMessage(''), 3000);
  };

  const getEventBadge = (event: NtfyNotificationItem['event']) => {
    switch (event) {
      case 'RESUME_ANALYSIS_COMPLETED':
        return { label: 'Resume Analysis', color: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800' };
      case 'MATCHING_JOBS_FOUND':
        return { label: 'Job Matches', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
      case 'APPLICATION_STATUS_CHANGED':
        return { label: 'Application Status', color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800' };
      case 'INTERVIEW_UPDATED':
        return { label: 'Interview', color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800' };
      case 'RECRUITER_HIGH_MATCH_SUBMITTED':
        return { label: 'High-Match Candidate', color: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200 dark:border-rose-800' };
      default:
        return { label: 'System Alert', color: 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-slate-300 border-gray-200 dark:border-slate-700' };
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-gray-100 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-6 md:p-8 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <i className="fas fa-bell text-xl"></i>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-black text-gray-900 dark:text-white">
                  ntfy.sh Push Notifications
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  Live
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                {userRole === 'admin' 
                  ? `Recruiter Channel: Job vacancies at ${selectedCompany}` 
                  : `Candidate Channel: Profile alerts for @${currentUsername}`}
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-white flex items-center justify-center transition-colors"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Quick Topic Subscription Banner */}
        <div className="bg-gradient-to-r from-indigo-50/80 via-purple-50/60 to-pink-50/40 dark:from-slate-800/80 dark:via-indigo-950/40 dark:to-slate-800/80 px-6 py-4 border-b border-indigo-100/50 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              Active ntfy.sh Topic
            </span>
            <div className="flex items-center gap-2">
              <code className="text-xs font-mono font-bold text-gray-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-indigo-200/50 dark:border-slate-700 shadow-sm">
                {activeTopic}
              </code>
              <button 
                onClick={handleCopyTopic}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold"
                title="Copy topic name"
              >
                <i className={`fas ${copiedTopic ? 'fa-check text-green-500' : 'fa-copy'}`}></i>
                {copiedTopic ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <a 
              href={topicUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center justify-center gap-1.5"
            >
              <span>Subscribe on ntfy.sh</span>
              <i className="fas fa-external-link-alt text-[10px] opacity-80"></i>
            </a>

            <button
              onClick={handleSendTest}
              disabled={isSendingTest}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:border-indigo-400 text-gray-700 dark:text-slate-200 font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <i className={`fas ${isSendingTest ? 'fa-circle-notch animate-spin' : 'fa-paper-plane'} text-indigo-500`}></i>
              <span>{isSendingTest ? 'Sending...' : 'Test Ping'}</span>
            </button>
          </div>
        </div>

        {/* Success or info alert */}
        {testSuccessMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800/60 text-green-700 dark:text-green-300 text-xs font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <i className="fas fa-check-circle"></i>
              {testSuccessMessage}
            </span>
            <button onClick={() => setTestSuccessMessage('')} className="text-green-600 hover:text-green-800">
              <i className="fas fa-times"></i>
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-100 dark:border-slate-800 px-6 pt-3 gap-4">
          <button
            onClick={() => setActiveTab('feed')}
            className={`pb-3 text-xs font-bold transition-all relative ${
              activeTab === 'feed'
                ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-slate-300'
            }`}
          >
            Notification Log ({notifications.length})
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-3 text-xs font-bold transition-all relative ${
              activeTab === 'settings'
                ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-slate-300'
            }`}
          >
            Topic Settings & Guide
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'feed' ? (
            notifications.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-slate-800 text-indigo-500 mx-auto flex items-center justify-center text-2xl">
                  <i className="fas fa-bell-slash"></i>
                </div>
                <h4 className="font-bold text-gray-800 dark:text-slate-200 text-sm">No Notifications Yet</h4>
                <p className="text-xs text-gray-400 dark:text-slate-500 max-w-sm mx-auto">
                  Notifications will automatically trigger when you analyze resumes, match jobs, change application statuses, or schedule interviews.
                </p>
                <button
                  onClick={handleSendTest}
                  className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold hover:bg-indigo-100 transition"
                >
                  Send a Test Notification
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-2">
                  <span className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider">Recent Events</span>
                  <button 
                    onClick={clearNotificationHistory}
                    className="text-[11px] text-red-500 hover:underline font-semibold"
                  >
                    Clear History
                  </button>
                </div>

                {notifications.map((item) => {
                  const badge = getEventBadge(item.event);
                  const timeFormatted = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  const dateFormatted = new Date(item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });

                  return (
                    <div 
                      key={item.id}
                      className="p-4 rounded-2xl bg-gray-50/60 dark:bg-slate-800/40 border border-gray-100 dark:border-slate-800 space-y-2 hover:border-indigo-200 dark:hover:border-slate-700 transition"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${badge.color}`}>
                            {badge.label}
                          </span>
                          <span className="text-xs font-bold text-gray-900 dark:text-white">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-400 dark:text-slate-500 font-medium">
                          {dateFormatted} at {timeFormatted}
                        </span>
                      </div>

                      <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-gray-400 dark:text-slate-500 pt-1 border-t border-gray-100 dark:border-slate-800/50">
                        <span className="flex items-center gap-1 font-mono">
                          <i className="fas fa-hashtag text-[8px] opacity-70"></i>
                          {item.topic}
                        </span>
                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <i className="fas fa-check-circle text-[9px]"></i>
                          Sent to ntfy.sh
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Settings & Guide */
            <div className="space-y-6 text-xs text-gray-600 dark:text-slate-300">
              
              <div className="bg-indigo-50/60 dark:bg-slate-800/50 p-4 rounded-2xl border border-indigo-100 dark:border-slate-700 space-y-2">
                <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <i className="fas fa-mobile-screen text-indigo-600"></i>
                  How to Receive Push Notifications on Phone or PC:
                </h4>
                <ol className="list-decimal list-inside space-y-1.5 text-gray-600 dark:text-slate-400 pl-1">
                  <li>Install the free <strong>ntfy app</strong> on Android (Google Play/F-Droid) or iOS (App Store), or open the web app.</li>
                  <li>In the app, tap <strong>"+"</strong> or <strong>"Subscribe to topic"</strong>.</li>
                  <li>Enter topic: <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded font-mono font-bold text-indigo-600 dark:text-indigo-400">{activeTopic}</code></li>
                  <li>You will instantly receive real-time push notifications on all events!</li>
                </ol>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                    Custom Topic Override (Optional)
                  </label>
                  <input
                    type="text"
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    placeholder={`e.g. my_custom_${userRole === 'admin' ? 'recruiter' : 'resume'}_alerts`}
                    className="w-full p-3 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 dark:text-white outline-none focus:border-indigo-500 text-xs font-mono"
                  />
                  <p className="text-[10px] text-gray-400">
                    Leave blank to use automatic deterministic topics based on {userRole === 'admin' ? 'company job postings' : 'candidate username'}.
                  </p>
                </div>

                {userRole === 'admin' && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">
                      Min Match Score for Recruiter Push Alert: {config.minMatchScoreForRecruiterAlert}%
                    </label>
                    <input
                      type="range"
                      min="50"
                      max="95"
                      value={config.minMatchScoreForRecruiterAlert}
                      onChange={(e) => setConfig({ ...config, minMatchScoreForRecruiterAlert: Number(e.target.value) })}
                      className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <p className="text-[10px] text-gray-400">
                      Company officials receive notifications when a candidate application scores at or above this threshold.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition shadow-md shadow-indigo-500/20"
                >
                  Save Settings
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-gray-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <i className="fas fa-shield-halved text-indigo-500"></i>
            Company-isolated routing enabled
          </span>
          <button 
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-white font-bold text-xs transition"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

export default NotificationModal;
