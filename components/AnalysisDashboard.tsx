
import React from 'react';
import { ResumeData, AnalysisResult } from '../types';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

interface AnalysisDashboardProps {
  resumeData: ResumeData;
  analysis: AnalysisResult;
  onReset: () => void;
}

const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({ resumeData, analysis, onReset }) => {
  const isDark = document.documentElement.classList.contains('dark');

  const scoreData = [
    { name: 'ATS Score', value: analysis.atsScore, color: '#3B82F6' },
    { name: 'Remaining', value: 100 - analysis.atsScore, color: isDark ? '#1E293B' : '#E5E7EB' }
  ];

  const breakdownData = [
    { name: 'Formatting', score: analysis.formattingScore },
    { name: 'Keywords', score: analysis.keywordMatchScore },
    { name: 'Impact', score: Math.round((analysis.atsScore + analysis.keywordMatchScore) / 2) }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Analysis Results</h2>
          <p className="text-gray-500 dark:text-slate-400">Detailed breakdown of your resume for {resumeData.name}</p>
        </div>
        <button 
          onClick={onReset}
          className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-gray-700 dark:text-slate-300 px-6 py-2 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-slate-800 transition flex items-center shadow-sm"
        >
          <i className="fas fa-arrow-left mr-2"></i>
          Back to Upload
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ATS Score Overview */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 flex flex-col items-center justify-center transition-colors">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Overall ATS Score</h3>
          <div className="h-64 w-64 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={scoreData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  startAngle={90}
                  endAngle={450}
                  isAnimationActive={true}
                >
                  <Cell fill={scoreData[0].color} />
                  <Cell fill={scoreData[1].color} />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-gray-900 dark:text-white">{analysis.atsScore}%</span>
              <span className="text-sm text-gray-500 dark:text-slate-400">Ready to Apply</span>
            </div>
          </div>
          <p className="text-sm text-gray-500 dark:text-slate-400 text-center mt-4 italic">
            "Your resume is {analysis.atsScore > 80 ? 'excellent' : analysis.atsScore > 50 ? 'solid' : 'needs work'} for modern hiring systems."
          </p>
        </div>

        {/* Breakdown Chart */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 lg:col-span-2 transition-colors">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Analysis Breakdown</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdownData} layout="vertical">
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  width={100} 
                  tick={{ fontSize: 12, fontWeight: 500, fill: isDark ? '#94A3B8' : '#6B7280' }} 
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF', 
                    borderColor: isDark ? '#334155' : '#E5E7EB',
                    borderRadius: '12px',
                    color: isDark ? '#F1F5F9' : '#1F2937'
                  }} 
                />
                <Bar dataKey="score" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-4">
             <div className="text-center">
               <div className="text-xl font-bold text-blue-600 dark:text-blue-400">{analysis.formattingScore}</div>
               <div className="text-xs text-gray-400 dark:text-slate-500 uppercase font-bold tracking-wider">Format</div>
             </div>
             <div className="text-center">
               <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{analysis.keywordMatchScore}</div>
               <div className="text-xs text-gray-400 dark:text-slate-500 uppercase font-bold tracking-wider">Keywords</div>
             </div>
             <div className="text-center">
               <div className="text-xl font-bold text-green-600 dark:text-green-400">{analysis.strengths.length}</div>
               <div className="text-xs text-gray-400 dark:text-slate-500 uppercase font-bold tracking-wider">Strengths</div>
             </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Strengths & Weaknesses */}
        <div className="space-y-6">
          <div className="bg-green-50 dark:bg-green-900/10 p-6 rounded-2xl border border-green-100 dark:border-green-900/30">
            <div className="flex items-center space-x-2 mb-4">
              <i className="fas fa-check-circle text-green-600 dark:text-green-400"></i>
              <h3 className="font-bold text-green-800 dark:text-green-300">Key Strengths</h3>
            </div>
            <ul className="space-y-3">
              {analysis.strengths.map((s, i) => (
                <li key={i} className="flex items-start space-x-2 text-sm text-green-700 dark:text-green-400/80">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-green-500 dark:bg-green-600 shrink-0"></span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-amber-50 dark:bg-amber-900/10 p-6 rounded-2xl border border-amber-100 dark:border-amber-900/30">
            <div className="flex items-center space-x-2 mb-4">
              <i className="fas fa-exclamation-triangle text-amber-600 dark:text-amber-400"></i>
              <h3 className="font-bold text-amber-800 dark:text-amber-300">Improvement Areas</h3>
            </div>
            <ul className="space-y-3">
              {analysis.weaknesses.map((w, i) => (
                <li key={i} className="flex items-start space-x-2 text-sm text-amber-700 dark:text-amber-400/80">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-600 shrink-0"></span>
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Missing Keywords & Action Steps */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 transition-colors">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
            <i className="fas fa-lightbulb text-yellow-500 mr-2"></i>
            Optimization Checklist
          </h3>
          
          <div className="mb-6">
            <p className="text-sm font-semibold text-gray-700 dark:text-slate-300 mb-3">Add these keywords to improve your score:</p>
            <div className="flex flex-wrap gap-2">
              {analysis.missingKeywords.map((kw, i) => (
                <span key={i} className="px-3 py-1 bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 rounded-lg text-xs font-medium border border-gray-200 dark:border-slate-700">
                  + {kw}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-700 dark:text-slate-300 mb-3">Priority Action Steps:</p>
            <div className="space-y-4">
              {analysis.suggestions.map((suggestion, i) => (
                <div key={i} className="flex items-start space-x-3 p-3 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30">
                  <div className="h-6 w-6 rounded-full bg-blue-600 dark:bg-blue-700 text-white flex items-center justify-center text-xs shrink-0 font-bold">
                    {i + 1}
                  </div>
                  <p className="text-sm text-gray-700 dark:text-slate-400 leading-relaxed">{suggestion}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalysisDashboard;