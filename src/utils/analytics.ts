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
  logs: StudyLog[];
}): AchievementItem[] {
  const { courses, attempts, flashcards, logs } = params;
  const { longestStreak } = computeStreaks(logs);
  const completedLessonsCount = courses.reduce(
    (sum, c) => sum + c.modules.reduce((mSum, m) => mSum + m.lessons.filter((l) => l.completed).length, 0),
    0
  );
  const completedCoursesCount = courses.filter((c) => {
    const prog = computeCourseProgress(c);
    return prog.totalLessons > 0 && prog.completedLessons === prog.totalLessons;
  }).length;
  const highScoreQuiz = attempts.some((a) => a.percentage >= 90);
  const reviewedCardsCount = flashcards.filter((f) => f.repetitions > 0).length;
  const totalMinutes = logs.reduce((s, l) => s + l.minutes, 0);

  return [
    {
      id: 'first_lesson',
      title: 'First Milestone',
      description: 'Complete at least 3 lessons across your enrolled courses.',
      earned: completedLessonsCount >= 3,
      progressLabel: `${Math.min(completedLessonsCount, 3)} / 3 lessons`,
    },
    {
      id: 'week_streak',
      title: '7-Day Focus Rhythm',
      description: 'Maintain a consecutive 7-day learning streak.',
      earned: longestStreak >= 7,
      progressLabel: `${Math.min(longestStreak, 7)} / 7 days`,
    },
    {
      id: 'quiz_mastery',
      title: 'Assessment Honors',
      description: 'Score 90% or higher on a completed assessment.',
      earned: highScoreQuiz,
      progressLabel: highScoreQuiz ? 'Achieved' : 'Score 90%+ on a quiz',
    },
    {
      id: 'memory_architect',
      title: 'Active Recall Builder',
      description: 'Review at least 5 flashcards using spaced repetition.',
      earned: reviewedCardsCount >= 5,
      progressLabel: `${Math.min(reviewedCardsCount, 5)} / 5 reviewed`,
    },
    {
      id: 'deep_hours',
      title: 'Deep Study Scholar',
      description: 'Log 180+ total minutes of focused learning.',
      earned: totalMinutes >= 180,
      progressLabel: `${Math.min(totalMinutes, 180)} / 180 min`,
    },
    {
      id: 'course_finisher',
      title: 'Curriculum Finisher',
      description: 'Complete 100% of lessons inside any course.',
      earned: completedCoursesCount >= 1,
      progressLabel: completedCoursesCount >= 1 ? 'Completed' : 'Finish 1 course',
    },
  ];
}
