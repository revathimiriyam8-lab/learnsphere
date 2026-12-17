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
