import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Edit3,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { RichTextEditor } from '../components/RichTextEditor';
import { useLearnSphere } from '../context/LearnSphereContext';
import { Course, CourseModule, CoursePackage, Lesson, MediaAttachment } from '../types/learnsphere';
import { computeCourseProgress } from '../utils/analytics';
import { sanitizeHtml } from '../utils/sanitize';

const COVER_OPTIONS = [
  { label: 'Data & Statistics', url: '/src/assets/images/course_data_science_1797395800633.jpg' },
  { label: 'Software Systems', url: '/src/assets/images/course_web_architecture_1797395803970.jpg' },
  { label: 'Cognitive Science', url: '/src/assets/images/course_cognitive_science_1797395801675.jpg' },
  { label: 'Physics & Calculus', url: '/src/assets/images/course_calculus_physics_1797395804303.jpg' },
];

interface CoursesViewProps {
  initialCourseId?: string | null;
  initialLessonId?: string | null;
  onClearInitialSelection?: () => void;
  onStartCourseQuiz?: (quizId: string) => void;
}

const AttachmentViewer: React.FC<{
  attachment: MediaAttachment;
  canRemove?: boolean;
  onRemove?: () => void;
}> = ({ attachment, canRemove, onRemove }) => {
  const [objectUrl, setObjectUrl] = useState<string>('');

  useEffect(() => {
    if (!attachment.blob) return;
    const url = URL.createObjectURL(attachment.blob);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachment.blob]);

  if (!objectUrl) return null;

  return (
    <div className="border border-[#E5DDD0] rounded-xl overflow-hidden bg-[#FBF7F0]">
      <div className="px-3.5 py-2 border-b border-[#E5DDD0] flex items-center justify-between gap-2 text-xs text-[#4D625A]">
        <span className="truncate font-medium text-[#172B24]">{attachment.name}</span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums">{Math.round(attachment.size / 1024)} KB</span>
          {canRemove && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="text-[#A43F21] hover:underline font-semibold cursor-pointer"
            >
              Detach
            </button>
          )}
        </div>
      </div>
      {attachment.kind === 'video' ? (
        <video controls src={objectUrl} className="w-full max-h-[380px] bg-black" />
      ) : (
        <img src={objectUrl} alt={attachment.name} className="w-full max-h-[380px] object-contain bg-white" />
      )}
    </div>
  );
};

