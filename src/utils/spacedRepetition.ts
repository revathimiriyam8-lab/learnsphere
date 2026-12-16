import { Flashcard } from '../types/learnsphere';

export type ReviewQuality = 'again' | 'hard' | 'good' | 'easy';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/**
 * SM-2 spaced repetition calculation.
 * Returns updated scheduling parameters and next due date.
 */
export function calculateSm2Next(
  card: Pick<Flashcard, 'intervalDays' | 'easeFactor' | 'repetitions'>,
  quality: ReviewQuality
): {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  dueDate: string;
} {
  const qMap: Record<ReviewQuality, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qMap[quality];

  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor || 2.5;

  if (q < 3) {
    repetitions = 0;
