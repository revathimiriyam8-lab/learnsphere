import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  Flag,
  Play,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';
import { Question, QuestionType, Quiz, QuizAnswerRecord, QuizAttempt } from '../types/learnsphere';

interface AssessmentsViewProps {
  initialQuizId?: string | null;
  onClearInitialQuiz?: () => void;
}

export const AssessmentsView: React.FC<AssessmentsViewProps> = ({
  initialQuizId,
  onClearInitialQuiz,
}) => {
  const { currentUser, courses, quizzes, quizAttempts, saveQuiz, deleteQuiz, saveQuizAttempt, logStudyMinutes } =
    useLearnSphere();

  const [viewMode, setViewMode] = useState<'hub' | 'builder' | 'runner' | 'review'>('hub');
  const [hubTab, setHubTab] = useState<'quizzes' | 'history'>('quizzes');
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);

  // History filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'passed' | 'grading' | 'review'>('all');

  // Builder state
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [builderError, setBuilderError] = useState('');

  // Runner state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [runnerAnswers, setRunnerAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAtIso, setStartedAtIso] = useState('');
  const submittedGuardRef = useRef(false);

  // Review state & controlled manual grading drafts
  const [reviewAttemptId, setReviewAttemptId] = useState<string | null>(null);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { points: number; feedback: string }>>({});
  const [gradeSavedId, setGradeSavedId] = useState<string | null>(null);

  const reviewAttempt = useMemo(
    () => quizAttempts.find((a) => a.id === reviewAttemptId) || null,
    [quizAttempts, reviewAttemptId]
  );

  useEffect(() => {
    if (!reviewAttempt) return;
    const init: Record<string, { points: number; feedback: string }> = {};
    for (const ans of reviewAttempt.answers) {
      init[ans.questionId] = {
        points: ans.pointsEarned,
        feedback: ans.manualFeedback || '',
      };
    }
    setGradeDrafts(init);
  }, [reviewAttempt]);

  const startExam = useCallback((quiz: Quiz) => {
    submittedGuardRef.current = false;
    setActiveQuiz(quiz);
    setRunnerAnswers({});
    setFlaggedIds(new Set());
    setCurrentIdx(0);
    setSecondsLeft(Math.max(1, quiz.timeLimitMinutes) * 60);
    setStartedAtIso(new Date().toISOString());
    setViewMode('runner');
  }, []);

  useEffect(() => {
    if (initialQuizId) {
      const target = quizzes.find((q) => q.id === initialQuizId);
      if (target) {
        startExam(target);
      }
      onClearInitialQuiz?.();
    }
  }, [initialQuizId, quizzes, onClearInitialQuiz, startExam]);

  const submitExam = useCallback(async () => {
    if (!activeQuiz || !currentUser || submittedGuardRef.current) return;
    submittedGuardRef.current = true;

    const totalDuration = Math.max(1, activeQuiz.timeLimitMinutes * 60 - secondsLeft);
    let objectiveScore = 0;
    let objectiveMax = 0;
    let maxScore = 0;
    let needsManualReview = false;

    const answerRecords: QuizAnswerRecord[] = activeQuiz.questions.map((q) => {
      const raw = (runnerAnswers[q.id] || '').trim();
      maxScore += q.points;

      if (q.type === 'short_answer') {
        needsManualReview = true;
        return {
          questionId: q.id,
          userAnswer: raw,
          pointsEarned: 0,
          maxPoints: q.points,
          evaluated: false,
        };
      }

      objectiveMax += q.points;
      let isCorrect = false;
      if (q.type === 'fill_blank') {
        const accepted = [q.correctAnswer, ...(q.acceptedAnswers || [])].map((s) =>
          s.trim().toLowerCase()
        );
        isCorrect = accepted.includes(raw.toLowerCase());
      } else {
        isCorrect = raw === q.correctAnswer;
      }

      const earned = isCorrect ? q.points : 0;
      objectiveScore += earned;

      return {
        questionId: q.id,
        userAnswer: raw,
        isCorrect,
        pointsEarned: earned,
        maxPoints: q.points,
        evaluated: true,
      };
    });

    const totalScore = objectiveScore;
    const percentage = maxScore === 0 ? 0 : Math.round((totalScore / maxScore) * 100);
    const attempt: QuizAttempt = {
      id: `attempt_${Date.now()}`,
      userId: currentUser.id,
      quizId: activeQuiz.id,
      quizTitle: activeQuiz.title,
      courseId: activeQuiz.courseId,
      topic: activeQuiz.topic,
      startedAt: startedAtIso || new Date().toISOString(),
      submittedAt: new Date().toISOString(),
      durationSeconds: totalDuration,
      answers: answerRecords,
      objectiveScore,
      objectiveMax,
      totalScore,
      maxScore,
      percentage,
      passed: !needsManualReview && percentage >= activeQuiz.passingScore,
      needsManualReview,
    };

    await saveQuizAttempt(attempt);
    await logStudyMinutes({
      minutes: Math.max(1, Math.round(totalDuration / 60)),
      topic: activeQuiz.topic,
      courseId: activeQuiz.courseId,
      activityType: 'quiz',
    });
    setReviewAttemptId(attempt.id);
    setViewMode('review');
  }, [activeQuiz, currentUser, secondsLeft, runnerAnswers, startedAtIso, saveQuizAttempt, logStudyMinutes]);

  // Stable 1s countdown interval during active exam
  useEffect(() => {
    if (viewMode !== 'runner') return;
    const timer = window.setInterval(() => {
