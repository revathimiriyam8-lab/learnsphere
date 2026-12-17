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
            {avgQuizScore !== null ? `${avgQuizScore}%` : '—'}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Study Time Bar Chart */}
        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#172B24]">Daily Study Time</h2>
              <p className="text-xs text-[#4D625A]">
                Dashed line indicates your {dailyGoal}-minute daily goal
              </p>
            </div>
            <span className="font-mono text-xs text-[#237A5D] font-semibold tabular-nums">
              Avg {Math.round(windowMinutes / daysCount)} min/day
            </span>
          </div>

          <svg viewBox="0 0 560 210" className="w-full h-auto" role="img" aria-label="Study time chart">
            <line x1="36" y1="20" x2="36" y2="175" stroke="#E5DDD0" strokeWidth="1" />
            <line x1="36" y1="175" x2="545" y2="175" stroke="#E5DDD0" strokeWidth="1" />

            {/* Daily goal dashed line */}
            {(() => {
              const goalY = 175 - (dailyGoal / maxMinutes) * 145;
              return (
                <line
                  x1="36"
                  y1={goalY}
                  x2="545"
                  y2={goalY}
                  stroke="#C8522E"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
              );
            })()}

            {dailySeries.map((d, idx) => {
              const slotW = 505 / dailySeries.length;
              const barW = Math.max(6, Math.min(28, slotW * 0.65));
              const x = 40 + idx * slotW + (slotW - barW) / 2;
              const barH = Math.max(2, (d.minutes / maxMinutes) * 145);
              const y = 175 - barH;
              const hitGoal = d.minutes >= dailyGoal;
              const showLabel = reportWindow === 'weekly' || idx % 5 === 0 || idx === dailySeries.length - 1;
              return (
                <g key={d.date}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="3"
                    fill={d.minutes === 0 ? '#EDE6DA' : hitGoal ? '#237A5D' : '#87D5B9'}
                  >
                    <title>
                      {d.date}: {d.minutes} min
                    </title>
                  </rect>
                  {showLabel && (
                    <text
                      x={x + barW / 2}
                      y="194"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#576E65"
                    >
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
            <text x="6" y="26" fontSize="9" fill="#576E65">
              {maxMinutes}m
            </text>
            <text x="12" y="176" fontSize="9" fill="#576E65">
              0m
            </text>
          </svg>
        </div>

        {/* Quiz Performance Trend */}
        <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#172B24]">Quiz Performance Trend</h2>
              <p className="text-xs text-[#4D625A]">Percentage score across recent attempts</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#C8522E]" />
          </div>

          {trendAttempts.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#4D625A]">
              Complete an assessment to view your score trajectory.
            </div>
          ) : (
            <svg viewBox="0 0 380 200" className="w-full h-auto" role="img" aria-label="Quiz score trend">
              <line x1="34" y1="20" x2="34" y2="165" stroke="#E5DDD0" strokeWidth="1" />
              <line x1="34" y1="165" x2="365" y2="165" stroke="#E5DDD0" strokeWidth="1" />
              <text x="4" y="25" fontSize="9" fill="#576E65">100%</text>
              <text x="10" y="95" fontSize="9" fill="#576E65">50%</text>
              <text x="16" y="166" fontSize="9" fill="#576E65">0%</text>

              {trendAttempts.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#C8522E"
                  strokeWidth="2.5"
                  points={trendAttempts
                    .map((a, i) => {
                      const x = 44 + (i / (trendAttempts.length - 1)) * 306;
                      const y = 165 - (a.percentage / 100) * 140;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}

              {trendAttempts.map((a, i) => {
                const x =
                  trendAttempts.length === 1
                    ? 195
                    : 44 + (i / (trendAttempts.length - 1)) * 306;
                const y = 165 - (a.percentage / 100) * 140;
                return (
                  <g key={a.id}>
                    <circle cx={x} cy={y} r="4.5" fill="#237A5D" stroke="#FFFFFF" strokeWidth="1.5">
                      <title>
                        {a.quizTitle}: {a.percentage}%
                      </title>
                    </circle>
                    <text x={x} y="184" textAnchor="middle" fontSize="9" fill="#576E65">
                      #{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          <p className="text-xs text-[#4D625A] pt-2 border-t border-[#F0EAE0] font-mono tabular-nums">
            Total flashcards mastered (2+ reps):{' '}
            <strong className="text-[#172B24]">
              {flashcards.filter((f) => f.repetitions >= 2).length} / {flashcards.length}
            </strong>
          </p>
        </div>
      </div>

      {/* Topic-Level Progress & Course Completion */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5DDD0]">
          <h2 className="font-display text-lg font-bold text-[#172B24]">Topic-Level Progress</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5EFE4] border-b border-[#E5DDD0] text-xs font-semibold text-[#4D625A]">
              <tr>
                <th className="px-6 py-3">Topic</th>
                <th className="px-6 py-3 text-right">Study Time ({reportWindow === 'weekly' ? '7d' : '30d'})</th>
                <th className="px-6 py-3 text-right">Lessons Completed</th>
                <th className="px-6 py-3 text-right">Quiz Accuracy</th>
                <th className="px-6 py-3">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {topicBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-[#4D625A]">
                    No topic progress recorded yet. Complete a lesson, quiz, or study session to populate this table.
                  </td>
                </tr>
              ) : (
                topicBreakdown.map((t) => {
                  const pct =
                    t.lessonsTotal === 0 ? 0 : Math.round((t.lessonsDone / t.lessonsTotal) * 100);
                  const avg =
                    t.quizScores.length > 0
                      ? `${Math.round(t.quizScores.reduce((s, x) => s + x, 0) / t.quizScores.length)}%`
                      : '—';
                  return (
                    <tr key={t.topic}>
                      <td className="px-6 py-3.5 font-semibold text-[#172B24]">{t.topic}</td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums">{t.minutes} min</td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums">
                        {t.lessonsDone} / {t.lessonsTotal}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums">{avg}</td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-28 h-2 rounded-full bg-[#F5EFE4] overflow-hidden">
                            <div className="h-full bg-[#237A5D]" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#4D625A]">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
