import {
  Course,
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

const DB_NAME = 'LearnSphereDB';
const DB_VERSION = 1;

const USERS_KEY = 'learnsphere_users_v1';
const SESSION_KEY = 'learnsphere_session_v1';

const STORES = [
  'courses',
  'media',
  'quizzes',
  'quizAttempts',
  'flashcards',
  'notes',
  'studySessions',
  'glossary',
  'studyLogs',
] as const;

export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openLearnSphereDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: 'id' });
          store.createIndex('userId', 'userId', { unique: false });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function getAllByUser<T>(storeName: StoreName, userId: string): Promise<T[]> {
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index('userId');
    const req = index.getAll(userId);
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function getRecordById<T>(storeName: StoreName, id: string): Promise<T | undefined> {
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function putRecord<T>(storeName: StoreName, record: T): Promise<void> {
