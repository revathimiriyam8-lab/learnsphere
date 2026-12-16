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
