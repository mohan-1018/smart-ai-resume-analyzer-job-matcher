import React, { useState } from 'react';
import { login, register, checkJavaBackendHealth } from '../services/javaBackendService';
import { LoginResponse } from '../types';

interface LoginProps {
  onLogin: (user: { username: string; role: string; name: string; token: string }) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin, isDarkMode, toggleDarkMode }) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  // Check Java backend health on mount
  React.useEffect(() => {
    checkJavaBackendHealth().then(online => {
      setBackendStatus(online ? 'online' : 'offline');
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsLoading(true);

    try {
      let response: LoginResponse;
      if (isRegisterMode) {
        if (!name.trim()) {
          setError('Please enter your full name');
          setIsLoading(false);
          return;
        }
        response = await register(username.trim(), password, name.trim(), email.trim());
        setInfo(response.message || 'Registration successful! Logging you in...');
      } else {
        response = await login(username.trim(), password);
        setInfo(response.message || 'Login successful!');
      }

      // Store token for authenticated API calls
      localStorage.setItem('smart_resume_token', response.token);
      localStorage.setItem('smart_resume_user', JSON.stringify({
        username: response.username,
        role: response.role,
        name: response.name
      }));

      // Trigger login after brief delay so user sees success message
      setTimeout(() => {
        onLogin({
          username: response.username,
          role: response.role,
          name: response.name,
          token: response.token
        });
      }, 800);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoCredentials = (role: 'user' | 'admin') => {
    setError('');
    setInfo('');
    setIsRegisterMode(false);
    if (role === 'user') {
      setUsername('user');
      setPassword('user123');
    } else {
      setUsername('admin');
      setPassword('admin123');
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 flex flex-col items-center justify-center animate-fadeIn p-6 transition-colors duration-300">
      <div className="text-center mb-10">
        <div className="bg-indigo-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-8 text-white shadow-2xl shadow-indigo-200 rotate-3">
          <i className="fas fa-robot text-4xl"></i>
        </div>
        <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white mb-3 tracking-tight">
          SmartResume<span className="text-indigo-600">AI</span>
        </h1>
        <p className="text-gray-500 dark:text-slate-400 max-w-md mx-auto text-base leading-relaxed">
          Sign in to access the AI-powered career management platform.
        </p>

        {/* Java Backend Status Badge */}
        <div className="mt-4 inline-flex items-center px-3 py-1.5 rounded-full border text-xs font-bold gap-2
          ${backendStatus === 'online' ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-900/30 text-green-600 dark:text-green-400'
          : backendStatus === 'offline' ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-900/30 text-amber-600 dark:text-amber-400'
          : 'bg-gray-50 dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400'}">
          <span className={`w-1.5 h-1.5 rounded-full ${backendStatus === 'online' ? 'bg-green-500 animate-pulse' : backendStatus === 'offline' ? 'bg-amber-500' : 'bg-gray-400'}`}></span>
          {backendStatus === 'checking' ? 'Checking Java Backend...' : backendStatus === 'online' ? 'Java Backend Online' : 'Java Backend Offline (Local Mode)'}
        </div>
      </div>

      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-gray-100 dark:border-slate-800 shadow-xl p-8 md:p-10 transition-colors">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 gap-2 bg-gray-50 dark:bg-slate-800 rounded-2xl p-1.5 mb-8">
            <button
              onClick={() => { setIsRegisterMode(false); setError(''); setInfo(''); }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${!isRegisterMode ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-gray-100 dark:border-slate-700' : 'text-gray-500 dark:text-slate-400'}`}
            >
              <i className="fas fa-sign-in-alt mr-2"></i>Login
            </button>
            <button
              onClick={() => { setIsRegisterMode(true); setError(''); setInfo(''); }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${isRegisterMode ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm border border-gray-100 dark:border-slate-700' : 'text-gray-500 dark:text-slate-400'}`}
            >
              <i className="fas fa-user-plus mr-2"></i>Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {isRegisterMode && (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Full Name</label>
                  <div className="relative">
                    <i className="fas fa-user absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="John Doe"
                      className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Email (optional)</label>
                  <div className="relative">
                    <i className="fas fa-envelope absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@example.com"
                      className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Username</label>
              <div className="relative">
                <i className="fas fa-id-badge absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">Password</label>
              <div className="relative">
                <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full p-3.5 pl-11 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white outline-none text-sm"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold p-3.5 rounded-2xl flex items-start gap-2">
                <i className="fas fa-exclamation-circle mt-0.5"></i>
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-900/30 text-green-600 dark:text-green-400 text-xs font-bold p-3.5 rounded-2xl flex items-start gap-2">
                <i className="fas fa-check-circle mt-0.5"></i>
                <span>{info}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black text-sm hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 dark:shadow-indigo-900/20 active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-3"
            >
              {isLoading ? (
                <>
                  <i className="fas fa-circle-notch animate-spin"></i>
                  {isRegisterMode ? 'Creating Account...' : 'Signing In...'}
                </>
              ) : (
                <>
                  <i className={`fas ${isRegisterMode ? 'fa-user-plus' : 'fa-sign-in-alt'}`}></i>
                  {isRegisterMode ? 'Create Account' : 'Sign In'}
                </>
              )}
            </button>
          </form>

          {/* Demo credentials */}
          <div className="mt-8 pt-6 border-t border-gray-50 dark:border-slate-800">
            <p className="text-[10px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest text-center mb-4">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => fillDemoCredentials('user')}
                className="p-3 rounded-2xl border border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/50 text-left hover:border-blue-400 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <i className="fas fa-user-graduate text-blue-500 text-sm"></i>
                  <span className="text-[9px] font-black text-blue-500 uppercase tracking-wider">Fill</span>
                </div>
                <p className="text-xs font-bold dark:text-white">Candidate</p>
                <p className="text-[10px] text-gray-400 dark:text-slate-500 font-mono">user / user123</p>
              </button>
              <button
                onClick={() => fillDemoCredentials('admin')}
                className="p-3 rounded-2xl border border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/50 text-left hover:border-indigo-400 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <i className="fas fa-user-tie text-indigo-500 text-sm"></i>
                  <span className="text-[9px] font-black text-indigo-500 uppercase tracking-wider">Fill</span>
                </div>
                <p className="text-xs font-bold dark:text-white">Recruiter</p>
                <p className="text-[10px] text-gray-400 dark:text-slate-500 font-mono">admin / admin123</p>
              </button>
            </div>
            <p className="text-[10px] text-gray-400 dark:text-slate-600 text-center mt-4 italic leading-relaxed">
              <i className="fas fa-info-circle mr-1"></i>
              Demo accounts are seeded in the Java backend. Register a new account or use the quick demo.
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={toggleDarkMode}
        className="fixed bottom-6 right-6 p-4 rounded-full bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 shadow-xl text-gray-600 dark:text-indigo-400 hover:scale-110 transition-transform z-50"
      >
        <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-xl`}></i>
      </button>
    </div>
  );
};

export default Login;

