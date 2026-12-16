export type QuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  focusArea: string;
  dailyGoalMinutes: number;
  weeklyQuizGoal: number;
  sessionTimeoutHours?: number;
  isDemo?: boolean;
  createdAt: string;
}

export interface SessionState {
  userId: string;
  email: string;
  name: string;
  isDemo: boolean;
  loggedInAt: string;
  expiresAt: string;
}

export interface MediaAttachment {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'video';
  blob?: Blob;
  createdAt: string;
}

export interface Lesson {
  id: string;
  title: string;
  durationMinutes: number;
  contentHtml: string;
  attachmentIds: string[];
  completed: boolean;
  completedAt?: string;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  userId: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  estimatedHours: number;
  coverImage: string;
  order: number;
  enrolled: boolean;
  modules: CourseModule[];
  lastAccessedLessonId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  rubric?: string;
  explanation: string;
  points: number;
}

export interface Quiz {
  id: string;
  userId: string;
  courseId?: string;
  title: string;
  description: string;
  topic: string;
  timeLimitMinutes: number;
  passingScore: number;
  questions: Question[];
  createdAt: string;
}

export interface QuizAnswerRecord {
  questionId: string;
  userAnswer: string;
  isCorrect?: boolean;
  pointsEarned: number;
  maxPoints: number;
  manualFeedback?: string;
  evaluated: boolean;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  courseId?: string;
  topic: string;
  startedAt: string;
  submittedAt: string;
  durationSeconds: number;
  answers: QuizAnswerRecord[];
  objectiveScore: number;
  objectiveMax: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  needsManualReview: boolean;
}

export interface Flashcard {
  id: string;
  userId: string;
  deckName: string;
  courseId?: string;
  front: string;
  back: string;
  hint?: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  dueDate: string; // YYYY-MM-DD
  lastReviewedAt?: string;
  createdAt: string;
}

export interface StudyNote {
  id: string;
  userId: string;
  title: string;
  courseId?: string;
  lessonId?: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  userId: string;
  title: string;
  courseId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMinutes: number;
  type: 'study' | 'quiz' | 'review' | 'pomodoro';
  completed: boolean;
  notes?: string;
}

export interface GlossaryEntry {
  id: string;
  userId: string;
  term: string;
  category: string;
  formula?: string;
  definition: string;
  example?: string;
  courseId?: string;
  createdAt: string;
}

export interface StudyLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  topic: string;
  courseId?: string;
  activityType: 'lesson' | 'quiz' | 'flashcards' | 'pomodoro' | 'practice';
}

export interface WorkspaceBackup {
  version: number;
  exportedAt: string;
  appName: 'LearnSphere';
  profile: Omit<UserProfile, 'passwordHash' | 'salt'>;
  courses: Course[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  notes: StudyNote[];
  studySessions: StudySession[];
  glossary: GlossaryEntry[];
  studyLogs: StudyLog[];
  media: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    kind: 'image' | 'video';
    dataUrl: string;
    createdAt: string;
  }>;
}

export interface CoursePackage {
  version: number;
  exportedAt: string;
  appName: 'LearnSphere';
  course: Omit<Course, 'userId'>;
  quizzes: Array<Omit<Quiz, 'userId'>>;
  flashcards: Array<Omit<Flashcard, 'userId'>>;
  media?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    kind: 'image' | 'video';
    dataUrl: string;
    createdAt: string;
  }>;
}