export const CoursesView: React.FC<CoursesViewProps> = ({
  initialCourseId,
  initialLessonId,
  onClearInitialSelection,
  onStartCourseQuiz,
}) => {
  const {
    currentUser,
    courses,
    media,
    quizzes,
    saveCourse,
    deleteCourse,
    reorderCourses,
    uploadMediaFile,
    exportCoursePackage,
    importCoursePackage,
    saveNote,
    logStudyMinutes,
  } = useLearnSphere();

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(initialCourseId || null);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(initialLessonId || null);
  const [studioMode, setStudioMode] = useState<'study' | 'edit'>('study');

  // Catalog filters & confirmation
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [enrollFilter, setEnrollFilter] = useState<'all' | 'enrolled'>('all');
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<string | null>(null);

  // Create course modal & validation
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState('Data & Math');
  const [newDifficulty, setNewDifficulty] = useState<Course['difficulty']>('Foundational');
  const [newHours, setNewHours] = useState(6);
  const [newDesc, setNewDesc] = useState('');
  const [newCover, setNewCover] = useState(COVER_OPTIONS[0].url);
  const [formError, setFormError] = useState('');

  // Quick lesson note composer
  const [noteOpen, setNoteOpen] = useState(false);
  const [lessonNoteBody, setLessonNoteBody] = useState('');

  // Status feedback
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialCourseId) {
      setSelectedCourseId(initialCourseId);
      setSelectedLessonId(initialLessonId || null);
      onClearInitialSelection?.();
    }
  }, [initialCourseId, initialLessonId, onClearInitialSelection]);

  const categories = useMemo(() => {
    const set = new Set(['All', ...courses.map((c) => c.category)]);
    return Array.from(set);
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (enrollFilter === 'enrolled' && !c.enrolled) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [courses, enrollFilter, categoryFilter, searchQuery]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const flatLessons = useMemo(() => {
    if (!activeCourse) return [];
    const list: Array<{ module: CourseModule; lesson: Lesson }> = [];
    for (const mod of activeCourse.modules) {
      for (const les of mod.lessons) {
        list.push({ module: mod, lesson: les });
      }
    }
    return list;
  }, [activeCourse]);

  const activeEntry = useMemo(() => {
    if (flatLessons.length === 0) return null;
    if (selectedLessonId) {
      const match = flatLessons.find((x) => x.lesson.id === selectedLessonId);
      if (match) return match;
    }
    return flatLessons[0];
  }, [flatLessons, selectedLessonId]);

  const handleMoveCourse = async (courseId: string, dir: -1 | 1) => {
    const ids = courses.map((c) => c.id);
    const idx = ids.indexOf(courseId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= ids.length) return;
    const next = [...ids];
    [next[idx], next[target]] = [next[target], next[idx]];
    await reorderCourses(next);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!currentUser) return;
    if (newTitle.trim().length < 3) {
      setFormError('Course title must be at least 3 characters.');
      return;
    }
    if (newHours < 1 || newHours > 500) {
      setFormError('Estimated hours must be between 1 and 500.');
      return;
    }
    const nowIso = new Date().toISOString();
    const id = `course_${Date.now()}`;
    const created: Course = {
      id,
      userId: currentUser.id,
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || 'Self-authored curriculum',
      description: newDesc.trim() || 'Custom learning pathway authored in LearnSphere.',
      category: newCategory.trim() || 'General',
      difficulty: newDifficulty,
      estimatedHours: Math.max(1, newHours),
      coverImage: newCover,
      order: courses.length,
      enrolled: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: [
        {
          id: `${id}_m1`,
          title: 'Module 1: Core Concepts',
          lessons: [
            {
              id: `${id}_l1`,
              title: 'Introduction & Learning Objectives',
              durationMinutes: 15,
              completed: false,
              attachmentIds: [],
              contentHtml:
                '<h2>Welcome to Your New Course</h2><p>Switch to <strong>Edit Course</strong> to write rich lesson content, attach local videos or diagrams, and add more modules.</p>',
            },
          ],
        },
      ],
    };
    await saveCourse(created);
    setCreateOpen(false);
    setNewTitle('');
    setNewSubtitle('');
    setNewDesc('');
    setSelectedCourseId(created.id);
    setSelectedLessonId(created.modules[0].lessons[0].id);
    setStudioMode('edit');
  };

  const handleExportCoursePackage = async (course: Course) => {
    try {
      const pkg = await exportCoursePackage(course.id);
      if (!pkg) return;
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${course.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.learnsphere-course.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: `Exported "${course.title}" course package.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to export course package.',
      });
    }
  };

  const handleImportCoursePackage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CoursePackage;
      const imported = await importCoursePackage(parsed);
      setFeedback({ type: 'ok', text: `Imported course "${imported.title}".` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to import course package.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const updateActiveCourse = async (updater: (c: Course) => Course) => {
    if (!activeCourse) return;
    await saveCourse(updater(activeCourse));
  };

  const handleToggleLessonComplete = async (moduleId: string, lesson: Lesson) => {
    if (!activeCourse) return;
    const nextCompleted = !lesson.completed;
    await updateActiveCourse((c) => ({
      ...c,
      lastAccessedLessonId: lesson.id,
      modules: c.modules.map((m) =>
        m.id !== moduleId
          ? m
          : {
              ...m,
              lessons: m.lessons.map((l) =>
                l.id !== lesson.id
                  ? l
                  : {
                      ...l,
                      completed: nextCompleted,
                      completedAt: nextCompleted ? new Date().toISOString() : undefined,
                    }
              ),
            }
      ),
    }));
    if (nextCompleted) {
      await logStudyMinutes({
        minutes: lesson.durationMinutes || 15,
        topic: activeCourse.category,
        courseId: activeCourse.id,
        activityType: 'lesson',
      });
    }
  };

  const handleAddModule = async () => {
    if (!activeCourse) return;
    const modId = `mod_${Date.now()}`;
    const lesId = `les_${Date.now()}`;
    await updateActiveCourse((c) => ({
      ...c,
      modules: [
        ...c.modules,
        {
          id: modId,
          title: `Module ${c.modules.length + 1}: New Section`,
          lessons: [
            {
              id: lesId,
              title: 'New Lesson',
              durationMinutes: 15,
              completed: false,
              attachmentIds: [],
              contentHtml: '<p>Start authoring this lesson...</p>',
            },
          ],
        },
      ],
    }));
    setSelectedLessonId(lesId);
  };

  const handleMoveModule = async (moduleId: string, dir: -1 | 1) => {
    if (!activeCourse) return;
    const idx = activeCourse.modules.findIndex((m) => m.id === moduleId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= activeCourse.modules.length) return;
    const nextMods = [...activeCourse.modules];
    [nextMods[idx], nextMods[target]] = [nextMods[target], nextMods[idx]];
    await updateActiveCourse((c) => ({ ...c, modules: nextMods }));
  };

  const handleDeleteModule = async (moduleId: string) => {
    if (!activeCourse || activeCourse.modules.length <= 1) return;
    await updateActiveCourse((c) => ({
      ...c,
      modules: c.modules.filter((m) => m.id !== moduleId),
    }));
  };

  const handleAddLesson = async (moduleId: string) => {
    if (!activeCourse) return;
    const lesId = `les_${Date.now()}`;
    await updateActiveCourse((c) => ({
      ...c,
      modules: c.modules.map((m) =>
        m.id !== moduleId
          ? m
          : {
              ...m,
              lessons: [
                ...m.lessons,
                {
                  id: lesId,
                  title: `Lesson ${m.lessons.length + 1}`,
                  durationMinutes: 15,
                  completed: false,
                  attachmentIds: [],
                  contentHtml: '<p>Write lesson objectives and explanations here.</p>',
                },
              ],
            }
      ),
    }));
    setSelectedLessonId(lesId);
  };

  const handleMoveLesson = async (moduleId: string, lessonId: string, dir: -1 | 1) => {
    if (!activeCourse) return;
    await updateActiveCourse((c) => ({
      ...c,
      modules: c.modules.map((m) => {
        if (m.id !== moduleId) return m;
        const idx = m.lessons.findIndex((l) => l.id === lessonId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= m.lessons.length) return m;
        const nextLessons = [...m.lessons];
        [nextLessons[idx], nextLessons[target]] = [nextLessons[target], nextLessons[idx]];
        return { ...m, lessons: nextLessons };
      }),
    }));
  };

  const handleAttachLocalMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeEntry || !activeCourse) return;
    try {
      const savedMedia = await uploadMediaFile(file);
      await updateActiveCourse((c) => ({
        ...c,
        modules: c.modules.map((m) =>
          m.id !== activeEntry.module.id
            ? m
            : {
                ...m,
                lessons: m.lessons.map((l) =>
                  l.id !== activeEntry.lesson.id
                    ? l
                    : { ...l, attachmentIds: [...l.attachmentIds, savedMedia.id] }
                ),
              }
        ),
      }));
      setFeedback({ type: 'ok', text: `Attached "${file.name}" to lesson.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to attach file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveQuickLessonNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeCourse || !activeEntry || !lessonNoteBody.trim()) return;
    const nowIso = new Date().toISOString();
    await saveNote({
      id: `note_${Date.now()}`,
      userId: currentUser.id,
      title: `${activeEntry.lesson.title} — Study Note`,
      courseId: activeCourse.id,
      lessonId: activeEntry.lesson.id,
      content: lessonNoteBody.trim(),
      tags: [activeCourse.category.toLowerCase().replace(/\s+/g, '-')],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setLessonNoteBody('');
    setNoteOpen(false);
    setFeedback({ type: 'ok', text: 'Saved note to Study Tools -> Notes Editor.' });
  };

  // ---------- Course Detail / Lesson Studio View ----------
  if (activeCourse) {
    const prog = computeCourseProgress(activeCourse);
    const activeIndex = activeEntry
      ? flatLessons.findIndex((x) => x.lesson.id === activeEntry.lesson.id)
      : -1;
    const courseQuizzes = quizzes.filter((q) => q.courseId === activeCourse.id);
    const lessonAttachments = activeEntry
      ? media.filter((m) => activeEntry.lesson.attachmentIds.includes(m.id))
      : [];

    return (
      <div className="space-y-6">
        {/* Studio Header */}
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedCourseId(null);
                setSelectedLessonId(null);
                setStudioMode('study');
                setFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#237A5D] hover:underline mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Courses
            </button>
            <h1 className="font-display text-2xl font-bold text-[#172B24] truncate">{activeCourse.title}</h1>
            <p className="text-xs text-[#4D625A] mt-1">
              {activeCourse.category} · {activeCourse.difficulty} ·{' '}
              <span className="font-mono tabular-nums">
                {prog.completedLessons}/{prog.totalLessons} lessons ({prog.percent}%)
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => setStudioMode('study')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  studioMode === 'study' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Study Mode
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('edit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  studioMode === 'edit' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Course
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleExportCoursePackage(activeCourse)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FBF7F0] text-xs font-semibold text-[#172B24] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Package
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
              feedback.type === 'err'
                ? 'bg-[#FFF3ED] border-[#E59C82] text-[#A43F21]'
                : 'bg-[#EEF9F4] border-[#C6E8D9] text-[#1B614A]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* Course Metadata Editor */}
        {studioMode === 'edit' && (
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#172B24]">Course Details</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Course Title</label>
                <input
                  type="text"
                  value={activeCourse.title}
                  onChange={(e) => updateActiveCourse((c) => ({ ...c, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Category</label>
                <input
                  type="text"
                  value={activeCourse.category}
                  onChange={(e) => updateActiveCourse((c) => ({ ...c, category: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4D625A] mb-1">Difficulty</label>
                <select
                  value={activeCourse.difficulty}
                  onChange={(e) =>
                    updateActiveCourse((c) => ({
                      ...c,
                      difficulty: e.target.value as Course['difficulty'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                >
                  <option value="Foundational">Foundational</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4D625A] mb-1">Course Description</label>
              <textarea
                rows={2}
                value={activeCourse.description}
                onChange={(e) => updateActiveCourse((c) => ({ ...c, description: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>
          </div>
        )}

        {/* Two-Zone Syllabus + Lesson Viewer/Editor */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Syllabus Rail */}
          <aside className="lg:col-span-4 bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#172B24]">Course Syllabus</h2>
              {studioMode === 'edit' && (
                <button
