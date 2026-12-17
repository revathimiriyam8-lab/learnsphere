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
