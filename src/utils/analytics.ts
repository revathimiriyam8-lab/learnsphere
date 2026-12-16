import { Course, Flashcard, QuizAttempt, StudyLog } from '../types/learnsphere';
import { addDaysIsoDate, getTodayIsoDate } from './spacedRepetition';

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progressLabel: string;
}

export function computeStreaks(logs: StudyLog[]): { currentStreak: number; longestStreak: number } {
  const uniqueDates = Array.from(new Set(logs.filter((l) => l.minutes > 0).map((l) => l.date))).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    if (addDaysIsoDate(uniqueDates[i - 1], 1) === uniqueDates[i]) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  const today = getTodayIsoDate();
  const yesterday = addDaysIsoDate(today, -1);
  const dateSet = new Set(uniqueDates);
  let anchor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : '';
  let currentStreak = 0;

  while (anchor && dateSet.has(anchor)) {
    currentStreak += 1;
    anchor = addDaysIsoDate(anchor, -1);
  }

  return { currentStreak, longestStreak };
}

export function computeCourseProgress(course: Course): {
  completedLessons: number;
  totalLessons: number;
  percent: number;
} {
  let completedLessons = 0;
  let totalLessons = 0;
  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      totalLessons += 1;
      if (lesson.completed) completedLessons += 1;
    }
  }
  const percent = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);
  return { completedLessons, totalLessons, percent };
}

export function computeAchievements(params: {
  courses: Course[];
  attempts: QuizAttempt[];
  flashcards: Flashcard[];
