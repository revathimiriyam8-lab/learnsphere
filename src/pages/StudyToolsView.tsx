import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Dumbbell,
  Edit3,
  FileText,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';
import { Flashcard, GlossaryEntry, StudyNote, StudySession } from '../types/learnsphere';
import {
  calculateSm2Next,
  getTodayIsoDate,
  previewIntervals,
  ReviewQuality,
} from '../utils/spacedRepetition';

type ToolTab = 'flashcards' | 'notes' | 'planner' | 'pomodoro' | 'glossary' | 'practice';

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context restriction errors
  }
}

export const StudyToolsView: React.FC = () => {
  const {
    currentUser,
    courses,
    quizzes,
    flashcards,
    notes,
    studySessions,
    glossary,
    studyLogs,
    saveFlashcard,
    deleteFlashcard,
    saveNote,
    deleteNote,
    saveStudySession,
    deleteStudySession,
    saveGlossaryEntry,
    deleteGlossaryEntry,
    logStudyMinutes,
  } = useLearnSphere();

  const [toolTab, setToolTab] = useState<ToolTab>('flashcards');
  const today = getTodayIsoDate();

  // ---------- 1. Flashcards & SM-2 Spaced Repetition ----------
  const [selectedDeck, setSelectedDeck] = useState('All');
  const [cardFlipped, setCardFlipped] = useState(false);
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [showCardBuilder, setShowCardBuilder] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [newCardHint, setNewCardHint] = useState('');
  const [newCardDeck, setNewCardDeck] = useState('Statistical Inference');

  const decks = useMemo(() => {
    const set = new Set(['All', ...flashcards.map((f) => f.deckName)]);
    return Array.from(set);
  }, [flashcards]);

  const deckCards = useMemo(
    () => (selectedDeck === 'All' ? flashcards : flashcards.filter((f) => f.deckName === selectedDeck)),
    [flashcards, selectedDeck]
  );

  const dueQueue = useMemo(() => deckCards.filter((f) => f.dueDate <= today), [deckCards, today]);
  const activeCard = practiceAllMode
    ? deckCards[practiceIdx % Math.max(1, deckCards.length)] || null
    : dueQueue[0] || null;
  const activeIntervals = activeCard ? previewIntervals(activeCard) : null;

  const handleRateCard = async (quality: ReviewQuality) => {
    if (!activeCard) return;
    const next = calculateSm2Next(activeCard, quality);
    await saveFlashcard({
      ...activeCard,
      ...next,
      lastReviewedAt: new Date().toISOString(),
    });
    await logStudyMinutes({
      minutes: 2,
      topic: activeCard.deckName,
      courseId: activeCard.courseId,
      activityType: 'flashcards',
    });
    setCardFlipped(false);
    if (practiceAllMode) {
      setPracticeIdx((i) => i + 1);
    }
  };

  const openEditCard = (card: Flashcard) => {
    setEditingCardId(card.id);
    setNewCardDeck(card.deckName);
    setNewCardFront(card.front);
    setNewCardBack(card.back);
    setNewCardHint(card.hint || '');
    setShowCardBuilder(true);
  };

  const handleSaveFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !newCardFront.trim() || !newCardBack.trim()) return;
    const existing = editingCardId ? flashcards.find((f) => f.id === editingCardId) : null;
    const card: Flashcard = existing
      ? {
          ...existing,
          deckName: newCardDeck.trim() || 'General',
          front: newCardFront.trim(),
          back: newCardBack.trim(),
          hint: newCardHint.trim() || undefined,
        }
      : {
          id: `fc_${Date.now()}`,
          userId: currentUser.id,
          deckName: newCardDeck.trim() || 'General',
          front: newCardFront.trim(),
          back: newCardBack.trim(),
          hint: newCardHint.trim() || undefined,
          intervalDays: 1,
          easeFactor: 2.5,
          repetitions: 0,
          dueDate: today,
          createdAt: new Date().toISOString(),
        };
    await saveFlashcard(card);
    setEditingCardId(null);
    setNewCardFront('');
    setNewCardBack('');
    setNewCardHint('');
    setShowCardBuilder(false);
  };

  // ---------- 2. Notes Editor (with responsive local draft + debounced save) ----------
  const [noteSearch, setNoteSearch] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id || null);
  const [noteDraft, setNoteDraft] = useState<StudyNote | null>(null);
  const [noteSaveState, setNoteSaveState] = useState<'saved' | 'saving'>('saved');

  const filteredNotes = useMemo(() => {
    if (!noteSearch.trim()) return notes;
    const q = noteSearch.toLowerCase();
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [notes, noteSearch]);

  const activeNote = notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null;

  useEffect(() => {
    if (activeNote) {
      setNoteDraft(activeNote);
      setNoteSaveState('saved');
    } else {
      setNoteDraft(null);
    }
    // Sync when switching selected note ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id]);

  useEffect(() => {
    if (!noteDraft || !activeNote || noteDraft.id !== activeNote.id) return;
    if (
      noteDraft.title === activeNote.title &&
      noteDraft.content === activeNote.content &&
      noteDraft.courseId === activeNote.courseId &&
      noteDraft.tags.join(',') === activeNote.tags.join(',')
    ) {
      return;
    }
    setNoteSaveState('saving');
    const timer = window.setTimeout(async () => {
      await saveNote(noteDraft);
      setNoteSaveState('saved');
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteDraft]);

  const handleCreateNote = async () => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    const fresh: StudyNote = {
      id: `note_${Date.now()}`,
      userId: currentUser.id,
      title: 'Untitled Study Note',
      courseId: courses[0]?.id,
      content: '',
      tags: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await saveNote(fresh);
    setSelectedNoteId(fresh.id);
  };

  // ---------- 3. Study Planner & Learning Calendar ----------
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [sessTitle, setSessTitle] = useState('');
  const [sessTime, setSessTime] = useState('18:00');
  const [sessDuration, setSessDuration] = useState(30);
  const [sessType, setSessType] = useState<StudySession['type']>('study');
  const [sessCourseId, setSessCourseId] = useState(courses[0]?.id || '');

  const calendarDays = useMemo(() => {
    const first = new Date(calMonth.year, calMonth.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !sessTitle.trim()) return;
    await saveStudySession({
      id: `sess_${Date.now()}`,
      userId: currentUser.id,
      title: sessTitle.trim(),
      courseId: sessCourseId || undefined,
      date: selectedDate,
      startTime: sessTime,
      durationMinutes: Math.max(5, sessDuration),
      type: sessType,
      completed: false,
    });
    setSessTitle('');
  };

  // ---------- 4. Pomodoro Timer ----------
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [pomoFocusMins, setPomoFocusMins] = useState(25);
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoCourseId, setPomoCourseId] = useState(courses[0]?.id || '');
  const [pomoCompletedCount, setPomoCompletedCount] = useState(0);
  const [pomoSound, setPomoSound] = useState(true);
  const [pomoMessage, setPomoMessage] = useState('');

  const switchPomoMode = (mode: 'focus' | 'short' | 'long') => {
    setPomoRunning(false);
    setPomoMessage('');
    setPomoMode(mode);
    const mins = mode === 'focus' ? pomoFocusMins : mode === 'short' ? 5 : 15;
    setPomoSecondsLeft(mins * 60);
  };

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning]);

  useEffect(() => {
    if (!pomoRunning || pomoSecondsLeft > 0) return;
    setPomoRunning(false);
    if (pomoSound) playCompletionChime();
    if (pomoMode === 'focus') {
      const linked = courses.find((c) => c.id === pomoCourseId);
      logStudyMinutes({
        minutes: pomoFocusMins,
        topic: linked?.category || 'Focused Study',
        courseId: linked?.id,
        activityType: 'pomodoro',
      });
      setPomoCompletedCount((n) => n + 1);
      setPomoMessage(`Logged ${pomoFocusMins} focus minutes to your study analytics.`);
    } else {
      setPomoMessage('Break finished. Ready for your next focus session.');
    }
  }, [pomoRunning, pomoSecondsLeft, pomoSound, pomoMode, pomoFocusMins, pomoCourseId, courses, logStudyMinutes]);

  // ---------- 5. Formula & Glossary Library ----------
  const [glossarySearch, setGlossarySearch] = useState('');
  const [glossaryCatFilter, setGlossaryCatFilter] = useState('All');
  const [editingGlossaryId, setEditingGlossaryId] = useState<string | null>(null);
  const [glossaryTerm, setGlossaryTerm] = useState('');
  const [glossaryCat, setGlossaryCat] = useState('Statistics');
  const [glossaryFormula, setGlossaryFormula] = useState('');
  const [glossaryDef, setGlossaryDef] = useState('');
  const [glossaryEx, setGlossaryEx] = useState('');

  const glossaryCategories = useMemo(
    () => Array.from(new Set(['All', ...glossary.map((g) => g.category)])),
    [glossary]
  );

  const filteredGlossary = useMemo(() => {
    return glossary.filter((g) => {
      if (glossaryCatFilter !== 'All' && g.category !== glossaryCatFilter) return false;
      if (!glossarySearch.trim()) return true;
      const q = glossarySearch.toLowerCase();
      return (
        g.term.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        (g.formula || '').toLowerCase().includes(q)
      );
    });
  }, [glossary, glossarySearch, glossaryCatFilter]);

  const handleSaveGlossary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !glossaryTerm.trim() || !glossaryDef.trim()) return;
    const entry: GlossaryEntry = {
      id: editingGlossaryId || `gl_${Date.now()}`,
      userId: currentUser.id,
      term: glossaryTerm.trim(),
      category: glossaryCat.trim() || 'General',
      formula: glossaryFormula.trim() || undefined,
      definition: glossaryDef.trim(),
      example: glossaryEx.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await saveGlossaryEntry(entry);
    setEditingGlossaryId(null);
    setGlossaryTerm('');
    setGlossaryFormula('');
    setGlossaryDef('');
    setGlossaryEx('');
  };

  // ---------- 6. Practice Exercises ----------
  const [drillTopicFilter, setDrillTopicFilter] = useState('All');
  const allObjectiveQuestions = useMemo(() => {
    return quizzes.flatMap((qz) =>
      qz.questions
        .filter((q) => q.type !== 'short_answer')
        .map((q) => ({ ...q, topic: qz.topic, courseId: qz.courseId }))
    );
  }, [quizzes]);

  const drillTopics = useMemo(
    () => Array.from(new Set(['All', ...allObjectiveQuestions.map((q) => q.topic)])),
    [allObjectiveQuestions]
  );

  const objectiveQuestions = useMemo(
    () =>
      drillTopicFilter === 'All'
        ? allObjectiveQuestions
        : allObjectiveQuestions.filter((q) => q.topic === drillTopicFilter),
    [allObjectiveQuestions, drillTopicFilter]
  );

  const [drillIdx, setDrillIdx] = useState(0);
  const [drillAnswer, setDrillAnswer] = useState('');
  const [drillChecked, setDrillChecked] = useState(false);
  const [drillStreak, setDrillStreak] = useState(0);

  const currentDrill = objectiveQuestions[drillIdx % Math.max(1, objectiveQuestions.length)] || null;
  const isDrillCorrect = currentDrill
    ? currentDrill.type === 'fill_blank'
      ? [currentDrill.correctAnswer, ...(currentDrill.acceptedAnswers || [])]
          .map((s) => s.trim().toLowerCase())
          .includes(drillAnswer.trim().toLowerCase())
      : drillAnswer === currentDrill.correctAnswer
    : false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172B24]">Study Tools Suite</h1>
        <p className="text-sm text-[#4D625A]">
          Spaced-repetition flashcards, study notebook, planner calendar, Pomodoro timer, glossary, and practice drills.
        </p>
      </div>

      {/* Tool Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#F5EFE4] border border-[#E5DDD0] rounded-xl">
        {[
          { id: 'flashcards', label: 'Flashcards & SM-2', icon: Layers },
          { id: 'notes', label: 'Notes Editor', icon: FileText },
          { id: 'planner', label: 'Planner & Calendar', icon: CalendarIcon },
          { id: 'pomodoro', label: 'Pomodoro Timer', icon: Clock },
          { id: 'glossary', label: 'Formula & Glossary', icon: BookMarked },
          { id: 'practice', label: 'Practice Drills', icon: Dumbbell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = toolTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setToolTab(tab.id as ToolTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A] hover:text-[#172B24]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. FLASHCARDS & SM-2 */}
      {toolTab === 'flashcards' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedDeck}
                onChange={(e) => {
                  setSelectedDeck(e.target.value);
                  setCardFlipped(false);
                  setPracticeIdx(0);
                }}
                aria-label="Select flashcard deck"
                className="px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs font-semibold"
              >
                {decks.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? `All Decks (${flashcards.length})` : d}
                  </option>
                ))}
              </select>
              <span className="text-xs font-mono text-[#237A5D] font-semibold tabular-nums">
                {dueQueue.length} due today
              </span>
              {deckCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPracticeAllMode((m) => !m);
                    setCardFlipped(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    practiceAllMode
                      ? 'bg-[#EEF9F4] border-[#C6E8D9] text-[#1B614A]'
                      : 'bg-white border-[#E5DDD0] text-[#4D625A]'
                  }`}
                >
                  {practiceAllMode ? 'Reviewing All Cards' : 'Practice All Cards'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingCardId(null);
                setNewCardFront('');
                setNewCardBack('');
                setNewCardHint('');
                setShowCardBuilder((s) => !s);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showCardBuilder ? 'Close Builder' : 'New Flashcard'}
            </button>
          </div>

          {showCardBuilder && (
            <form
              onSubmit={handleSaveFlashcard}
              className="bg-white border border-[#E5DDD0] rounded-2xl p-5 grid sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Deck Name</label>
                <input
                  type="text"
                  required
                  value={newCardDeck}
                  onChange={(e) => setNewCardDeck(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Optional Hint</label>
                <input
                  type="text"
                  value={newCardHint}
                  onChange={(e) => setNewCardHint(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Front (Prompt)</label>
                <textarea
                  rows={2}
                  required
                  value={newCardFront}
                  onChange={(e) => setNewCardFront(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Back (Answer)</label>
                <textarea
                  rows={2}
                  required
                  value={newCardBack}
                  onChange={(e) => setNewCardBack(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCardBuilder(false);
                    setEditingCardId(null);
                  }}
                  className="px-3 py-2 text-xs text-[#4D625A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
                >
                  {editingCardId ? 'Update Flashcard' : 'Save Flashcard'}
                </button>
              </div>
            </form>
          )}

          {activeCard && activeIntervals ? (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 max-w-3xl mx-auto space-y-5">
              <div
                onClick={() => setCardFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setCardFlipped((f) => !f);
                  }
                }}
                className={`min-h-[220px] rounded-xl border p-6 flex flex-col justify-between cursor-pointer ${
                  cardFlipped ? 'bg-[#EEF9F4] border-[#C6E8D9]' : 'bg-[#FFF7F2] border-[#F5CBB9]'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-[#4D625A]">
                  <span>
                    {activeCard.deckName} · {cardFlipped ? 'Answer' : 'Prompt'}
                  </span>
                  <span className="font-mono tabular-nums">
                    Reps: {activeCard.repetitions} · EF: {activeCard.easeFactor}
                  </span>
                </div>
                <p className="font-display text-xl font-semibold text-[#172B24] my-6">
                  {cardFlipped ? activeCard.back : activeCard.front}
                </p>
                <p className="text-xs text-[#237A5D] font-medium">
                  {cardFlipped
                    ? 'Select a recall rating below to schedule next review'
                    : activeCard.hint
                    ? `Hint: ${activeCard.hint} · Click to flip`
                    : 'Click card to reveal answer'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { key: 'again', label: 'Again', tone: 'text-[#A43F21] bg-[#FFF3ED] border-[#F5CBB9]' },
                    { key: 'hard', label: 'Hard', tone: 'text-[#172B24] bg-[#FBF7F0] border-[#E5DDD0]' },
                    { key: 'good', label: 'Good', tone: 'text-[#1B614A] bg-[#EEF9F4] border-[#C6E8D9]' },
                    { key: 'easy', label: 'Easy', tone: 'text-[#237A5D] bg-white border-[#87D5B9]' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => handleRateCard(btn.key)}
                    className={`p-3 rounded-xl border text-left cursor-pointer ${btn.tone}`}
                  >
                    <span className="block text-sm font-bold">{btn.label}</span>
                    <span className="font-mono text-xs opacity-80 tabular-nums">
                      {activeIntervals[btn.key]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-[#237A5D] mx-auto" />
              <h2 className="font-display text-lg font-bold text-[#172B24]">All due cards reviewed</h2>
              <p className="text-sm text-[#4D625A]">
                You are caught up for today in this deck.
              </p>
              {deckCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPracticeAllMode(true)}
                  className="px-4 py-2 rounded-lg bg-[#EEF9F4] border border-[#C6E8D9] text-xs font-semibold text-[#1B614A] cursor-pointer"
                >
                  Practice All {deckCards.length} Cards Anyway
                </button>
              )}
            </div>
          )}

          {/* Deck Inventory Table */}
          <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5DDD0] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#172B24]">Deck Cards ({deckCards.length})</h2>
            </div>
            <div className="divide-y divide-[#F0EAE0]">
              {deckCards.map((c) => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#172B24] truncate">{c.front}</p>
                    <p className="text-xs text-[#4D625A] truncate">
                      {c.deckName} · Next due: <span className="font-mono tabular-nums">{c.dueDate}</span> (
                      {c.intervalDays}d)
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCard(c)}
                      className="p-1.5 text-[#172B24] hover:bg-[#F5EFE4] rounded cursor-pointer"
                      aria-label="Edit flashcard"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFlashcard(c.id)}
                      className="p-1.5 text-[#A43F21] hover:bg-[#FFF3ED] rounded cursor-pointer"
                      aria-label="Delete flashcard"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. NOTES EDITOR */}
      {toolTab === 'notes' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#172B24]">Study Notes</h2>
              <button
                type="button"
                onClick={handleCreateNote}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>
            <input
              type="search"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Search notes or tags..."
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
            <div className="space-y-1 max-h-[420px] overflow-y-auto">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-[#4D625A] py-4 text-center">No matching notes.</p>
              ) : (
                filteredNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNoteId(n.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      activeNote?.id === n.id
                        ? 'bg-[#EEF9F4] border-[#C6E8D9]'
                        : 'border-transparent hover:bg-[#FBF7F0]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#172B24] truncate">{n.title}</p>
                    <p className="text-xs text-[#4D625A] mt-0.5 truncate">
                      {n.tags.length > 0 ? n.tags.join(' · ') : 'No tags'}
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>

          <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-2xl p-6">
            {noteDraft ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={noteDraft.title}
                    onChange={(e) => setNoteDraft({ ...noteDraft, title: e.target.value })}
                    className="flex-1 font-display text-xl font-bold text-[#172B24] bg-transparent border-b border-transparent focus:border-[#237A5D] focus:outline-none pb-1"
                  />
                  <button
                    type="button"
                    onClick={() => deleteNote(noteDraft.id)}
                    className="p-2 text-[#A43F21] hover:bg-[#FFF3ED] rounded-lg cursor-pointer"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <select
                    value={noteDraft.courseId || ''}
                    onChange={(e) => setNoteDraft({ ...noteDraft, courseId: e.target.value || undefined })}
                    className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                  >
                    <option value="">No Linked Course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={noteDraft.tags.join(', ')}
                    onChange={(e) =>
                      setNoteDraft({
                        ...noteDraft,
                        tags: e.target.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Tags (comma-separated)"
                    className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
                  />
                </div>

                <textarea
                  rows={12}
                  value={noteDraft.content}
                  onChange={(e) => setNoteDraft({ ...noteDraft, content: e.target.value })}
                  placeholder="Write summaries, equations, reflections, or key examples..."
                  className="w-full p-4 rounded-xl border border-[#E5DDD0] bg-[#FBF7F0] text-sm leading-relaxed"
                />
                <div className="flex items-center justify-between text-xs text-[#4D625A]">
                  <span>
                    {noteSaveState === 'saving' ? 'Saving to IndexedDB...' : 'Saved locally'} · Last updated{' '}
                    {new Date(noteDraft.updatedAt).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveNote(noteDraft);
                      setNoteSaveState('saved');
                    }}
                    className="px-3 py-1 rounded-md bg-[#EEF9F4] text-[#1B614A] font-semibold cursor-pointer"
                  >
                    Save Now
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#4D625A]">Select or create a study note to start writing.</p>
            )}
          </div>
        </div>
      )}

      {/* 3. STUDY PLANNER & LEARNING CALENDAR */}
      {toolTab === 'planner' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#172B24]">
                {new Date(calMonth.year, calMonth.month).toLocaleString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth((m) =>
                      m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 }
                    )
                  }
                  className="px-3 py-1 rounded-lg border border-[#E5DDD0] text-xs font-semibold cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth((m) =>
                      m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 }
                    )
                  }
                  className="px-3 py-1 rounded-lg border border-[#E5DDD0] text-xs font-semibold cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-[#4D625A]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso) return <div key={idx} className="h-14" />;
                const daySessions = studySessions.filter((s) => s.date === cell.iso);
                const dayMins = studyLogs
                  .filter((l) => l.date === cell.iso)
                  .reduce((s, l) => s + l.minutes, 0);
                const selected = selectedDate === cell.iso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={`h-14 p-1.5 rounded-xl border text-left flex flex-col justify-between cursor-pointer ${
                      selected
                        ? 'bg-[#EEF9F4] border-[#237A5D]'
                        : 'bg-[#FBF7F0] border-[#E5DDD0] hover:border-[#237A5D]/50'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold text-[#172B24] tabular-nums">
                      {cell.day}
                    </span>
                    <div className="text-[10px] font-mono leading-tight tabular-nums">
                      {daySessions.length > 0 && (
                        <span className="text-[#C8522E] block">{daySessions.length} plan</span>
                      )}
                      {dayMins > 0 && <span className="text-[#237A5D] block">{dayMins}m</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#172B24]">
                Schedule for <span className="font-mono tabular-nums">{selectedDate}</span>
              </h2>
            </div>

            <form onSubmit={handleAddSession} className="space-y-3 p-4 rounded-xl bg-[#FBF7F0] border border-[#E5DDD0]">
              <input
                type="text"
                required
                value={sessTitle}
                onChange={(e) => setSessTitle(e.target.value)}
                placeholder="Session title (e.g. Chapter 2 Review)"
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="time"
                  value={sessTime}
                  onChange={(e) => setSessTime(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-[#E5DDD0] bg-white text-xs font-mono"
                />
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={sessDuration}
                  onChange={(e) => setSessDuration(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg border border-[#E5DDD0] bg-white text-xs font-mono tabular-nums"
                />
                <select
                  value={sessType}
                  onChange={(e) => setSessType(e.target.value as StudySession['type'])}
                  className="px-2 py-1.5 rounded-lg border border-[#E5DDD0] bg-white text-xs"
                >
                  <option value="study">Study</option>
                  <option value="review">Review</option>
                  <option value="quiz">Quiz</option>
                </select>
              </div>
              <select
                value={sessCourseId}
                onChange={(e) => setSessCourseId(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-white text-xs"
              >
                <option value="">General Study</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
              >
                Add Session to {selectedDate}
              </button>
            </form>

            <div className="space-y-2">
              {studySessions.filter((s) => s.date === selectedDate).length === 0 ? (
                <p className="text-xs text-[#4D625A]">No sessions planned for this date.</p>
              ) : (
                studySessions
                  .filter((s) => s.date === selectedDate)
                  .map((s) => (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl border border-[#E5DDD0] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            s.completed ? 'line-through text-[#4D625A]' : 'text-[#172B24]'
                          }`}
                        >
                          {s.title}
                        </p>
                        <p className="text-xs text-[#4D625A] font-mono tabular-nums">
                          {s.startTime} · {s.durationMinutes}m · {s.type}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => saveStudySession({ ...s, completed: !s.completed })}
                          className="px-2.5 py-1 rounded-md bg-[#EEF9F4] text-xs font-semibold text-[#1B614A] cursor-pointer"
                        >
                          {s.completed ? 'Undo' : 'Done'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudySession(s.id)}
                          className="p-1.5 text-[#A43F21] hover:bg-[#FFF3ED] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. POMODORO TIMER */}
      {toolTab === 'pomodoro' && (
        <div className="max-w-2xl mx-auto bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 text-center space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
              {[
                { id: 'focus', label: `Focus (${pomoFocusMins}m)` },
                { id: 'short', label: 'Short Break (5m)' },
                { id: 'long', label: 'Long Break (15m)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchPomoMode(m.id as 'focus' | 'short' | 'long')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    pomoMode === m.id ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPomoSound((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DDD0] text-xs font-medium text-[#4D625A] cursor-pointer"
            >
              {pomoSound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {pomoSound ? 'Chime On' : 'Muted'}
            </button>
          </div>

          <div className="py-4">
            <p className="font-mono text-6xl font-bold text-[#172B24] tabular-nums tracking-tight">
              {String(Math.floor(pomoSecondsLeft / 60)).padStart(2, '0')}:
              {String(pomoSecondsLeft % 60).padStart(2, '0')}
            </p>
            <p className="text-xs text-[#4D625A] mt-2">
              Focus sessions completed in this view:{' '}
              <span className="font-mono font-semibold text-[#237A5D] tabular-nums">
                {pomoCompletedCount}
              </span>
            </p>
            {pomoMessage && (
              <p className="mt-3 text-xs font-semibold text-[#1B614A] bg-[#EEF9F4] border border-[#C6E8D9] py-2 px-3 rounded-lg inline-block">
                {pomoMessage}
              </p>
            )}
          </div>

          <div className="max-w-sm mx-auto space-y-3 text-left">
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">
                Log Focus Session Toward Course
              </label>
              <select
                value={pomoCourseId}
                onChange={(e) => setPomoCourseId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
              >
                <option value="">General Self-Study</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">
                Focus Length (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={90}
                value={pomoFocusMins}
                disabled={pomoRunning}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(90, Number(e.target.value)));
                  setPomoFocusMins(val);
                  if (pomoMode === 'focus') setPomoSecondsLeft(val * 60);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPomoMessage('');
                setPomoRunning((r) => !r);
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-sm font-semibold cursor-pointer"
            >
              {pomoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {pomoRunning ? 'Pause' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={() => switchPomoMode(pomoMode)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs font-semibold text-[#172B24] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              type="button"
              onClick={async () => {
                const linked = courses.find((c) => c.id === pomoCourseId);
                await logStudyMinutes({
                  minutes: pomoFocusMins,
                  topic: linked?.category || 'Focused Study',
                  courseId: linked?.id,
                  activityType: 'pomodoro',
                });
                setPomoCompletedCount((n) => n + 1);
                setPomoMessage(`Logged ${pomoFocusMins} focus minutes.`);
              }}
              className="px-4 py-2.5 rounded-lg bg-[#FFE9DE] border border-[#F5CBB9] text-xs font-semibold text-[#A43F21] cursor-pointer"
            >
              Log {pomoFocusMins}m Block Now
            </button>
          </div>
        </div>
      )}

      {/* 5. FORMULA & GLOSSARY LIBRARY */}
      {toolTab === 'glossary' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#4D625A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={glossarySearch}
                  onChange={(e) => setGlossarySearch(e.target.value)}
                  placeholder="Search formulas, symbols, or definitions..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-white text-sm"
                />
              </div>
              <select
                value={glossaryCatFilter}
                onChange={(e) => setGlossaryCatFilter(e.target.value)}
                aria-label="Filter glossary category"
                className="px-3.5 py-2.5 rounded-xl border border-[#E5DDD0] bg-white text-xs font-semibold"
              >
                {glossaryCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {filteredGlossary.map((g) => (
                <div key={g.id} className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#237A5D]">{g.category}</p>
                      <h3 className="font-display text-base font-bold text-[#172B24]">{g.term}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGlossaryId(g.id);
                          setGlossaryTerm(g.term);
                          setGlossaryCat(g.category);
                          setGlossaryFormula(g.formula || '');
                          setGlossaryDef(g.definition);
                          setGlossaryEx(g.example || '');
                        }}
                        className="p-1 text-[#172B24] hover:bg-[#F5EFE4] rounded cursor-pointer"
                        aria-label="Edit term"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGlossaryEntry(g.id)}
                        className="p-1 text-[#A43F21] hover:bg-[#FFF3ED] rounded cursor-pointer"
                        aria-label="Delete term"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {g.formula && (
                    <div className="px-3 py-2 rounded-lg bg-[#F5EFE4] font-mono text-xs font-semibold text-[#172B24]">
                      {g.formula}
                    </div>
                  )}
                  <p className="text-xs text-[#334C43] leading-relaxed">{g.definition}</p>
                  {g.example && <p className="text-xs text-[#4D625A] italic">Example: {g.example}</p>}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveGlossary}
            className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-[#172B24]">
              {editingGlossaryId ? 'Edit Formula or Term' : 'Add Formula or Term'}
            </h2>
            <input
              type="text"
              required
              value={glossaryTerm}
              onChange={(e) => setGlossaryTerm(e.target.value)}
              placeholder="Term name"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
            <input
              type="text"
              value={glossaryCat}
              onChange={(e) => setGlossaryCat(e.target.value)}
              placeholder="Category"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
            <input
              type="text"
              value={glossaryFormula}
              onChange={(e) => setGlossaryFormula(e.target.value)}
              placeholder="Formula (optional, e.g. z = (x - μ) / σ)"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs font-mono"
            />
            <textarea
              rows={3}
              required
              value={glossaryDef}
              onChange={(e) => setGlossaryDef(e.target.value)}
              placeholder="Definition"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
            <input
              type="text"
              value={glossaryEx}
              onChange={(e) => setGlossaryEx(e.target.value)}
              placeholder="Worked example (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
            <div className="flex gap-2">
              {editingGlossaryId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGlossaryId(null);
                    setGlossaryTerm('');
                    setGlossaryFormula('');
                    setGlossaryDef('');
                    setGlossaryEx('');
                  }}
                  className="px-3 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
              >
                {editingGlossaryId ? 'Update Entry' : 'Add to Library'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 6. PRACTICE EXERCISES */}
      {toolTab === 'practice' && (
        <div className="max-w-3xl mx-auto bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#172B24]">Untimed Practice Exercises</h2>
              <p className="text-xs text-[#4D625A]">
                Drill questions from your curriculum with immediate hints and explanations.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={drillTopicFilter}
                onChange={(e) => {
                  setDrillTopicFilter(e.target.value);
                  setDrillIdx(0);
                  setDrillAnswer('');
                  setDrillChecked(false);
                }}
                aria-label="Filter drill topic"
                className="px-3 py-1.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs font-semibold"
              >
                {drillTopics.map((t) => (
                  <option key={t} value={t}>
                    {t === 'All' ? 'All Topics' : t}
                  </option>
                ))}
              </select>
              <span className="font-mono text-xs text-[#237A5D] font-semibold tabular-nums">
                Streak: {drillStreak}
              </span>
              <span className="font-mono text-xs text-[#4D625A] tabular-nums">
                {objectiveQuestions.length > 0
                  ? `${(drillIdx % objectiveQuestions.length) + 1} / ${objectiveQuestions.length}`
                  : '0'}
              </span>
            </div>
          </div>

          {!currentDrill ? (
            <p className="text-sm text-[#4D625A]">
              Add multiple-choice, true/false, or fill-in-the-blank questions in Assessments to practice here.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#237A5D]">{currentDrill.topic}</p>
              <p className="font-display text-lg font-semibold text-[#172B24]">{currentDrill.prompt}</p>

              {(currentDrill.type === 'mcq' || currentDrill.type === 'true_false') && (
                <div className="space-y-2">
                  {(currentDrill.type === 'true_false' ? ['True', 'False'] : currentDrill.options || []).map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setDrillAnswer(opt);
                          setDrillChecked(false);
                        }}
                        className={`w-full px-4 py-2.5 rounded-xl border text-left text-sm cursor-pointer ${
                          drillAnswer === opt
                            ? 'bg-[#EEF9F4] border-[#237A5D] font-semibold'
                            : 'border-[#E5DDD0] bg-[#FBF7F0]'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  )}
                </div>
              )}

              {currentDrill.type === 'fill_blank' && (
                <input
                  type="text"
                  value={drillAnswer}
                  onChange={(e) => {
                    setDrillAnswer(e.target.value);
                    setDrillChecked(false);
                  }}
                  placeholder="Enter your answer..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              )}

              {drillChecked && (
                <div
                  className={`p-4 rounded-xl border text-sm ${
                    isDrillCorrect
                      ? 'bg-[#EEF9F4] border-[#C6E8D9] text-[#1B614A]'
                      : 'bg-[#FFF3ED] border-[#F5CBB9] text-[#A43F21]'
                  }`}
                >
                  <p className="font-semibold mb-1">
                    {isDrillCorrect ? 'Correct!' : `Expected: ${currentDrill.correctAnswer}`}
                  </p>
                  <p className="text-xs text-[#334C43]">{currentDrill.explanation}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-[#E5DDD0]">
                <button
                  type="button"
                  disabled={!drillAnswer.trim()}
                  onClick={async () => {
                    setDrillChecked(true);
                    setDrillStreak((s) => (isDrillCorrect ? s + 1 : 0));
                    await logStudyMinutes({
                      minutes: 3,
                      topic: currentDrill.topic,
                      courseId: currentDrill.courseId,
                      activityType: 'practice',
                    });
                  }}
                  className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  Check Answer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrillIdx((i) => (i + 1) % objectiveQuestions.length);
                    setDrillAnswer('');
                    setDrillChecked(false);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold cursor-pointer"
                >
                  Next Exercise
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
