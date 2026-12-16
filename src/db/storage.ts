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
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putManyRecords<T>(storeName: StoreName, records: T[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteRecord(storeName: StoreName, id: string): Promise<void> {
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearUserStore(storeName: StoreName, userId: string): Promise<void> {
  const items = await getAllByUser<{ id: string }>(storeName, userId);
  if (items.length === 0) return;
  const db = await openLearnSphereDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.delete(item.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllUserData(userId: string): Promise<void> {
  for (const store of STORES) {
    await clearUserStore(store, userId);
  }
}

// ---------- LocalStorage Auth & Password Hashing (Web Crypto API) ----------

export function getStoredUsers(): UserProfile[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as UserProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredUsers(users: UserProfile[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getStoredSession(): SessionState | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionState) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: SessionState | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function generateSalt(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  if (crypto?.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations: 50000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return Array.from(new Uint8Array(derived), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback if subtle is unavailable in restricted contexts
  let hash = 0;
  const combined = `${salt}:${password}`;
  for (let i = 0; i < combined.length; i++) {
    hash = (hash << 5) - hash + combined.charCodeAt(i);
    hash |= 0;
  }
  return `fb_${Math.abs(hash).toString(16)}`;
}

// ---------- Backup & Restoration Helpers ----------

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const base64 = parts[1] || '';
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function exportWorkspaceBackup(user: UserProfile): Promise<WorkspaceBackup> {
  const [courses, quizzes, quizAttempts, flashcards, notes, studySessions, glossary, studyLogs, media] =
    await Promise.all([
      getAllByUser<Course>('courses', user.id),
      getAllByUser<Quiz>('quizzes', user.id),
      getAllByUser<QuizAttempt>('quizAttempts', user.id),
      getAllByUser<Flashcard>('flashcards', user.id),
      getAllByUser<StudyNote>('notes', user.id),
      getAllByUser<StudySession>('studySessions', user.id),
      getAllByUser<GlossaryEntry>('glossary', user.id),
      getAllByUser<StudyLog>('studyLogs', user.id),
      getAllByUser<MediaAttachment>('media', user.id),
    ]);

  const serializedMedia: WorkspaceBackup['media'] = [];
  for (const m of media) {
    if (m.blob) {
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

  const { passwordHash: _ph, salt: _s, ...safeProfile } = user;

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: 'LearnSphere',
    profile: safeProfile,
    courses,
    quizzes,
    quizAttempts,
    flashcards,
    notes,
    studySessions,
    glossary,
    studyLogs,
    media: serializedMedia,
  };
}

export async function restoreWorkspaceBackup(userId: string, backup: WorkspaceBackup): Promise<void> {
  if (!backup || backup.appName !== 'LearnSphere' || !Array.isArray(backup.courses)) {
    throw new Error('Invalid LearnSphere backup file format.');
  }

  await clearAllUserData(userId);

  const courses = (backup.courses || []).map((c) => ({ ...c, userId }));
  const quizzes = (backup.quizzes || []).map((q) => ({ ...q, userId }));
  const quizAttempts = (backup.quizAttempts || []).map((a) => ({ ...a, userId }));
  const flashcards = (backup.flashcards || []).map((f) => ({ ...f, userId }));
  const notes = (backup.notes || []).map((n) => ({ ...n, userId }));
  const studySessions = (backup.studySessions || []).map((s) => ({ ...s, userId }));
  const glossary = (backup.glossary || []).map((g) => ({ ...g, userId }));
  const studyLogs = (backup.studyLogs || []).map((l) => ({ ...l, userId }));
  const media: MediaAttachment[] = (backup.media || []).map((m) => ({
    id: m.id,
    userId,
    name: m.name,
    mimeType: m.mimeType,
    size: m.size,
    kind: m.kind,
    blob: dataUrlToBlob(m.dataUrl, m.mimeType),
    createdAt: m.createdAt,
  }));

  await Promise.all([
    putManyRecords('courses', courses),
    putManyRecords('quizzes', quizzes),
    putManyRecords('quizAttempts', quizAttempts),
    putManyRecords('flashcards', flashcards),
    putManyRecords('notes', notes),
    putManyRecords('studySessions', studySessions),
    putManyRecords('glossary', glossary),
    putManyRecords('studyLogs', studyLogs),
    putManyRecords('media', media),
  ]);
}
