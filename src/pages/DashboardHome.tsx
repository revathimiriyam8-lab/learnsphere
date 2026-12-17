import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Layers,
  Target,
} from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';
import { computeAchievements, computeCourseProgress, computeStreaks } from '../utils/analytics';
import { getTodayIsoDate } from '../utils/spacedRepetition';
import { WorkspaceTab } from '../components/AppShell';

interface DashboardHomeProps {
  onOpenCourse: (courseId: string, lessonId?: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({ onOpenCourse, onNavigateTab }) => {
  const { currentUser, courses, quizAttempts, flashcards, studySessions, studyLogs, saveStudySession } =
    useLearnSphere();

  const today = getTodayIsoDate();
  const enrolledCourses = courses.filter((c) => c.enrolled);
  const { currentStreak, longestStreak } = computeStreaks(studyLogs);
  const todayMinutes = studyLogs.filter((l) => l.date === today).reduce((s, l) => s + l.minutes, 0);
  const dailyGoal = currentUser?.dailyGoalMinutes || 45;
  const dailyPct = Math.min(100, Math.round((todayMinutes / dailyGoal) * 100));

  const dueFlashcards = flashcards.filter((f) => f.dueDate <= today);
  const avgQuizScore =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((s, a) => s + a.percentage, 0) / quizAttempts.length)
      : null;

  // Continue learning: find first incomplete lesson from enrolled courses
  let continueTarget: {
    courseId: string;
    courseTitle: string;
    lessonId: string;
    lessonTitle: string;
    moduleTitle: string;
    durationMinutes: number;
    coursePercent: number;
  } | null = null;

  for (const c of enrolledCourses) {
    const prog = computeCourseProgress(c);
    if (c.lastAccessedLessonId) {
      for (const m of c.modules) {
        const l = m.lessons.find((x) => x.id === c.lastAccessedLessonId && !x.completed);
        if (l) {
          continueTarget = {
            courseId: c.id,
            courseTitle: c.title,
            lessonId: l.id,
            lessonTitle: l.title,
            moduleTitle: m.title,
            durationMinutes: l.durationMinutes,
            coursePercent: prog.percent,
          };
          break;
        }
      }
    }
    if (continueTarget) break;
    for (const m of c.modules) {
      const l = m.lessons.find((x) => !x.completed);
      if (l) {
        continueTarget = {
          courseId: c.id,
          courseTitle: c.title,
          lessonId: l.id,
          lessonTitle: l.title,
          moduleTitle: m.title,
          durationMinutes: l.durationMinutes,
          coursePercent: prog.percent,
        };
        break;
      }
    }
    if (continueTarget) break;
  }

  const upcomingSessions = studySessions.filter((s) => !s.completed && s.date >= today).slice(0, 4);
  const recentAttempts = quizAttempts.slice(0, 4);
  const achievements = computeAchievements({
    courses,
    attempts: quizAttempts,
    flashcards,
    logs: studyLogs,
  });

  // Weekly quiz goal progress (last 7 days)
  const sevenDaysAgoMs = Date.now() - 7 * 86400000;
  const weeklyQuizzesCount = quizAttempts.filter(
    (a) => new Date(a.submittedAt).getTime() >= sevenDaysAgoMs
  ).length;
  const weeklyQuizGoal = currentUser?.weeklyQuizGoal || 3;

  return (
    <div className="space-y-8">
      {/* Greeting & Continue Learning */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#EEF9F4] border border-[#C6E8D9] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#237A5D] mb-1.5">Continue Learning</p>
            {continueTarget ? (
              <>
                <h1 className="font-display text-2xl font-bold text-[#172B24] mb-1">
                  {continueTarget.lessonTitle}
                </h1>
                <p className="text-sm text-[#334C43] mb-4">
                  {continueTarget.courseTitle} · {continueTarget.moduleTitle} ·{' '}
                  <span className="font-mono tabular-nums">{continueTarget.durationMinutes} min</span>
                </p>
              </>
            ) : (
