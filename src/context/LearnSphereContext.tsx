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

