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
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    if (quality === 'hard') {
      intervalDays = Math.max(1, Math.round(intervalDays * 0.8));
    } else if (quality === 'easy') {
      intervalDays = Math.max(2, Math.round(intervalDays * 1.3));
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;
  easeFactor = Math.round(easeFactor * 100) / 100;

  const today = getTodayIsoDate();
  const dueDate = quality === 'again' ? today : addDaysIsoDate(today, intervalDays);

  return {
    intervalDays,
    easeFactor,
    repetitions,
    dueDate,
  };
}

export function previewIntervals(
  card: Pick<Flashcard, 'intervalDays' | 'easeFactor' | 'repetitions'>
): Record<ReviewQuality, string> {
  const qualities: ReviewQuality[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<ReviewQuality, string>;
  for (const q of qualities) {
    if (q === 'again') {
      result[q] = 'Today';
      continue;
    }
    const next = calculateSm2Next(card, q);
    result[q] = next.intervalDays === 1 ? '1 day' : `${next.intervalDays} days`;
  }
  return result;
}
