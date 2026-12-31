import React, { useState, useEffect } from 'react';
import { AppView, UserRole } from '../types';
import NotificationModal from './NotificationModal';
import { getNotificationHistory } from '../services/ntfyService';

interface LayoutProps {
  children: React.ReactNode;
  activeView: AppView;
  setView: (view: AppView) => void;
  userRole: UserRole;
  onLogout: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeView, setView, userRole, onLogout, isDarkMode, toggleDarkMode }) => {
  const isAdmin = userRole === 'admin';
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  // Retrieve current user info
  const currentUser = (() => {
    try {
      const saved = localStorage.getItem('smart_resume_user');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return { username: isAdmin ? 'admin' : 'user', name: isAdmin ? 'Demo Recruiter' : 'Demo Candidate' };
  })();

  useEffect(() => {
    const updateCount = () => {
      const history = getNotificationHistory();
      setNotifCount(history.length);
    };
    updateCount();
    window.addEventListener('smartresume:notification', updateCount);
    return () => window.removeEventListener('smartresume:notification', updateCount);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-slate-950 transition-colors duration-300">
      <nav className="bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div 
              className="flex items-center space-x-2 cursor-pointer" 
              onClick={() => isAdmin ? setView(AppView.ADMIN) : setView(AppView.LANDING)}
            >
              <div className={`${isAdmin ? 'bg-indigo-600' : 'bg-blue-600'} p-2 rounded-lg text-white shadow-md`}>
                <i className={`fas ${isAdmin ? 'fa-user-shield' : 'fa-file-invoice'} text-xl`}></i>
              </div>
              <span className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                SmartResume<span className={isAdmin ? 'text-indigo-600 dark:text-indigo-400' : 'text-blue-600 dark:text-blue-400'}>{isAdmin ? 'Admin' : 'AI'}</span>
              </span>
            </div>
            
            <div className="hidden md:flex items-center space-x-6">
              {!isAdmin ? (
                <>
                  <button 
                    onClick={() => setView(AppView.DASHBOARD)} 
                    className={`text-sm font-medium transition-colors ${activeView === AppView.DASHBOARD ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-600 dark:text-slate-400 hover:text-blue-600'}`}
                  >
                    Dashboard
                  </button>
                  <button 
                    onClick={() => setView(AppView.JOBS)} 
                    className={`text-sm font-medium transition-colors ${activeView === AppView.JOBS ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-600 dark:text-slate-400 hover:text-blue-600'}`}
                  >
                    Job Matches
                  </button>
                  <button 
                    onClick={() => setView(AppView.APPLICATIONS)} 
                    className={`text-sm font-medium transition-colors flex items-center gap-1.5 ${activeView === AppView.APPLICATIONS ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-600 dark:text-slate-400 hover:text-blue-600'}`}
                  >
                    <i className="fas fa-file-signature text-xs"></i>
                    My Applications
                  </button>
                  <button 
                    onClick={() => setView(AppView.EXPO_INFO)} 
                    className={`text-sm font-medium transition-colors ${activeView === AppView.EXPO_INFO ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-600 dark:text-slate-400 hover:text-blue-600'}`}
                  >
                    Project Info
                  </button>
                </>
              ) : (
                <button 
                  onClick={() => setView(AppView.ADMIN)} 
                  className={`text-sm font-bold transition-colors ${activeView === AppView.ADMIN ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-600 dark:text-slate-400 hover:text-indigo-600'}`}
                >
                  <i className="fas fa-tasks mr-2"></i>
                  Recruiter Console
                </button>
              )}
            </div>

            <div className="flex items-center space-x-2">
              {/* ntfy.sh Notification Bell */}
              <button
                id="btn-ntfy-bell"
                onClick={() => setIsNotifOpen(true)}
                className="relative p-2 rounded-xl text-gray-500 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all mr-1"
                title="ntfy.sh Notifications"
              >
                <i className="fas fa-bell text-lg"></i>
                {notifCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-indigo-600 text-white text-[9px] font-black rounded-full flex items-center justify-center animate-pulse">
                    {notifCount > 9 ? '9+' : notifCount}
                  </span>
                )}
              </button>

              <button 
                onClick={toggleDarkMode}
                className="p-2 rounded-xl text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-all mr-2"
                title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
              >
                <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-lg`}></i>
              </button>

              <div className="hidden sm:flex flex-col items-end mr-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-slate-500">Portal</span>
                <span className={`text-xs font-bold capitalize ${isAdmin ? 'text-indigo-600 dark:text-indigo-400' : 'text-blue-600 dark:text-blue-400'}`}>{userRole}</span>
              </div>
              
              <button 
                onClick={onLogout}
                className="flex items-center space-x-2 bg-gray-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-gray-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 transition-all font-bold text-xs"
                title="Logout"
              >
                <i className="fas fa-sign-out-alt"></i>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      <footer className="bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center text-gray-400 dark:text-slate-500 text-xs gap-4">
          <p>© 2026 Smart-AI Resume Analyzer. Logged in to {isAdmin ? 'Recruiter' : 'Candidate'} Workspace.</p>
          <div className="flex space-x-4">
            <span className="flex items-center"><i className="fas fa-circle text-[6px] text-green-500 mr-2"></i> System Online</span>
            <span className="flex items-center capitalize"><i className="fas fa-user-circle mr-2"></i> {userRole} Mode</span>
            <button 
              onClick={() => setIsNotifOpen(true)}
              className="flex items-center hover:text-indigo-500 transition-colors"
            >
              <i className="fas fa-broadcast-tower mr-1.5 text-indigo-500"></i> ntfy.sh Push Active
            </button>
          </div>
        </div>
      </footer>

      {/* Push Notification Drawer / Modal */}
      <NotificationModal 
        isOpen={isNotifOpen} 
        onClose={() => setIsNotifOpen(false)} 
        userRole={userRole}
        currentUsername={currentUser.username}
        selectedCompany={isAdmin ? 'TechFlow Solutions' : undefined}
      />
    </div>
  );
};

export default Layout;
