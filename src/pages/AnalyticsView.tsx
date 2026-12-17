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
