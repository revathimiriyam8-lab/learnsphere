import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  Layers,
  Menu,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { previewIntervals, ReviewQuality } from '../utils/spacedRepetition';

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'register') => void;
  onLaunchDemo: () => Promise<void>;
}

interface PreviewCourse {
  id: string;
  title: string;
  category: string;
  level: string;
  hours: number;
  modulesCount: number;
  image: string;
  summary: string;
  syllabus: string[];
}

const PREVIEW_COURSES: PreviewCourse[] = [
  {
    id: 'stats',
    title: 'Statistical Inference & Applied Probability',
    category: 'Data & Math',
    level: 'Intermediate',
    hours: 8,
    modulesCount: 2,
    image: '/src/assets/images/course_data_science_1797395800633.jpg',
    summary:
      'Build quantitative intuition from random variables and Bayes’ rule to Z-scores, standard error, and confidence intervals.',
    syllabus: [
      '01. Probability Spaces & Conditional Updating',
      '02. The Normal Distribution & Z-Scores',
      '03. Central Limit Theorem in Practice',
    ],
  },
  {
    id: 'arch',
    title: 'Modular Software & Web Systems',
    category: 'Software Systems',
    level: 'Intermediate',
    hours: 10,
    modulesCount: 2,
    image: '/src/assets/images/course_web_architecture_1797395803970.jpg',
    summary:
      'Architect local-first browser apps with IndexedDB object stores, clean module boundaries, and strict HTML sanitization.',
    syllabus: [
      '01. IndexedDB vs. LocalStorage Trade-offs',
      '02. Safe Rich-Text Sanitization Boundaries',
    ],
  },
  {
    id: 'cog',
    title: 'Cognitive Science & Memory Mastery',
    category: 'Cognitive Science',
    level: 'Foundational',
    hours: 5,
    modulesCount: 1,
    image: '/src/assets/images/course_cognitive_science_1797395801675.jpg',
    summary:
      'Apply spaced repetition (SM-2), active recall, and interleaved practice schedules to retain complex subjects long term.',
    syllabus: [
      '01. The Ebbinghaus Forgetting Curve & SM-2',
      '02. Interleaving vs. Blocked Practice',
    ],
  },
  {
    id: 'calc',
    title: 'Harmonic Motion & Vector Calculus',
    category: 'Physics & Logic',
    level: 'Advanced',
    hours: 9,
    modulesCount: 2,
    image: '/src/assets/images/course_calculus_physics_1797395804303.jpg',
    summary:
      'Connect uniform circular motion to sine waves, tangent velocity vectors, and harmonic wave superposition.',
    syllabus: [
      '01. Phase, Angular Frequency & Velocity Vectors',
      '02. Superposition & Standing Harmonics',
    ],
  },
];

const CATEGORIES = ['All', 'Data & Math', 'Software Systems', 'Cognitive Science', 'Physics & Logic'];

