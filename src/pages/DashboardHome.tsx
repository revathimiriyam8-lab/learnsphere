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

      {/* Enrolled Courses Progress */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-[#172B24]">Enrolled Courses & Progress</h2>
          <button
            type="button"
            onClick={() => onNavigateTab('courses')}
            className="text-xs font-semibold text-[#237A5D] hover:text-[#1B614A] cursor-pointer"
          >
            Manage All Courses
          </button>
        </div>

        {enrolledCourses.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center">
            <p className="text-sm text-[#4D625A] mb-4">You are not enrolled in any courses yet.</p>
            <button
              type="button"
              onClick={() => onNavigateTab('courses')}
              className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-sm font-semibold cursor-pointer"
            >
              Browse or Create a Course
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {enrolledCourses.map((course) => {
              const prog = computeCourseProgress(course);
              return (
                <article
                  key={course.id}
                  className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="h-36 bg-[#F5EFE4] border-b border-[#E5DDD0] overflow-hidden">
                    <img
                      src={course.coverImage}
                      alt={course.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#4D625A] mb-1.5">
                        <span>{course.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.difficulty}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#172B24] mb-3">
                        {course.title}
                      </h3>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1.5">
                        <span className="font-mono tabular-nums">
                          {prog.completedLessons}/{prog.totalLessons} lessons
                        </span>
                        <span className="font-mono font-semibold text-[#237A5D] tabular-nums">
                          {prog.percent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F5EFE4] overflow-hidden mb-4">
                        <div className="h-full bg-[#237A5D]" style={{ width: `${prog.percent}%` }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenCourse(course.id)}
                        className="w-full py-2 px-3 rounded-lg bg-[#FBF7F0] hover:bg-[#EEF9F4] border border-[#E5DDD0] text-xs font-semibold text-[#172B24] transition-colors cursor-pointer"
                      >
                        Open Course Studio
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Study Sessions & Recent Quizzes */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#237A5D]" />
              <h2 className="font-display text-lg font-bold text-[#172B24]">Upcoming Study Sessions</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('tools')}
              className="text-xs font-semibold text-[#237A5D] cursor-pointer"
            >
              Open Planner
            </button>
          </div>

          {upcomingSessions.length === 0 ? (
            <p className="text-sm text-[#4D625A]">No upcoming study sessions scheduled.</p>
          ) : (
            <div className="divide-y divide-[#F0EAE0]">
              {upcomingSessions.map((sess) => (
                <div key={sess.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172B24] truncate">{sess.title}</p>
                    <p className="text-xs text-[#4D625A] font-mono tabular-nums mt-0.5">
                      {sess.date} · {sess.startTime} · {sess.durationMinutes} min
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => saveStudySession({ ...sess, completed: true })}
                    className="px-3 py-1.5 rounded-lg bg-[#EEF9F4] hover:bg-[#DCF2E9] text-xs font-semibold text-[#1B614A] cursor-pointer whitespace-nowrap"
                  >
                    Mark Done
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#C8522E]" />
              <h2 className="font-display text-lg font-bold text-[#172B24]">Recent Quizzes</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('assessments')}
              className="text-xs font-semibold text-[#237A5D] cursor-pointer"
            >
              View Assessments
            </button>
          </div>

          {recentAttempts.length === 0 ? (
            <p className="text-sm text-[#4D625A]">No completed quizzes yet. Try an assessment to track scores.</p>
          ) : (
            <div className="divide-y divide-[#F0EAE0]">
              {recentAttempts.map((att) => (
                <div key={att.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172B24] truncate">{att.quizTitle}</p>
                    <p className="text-xs text-[#4D625A] mt-0.5">
                      {att.topic} · {new Date(att.submittedAt).toLocaleDateString()}
                      {att.needsManualReview ? ' · Manual review pending' : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-[#172B24] tabular-nums">
                      {att.percentage}%
                    </p>
                    <p className={`text-xs font-medium ${att.passed ? 'text-[#237A5D]' : 'text-[#C8522E]'}`}>
                      {att.passed ? 'Passed' : 'Review'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Personal Learning Goals & Achievements */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#237A5D]" />
            <h2 className="font-display text-lg font-bold text-[#172B24]">Personal Learning Goals</h2>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-[#172B24] mb-1">
              <span>Daily Study Target</span>
              <span className="font-mono tabular-nums">
                {todayMinutes} / {dailyGoal} min
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#F5EFE4] overflow-hidden">
              <div className="h-full bg-[#237A5D]" style={{ width: `${dailyPct}%` }} />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-[#172B24] mb-1">
              <span>Weekly Assessments</span>
              <span className="font-mono tabular-nums">
                {weeklyQuizzesCount} / {weeklyQuizGoal} quizzes
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#F5EFE4] overflow-hidden">
              <div
                className="h-full bg-[#C8522E]"
                style={{ width: `${Math.min(100, Math.round((weeklyQuizzesCount / weeklyQuizGoal) * 100))}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="text-xs font-semibold text-[#237A5D] hover:underline cursor-pointer"
          >
            Adjust goals in Profile Settings
          </button>
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-4 h-4 text-[#C8522E]" />
            <h2 className="font-display text-lg font-bold text-[#172B24]">Achievements</h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`p-3.5 rounded-xl border ${
                  ach.earned
                    ? 'bg-[#EEF9F4] border-[#C6E8D9]'
                    : 'bg-[#FBF7F0] border-[#E5DDD0] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-[#172B24]">{ach.title}</p>
                  {ach.earned && <CheckCircle2 className="w-4 h-4 text-[#237A5D] shrink-0" />}
                </div>
                <p className="text-xs text-[#4D625A] mb-2">{ach.description}</p>
                <p className="font-mono text-xs font-medium text-[#237A5D] tabular-nums">
                  {ach.progressLabel}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
