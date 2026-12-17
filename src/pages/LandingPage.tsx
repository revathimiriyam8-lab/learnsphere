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
                className="font-display font-bold tracking-tight text-[#172B24] leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
              >
                Learn Anything. Track Everything. Grow Every Day.
              </h1>
              <p className="text-base sm:text-lg text-[#4D625A] leading-relaxed max-w-xl mb-8">
                Author structured courses with rich lessons and local video attachments, test mastery with
                timed assessments, review flashcards using SM-2 spaced repetition, and inspect your study
                analytics—stored privately on your device.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-8">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#237A5D] hover:bg-[#1B614A] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Create Free Local Account
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDemoStart}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#172B24] bg-[#FFE9DE] hover:bg-[#FAD7C5] border border-[#F5B89E] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {demoLoading ? 'Preparing Demo...' : 'Launch Interactive Demo'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#4D625A]">
                <span>100% IndexedDB & LocalStorage</span>
                <span aria-hidden="true">·</span>
                <span>Zero API Keys Required</span>
                <span aria-hidden="true">·</span>
                <span>Full JSON Backup & Export</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#EEF9F4] relative">
                <img
                  src="/src/assets/images/hero_learnsphere_workspace_1797395802555.jpg"
                  alt="Sunlit modern self-study desk with geometric learning curves on a tablet, mint eucalyptus, and a peach ceramic mug"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Metric Summary Strip below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#E5DDD0] pt-8">
            <div className="p-4 rounded-xl bg-white border border-[#E5DDD0]">
              <p className="font-mono text-2xl font-semibold text-[#172B24] tabular-nums">4 Types</p>
              <p className="text-sm text-[#4D625A] mt-1">MCQ, True/False, Fill-Blank & Rubric Essays</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E5DDD0]">
              <p className="font-mono text-2xl font-semibold text-[#237A5D] tabular-nums">SM-2</p>
              <p className="text-sm text-[#4D625A] mt-1">Adaptive Spaced-Repetition Flashcards</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E5DDD0]">
              <p className="font-mono text-2xl font-semibold text-[#C8522E] tabular-nums">6 Tools</p>
              <p className="text-sm text-[#4D625A] mt-1">Pomodoro, Calendar, Notes, Glossary & Drills</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-[#E5DDD0]">
              <p className="font-mono text-2xl font-semibold text-[#172B24] tabular-nums">Offline</p>
              <p className="text-sm text-[#4D625A] mt-1">Local Video/Image Blobs & Portable Packages</p>
            </div>
          </div>
        </section>

        {/* Interactive Learning Demonstrations */}
        <section id="demos" className="bg-[#F5EFE4] border-y border-[#E5DDD0] py-16">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-sm font-medium text-[#C8522E] mb-2">Interactive Learning Demonstrations</p>
                <h2 className="font-display text-3xl font-bold text-[#172B24]">
                  Experience the study workspace before you sign in
                </h2>
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5DDD0] rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setDemoTab('flashcard')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    demoTab === 'flashcard'
                      ? 'bg-[#237A5D] text-white'
                      : 'text-[#4D625A] hover:text-[#172B24]'
                  }`}
                >
                  Spaced Repetition
                </button>
                <button
                  type="button"
                  onClick={() => setDemoTab('quiz')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    demoTab === 'quiz'
                      ? 'bg-[#237A5D] text-white'
                      : 'text-[#4D625A] hover:text-[#172B24]'
                  }`}
                >
                  Live Assessment
                </button>
                <button
                  type="button"
                  onClick={() => setDemoTab('retention')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    demoTab === 'retention'
                      ? 'bg-[#237A5D] text-white'
                      : 'text-[#4D625A] hover:text-[#172B24]'
                  }`}
                >
                  Retention Curve
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 lg:p-8">
              {demoTab === 'flashcard' && (
                <div className="grid lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7">
                    <div
                      onClick={() => setCardFlipped((f) => !f)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setCardFlipped((f) => !f);
                        }
                      }}
                      className={`min-h-[230px] rounded-xl border p-6 flex flex-col justify-between cursor-pointer transition-colors ${
                        cardFlipped
                          ? 'bg-[#EEF9F4] border-[#A7DFCA]'
                          : 'bg-[#FFF7F2] border-[#F5CBB9]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-[#4D625A]">
                        <span>{cardFlipped ? 'Answer Side' : 'Prompt Side'}</span>
                        <span className="font-mono tabular-nums">
                          Repetition #{demoCardState.repetitions} · EF {demoCardState.easeFactor}
                        </span>
                      </div>
                      <div className="my-6">
                        <p className="font-display text-xl font-semibold text-[#172B24] leading-snug">
                          {cardFlipped
                            ? 'SE = σ / √n. Because sample size sits inside a square root in the denominator, quadrupling n cuts standard error in half.'
                            : 'How does increasing sample size (n) affect the Standard Error of the sample mean?'}
                        </p>
                      </div>
                      <p className="text-xs font-medium text-[#237A5D]">
                        Click card to flip between question and explanation
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <h3 className="font-display text-xl font-semibold text-[#172B24]">
                      Test the SM-2 Interval Calculator
                    </h3>
                    <p className="text-sm text-[#4D625A] leading-relaxed">
                      Rate how accurately you recalled the concept. LearnSphere computes your next optimal review
                      day automatically.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRateDemoCard('again')}
                        className="px-3 py-2.5 text-left rounded-lg border border-[#E5DDD0] hover:bg-[#FFF3ED] transition-colors cursor-pointer"
                      >
                        <span className="block text-sm font-semibold text-[#A43F21]">Again</span>
                        <span className="font-mono text-xs text-[#4D625A] tabular-nums">
                          {intervalPreviews.again}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateDemoCard('hard')}
                        className="px-3 py-2.5 text-left rounded-lg border border-[#E5DDD0] hover:bg-[#F5EFE4] transition-colors cursor-pointer"
                      >
                        <span className="block text-sm font-semibold text-[#172B24]">Hard</span>
                        <span className="font-mono text-xs text-[#4D625A] tabular-nums">
                          {intervalPreviews.hard}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateDemoCard('good')}
                        className="px-3 py-2.5 text-left rounded-lg border border-[#BFE6D6] bg-[#EEF9F4] hover:bg-[#DCF2E9] transition-colors cursor-pointer"
                      >
                        <span className="block text-sm font-semibold text-[#1B614A]">Good</span>
                        <span className="font-mono text-xs text-[#237A5D] tabular-nums">
                          {intervalPreviews.good}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateDemoCard('easy')}
                        className="px-3 py-2.5 text-left rounded-lg border border-[#E5DDD0] hover:bg-[#EEF9F4] transition-colors cursor-pointer"
                      >
                        <span className="block text-sm font-semibold text-[#237A5D]">Easy</span>
                        <span className="font-mono text-xs text-[#4D625A] tabular-nums">
                          {intervalPreviews.easy}
                        </span>
                      </button>
                    </div>
                    {lastRated && (
                      <div className="p-3 rounded-lg bg-[#EEF9F4] border border-[#C6E8D9] text-sm text-[#1B4A3A] flex items-center justify-between">
                        <span>{lastRated}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setDemoCardState({ intervalDays: 1, easeFactor: 2.5, repetitions: 1 });
                            setLastRated(null);
                          }}
                          className="text-xs font-semibold text-[#237A5D] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {demoTab === 'quiz' && (
                <div className="grid lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-7 space-y-6">
                    <div>
                      <p className="text-xs font-medium text-[#4D625A] mb-2">
                        Question 1 of 2 · Multiple Choice
                      </p>
                      <p className="font-semibold text-[#172B24] mb-3">
                        Which browser API supports storing large uploaded video files asynchronously as binary Blobs?
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {['LocalStorage', 'IndexedDB', 'SessionStorage', 'Document.cookie'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setQuizChoice(opt);
                              setQuizSubmitted(false);
                            }}
                            className={`px-4 py-2.5 rounded-lg border text-sm text-left font-medium transition-colors cursor-pointer ${
                              quizChoice === opt
                                ? 'bg-[#EEF9F4] border-[#237A5D] text-[#172B24]'
                                : 'border-[#E5DDD0] text-[#4D625A] hover:border-[#237A5D]/50'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#4D625A] mb-2">
                        Question 2 of 2 · Fill in the Blank
                      </p>
                      <label htmlFor="demo-blank" className="block font-semibold text-[#172B24] mb-2">
                        In Bayes’ Rule, P(A) before observing evidence B is called the ____ probability.
                      </label>
                      <input
                        id="demo-blank"
                        type="text"
                        value={quizBlank}
                        onChange={(e) => {
                          setQuizBlank(e.target.value);
                          setQuizSubmitted(false);
                        }}
                        placeholder="Type one word (e.g. prior)"
                        className="w-full max-w-sm px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm text-[#172B24]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setQuizSubmitted(true)}
                      className="px-5 py-2.5 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Grade Sample Questions
                    </button>
                  </div>

                  <div className="lg:col-span-5 bg-[#FBF7F0] border border-[#E5DDD0] rounded-xl p-5">
                    <h3 className="font-display text-lg font-semibold text-[#172B24] mb-2">
                      Instant Grading & Explanations
                    </h3>
                    {!quizSubmitted ? (
                      <p className="text-sm text-[#4D625A] leading-relaxed">
                        Select an answer for Question 1 and type your response for Question 2, then click
                        <span className="font-semibold text-[#172B24]"> Grade Sample Questions</span> to inspect
                        immediate scoring and rationales.
                      </p>
                    ) : (
                      <div className="space-y-3 text-sm">
                        <div className="p-3 rounded-lg bg-white border border-[#E5DDD0]">
                          <p className="font-semibold text-[#172B24]">
                            Score:{' '}
                            <span className="font-mono tabular-nums">
                              {(quizChoice === 'IndexedDB' ? 1 : 0) +
                                (quizBlank.trim().toLowerCase() === 'prior' ? 1 : 0)}{' '}
                              / 2
                            </span>
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-white border border-[#E5DDD0]">
                          <p className="font-semibold text-[#172B24]">
                            Q1: {quizChoice === 'IndexedDB' ? 'Correct' : 'Incorrect (Answer: IndexedDB)'}
                          </p>
                          <p className="text-xs text-[#4D625A] mt-1">
                            IndexedDB stores structured records and binary Blobs asynchronously without blocking UI threads.
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-white border border-[#E5DDD0]">
                          <p className="font-semibold text-[#172B24]">
                            Q2:{' '}
                            {quizBlank.trim().toLowerCase() === 'prior'
                              ? 'Correct'
                              : 'Incorrect (Answer: prior)'}
                          </p>
                          <p className="text-xs text-[#4D625A] mt-1">
                            P(A) is the prior probability before evidence B updates it to the posterior P(A|B).
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {demoTab === 'retention' && (
                <div className="grid lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7">
                    <div className="bg-[#FBF7F0] border border-[#E5DDD0] rounded-xl p-4">
                      <div className="flex items-center justify-between text-xs font-medium text-[#4D625A] mb-2">
                        <span>30-Day Memory Retention Model</span>
                        <div className="flex items-center gap-4">
                          <span className="text-[#237A5D] font-semibold">Spaced Reviews</span>
                          <span className="text-[#C8522E] font-semibold">Single Cram Session</span>
                        </div>
                      </div>
                      <svg viewBox="0 0 440 200" className="w-full h-auto" role="img" aria-label="Memory retention curve">
                        <line x1="40" y1="30" x2="40" y2="170" stroke="#D5CBBC" strokeWidth="1.5" />
                        <line x1="40" y1="170" x2="420" y2="170" stroke="#D5CBBC" strokeWidth="1.5" />
                        <text x="10" y="36" fontSize="10" fill="#576E65">100%</text>
                        <text x="15" y="103" fontSize="10" fill="#576E65">50%</text>
                        <text x="20" y="172" fontSize="10" fill="#576E65">0%</text>
                        <text x="40" y="188" fontSize="10" fill="#576E65">Day 0</text>
                        <text x="220" y="188" fontSize="10" fill="#576E65">Day 15</text>
                        <text x="392" y="188" fontSize="10" fill="#576E65">Day 30</text>

                        <polyline
                          fill="none"
                          stroke="#C8522E"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          points={cramPoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#237A5D"
                          strokeWidth="3"
                          points={curvePoints}
                        />
                        <circle
                          cx={40 + (daysElapsed / 30) * 380}
                          cy={170 - (retentionPercent / 100) * 140}
                          r="5"
                          fill="#237A5D"
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-5">
                    <div>
                      <div className="flex justify-between text-sm font-medium text-[#172B24] mb-1.5">
                        <label htmlFor="demo-reviews">Completed Spaced Reviews</label>
                        <span className="font-mono tabular-nums text-[#237A5D]">{reviewsCount} reviews</span>
                      </div>
                      <input
                        id="demo-reviews"
                        type="range"
                        min={0}
                        max={5}
                        value={reviewsCount}
                        onChange={(e) => setReviewsCount(Number(e.target.value))}
                        className="w-full accent-[#237A5D]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm font-medium text-[#172B24] mb-1.5">
                        <label htmlFor="demo-days">Days Since Initial Study</label>
                        <span className="font-mono tabular-nums text-[#172B24]">{daysElapsed} days</span>
                      </div>
                      <input
                        id="demo-days"
                        type="range"
                        min={1}
                        max={30}
                        value={daysElapsed}
                        onChange={(e) => setDaysElapsed(Number(e.target.value))}
                        className="w-full accent-[#C8522E]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="p-3.5 rounded-xl bg-[#EEF9F4] border border-[#C6E8D9]">
                        <p className="text-xs text-[#4D625A]">With Spaced Reviews</p>
                        <p className="font-mono text-2xl font-semibold text-[#237A5D] tabular-nums mt-0.5">
                          {retentionPercent}%
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FFF3ED] border border-[#F5CBB9]">
                        <p className="text-xs text-[#4D625A]">Single Cramming Session</p>
                        <p className="font-mono text-2xl font-semibold text-[#C8522E] tabular-nums mt-0.5">
                          {cramRetention}%
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Learning Categories & Course Previews */}
        <section id="courses" className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-sm font-medium text-[#237A5D] mb-2">Curriculum Catalog</p>
              <h2 className="font-display text-3xl font-bold text-[#172B24]">
                Explore starter courses or author your own
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5EFE4] border border-[#E5DDD0] rounded-lg">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white text-[#172B24] shadow-xs'
                      : 'text-[#4D625A] hover:text-[#172B24]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#F5EFE4] overflow-hidden border-b border-[#E5DDD0]">
                  <img
                    src={course.image}
                    alt={course.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#4D625A] mb-2">
                    <span>{course.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{course.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{course.hours}h</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#172B24] leading-snug mb-2">
                    {course.title}
                  </h3>
                  <p className="text-sm text-[#4D625A] leading-relaxed mb-5 flex-1">
                    {course.summary}
                  </p>
                  <div className="flex items-center gap-2 pt-3 border-t border-[#F0EAE0]">
                    <button
                      type="button"
                      onClick={() => setSyllabusModal(course)}
                      className="flex-1 px-3 py-2 text-xs font-semibold text-[#172B24] bg-[#FBF7F0] hover:bg-[#F5EFE4] border border-[#E5DDD0] rounded-lg transition-colors cursor-pointer"
                    >
                      Preview Syllabus
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoStart}
                      className="px-3 py-2 text-xs font-semibold text-white bg-[#237A5D] hover:bg-[#1B614A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Open Course
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Platform Features (Asymmetric Bento) */}
        <section id="features" className="bg-white border-y border-[#E5DDD0] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-[#C8522E] mb-2">Platform Architecture</p>
              <h2 className="font-display text-3xl font-bold text-[#172B24]">
                Built for serious independent study
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 p-7 rounded-2xl bg-[#EEF9F4] border border-[#C6E8D9] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-semibold text-[#237A5D]">01. Course Authoring Studio</span>
                    <BookOpen className="w-5 h-5 text-[#237A5D]" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#172B24] mb-2">
                    Modules, Rich Text Lessons & Local Video Attachments
                  </h3>
                  <p className="text-sm text-[#334C43] leading-relaxed max-w-2xl">
                    Structure multi-module curricula, reorder courses and lessons, write formatted lessons with
                    code snippets and callouts, attach local MP4/WebM lectures or diagrams, and export portable
                    course packages as JSON files.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#1B614A]">
                  <span>Rich-Text Editor</span>
                  <span aria-hidden="true">·</span>
                  <span>IndexedDB Media Blobs</span>
                  <span aria-hidden="true">·</span>
                  <span>Course Import / Export</span>
                </div>
              </div>

              <div className="p-7 rounded-2xl bg-[#FFF3ED] border border-[#F5CBB9] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-semibold text-[#C8522E]">02. Assessment Engine</span>
                    <FileCheck2 className="w-5 h-5 text-[#C8522E]" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#172B24] mb-2">
                    Timed Exams & Manual Rubrics
                  </h3>
                  <p className="text-sm text-[#4D625A] leading-relaxed">
                    Combine auto-graded MCQ, True/False, and Fill-in-the-Blank questions with Short-Answer
                    prompts graded against your own rubric.
                  </p>
                </div>
                <p className="mt-6 text-xs font-medium text-[#A43F21]">
                  Countdown Timer · Full Answer Review
                </p>
              </div>

              <div className="p-7 rounded-2xl bg-[#FBF7F0] border border-[#E5DDD0] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-semibold text-[#237A5D]">03. Study Suite</span>
                    <Clock className="w-5 h-5 text-[#237A5D]" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#172B24] mb-2">
                    Flashcards, Pomodoro & Planner
                  </h3>
                  <p className="text-sm text-[#4D625A] leading-relaxed">
                    Pair SM-2 spaced repetition decks with a session-logging Pomodoro timer, learning calendar,
                    notebook, and formula glossary.
                  </p>
                </div>
                <p className="mt-6 text-xs font-medium text-[#4D625A]">
                  6 Integrated Tools
                </p>
              </div>

              <div className="md:col-span-2 p-7 rounded-2xl bg-[#FBF7F0] border border-[#E5DDD0] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-semibold text-[#172B24]">
                      04. Analytics & Portable Backups
                    </span>
                    <Layers className="w-5 h-5 text-[#172B24]" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#172B24] mb-2">
                    Weekly & Monthly Reports Without Cloud Lock-In
                  </h3>
                  <p className="text-sm text-[#4D625A] leading-relaxed max-w-2xl">
                    Track study streaks, topic mastery, daily goal adherence, and quiz score trends across 7-day
                    and 30-day windows. Download a complete workspace backup anytime and restore it cleanly.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-3 text-xs font-medium text-[#237A5D]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>All data remains private in your browser</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="max-w-4xl mx-auto px-6 py-16 lg:py-20">
          <div className="mb-8">
            <p className="text-sm font-medium text-[#237A5D] mb-2">Frequently Asked Questions</p>
            <h2 className="font-display text-3xl font-bold text-[#172B24]">
              Local persistence, privacy, and workflow details
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#FBF7F0] transition-colors"
                  >
                    <span className="font-semibold text-sm sm:text-base text-[#172B24]">{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#4D625A] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#4D625A] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#4D625A] leading-relaxed border-t border-[#F0EAE0] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5DDD0] bg-[#F5EFE4]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#4D625A]">
          <div>
            <span className="font-display font-bold text-[#172B24]">LearnSphere</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Interactive Learning Environment (Local-First Storage)</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hover:text-[#172B24] cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="hover:text-[#172B24] cursor-pointer"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={handleDemoStart}
              className="font-semibold text-[#237A5D] hover:text-[#1B614A] cursor-pointer"
            >
              Demo Workspace
            </button>
          </div>
        </div>
      </footer>

      {/* Course Syllabus Preview Modal */}
      {syllabusModal && (
        <div
          className="fixed inset-0 z-50 bg-[#172B24]/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="syllabus-title"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-[#237A5D] mb-1">
                  {syllabusModal.category} · {syllabusModal.level}
                </p>
                <h3 id="syllabus-title" className="font-display text-xl font-bold text-[#172B24]">
                  {syllabusModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSyllabusModal(null)}
                className="p-2 rounded-lg text-[#4D625A] hover:bg-[#F5EFE4] cursor-pointer"
                aria-label="Close syllabus preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#4D625A] leading-relaxed mb-5">{syllabusModal.summary}</p>
            <div className="space-y-2 mb-6">
              <p className="text-xs font-semibold text-[#172B24]">Included Lessons</p>
              {syllabusModal.syllabus.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#FBF7F0] border border-[#E5DDD0] text-sm text-[#172B24]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#237A5D] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSyllabusModal(null)}
                className="px-4 py-2 text-sm font-medium text-[#4D625A] hover:text-[#172B24] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSyllabusModal(null);
                  handleDemoStart();
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#237A5D] hover:bg-[#1B614A] rounded-lg cursor-pointer"
              >
                Open in Demo Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
