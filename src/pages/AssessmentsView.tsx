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
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === 'runner' && secondsLeft === 0 && !submittedGuardRef.current) {
      submitExam();
    }
  }, [viewMode, secondsLeft, submitExam]);

  const openNewQuizBuilder = () => {
    if (!currentUser) return;
    setBuilderError('');
    const fresh: Quiz = {
      id: `quiz_${Date.now()}`,
      userId: currentUser.id,
      courseId: courses[0]?.id,
      title: 'New Custom Assessment',
      description: 'Test understanding across objective and open-ended questions.',
      topic: courses[0]?.category || 'General',
      timeLimitMinutes: 15,
      passingScore: 70,
      createdAt: new Date().toISOString(),
      questions: [
        {
          id: `q_${Date.now()}`,
          type: 'mcq',
          prompt: 'Sample multiple-choice question prompt',
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctAnswer: 'Option A',
          explanation: 'Explain why Option A is correct.',
          points: 2,
        },
      ],
    };
    setEditingQuiz(fresh);
    setViewMode('builder');
  };

  const handleSaveQuizValidated = async () => {
    if (!editingQuiz) return;
    setBuilderError('');
    if (!editingQuiz.title.trim()) {
      setBuilderError('Assessment title is required.');
      return;
    }
    if (editingQuiz.questions.length === 0) {
      setBuilderError('Add at least one question before saving.');
      return;
    }
    for (let i = 0; i < editingQuiz.questions.length; i++) {
      const q = editingQuiz.questions[i];
      if (!q.prompt.trim()) {
        setBuilderError(`Question ${i + 1} is missing a prompt.`);
        return;
      }
      if (!q.correctAnswer.trim()) {
        setBuilderError(`Question ${i + 1} needs a reference or correct answer.`);
        return;
      }
    }
    await saveQuiz(editingQuiz);
    setEditingQuiz(null);
    setViewMode('hub');
  };

  const handleManualGrade = async (questionId: string) => {
    if (!reviewAttempt) return;
    const draft = gradeDrafts[questionId];
    if (!draft) return;
    const linkedQuiz = quizzes.find((q) => q.id === reviewAttempt.quizId);
    const passingScore = linkedQuiz?.passingScore ?? 70;

    const updatedAnswers = reviewAttempt.answers.map((ans) =>
      ans.questionId !== questionId
        ? ans
        : {
            ...ans,
            pointsEarned: Math.max(0, Math.min(ans.maxPoints, draft.points)),
            isCorrect: draft.points >= ans.maxPoints / 2,
            manualFeedback: draft.feedback.trim() || 'Evaluated against rubric',
            evaluated: true,
          }
    );

    const totalScore = updatedAnswers.reduce((s, a) => s + a.pointsEarned, 0);
    const maxScore = reviewAttempt.maxScore;
    const percentage = maxScore === 0 ? 0 : Math.round((totalScore / maxScore) * 100);
    const needsManualReview = updatedAnswers.some((a) => !a.evaluated);

    await saveQuizAttempt({
      ...reviewAttempt,
      answers: updatedAnswers,
      totalScore,
      percentage,
      needsManualReview,
      passed: !needsManualReview && percentage >= passingScore,
    });
    setGradeSavedId(questionId);
    window.setTimeout(() => setGradeSavedId(null), 2000);
  };

  const filteredAttempts = useMemo(() => {
    return quizAttempts.filter((att) => {
      if (historyFilter === 'passed' && (!att.passed || att.needsManualReview)) return false;
      if (historyFilter === 'grading' && !att.needsManualReview) return false;
      if (historyFilter === 'review' && (att.passed || att.needsManualReview)) return false;
      if (historySearch.trim()) {
        const q = historySearch.toLowerCase();
        return att.quizTitle.toLowerCase().includes(q) || att.topic.toLowerCase().includes(q);
      }
      return true;
    });
  }, [quizAttempts, historyFilter, historySearch]);

  // ---------- Timed Exam Runner ----------
  if (viewMode === 'runner' && activeQuiz) {
    const q = activeQuiz.questions[currentIdx];
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const lowTime = secondsLeft <= 60;

    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#237A5D]">{activeQuiz.topic}</p>
            <h1 className="font-display text-xl font-bold text-[#172B24]">{activeQuiz.title}</h1>
          </div>

          <div className="flex items-center gap-4">
            <div
              className={`px-3.5 py-2 rounded-lg border font-mono text-sm font-bold tabular-nums flex items-center gap-2 ${
                lowTime
                  ? 'bg-[#FFF3ED] border-[#E59C82] text-[#A43F21]'
                  : 'bg-[#EEF9F4] border-[#C6E8D9] text-[#1B614A]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <button
              type="button"
              onClick={submitExam}
              className="px-4 py-2 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer"
            >
              Submit Assessment
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-5">
            {q ? (
              <>
                <div className="flex items-center justify-between text-xs text-[#4D625A]">
                  <span>
                    Question {currentIdx + 1} of {activeQuiz.questions.length} ·{' '}
                    {q.type === 'mcq'
                      ? 'Multiple Choice'
                      : q.type === 'true_false'
                      ? 'True / False'
                      : q.type === 'fill_blank'
                      ? 'Fill in the Blank'
                      : 'Short Answer (Manual Evaluation)'}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums">{q.points} pts</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFlaggedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(q.id)) next.delete(q.id);
                          else next.add(q.id);
                          return next;
                        })
                      }
                      className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                        flaggedIds.has(q.id) ? 'text-[#C8522E]' : 'text-[#4D625A]'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {flaggedIds.has(q.id) ? 'Flagged' : 'Flag'}
                    </button>
                  </div>
                </div>

                <p className="font-display text-lg font-semibold text-[#172B24] leading-snug">{q.prompt}</p>

                {(q.type === 'mcq' || q.type === 'true_false') && (
                  <div className="space-y-2.5">
                    {(q.type === 'true_false' ? ['True', 'False'] : q.options || []).map((opt) => {
                      const chosen = runnerAnswers[q.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setRunnerAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`w-full px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                            chosen
                              ? 'bg-[#EEF9F4] border-[#237A5D] text-[#172B24]'
                              : 'border-[#E5DDD0] bg-[#FBF7F0] text-[#334C43] hover:border-[#237A5D]/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.type === 'fill_blank' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#4D625A] mb-1.5">
                      Your Answer
                    </label>
                    <input
                      type="text"
                      value={runnerAnswers[q.id] || ''}
                      onChange={(e) => setRunnerAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your exact answer..."
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                    />
                  </div>
                )}

                {q.type === 'short_answer' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#4D625A] mb-1.5">
                      Written Response (Evaluated against rubric after submission)
                    </label>
                    <textarea
                      rows={5}
                      value={runnerAnswers[q.id] || ''}
                      onChange={(e) => setRunnerAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Write a clear explanation..."
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                    />
                  </div>
                )}

                <div className="pt-4 border-t border-[#E5DDD0] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="px-4 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  {currentIdx < activeQuiz.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => i + 1)}
                      className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
                    >
                      Next Question
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={submitExam}
                      className="px-4 py-2 rounded-lg bg-[#C8522E] text-white text-xs font-semibold cursor-pointer"
                    >
                      Finish & Score
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {/* Question Grid Navigator */}
          <aside className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#172B24]">Question Navigator</h2>
            <div className="grid grid-cols-5 gap-2">
              {activeQuiz.questions.map((item, idx) => {
                const answered = Boolean((runnerAnswers[item.id] || '').trim());
                const flagged = flaggedIds.has(item.id);
                const active = idx === currentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-9 rounded-lg font-mono text-xs font-semibold border cursor-pointer tabular-nums ${
                      active
                        ? 'border-[#172B24] bg-[#172B24] text-white'
                        : flagged
                        ? 'border-[#E59C82] bg-[#FFF3ED] text-[#A43F21]'
                        : answered
                        ? 'border-[#C6E8D9] bg-[#EEF9F4] text-[#1B614A]'
                        : 'border-[#E5DDD0] bg-[#FBF7F0] text-[#4D625A]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="w-full py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold text-[#4D625A] hover:text-[#172B24] cursor-pointer"
            >
              Exit Without Submitting
            </button>
          </aside>
        </div>
      </div>
    );
  }

  // ---------- Attempt Review & Manual Short-Answer Evaluation ----------
  if (viewMode === 'review' && reviewAttempt) {
    const linkedQuiz = quizzes.find((q) => q.id === reviewAttempt.quizId);
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#237A5D]">Assessment Review · {reviewAttempt.topic}</p>
            <h1 className="font-display text-2xl font-bold text-[#172B24]">{reviewAttempt.quizTitle}</h1>
            <p className="text-xs text-[#4D625A] mt-1 font-mono tabular-nums">
              Duration: {Math.floor(reviewAttempt.durationSeconds / 60)}m {reviewAttempt.durationSeconds % 60}s ·
              Objective: {reviewAttempt.objectiveScore}/{reviewAttempt.objectiveMax} pts
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="font-mono text-3xl font-bold text-[#172B24] tabular-nums">
                {reviewAttempt.percentage}%
              </p>
              <p
                className={`text-xs font-semibold ${
                  reviewAttempt.needsManualReview
                    ? 'text-[#C8522E]'
                    : reviewAttempt.passed
                    ? 'text-[#237A5D]'
                    : 'text-[#A43F21]'
                }`}
              >
                {reviewAttempt.needsManualReview
                  ? 'Pending Short-Answer Grading'
                  : reviewAttempt.passed
                  ? 'Passed'
                  : 'Below Passing Target'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
            >
              Back to Assessments
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {reviewAttempt.answers.map((ans, idx) => {
            const q = linkedQuiz?.questions.find((x) => x.id === ans.questionId);
            const draft = gradeDrafts[ans.questionId] || {
              points: ans.pointsEarned,
              feedback: ans.manualFeedback || '',
            };
            return (
              <div key={ans.questionId} className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#4D625A]">
                    Question {idx + 1} · {q?.type === 'short_answer' ? 'Short Answer' : 'Objective'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums">
                    {!ans.evaluated ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-[#C8522E]" />
                        Needs Evaluation (0/{ans.maxPoints})
                      </>
                    ) : ans.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#237A5D]" />
                        {ans.pointsEarned}/{ans.maxPoints} pts
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-[#A43F21]" />
                        {ans.pointsEarned}/{ans.maxPoints} pts
                      </>
                    )}
                  </span>
                </div>

                <p className="font-semibold text-[#172B24]">{q?.prompt || 'Question'}</p>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FBF7F0] border border-[#E5DDD0]">
                    <p className="font-semibold text-[#4D625A] mb-1">Your Response</p>
                    <p className="text-[#172B24]">{ans.userAnswer || '(No response entered)'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#EEF9F4] border border-[#C6E8D9]">
                    <p className="font-semibold text-[#1B614A] mb-1">Reference Answer</p>
                    <p className="text-[#172B24]">{q?.correctAnswer || '—'}</p>
                  </div>
                </div>

                {q?.explanation && (
                  <p className="text-xs text-[#4D625A] bg-[#F5EFE4] p-3 rounded-lg">
                    <strong className="text-[#172B24]">Explanation:</strong> {q.explanation}
                  </p>
                )}

                {q?.type === 'short_answer' && (
                  <div className="p-4 rounded-xl bg-[#FFF3ED] border border-[#F5CBB9] space-y-3">
                    <div className="text-xs text-[#172B24]">
                      <p className="font-semibold text-[#A43F21] mb-1">Manual Evaluation Rubric</p>
                      <p>{q.rubric || 'Evaluate accuracy, clarity, and completeness.'}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="text-xs font-semibold text-[#172B24]">
                        Award Points (0 – {ans.maxPoints}):
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={ans.maxPoints}
                        value={draft.points}
                        onChange={(e) =>
                          setGradeDrafts((prev) => ({
                            ...prev,
                            [ans.questionId]: { ...draft, points: Number(e.target.value) },
                          }))
                        }
                        className="w-20 px-2.5 py-1 rounded-md border border-[#E5DDD0] bg-white font-mono text-xs tabular-nums"
                      />
                      <input
                        type="text"
                        placeholder="Self-evaluation note..."
                        value={draft.feedback}
                        onChange={(e) =>
                          setGradeDrafts((prev) => ({
                            ...prev,
                            [ans.questionId]: { ...draft, feedback: e.target.value },
                          }))
                        }
                        className="flex-1 min-w-[200px] px-3 py-1 rounded-md border border-[#E5DDD0] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleManualGrade(ans.questionId)}
                        className="px-3 py-1.5 rounded-md bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
                      >
                        {gradeSavedId === ans.questionId ? 'Saved' : 'Save Grade'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- Quiz Builder View ----------
  if (viewMode === 'builder' && editingQuiz) {
    const updateQuestion = (qId: string, patch: Partial<Question>) => {
      setEditingQuiz((prev) =>
        prev
          ? {
              ...prev,
              questions: prev.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)),
            }
          : prev
      );
    };

    const addQuestion = (type: QuestionType) => {
      const q: Question = {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type,
        prompt: '',
        options:
          type === 'mcq'
            ? ['Option A', 'Option B', 'Option C', 'Option D']
            : type === 'true_false'
            ? ['True', 'False']
            : undefined,
        correctAnswer: type === 'true_false' ? 'True' : type === 'mcq' ? 'Option A' : '',
        acceptedAnswers: type === 'fill_blank' ? [] : undefined,
        rubric: type === 'short_answer' ? 'Key concepts required for full points.' : undefined,
        explanation: '',
        points: 2,
      };
      setEditingQuiz((prev) => (prev ? { ...prev, questions: [...prev.questions, q] } : prev));
    };

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-2xl font-bold text-[#172B24]">Assessment Builder</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingQuiz(null);
                setViewMode('hub');
              }}
              className="px-4 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveQuizValidated}
              className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
            >
              Save Assessment
            </button>
          </div>
        </div>

        {builderError && (
          <div role="alert" className="p-3.5 rounded-xl bg-[#FFF3ED] border border-[#E59C82] text-xs font-semibold text-[#A43F21]">
            {builderError}
          </div>
        )}

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Quiz Title</label>
              <input
                type="text"
                value={editingQuiz.title}
                onChange={(e) => setEditingQuiz({ ...editingQuiz, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Linked Course</label>
              <select
                value={editingQuiz.courseId || ''}
                onChange={(e) => {
                  const c = courses.find((x) => x.id === e.target.value);
                  setEditingQuiz({
                    ...editingQuiz,
                    courseId: e.target.value || undefined,
                    topic: c?.category || editingQuiz.topic,
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              >
                <option value="">General / Standalone</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Topic Label</label>
              <input
                type="text"
                value={editingQuiz.topic}
                onChange={(e) => setEditingQuiz({ ...editingQuiz, topic: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Time Limit (min)</label>
              <input
                type="number"
                min={1}
                max={180}
                value={editingQuiz.timeLimitMinutes}
                onChange={(e) =>
                  setEditingQuiz({ ...editingQuiz, timeLimitMinutes: Math.max(1, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Passing Score (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                value={editingQuiz.passingScore}
                onChange={(e) =>
                  setEditingQuiz({
                    ...editingQuiz,
                    passingScore: Math.max(10, Math.min(100, Number(e.target.value))),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {editingQuiz.questions.map((q, idx) => (
            <div key={q.id} className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#237A5D]">
                  Q{idx + 1} ·{' '}
                  {q.type === 'mcq'
                    ? 'Multiple Choice'
                    : q.type === 'true_false'
                    ? 'True / False'
                    : q.type === 'fill_blank'
                    ? 'Fill-in-the-Blank'
                    : 'Short Answer'}
                </span>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-[#4D625A]">
                    Points:{' '}
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={q.points}
                      onChange={(e) => updateQuestion(q.id, { points: Math.max(1, Number(e.target.value)) })}
                      className="w-14 px-2 py-1 rounded border border-[#E5DDD0] font-mono text-xs tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingQuiz({
                        ...editingQuiz,
                        questions: editingQuiz.questions.filter((x) => x.id !== q.id),
                      })
                    }
                    className="p-1.5 text-[#A43F21] hover:bg-[#FFF3ED] rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={q.prompt}
                onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })}
                placeholder="Enter question prompt..."
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />

              {q.type === 'mcq' && (
                <div className="space-y-2">
                  {(q.options || []).map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct_${q.id}`}
                        checked={q.correctAnswer === opt}
                        onChange={() => updateQuestion(q.id, { correctAnswer: opt })}
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...(q.options || [])];
                          const wasCorrect = q.correctAnswer === opt;
                          nextOpts[oIdx] = e.target.value;
                          updateQuestion(q.id, {
                            options: nextOpts,
                            correctAnswer: wasCorrect ? e.target.value : q.correctAnswer,
                          });
                        }}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              {q.type === 'true_false' && (
                <div className="flex items-center gap-4 text-xs">
                  {['True', 'False'].map((val) => (
                    <label key={val} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name={`tf_${q.id}`}
                        checked={q.correctAnswer === val}
                        onChange={() => updateQuestion(q.id, { correctAnswer: val })}
                      />
                      <span>{val}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === 'fill_blank' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#4D625A] mb-1">Exact Answer</label>
                    <input
                      type="text"
                      value={q.correctAnswer}
                      onChange={(e) => updateQuestion(q.id, { correctAnswer: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#4D625A] mb-1">
                      Accepted Variants (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(q.acceptedAnswers || []).join(', ')}
                      onChange={(e) =>
                        updateQuestion(q.id, {
                          acceptedAnswers: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                    />
                  </div>
                </div>
              )}

              {q.type === 'short_answer' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#4D625A] mb-1">Sample Reference Answer</label>
                    <textarea
                      rows={2}
                      value={q.correctAnswer}
                      onChange={(e) => updateQuestion(q.id, { correctAnswer: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#4D625A] mb-1">Grading Rubric</label>
                    <textarea
                      rows={2}
                      value={q.rubric || ''}
                      onChange={(e) => updateQuestion(q.id, { rubric: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#4D625A] mb-1">Answer Explanation</label>
                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                  placeholder="Shown during answer review..."
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                />
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => addQuestion('mcq')}
              className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-semibold cursor-pointer"
            >
              + Multiple Choice
            </button>
            <button
              type="button"
              onClick={() => addQuestion('true_false')}
              className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-semibold cursor-pointer"
            >
              + True / False
            </button>
            <button
              type="button"
              onClick={() => addQuestion('fill_blank')}
              className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-semibold cursor-pointer"
            >
              + Fill-in-the-Blank
            </button>
            <button
              type="button"
              onClick={() => addQuestion('short_answer')}
              className="px-3 py-2 rounded-lg border border-[#F5CBB9] bg-[#FFF3ED] text-xs font-semibold text-[#A43F21] cursor-pointer"
            >
              + Short Answer (Rubric)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Assessments Hub ----------
  const avgScore =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((s, a) => s + a.percentage, 0) / quizAttempts.length)
      : 0;
  const passCount = quizAttempts.filter((a) => a.passed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B24]">Assessment Engine</h1>
          <p className="text-sm text-[#4D625A]">
            Timed examinations, automatic objective scoring, manual short-answer rubrics, and score history.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewQuizBuilder}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          Create Assessment
        </button>
      </div>

      {/* Segmented Hub Tabs */}
      <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
        <button
          type="button"
          onClick={() => setHubTab('quizzes')}
          className={`px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${
            hubTab === 'quizzes' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
          }`}
        >
          Assessments ({quizzes.length})
        </button>
        <button
          type="button"
          onClick={() => setHubTab('history')}
          className={`px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${
            hubTab === 'history' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
          }`}
        >
          Quiz History & Analysis ({quizAttempts.length})
        </button>
      </div>

      {hubTab === 'quizzes' ? (
        quizzes.length === 0 ? (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center">
            <ClipboardCheck className="w-8 h-8 text-[#4D625A] mx-auto mb-3" />
            <h2 className="font-display text-lg font-bold text-[#172B24] mb-1">No assessments created yet</h2>
            <p className="text-sm text-[#4D625A] mb-4">
              Create your first assessment with multiple-choice, true/false, fill-blank, or essay rubric questions.
            </p>
            <button
              type="button"
              onClick={openNewQuizBuilder}
              className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
            >
              Create Assessment
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {quizzes.map((quiz) => {
              const totalPts = quiz.questions.reduce((s, q) => s + q.points, 0);
              const confirming = confirmDeleteQuizId === quiz.id;
              return (
                <article
                  key={quiz.id}
                  className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#4D625A] mb-2">
                      <span>{quiz.topic}</span>
                      <span className="font-mono tabular-nums">
                        {quiz.timeLimitMinutes}m · {quiz.questions.length} Qs
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#172B24] mb-1.5">{quiz.title}</h2>
                    <p className="text-sm text-[#4D625A] mb-4">{quiz.description}</p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#F0EAE0]">
                    <p className="text-xs text-[#4D625A] font-mono tabular-nums">
                      Pass target: {quiz.passingScore}% · Total: {totalPts} pts
                    </p>
                    {confirming ? (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#A43F21]">Delete quiz?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              deleteQuiz(quiz.id);
                              setConfirmDeleteQuizId(null);
                            }}
                            className="px-2.5 py-1 rounded bg-[#C8522E] text-white font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteQuizId(null)}
                            className="px-2 py-1 text-[#4D625A] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startExam(quiz)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Start Timed Exam
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBuilderError('');
                            setEditingQuiz(quiz);
                            setViewMode('builder');
                          }}
                          title="Edit quiz"
                          className="p-2 rounded-lg border border-[#E5DDD0] text-[#172B24] hover:bg-[#F5EFE4] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteQuizId(quiz.id)}
                          title="Delete quiz"
                          className="p-2 rounded-lg border border-[#E5DDD0] text-[#A43F21] hover:bg-[#FFF3ED] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
              <p className="text-xs text-[#4D625A]">Completed Attempts</p>
              <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums mt-1">
                {quizAttempts.length}
              </p>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
              <p className="text-xs text-[#4D625A]">Average Score</p>
              <p className="font-mono text-2xl font-bold text-[#237A5D] tabular-nums mt-1">
                {quizAttempts.length ? `${avgScore}%` : '—'}
              </p>
            </div>
            <div className="bg-white border border-[#E5DDD0] rounded-xl p-4">
              <p className="text-xs text-[#4D625A]">Assessments Passed</p>
              <p className="font-mono text-2xl font-bold text-[#172B24] tabular-nums mt-1">
                {passCount} / {quizAttempts.length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-[#4D625A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter quiz history..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
              />
            </div>
            <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
              {[
                { id: 'all', label: 'All' },
                { id: 'passed', label: 'Passed' },
                { id: 'grading', label: 'Needs Grading' },
                { id: 'review', label: 'Below Target' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id as typeof historyFilter)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    historyFilter === tab.id ? 'bg-white text-[#172B24]' : 'text-[#4D625A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
            {filteredAttempts.length === 0 ? (
              <div className="p-8 text-center">
                <ClipboardCheck className="w-8 h-8 text-[#4D625A] mx-auto mb-2" />
                <p className="text-sm text-[#4D625A]">No matching quiz attempts found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F5EFE4] border-b border-[#E5DDD0] text-xs font-semibold text-[#4D625A]">
                    <tr>
                      <th className="px-5 py-3">Assessment</th>
                      <th className="px-5 py-3">Topic</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3 text-right">Score</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {filteredAttempts.map((att) => (
                      <tr key={att.id} className="hover:bg-[#FBF7F0]">
                        <td className="px-5 py-3 font-semibold text-[#172B24]">{att.quizTitle}</td>
                        <td className="px-5 py-3 text-[#4D625A]">{att.topic}</td>
                        <td className="px-5 py-3 text-[#4D625A] font-mono text-xs tabular-nums">
                          {new Date(att.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                          {att.percentage}% ({att.totalScore}/{att.maxScore})
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold">
                          {att.needsManualReview ? (
                            <span className="text-[#C8522E]">Needs Grading</span>
                          ) : att.passed ? (
                            <span className="text-[#237A5D]">Passed</span>
                          ) : (
                            <span className="text-[#A43F21]">Review</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewAttemptId(att.id);
                              setViewMode('review');
                            }}
                            className="text-xs font-semibold text-[#237A5D] hover:underline cursor-pointer"
                          >
                            {att.needsManualReview ? 'Grade & Review' : 'Review Answers'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