const FAQS = [
  {
    q: 'Where are my courses, notes, and quiz scores stored?',
    a: 'All courses, rich-text lessons, local video/image attachments, flashcards, notes, and analytics live directly in your browser using IndexedDB and LocalStorage. Nothing is sent to external servers or cloud databases.',
  },
  {
    q: 'What happens if I clear my browser data or switch computers?',
    a: 'Because LearnSphere runs 100% locally in your browser without cloud accounts, clearing site storage removes local data. You can export a full JSON workspace backup or individual course packages at any time from Settings and restore them on another browser.',
  },
  {
    q: 'Can I upload my own lecture videos and diagrams into lessons?',
    a: 'Yes. Inside the Course Studio editor, you can attach MP4/WebM videos and PNG/JPG/WebP images directly from your device. Files are stored locally as binary Blobs inside IndexedDB for smooth offline playback.',
  },
  {
    q: 'How does local authentication work?',
    a: 'Accounts created on the Login/Register screen hash your password locally using the browser Web Crypto API (PBKDF2) and store your profile in LocalStorage. It protects casual access on a shared browser, though it is not a cloud-synced multi-device identity.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigateAuth, onLaunchDemo }) => {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [syllabusModal, setSyllabusModal] = useState<PreviewCourse | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoLoading, setDemoLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [demoTab, setDemoTab] = useState<'flashcard' | 'quiz' | 'retention'>('flashcard');

  const [cardFlipped, setCardFlipped] = useState(false);
  const [demoCardState, setDemoCardState] = useState({
    intervalDays: 1,
    easeFactor: 2.5,
    repetitions: 1,
  });
  const [lastRated, setLastRated] = useState<string | null>(null);

  const [quizChoice, setQuizChoice] = useState<string>('');
  const [quizBlank, setQuizBlank] = useState<string>('');
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const [reviewsCount, setReviewsCount] = useState(3);
  const [daysElapsed, setDaysElapsed] = useState(14);

  const filteredCourses =
    selectedCategory === 'All'
      ? PREVIEW_COURSES
      : PREVIEW_COURSES.filter((c) => c.category === selectedCategory);

  const intervalPreviews = previewIntervals(demoCardState);

  const handleRateDemoCard = (quality: ReviewQuality) => {
    const labelMap: Record<ReviewQuality, string> = {
      again: 'Scheduled for Today (counter reset)',
      hard: `Scheduled in ${intervalPreviews.hard}`,
      good: `Scheduled in ${intervalPreviews.good}`,
      easy: `Scheduled in ${intervalPreviews.easy}`,
    };
    setLastRated(labelMap[quality]);
    if (quality === 'again') {
      setDemoCardState({ intervalDays: 1, easeFactor: 2.3, repetitions: 0 });
    } else if (quality === 'hard') {
      setDemoCardState((prev) => ({
        intervalDays: Math.max(1, Math.round(prev.intervalDays * 1.2)),
        easeFactor: Math.max(1.3, Number((prev.easeFactor - 0.15).toFixed(2))),
        repetitions: prev.repetitions + 1,
      }));
    } else if (quality === 'good') {
      setDemoCardState((prev) => ({
        intervalDays: Math.max(1, Math.round(prev.intervalDays * prev.easeFactor)),
        easeFactor: prev.easeFactor,
        repetitions: prev.repetitions + 1,
      }));
    } else {
      setDemoCardState((prev) => ({
        intervalDays: Math.max(2, Math.round(prev.intervalDays * prev.easeFactor * 1.3)),
        easeFactor: Number((prev.easeFactor + 0.15).toFixed(2)),
        repetitions: prev.repetitions + 1,
      }));
    }
    setCardFlipped(false);
  };

  const handleDemoStart = async () => {
    setDemoLoading(true);
    try {
      await onLaunchDemo();
    } finally {
      setDemoLoading(false);
    }
  };

  const stability = 3.5 * Math.pow(2.1, reviewsCount);
  const retentionPercent = Math.round(100 * Math.exp(-daysElapsed / stability));
  const cramRetention = Math.round(100 * Math.exp(-daysElapsed / 3.2));

  const curvePoints = Array.from({ length: 31 }, (_, d) => {
    const y = Math.round(100 * Math.exp(-d / stability));
    const px = 40 + (d / 30) * 380;
    const py = 170 - (y / 100) * 140;
    return `${px},${py}`;
  }).join(' ');

  const cramPoints = Array.from({ length: 31 }, (_, d) => {
    const y = Math.round(100 * Math.exp(-d / 3.2));
    const px = 40 + (d / 30) * 380;
    const py = 170 - (y / 100) * 140;
    return `${px},${py}`;
  }).join(' ');

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-[#172B24] flex flex-col">
      {/* Top Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF7F0]/95 backdrop-blur-sm border-b border-[#E5DDD0]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#172B24] whitespace-nowrap shrink-0"
          >
            LearnSphere
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4D625A]">
            <a href="#courses" className="hover:text-[#172B24] transition-colors whitespace-nowrap shrink-0">
              Courses
            </a>
            <a href="#demos" className="hover:text-[#172B24] transition-colors whitespace-nowrap shrink-0">
              Demos
            </a>
            <a href="#features" className="hover:text-[#172B24] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#faq" className="hover:text-[#172B24] transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hover:text-[#172B24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log In
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#237A5D] hover:bg-[#1B614A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg border border-[#E5DDD0] bg-white text-[#172B24] cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E5DDD0] bg-[#FBF7F0] px-6 py-3 flex flex-col gap-2 text-sm font-medium text-[#4D625A]">
            <a href="#courses" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#172B24]">
              Courses
            </a>
            <a href="#demos" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#172B24]">
              Demos
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#172B24]">
              Features
            </a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#172B24]">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateAuth('login');
              }}
              className="py-1.5 text-left font-semibold text-[#237A5D] cursor-pointer"
            >
              Log In
            </button>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#237A5D] mb-3">
                Self-Learning & Course Management Platform
              </p>
              <h1
