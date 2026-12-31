
import { JobDescription } from './types';

export const INITIAL_JOBS: JobDescription[] = [
  {
    id: '1',
    title: 'Senior Frontend Engineer',
    company: 'TechFlow Solutions',
    description: 'We are looking for a React expert to build highly interactive UIs.',
    requirements: ['React', 'TypeScript', 'Tailwind CSS', '5+ years experience', 'Testing (Jest/Cypress)'],
    location: 'Remote',
    salary: '$120k - $160k'
  },
  {
    id: '2',
    title: 'AI/ML Researcher',
    company: 'Neural Labs',
    description: 'Help us build the next generation of LLM-based products.',
    requirements: ['Python', 'PyTorch', 'NLP', 'Vector Databases', 'PhD in CS or similar'],
    location: 'San Francisco, CA',
    salary: '$150k - $220k'
  },
  {
    id: '3',
    title: 'Junior Web Developer',
    company: 'StartUp Inc',
    description: 'A great place to start your career in full-stack development.',
    requirements: ['HTML', 'CSS', 'JavaScript', 'Node.js', 'Problem Solving Skills'],
    location: 'Austin, TX',
    salary: '$70k - $90k'
  }
];

export const SKILL_KEYWORDS = [
  'React', 'Vue', 'Angular', 'Svelte', 'Node.js', 'Python', 'Java', 'Go', 'Rust', 'TypeScript',
  'AWS', 'Azure', 'Docker', 'Kubernetes', 'CI/CD', 'Git', 'SQL', 'NoSQL', 'MongoDB', 'PostgreSQL',
  'Tailwind', 'CSS', 'SCSS', 'HTML5', 'Next.js', 'Express', 'Django', 'Flask', 'FastAPI'
];
