
import React, { useState } from 'react';

interface FileUploaderProps {
  onUpload: (file: File) => void;
  onStop?: () => void;
  isLoading: boolean;
}

const FileUploader: React.FC<FileUploaderProps> = ({ onUpload, onStop, isLoading }) => {
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      validateAndUpload(file);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndUpload(e.target.files[0]);
    }
  };

  const validateAndUpload = (file: File) => {
    const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
    if (validTypes.includes(file.type)) {
      onUpload(file);
    } else {
      alert("Please upload a PDF or an Image file (JPG/PNG).");
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div 
        className={`relative border-2 border-dashed rounded-[2rem] p-8 md:p-12 flex flex-col items-center justify-center transition-all duration-300 ${
          dragActive 
            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 scale-[1.02]' 
            : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-500'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className={`p-5 rounded-3xl mb-6 transition-all ${isLoading ? 'bg-blue-600 text-white animate-bounce shadow-xl shadow-blue-500/20' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'}`}>
          <i className={`fas ${isLoading ? 'fa-sync-alt animate-spin' : 'fa-cloud-upload-alt'} text-4xl`}></i>
        </div>
        
        <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2 text-center">Upload Resume</h3>
        <p className="text-gray-500 dark:text-slate-400 mb-8 text-center max-w-sm leading-relaxed">
          Drop your resume here (PDF or Image) for an instant AI-powered ATS audit.
        </p>

        <div className="flex flex-col items-center gap-4">
          <label className={`group relative cursor-pointer overflow-hidden bg-blue-600 text-white px-10 py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-xl shadow-blue-200 dark:shadow-blue-900/20 active:scale-95 ${isLoading ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}>
            <span className="relative z-10 flex items-center">
              {isLoading ? (
                <>
                  <i className="fas fa-circle-notch animate-spin mr-3"></i> 
                  AI is Scanning...
                </>
              ) : (
                <>
                  <i className="fas fa-search mr-3 opacity-70 group-hover:scale-110 transition-transform"></i>
                  Choose Document
                </>
              )}
            </span>
            <input 
              type="file" 
              className="hidden" 
              accept=".pdf,.jpg,.jpeg,.png" 
              onChange={handleChange} 
              disabled={isLoading}
            />
          </label>

          {isLoading && onStop && (
            <button 
              onClick={onStop}
              className="text-red-500 dark:text-red-400 font-bold text-sm hover:underline flex items-center gap-2 animate-pulse"
            >
              <i className="fas fa-stop-circle"></i> Stop Analysis
            </button>
          )}
        </div>
        
        <div className="mt-12 w-full bg-gray-50/80 dark:bg-slate-800/50 rounded-2xl p-6 border border-gray-100 dark:border-slate-800 transition-colors">
          <div className="flex items-center justify-center space-x-2 mb-6">
            <span className="h-px w-8 bg-gray-200 dark:bg-slate-700"></span>
            <p className="text-[10px] font-black text-gray-400 dark:text-slate-500 uppercase tracking-[0.2em]">AI Scanning Guide</p>
            <span className="h-px w-8 bg-gray-200 dark:bg-slate-700"></span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center group">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center text-amber-500 shadow-sm border border-amber-100 dark:border-amber-900/30 mb-3 group-hover:scale-110 transition-transform">
                <i className="fas fa-lightbulb"></i>
              </div>
              <p className="text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">Perfect Lighting</p>
              <p className="text-[10px] text-gray-500 dark:text-slate-500 leading-tight">Use bright, even indoor light. Avoid harsh flashes.</p>
            </div>

            <div className="flex flex-col items-center text-center group">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center text-blue-500 shadow-sm border border-blue-100 dark:border-blue-900/30 mb-3 group-hover:scale-110 transition-transform">
                <i className="fas fa-expand-arrows-alt"></i>
              </div>
              <p className="text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">High Clarity</p>
              <p className="text-[10px] text-gray-500 dark:text-slate-500 leading-tight">Keep the camera steady. Ensure text is sharp and readable.</p>
            </div>

            <div className="flex flex-col items-center text-center group">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center text-indigo-500 shadow-sm border border-indigo-100 dark:border-indigo-900/30 mb-3 group-hover:scale-110 transition-transform">
                <i className="fas fa-ghost"></i>
              </div>
              <p className="text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">No Shadows</p>
              <p className="text-[10px] text-gray-500 dark:text-slate-500 leading-tight">Don't let your phone or head cast a shadow over the text.</p>
            </div>
          </div>
        </div>

        <p className="mt-6 text-[10px] text-gray-400 dark:text-slate-500 font-bold tracking-wider italic uppercase">
          <i className="fas fa-lock mr-2 text-green-500/50"></i>
          Secure & Private Processing
        </p>
      </div>
    </div>
  );
};

export default FileUploader;
