
import React from 'react';

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  tag: string;
}

const TEMPLATES: Template[] = [
  {
    id: 'tech',
    name: 'Technical Modern',
    description: 'Optimized for software engineers and data scientists. Highlights tech stacks and GitHub projects.',
    icon: 'fa-code',
    color: 'bg-blue-600',
    tag: 'Best for Developers'
  },
  {
    id: 'exec',
    name: 'Executive Classic',
    description: 'High-impact layout for leadership roles. Emphasizes quantifiable metrics and business growth.',
    icon: 'fa-briefcase',
    color: 'bg-amber-600',
    tag: 'Management Level'
  },
  {
    id: 'creative',
    name: 'Creative Pulse',
    description: 'A touch of personality for designers and marketers. Maintains ATS readability while standing out.',
    icon: 'fa-palette',
    color: 'bg-purple-600',
    tag: 'Design & Marketing'
  }
];

interface ResumeTemplatesProps {
  onSelectSample: (id: string) => void;
}

const ResumeTemplates: React.FC<ResumeTemplatesProps> = ({ onSelectSample }) => {
  return (
    <section className="w-full max-w-6xl mx-auto py-16 animate-fadeIn">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-4">Start with a Winning Format</h2>
        <p className="text-gray-500 dark:text-slate-400 max-w-2xl mx-auto">
          Choose a template style to see how SmartResumeAI analyzes different professional backgrounds. 
          Use these as a guide for your next update.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-4">
        {TEMPLATES.map((template) => (
          <div 
            key={template.id} 
            className="group relative bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-3xl p-8 transition-all hover:shadow-2xl dark:hover:shadow-blue-900/10 hover:-translate-y-2 flex flex-col h-full overflow-hidden"
          >
            <div className={`w-14 h-14 ${template.color} rounded-2xl flex items-center justify-center text-white mb-6 shadow-lg shadow-gray-200 dark:shadow-none transition-transform group-hover:scale-110`}>
              <i className={`fas ${template.icon} text-2xl`}></i>
            </div>
            
            <div className="mb-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 px-2 py-1 bg-blue-50 dark:bg-blue-900/30 rounded-md">
                {template.tag}
              </span>
            </div>

            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3 transition-colors">{template.name}</h3>
            <p className="text-gray-500 dark:text-slate-400 text-sm leading-relaxed mb-8 flex-grow transition-colors">
              {template.description}
            </p>

            <button 
              onClick={() => onSelectSample(template.id)}
              className="w-full py-3 px-4 bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-300 rounded-xl font-bold text-sm hover:bg-gray-900 dark:hover:bg-blue-600 hover:text-white dark:hover:text-white transition-all flex items-center justify-center gap-2"
            >
              Try Sample Analysis <i className="fas fa-magic text-xs"></i>
            </button>

            {/* Visual Mock Overlay */}
            <div className="absolute top-4 right-4 opacity-5 dark:opacity-[0.03] group-hover:opacity-10 dark:group-hover:opacity-5 transition-opacity pointer-events-none">
              <i className={`fas ${template.icon} text-6xl dark:text-white`}></i>
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-12 text-center">
        <p className="text-sm text-gray-400 dark:text-slate-600">
          <i className="fas fa-info-circle mr-2"></i>
          All templates are guaranteed to pass major ATS systems like Workday and Lever.
        </p>
      </div>
    </section>
  );
};

export default ResumeTemplates;