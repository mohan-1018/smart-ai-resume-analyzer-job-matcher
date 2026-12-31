
import React from 'react';

const ProjectInfo: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-12 pb-20 animate-fadeIn transition-colors">
      <section className="bg-blue-600 dark:bg-indigo-700 rounded-3xl p-10 text-white shadow-2xl shadow-blue-500/20 dark:shadow-indigo-900/20">
        <h1 className="text-4xl font-extrabold mb-6">Smart-AI Resume Analyzer & Matcher</h1>
        <p className="text-xl opacity-90 leading-relaxed">
          Bridging the gap between talented candidates and modern Applicant Tracking Systems (ATS) using Generative AI.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white border-l-4 border-blue-600 dark:border-indigo-500 pl-4 transition-colors">Project Abstract</h2>
          <p className="text-gray-600 dark:text-slate-400 leading-relaxed transition-colors">
            Many job seekers are rejected by automated ATS systems before a human even sees their resume. Our solution uses Google Gemini's advanced Natural Language Processing to extract hidden skills, identify formatting issues, and calculate a realistic compatibility score. It doesn't just score; it acts as a mentor by providing actionable steps to optimize the resume for specific roles.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white border-l-4 border-blue-600 dark:border-indigo-500 pl-4 transition-colors">Problem Statement</h2>
          <p className="text-gray-600 dark:text-slate-400 leading-relaxed transition-colors">
            The mismatch between resume keywords and job descriptions results in high unemployment friction. Traditional analyzers rely on simple regex matching, failing to capture the nuance of experience. Our system leverages LLMs to understand the "semantic meaning" of experiences rather than just keywords.
          </p>
        </div>
      </div>

      <div className="bg-gray-900 dark:bg-slate-900 rounded-3xl p-10 text-white transition-colors border border-gray-800 dark:border-slate-800">
        <h2 className="text-2xl font-bold mb-8 flex items-center">
          <i className="fas fa-microphone-alt text-blue-400 mr-4"></i>
          Expo Demo Script (Voiceover)
        </h2>
        <div className="space-y-6 text-gray-300 dark:text-slate-400">
          <div className="border-l-2 border-gray-700 dark:border-slate-700 pl-6">
            <p className="font-bold text-blue-400 dark:text-blue-300 mb-1">Step 1: Introduction</p>
            <p>"Welcome to our Smart AI Resume Analyzer. Did you know 75% of resumes never reach a human recruiter? We're here to change that."</p>
          </div>
          <div className="border-l-2 border-gray-700 dark:border-slate-700 pl-6">
            <p className="font-bold text-blue-400 dark:text-blue-300 mb-1">Step 2: Upload Process</p>
            <p>"By uploading a simple PDF, our system triggers a multi-stage NLP pipeline. It doesn't just read text; it understands your professional narrative."</p>
          </div>
          <div className="border-l-2 border-gray-700 dark:border-slate-700 pl-6">
            <p className="font-bold text-blue-400 dark:text-blue-300 mb-1">Step 3: AI Intelligence</p>
            <p>"Watch as the AI extracts skills and benchmarks them against industry standards. It generates an ATS score and identifies exactly what keywords you are missing to land that dream job."</p>
          </div>
          <div className="border-l-2 border-gray-700 dark:border-slate-700 pl-6">
            <p className="font-bold text-blue-400 dark:text-blue-300 mb-1">Step 4: Real-time Matching</p>
            <p>"Finally, we map your profile to our live job database, providing a match percentage and specific reasoning for each recommendation."</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-6 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="text-blue-600 dark:text-blue-400 mb-3"><i className="fas fa-bolt text-2xl"></i></div>
          <h4 className="font-bold mb-2 dark:text-white">Advantages</h4>
          <p className="text-xs text-gray-500 dark:text-slate-500">Semantic parsing, Real-time feedback, ATS optimization, and intuitive UX.</p>
        </div>
        <div className="p-6 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="text-indigo-600 dark:text-indigo-400 mb-3"><i className="fas fa-rocket text-2xl"></i></div>
          <h4 className="font-bold mb-2 dark:text-white">Technology</h4>
          <p className="text-xs text-gray-500 dark:text-slate-500">React 18, Google Gemini API, Tailwind CSS, PDF.js, and Recharts.</p>
        </div>
        <div className="p-6 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="text-green-600 dark:text-green-400 mb-3"><i className="fas fa-lightbulb text-2xl"></i></div>
          <h4 className="font-bold mb-2 dark:text-white">Future</h4>
          <p className="text-xs text-gray-500 dark:text-slate-500">Auto-generation of cover letters, multi-language support, and LinkedIn integration.</p>
        </div>
      </div>
    </div>
  );
};

export default ProjectInfo;