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
