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
            if (found) {
              setSession(storedSession);
              setCurrentUser(found);
              await loadUserWorkspace(found.id);
            } else {
              saveStoredSession(null);
            }
          }
        }
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, [loadUserWorkspace]);

  // Periodic active session expiry watcher
  useEffect(() => {
    if (!session) return;
    const interval = window.setInterval(() => {
      if (new Date(session.expiresAt).getTime() <= Date.now()) {
        logout();
        setSessionExpiredNotice('Your local session timed out. Please sign in again to continue.');
      }
    }, 15000);
    return () => window.clearInterval(interval);
  }, [session, logout]);

  const register = async (input: RegisterInput): Promise<{ ok: boolean; error?: string }> => {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    if (!name || name.length < 2) {
      return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (input.password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters long.' };
    }

    const users = getStoredUsers();
    if (users.some((u) => u.email === email)) {
      return { ok: false, error: 'An account with this email already exists on this browser.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(input.password, salt);
    const newUser: UserProfile = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      email,
      passwordHash,
      salt,
      focusArea: input.focusArea.trim() || 'Interdisciplinary Self-Study',
      dailyGoalMinutes: Math.max(10, Math.min(480, input.dailyGoalMinutes || 45)),
      weeklyQuizGoal: 3,
      sessionTimeoutHours: 24,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    saveStoredUsers([...users, newUser]);
    await seedUserWorkspace(newUser.id);

    const newSession: SessionState = {
      userId: newUser.id,
      email: newUser.email,
      name: newUser.name,
      isDemo: false,
      loggedInAt: new Date().toISOString(),
      expiresAt: computeExpiryIso(newUser.sessionTimeoutHours || 24),
    };
    saveStoredSession(newSession);
    setSessionExpiredNotice('');
    setSession(newSession);
    setCurrentUser(newUser);
    await loadUserWorkspace(newUser.id);
    return { ok: true };
  };

  const login = async (
    emailRaw: string,
    password: string,
    keepSignedInDays = false
  ): Promise<{ ok: boolean; error?: string }> => {
    const email = emailRaw.trim().toLowerCase();
    if (!email || !password) {
      return { ok: false, error: 'Please enter both email and password.' };
    }
    const users = getStoredUsers();
    const found = users.find((u) => u.email === email);
    if (!found) {
      return { ok: false, error: 'No local account found for that email on this browser.' };
    }
    const candidateHash = await hashPassword(password, found.salt);
    if (candidateHash !== found.passwordHash) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }

    const timeoutHours = keepSignedInDays ? 24 * 7 : found.sessionTimeoutHours || 24;
    const newSession: SessionState = {
      userId: found.id,
      email: found.email,
      name: found.name,
      isDemo: Boolean(found.isDemo),
      loggedInAt: new Date().toISOString(),
      expiresAt: computeExpiryIso(timeoutHours),
    };
    saveStoredSession(newSession);
    setSessionExpiredNotice('');
    setSession(newSession);
    setCurrentUser(found);
    await loadUserWorkspace(found.id);
    return { ok: true };
  };

  const loginDemo = async () => {
    const demoId = 'demo_learner_local';
    const demoEmail = 'demo@learnsphere.local';
    const users = getStoredUsers();
    let demoUser = users.find((u) => u.id === demoId);
    if (!demoUser) {
      const salt = generateSalt();
      const passwordHash = await hashPassword('demo-local-session', salt);
      demoUser = {
        id: demoId,
        name: 'Avery Chen (Demo)',
        email: demoEmail,
        passwordHash,
        salt,
        focusArea: 'Data Science & Cognitive Systems',
        dailyGoalMinutes: 45,
        weeklyQuizGoal: 3,
        sessionTimeoutHours: 24,
        isDemo: true,
        createdAt: new Date().toISOString(),
      };
      saveStoredUsers([...users, demoUser]);
      await seedUserWorkspace(demoId);
    } else {
      const existingCourses = await getAllByUser<Course>('courses', demoId);
      if (existingCourses.length === 0) {
        await seedUserWorkspace(demoId);
      }
    }

    const newSession: SessionState = {
      userId: demoUser.id,
      email: demoUser.email,
      name: demoUser.name,
      isDemo: true,
      loggedInAt: new Date().toISOString(),
      expiresAt: computeExpiryIso(demoUser.sessionTimeoutHours || 24),
    };
    saveStoredSession(newSession);
    setSessionExpiredNotice('');
    setSession(newSession);
    setCurrentUser(demoUser);
    await loadUserWorkspace(demoUser.id);
  };

  const updateProfile = (
    updates: Partial<
      Pick<UserProfile, 'name' | 'focusArea' | 'dailyGoalMinutes' | 'weeklyQuizGoal' | 'sessionTimeoutHours'>
    >
  ) => {
    if (!currentUser) return;
    const updatedUser: UserProfile = {
      ...currentUser,
      ...updates,
    };
    const users = getStoredUsers().map((u) => (u.id === updatedUser.id ? updatedUser : u));
    saveStoredUsers(users);
    setCurrentUser(updatedUser);
    if (session) {
      const updatedSession: SessionState = {
        ...session,
        name: updatedUser.name,
        expiresAt:
          updates.sessionTimeoutHours !== undefined
            ? computeExpiryIso(updates.sessionTimeoutHours)
            : session.expiresAt,
      };
      saveStoredSession(updatedSession);
      setSession(updatedSession);
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) return { ok: false, error: 'Not signed in.' };
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }
    if (!currentUser.isDemo) {
      const checkHash = await hashPassword(currentPassword, currentUser.salt);
      if (checkHash !== currentUser.passwordHash) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
    }
    const newSalt = generateSalt();
    const newHash = await hashPassword(newPassword, newSalt);
    const updatedUser: UserProfile = {
      ...currentUser,
      salt: newSalt,
      passwordHash: newHash,
    };
    saveStoredUsers(getStoredUsers().map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    setCurrentUser(updatedUser);
    return { ok: true };
  };

  const deleteAccount = async () => {
    if (!currentUser) return;
    const uid = currentUser.id;
    await clearAllUserData(uid);
    saveStoredUsers(getStoredUsers().filter((u) => u.id !== uid));
    logout();
  };

  const refreshWorkspace = async () => {
    if (!currentUser) return;
    await loadUserWorkspace(currentUser.id);
  };

  const saveCourse = async (course: Course) => {
    const updated = { ...course, updatedAt: new Date().toISOString() };
    await putRecord('courses', updated);
    setCourses((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      const next = exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [...prev, updated];
      return next.sort((a, b) => a.order - b.order);
    });
  };

  const deleteCourse = async (courseId: string) => {
    await deleteRecord('courses', courseId);
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
  };

  const reorderCourses = async (orderedIds: string[]) => {
    const map = new Map<string, Course>(courses.map((c) => [c.id, c]));
    const updatedList: Course[] = [];
    orderedIds.forEach((id, idx) => {
      const item = map.get(id);
      if (item) {
        updatedList.push({ ...item, order: idx });
      }
    });
    await putManyRecords('courses', updatedList);
    setCourses(updatedList);
  };

  const uploadMediaFile = async (file: File): Promise<MediaAttachment> => {
    if (!currentUser) throw new Error('Must be logged in');
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('File exceeds the 50 MB per-attachment browser quota.');
    }
    const kind: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
    const record: MediaAttachment = {
      id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: currentUser.id,
      name: file.name,
      mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'image/png'),
      size: file.size,
      kind,
      blob: file,
      createdAt: new Date().toISOString(),
    };
    await putRecord('media', record);
    setMedia((prev) => [record, ...prev]);
    return record;
  };

  const deleteMediaFile = async (mediaId: string) => {
    await deleteRecord('media', mediaId);
    setMedia((prev) => prev.filter((m) => m.id !== mediaId));
  };

  const exportCoursePackage = async (courseId: string): Promise<CoursePackage | null> => {
    const course = courses.find((c) => c.id === courseId);
    if (!course) return null;
    const { userId: _uid, ...cleanCourse } = course;
    const courseQuizzes = quizzes
      .filter((q) => q.courseId === course.id)
      .map(({ userId: _qUid, ...rest }) => rest);
    const courseCards = flashcards
      .filter((f) => f.courseId === course.id)
      .map(({ userId: _fUid, ...rest }) => rest);

    const attachedIds = new Set<string>();
    for (const mod of course.modules) {
      for (const les of mod.lessons) {
        for (const aid of les.attachmentIds) {
          attachedIds.add(aid);
        }
      }
    }

    const serializedMedia: NonNullable<CoursePackage['media']> = [];
    for (const m of media) {
      if (attachedIds.has(m.id) && m.blob) {
        const dataUrl = await blobToDataUrl(m.blob);
        serializedMedia.push({
          id: m.id,
          name: m.name,
          mimeType: m.mimeType,
          size: m.size,
          kind: m.kind,
          dataUrl,
          createdAt: m.createdAt,
        });
      }
    }

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      appName: 'LearnSphere',
      course: cleanCourse,
      quizzes: courseQuizzes,
      flashcards: courseCards,
      media: serializedMedia,
    };
  };

  const importCoursePackage = async (pkg: CoursePackage): Promise<Course> => {
    if (!currentUser) throw new Error('Must be logged in');
    if (!pkg || pkg.appName !== 'LearnSphere' || !pkg.course || !Array.isArray(pkg.course.modules)) {
      throw new Error('Invalid LearnSphere course package JSON.');
    }
    const newCourseId = `course_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    const mediaIdMap = new Map<string, string>();
    if (Array.isArray(pkg.media) && pkg.media.length > 0) {
      const restoredMedia: MediaAttachment[] = pkg.media.map((m, idx) => {
        const newMediaId = `media_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
        mediaIdMap.set(m.id, newMediaId);
        return {
          id: newMediaId,
          userId: currentUser.id,
          name: m.name,
          mimeType: m.mimeType,
          size: m.size,
          kind: m.kind,
          blob: dataUrlToBlob(m.dataUrl, m.mimeType),
          createdAt: m.createdAt || nowIso,
        };
      });
      await putManyRecords('media', restoredMedia);
      setMedia((prev) => [...restoredMedia, ...prev]);
    }

    const newCourse: Course = {
      ...pkg.course,
      id: newCourseId,
      userId: currentUser.id,
      order: courses.length,
      enrolled: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: pkg.course.modules.map((m, mi) => ({
        ...m,
        id: `${newCourseId}_m_${mi}_${Date.now()}`,
        lessons: (m.lessons || []).map((l, li) => ({
          ...l,
          id: `${newCourseId}_l_${mi}_${li}_${Date.now()}`,
          attachmentIds: (l.attachmentIds || [])
            .map((oldId) => mediaIdMap.get(oldId))
            .filter((x): x is string => Boolean(x)),
        })),
      })),
    };
    await saveCourse(newCourse);

    if (Array.isArray(pkg.quizzes) && pkg.quizzes.length > 0) {
      const importedQuizzes: Quiz[] = pkg.quizzes.map((q, qi) => ({
        ...q,
        id: `quiz_${Date.now()}_${qi}`,
        userId: currentUser.id,
        courseId: newCourseId,
        createdAt: nowIso,
      }));
      await putManyRecords('quizzes', importedQuizzes);
      setQuizzes((prev) => [...importedQuizzes, ...prev]);
    }

    if (Array.isArray(pkg.flashcards) && pkg.flashcards.length > 0) {
      const today = getTodayIsoDate();
      const importedCards: Flashcard[] = pkg.flashcards.map((f, fi) => ({
        ...f,
        id: `fc_${Date.now()}_${fi}`,
        userId: currentUser.id,
        courseId: newCourseId,
        dueDate: today,
        createdAt: nowIso,
      }));
      await putManyRecords('flashcards', importedCards);
      setFlashcards((prev) => [...importedCards, ...prev]);
    }

    return newCourse;
  };

  const saveQuiz = async (quiz: Quiz) => {
    await putRecord('quizzes', quiz);
    setQuizzes((prev) => {
      const exists = prev.some((q) => q.id === quiz.id);
      return exists ? prev.map((q) => (q.id === quiz.id ? quiz : q)) : [quiz, ...prev];
    });
  };

  const deleteQuiz = async (quizId: string) => {
    await deleteRecord('quizzes', quizId);
    setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
  };

  const saveQuizAttempt = async (attempt: QuizAttempt) => {
    await putRecord('quizAttempts', attempt);
    setQuizAttempts((prev) => {
      const exists = prev.some((a) => a.id === attempt.id);
      const next = exists ? prev.map((a) => (a.id === attempt.id ? attempt : a)) : [attempt, ...prev];
      return next.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    });
  };

  const saveFlashcard = async (card: Flashcard) => {
    await putRecord('flashcards', card);
    setFlashcards((prev) => {
      const exists = prev.some((f) => f.id === card.id);
      return exists ? prev.map((f) => (f.id === card.id ? card : f)) : [card, ...prev];
    });
  };

  const deleteFlashcard = async (cardId: string) => {
    await deleteRecord('flashcards', cardId);
    setFlashcards((prev) => prev.filter((f) => f.id !== cardId));
  };

  const saveNote = async (note: StudyNote) => {
    const updated = { ...note, updatedAt: new Date().toISOString() };
    await putRecord('notes', updated);
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === updated.id);
      const next = exists ? prev.map((n) => (n.id === updated.id ? updated : n)) : [updated, ...prev];
      return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  };

  const deleteNote = async (noteId: string) => {
    await deleteRecord('notes', noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const saveStudySession = async (s: StudySession) => {
    await putRecord('studySessions', s);
    setStudySessions((prev) => {
      const exists = prev.some((x) => x.id === s.id);
      const next = exists ? prev.map((x) => (x.id === s.id ? s : x)) : [...prev, s];
      return next.sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    });
  };

  const deleteStudySession = async (sessionId: string) => {
    await deleteRecord('studySessions', sessionId);
    setStudySessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const saveGlossaryEntry = async (entry: GlossaryEntry) => {
    await putRecord('glossary', entry);
    setGlossary((prev) => {
      const exists = prev.some((g) => g.id === entry.id);
      const next = exists ? prev.map((g) => (g.id === entry.id ? entry : g)) : [...prev, entry];
      return next.sort((a, b) => a.term.localeCompare(b.term));
    });
  };

  const deleteGlossaryEntry = async (entryId: string) => {
    await deleteRecord('glossary', entryId);
    setGlossary((prev) => prev.filter((g) => g.id !== entryId));
  };

  const logStudyMinutes = async (params: {
    minutes: number;
    topic: string;
    courseId?: string;
    activityType: StudyLog['activityType'];
  }) => {
    if (!currentUser || params.minutes <= 0) return;
    const entry: StudyLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: currentUser.id,
      date: getTodayIsoDate(),
      minutes: Math.round(params.minutes),
      topic: params.topic || 'Self-Study',
      courseId: params.courseId,
      activityType: params.activityType,
    };
    await putRecord('studyLogs', entry);
    setStudyLogs((prev) => [entry, ...prev]);
  };

  const exportFullBackup = async (): Promise<WorkspaceBackup | null> => {
    if (!currentUser) return null;
    return exportWorkspaceBackup(currentUser);
  };

  const restoreFromBackup = async (backup: WorkspaceBackup) => {
    if (!currentUser) throw new Error('Must be signed in');
    await restoreWorkspaceBackup(currentUser.id, backup);
    if (backup.profile) {
      updateProfile({
        name: backup.profile.name || currentUser.name,
        focusArea: backup.profile.focusArea || currentUser.focusArea,
        dailyGoalMinutes: backup.profile.dailyGoalMinutes || currentUser.dailyGoalMinutes,
        weeklyQuizGoal: backup.profile.weeklyQuizGoal || currentUser.weeklyQuizGoal,
      });
    }
    await loadUserWorkspace(currentUser.id);
  };

  const resetDemoWorkspace = async () => {
    if (!currentUser) return;
    await clearAllUserData(currentUser.id);
    await seedUserWorkspace(currentUser.id);
    await loadUserWorkspace(currentUser.id);
  };

  return (
    <LearnSphereContext.Provider
      value={{
        session,
        currentUser,
        loading,
        dataLoading,
        sessionExpiredNotice,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(''),
        courses,
        media,
        quizzes,
        quizAttempts,
        flashcards,
        notes,
        studySessions,
        glossary,
        studyLogs,
        register,
        login,
        loginDemo,
        logout,
        updateProfile,
        changePassword,
        deleteAccount,
        refreshWorkspace,
        saveCourse,
        deleteCourse,
        reorderCourses,
        uploadMediaFile,
        deleteMediaFile,
        exportCoursePackage,
        importCoursePackage,
        saveQuiz,
        deleteQuiz,
        saveQuizAttempt,
        saveFlashcard,
        deleteFlashcard,
        saveNote,
        deleteNote,
        saveStudySession,
        deleteStudySession,
        saveGlossaryEntry,
        deleteGlossaryEntry,
        logStudyMinutes,
        exportFullBackup,
        restoreFromBackup,
        resetDemoWorkspace,
      }}
    >
      {children}
    </LearnSphereContext.Provider>
  );
};

export function useLearnSphere() {
  const ctx = useContext(LearnSphereContext);
  if (!ctx) throw new Error('useLearnSphere must be used inside LearnSphereProvider');
  return ctx;
}
