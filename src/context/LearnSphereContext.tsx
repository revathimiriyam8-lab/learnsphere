import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { seedUserWorkspace } from '../db/seed';
import {
  blobToDataUrl,
  clearAllUserData,
  dataUrlToBlob,
  deleteRecord,
  exportWorkspaceBackup,
  generateSalt,
  getAllByUser,
  getStoredSession,
  getStoredUsers,
  hashPassword,
  putManyRecords,
  putRecord,
  restoreWorkspaceBackup,
  saveStoredSession,
  saveStoredUsers,
} from '../db/storage';
import {
  Course,
  CoursePackage,
  Flashcard,
  GlossaryEntry,
  MediaAttachment,
  Quiz,
  QuizAttempt,
  SessionState,
  StudyLog,
  StudyNote,
  StudySession,
  UserProfile,
  WorkspaceBackup,
} from '../types/learnsphere';
import { getTodayIsoDate } from '../utils/spacedRepetition';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  focusArea: string;
  dailyGoalMinutes: number;
}

interface LearnSphereContextValue {
  session: SessionState | null;
  currentUser: UserProfile | null;
  loading: boolean;
  dataLoading: boolean;
  sessionExpiredNotice: string;
  clearSessionExpiredNotice: () => void;

  courses: Course[];
  media: MediaAttachment[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  notes: StudyNote[];
  studySessions: StudySession[];
  glossary: GlossaryEntry[];
  studyLogs: StudyLog[];

  register: (input: RegisterInput) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string, keepSignedInDays?: boolean) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  updateProfile: (
    updates: Partial<
      Pick<UserProfile, 'name' | 'focusArea' | 'dailyGoalMinutes' | 'weeklyQuizGoal' | 'sessionTimeoutHours'>
    >
  ) => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  deleteAccount: () => Promise<void>;

  refreshWorkspace: () => Promise<void>;
  saveCourse: (course: Course) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;
  reorderCourses: (orderedIds: string[]) => Promise<void>;
  uploadMediaFile: (file: File) => Promise<MediaAttachment>;
  deleteMediaFile: (mediaId: string) => Promise<void>;
  exportCoursePackage: (courseId: string) => Promise<CoursePackage | null>;
  importCoursePackage: (pkg: CoursePackage) => Promise<Course>;

  saveQuiz: (quiz: Quiz) => Promise<void>;
  deleteQuiz: (quizId: string) => Promise<void>;
  saveQuizAttempt: (attempt: QuizAttempt) => Promise<void>;

  saveFlashcard: (card: Flashcard) => Promise<void>;
  deleteFlashcard: (cardId: string) => Promise<void>;

  saveNote: (note: StudyNote) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;

  saveStudySession: (session: StudySession) => Promise<void>;
  deleteStudySession: (sessionId: string) => Promise<void>;

  saveGlossaryEntry: (entry: GlossaryEntry) => Promise<void>;
  deleteGlossaryEntry: (entryId: string) => Promise<void>;

  logStudyMinutes: (params: {
    minutes: number;
    topic: string;
    courseId?: string;
    activityType: StudyLog['activityType'];
  }) => Promise<void>;

  exportFullBackup: () => Promise<WorkspaceBackup | null>;
  restoreFromBackup: (backup: WorkspaceBackup) => Promise<void>;
  resetDemoWorkspace: () => Promise<void>;
}

const LearnSphereContext = createContext<LearnSphereContextValue | null>(null);

function computeExpiryIso(hours: number): string {
  return new Date(Date.now() + Math.max(1, hours) * 3600 * 1000).toISOString();
}

export const LearnSphereProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<SessionState | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState('');

  const [courses, setCourses] = useState<Course[]>([]);
  const [media, setMedia] = useState<MediaAttachment[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);

  const clearState = useCallback(() => {
    setCourses([]);
    setMedia([]);
    setQuizzes([]);
    setQuizAttempts([]);
    setFlashcards([]);
    setNotes([]);
    setStudySessions([]);
    setGlossary([]);
    setStudyLogs([]);
  }, []);

  const logout = useCallback(() => {
    saveStoredSession(null);
    setSession(null);
    setCurrentUser(null);
    clearState();
    if (typeof window !== 'undefined' && window.location.hash !== '#login') {
      window.location.hash = '#login';
    }
  }, [clearState]);

  const loadUserWorkspace = useCallback(async (userId: string) => {
    setDataLoading(true);
    try {
      const [c, m, q, qa, f, n, ss, g, sl] = await Promise.all([
        getAllByUser<Course>('courses', userId),
        getAllByUser<MediaAttachment>('media', userId),
        getAllByUser<Quiz>('quizzes', userId),
        getAllByUser<QuizAttempt>('quizAttempts', userId),
        getAllByUser<Flashcard>('flashcards', userId),
        getAllByUser<StudyNote>('notes', userId),
        getAllByUser<StudySession>('studySessions', userId),
        getAllByUser<GlossaryEntry>('glossary', userId),
        getAllByUser<StudyLog>('studyLogs', userId),
      ]);
      setCourses([...c].sort((a, b) => a.order - b.order));
      setMedia(m);
      setQuizzes(q);
      setQuizAttempts([...qa].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
      setFlashcards(f);
      setNotes([...n].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setStudySessions([...ss].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)));
      setGlossary([...g].sort((a, b) => a.term.localeCompare(b.term)));
      setStudyLogs([...sl].sort((a, b) => b.date.localeCompare(a.date)));
    } finally {
      setDataLoading(false);
    }
  }, []);

  // Restore session on boot with expiry enforcement
  useEffect(() => {
    const boot = async () => {
      try {
        const storedSession = getStoredSession();
        if (storedSession) {
          const isExpired =
            !storedSession.expiresAt || new Date(storedSession.expiresAt).getTime() <= Date.now();
          if (isExpired) {
            saveStoredSession(null);
            setSessionExpiredNotice('Your previous local session expired. Please sign in again.');
          } else {
            const users = getStoredUsers();
            const found = users.find((u) => u.id === storedSession.userId);
