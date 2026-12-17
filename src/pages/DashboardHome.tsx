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
              <>
                <h1 className="font-display text-2xl font-bold text-[#172B24] mb-1">
                  Welcome back, {currentUser?.name.split(' ')[0]}
                </h1>
                <p className="text-sm text-[#334C43] mb-4">
                  All lessons in your enrolled courses are complete, or enroll in another curriculum to begin.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#C6E8D9]">
            {continueTarget ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-36 h-2 rounded-full bg-white overflow-hidden border border-[#C6E8D9]">
                    <div
                      className="h-full bg-[#237A5D]"
                      style={{ width: `${continueTarget.coursePercent}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#1B614A] tabular-nums">
                    {continueTarget.coursePercent}% complete
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCourse(continueTarget!.courseId, continueTarget!.lessonId)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Resume Lesson
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab('courses')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Browse & Create Courses
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Study Streaks & Today's Focus Goal */}
        <div className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[#C8522E]">Study Streaks</span>
              <Flame className="w-4 h-4 text-[#C8522E]" />
            </div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="font-mono text-3xl font-bold text-[#172B24] tabular-nums">
                {currentStreak}
              </span>
              <span className="text-sm text-[#4D625A]">day active streak</span>
            </div>
            <p className="text-xs text-[#4D625A]">
              Longest recorded streak:{' '}
              <span className="font-mono font-semibold text-[#172B24] tabular-nums">{longestStreak} days</span>
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[#F0EAE0]">
            <div className="flex items-center justify-between text-xs font-medium text-[#172B24] mb-1.5">
              <span>Today’s Study Goal</span>
              <span className="font-mono tabular-nums">
                {todayMinutes} / {dailyGoal} min
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#F5EFE4] overflow-hidden">
              <div className="h-full bg-[#C8522E] transition-all" style={{ width: `${dailyPct}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* 4-Card Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Enrolled Courses</span>
            <BookOpen className="w-4 h-4 text-[#237A5D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">{enrolledCourses.length}</p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Quiz Average</span>
            <ClipboardCheck className="w-4 h-4 text-[#237A5D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">
            {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('tools')}
          className="bg-white border border-[#E5DDD0] hover:border-[#237A5D] rounded-xl p-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Cards Due Today</span>
            <Layers className="w-4 h-4 text-[#C8522E]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#C8522E] tabular-nums">{dueFlashcards.length}</p>
        </button>

        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Achievements</span>
            <Award className="w-4 h-4 text-[#237A5D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">
            {achievements.filter((a) => a.earned).length} / {achievements.length}
          </p>
        </div>
      </section>
