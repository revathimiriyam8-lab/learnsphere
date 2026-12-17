import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Clock, Download, Flame, TrendingUp } from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';
import { computeCourseProgress, computeStreaks } from '../utils/analytics';
import { addDaysIsoDate, getTodayIsoDate } from '../utils/spacedRepetition';

export const AnalyticsView: React.FC = () => {
  const { currentUser, courses, quizAttempts, flashcards, studyLogs } = useLearnSphere();
  const [reportWindow, setReportWindow] = useState<'weekly' | 'monthly'>('weekly');

  const today = getTodayIsoDate();
  const daysCount = reportWindow === 'weekly' ? 7 : 30;
  const dailyGoal = currentUser?.dailyGoalMinutes || 45;

  const { currentStreak, longestStreak } = useMemo(() => computeStreaks(studyLogs), [studyLogs]);

  const dailySeries = useMemo(() => {
    const arr: Array<{ date: string; label: string; minutes: number }> = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const iso = addDaysIsoDate(today, -i);
      const mins = studyLogs.filter((l) => l.date === iso).reduce((s, l) => s + l.minutes, 0);
      arr.push({
        date: iso,
        label: iso.slice(5),
        minutes: mins,
      });
    }
    return arr;
  }, [daysCount, today, studyLogs]);

  const windowStartIso = dailySeries[0]?.date || today;
  const windowMinutes = dailySeries.reduce((s, d) => s + d.minutes, 0);
  const windowQuizzes = quizAttempts.filter((a) => a.submittedAt.slice(0, 10) >= windowStartIso);
  const avgQuizScore =
    windowQuizzes.length > 0
      ? Math.round(windowQuizzes.reduce((s, a) => s + a.percentage, 0) / windowQuizzes.length)
      : quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((s, a) => s + a.percentage, 0) / quizAttempts.length)
      : null;

  const totalLessons = courses.reduce(
    (s, c) => s + c.modules.reduce((ms, m) => ms + m.lessons.length, 0),
    0
  );
  const completedLessons = courses.reduce(
    (s, c) => s + c.modules.reduce((ms, m) => ms + m.lessons.filter((l) => l.completed).length, 0),
    0
  );
  const overallCompletion = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);

  // Topic-level progress
  const topicBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { topic: string; minutes: number; lessonsDone: number; lessonsTotal: number; quizScores: number[] }
    >();

    for (const c of courses) {
      const cur = map.get(c.category) || {
        topic: c.category,
        minutes: 0,
        lessonsDone: 0,
        lessonsTotal: 0,
        quizScores: [],
      };
      const prog = computeCourseProgress(c);
      cur.lessonsDone += prog.completedLessons;
      cur.lessonsTotal += prog.totalLessons;
      map.set(c.category, cur);
    }

    for (const log of studyLogs) {
      if (log.date < windowStartIso) continue;
      const cur = map.get(log.topic) || {
        topic: log.topic,
        minutes: 0,
        lessonsDone: 0,
        lessonsTotal: 0,
        quizScores: [],
      };
      cur.minutes += log.minutes;
      map.set(log.topic, cur);
    }

    for (const att of quizAttempts) {
      const cur = map.get(att.topic) || {
        topic: att.topic,
        minutes: 0,
        lessonsDone: 0,
        lessonsTotal: 0,
        quizScores: [],
      };
      cur.quizScores.push(att.percentage);
      map.set(att.topic, cur);
    }

    return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
  }, [courses, studyLogs, quizAttempts, windowStartIso]);

  const maxMinutes = Math.max(dailyGoal, ...dailySeries.map((d) => d.minutes), 30);

  // Quiz trend series (oldest -> newest, up to 10)
  const trendAttempts = useMemo(() => [...quizAttempts].slice(0, 10).reverse(), [quizAttempts]);

  const exportCsvReport = () => {
    const rows = [
      ['LearnSphere Analytics Report', reportWindow === 'weekly' ? 'Last 7 Days' : 'Last 30 Days'],
      ['Learner', currentUser?.name || ''],
      ['Generated At', new Date().toISOString()],
      [],
      ['Date', 'Study Minutes'],
      ...dailySeries.map((d) => [d.date, String(d.minutes)]),
      [],
      ['Topic', 'Minutes in Window', 'Lessons Completed', 'Total Lessons', 'Avg Quiz %'],
      ...topicBreakdown.map((t) => [
        t.topic,
        String(t.minutes),
        String(t.lessonsDone),
        String(t.lessonsTotal),
        t.quizScores.length
          ? `${Math.round(t.quizScores.reduce((s, x) => s + x, 0) / t.quizScores.length)}%`
          : 'N/A',
      ]),
    ];

    const csv = rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnsphere-${reportWindow}-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B24]">Learning Analytics & Reports</h1>
          <p className="text-sm text-[#4D625A]">
            Inspect course completion, quiz performance, study duration, streaks, and topic mastery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => setReportWindow('weekly')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                reportWindow === 'weekly' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
              }`}
            >
              Weekly Report (7d)
            </button>
            <button
              type="button"
              onClick={() => setReportWindow('monthly')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                reportWindow === 'monthly' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
              }`}
            >
              Monthly Report (30d)
            </button>
          </div>

          <button
            type="button"
            onClick={exportCsvReport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Report
          </button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>{reportWindow === 'weekly' ? '7-Day' : '30-Day'} Study Time</span>
            <Clock className="w-4 h-4 text-[#237A5D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">
            {Math.floor(windowMinutes / 60)}h {windowMinutes % 60}m
          </p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Active / Best Streak</span>
            <Flame className="w-4 h-4 text-[#C8522E]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">
            {currentStreak}d <span className="text-sm font-normal text-[#4D625A]">/ {longestStreak}d</span>
          </p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Course Completion</span>
            <BarChart3 className="w-4 h-4 text-[#237A5D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#237A5D] tabular-nums">{overallCompletion}%</p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#4D625A] mb-1">
            <span>Quiz Performance</span>
            <Award className="w-4 h-4 text-[#C8522E]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums">
