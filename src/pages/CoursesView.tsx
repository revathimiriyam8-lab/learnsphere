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
                  type="button"
                  onClick={handleAddModule}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EEF9F4] text-xs font-semibold text-[#1B614A] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Module
                </button>
              )}
            </div>

            <div className="space-y-4">
              {activeCourse.modules.map((mod, mIdx) => (
                <div key={mod.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    {studioMode === 'edit' ? (
                      <input
                        type="text"
                        value={mod.title}
                        onChange={(e) =>
                          updateActiveCourse((c) => ({
                            ...c,
                            modules: c.modules.map((m) =>
                              m.id === mod.id ? { ...m, title: e.target.value } : m
                            ),
                          }))
                        }
                        className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold rounded border border-[#E5DDD0] bg-[#FBF7F0]"
                      />
                    ) : (
                      <p className="text-xs font-semibold text-[#4D625A]">
                        {String(mIdx + 1).padStart(2, '0')}. {mod.title}
                      </p>
                    )}

                    {studioMode === 'edit' && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveModule(mod.id, -1)}
                          disabled={mIdx === 0}
                          className="p-1 text-[#4D625A] disabled:opacity-30 cursor-pointer"
                          title="Move module up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveModule(mod.id, 1)}
                          disabled={mIdx === activeCourse.modules.length - 1}
                          className="p-1 text-[#4D625A] disabled:opacity-30 cursor-pointer"
                          title="Move module down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddLesson(mod.id)}
                          className="p-1 text-[#237A5D] hover:bg-[#EEF9F4] rounded cursor-pointer"
                          title="Add lesson to module"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {activeCourse.modules.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteModule(mod.id)}
                            className="p-1 text-[#A43F21] hover:bg-[#FFF3ED] rounded cursor-pointer"
                            title="Delete module"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    {mod.lessons.map((les, lIdx) => {
                      const isCurrent = activeEntry?.lesson.id === les.id;
                      return (
                        <div key={les.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedLessonId(les.id)}
                            className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                              isCurrent
                                ? 'bg-[#EEF9F4] border border-[#C6E8D9] text-[#172B24] font-semibold'
                                : 'hover:bg-[#FBF7F0] text-[#4D625A] border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {les.completed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#237A5D] shrink-0" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-[#B8AEA0] shrink-0" />
                              )}
                              <span className="truncate">{les.title}</span>
                            </div>
                            <span className="font-mono text-[11px] tabular-nums shrink-0">
                              {les.durationMinutes}m
                            </span>
                          </button>

                          {studioMode === 'edit' && (
                            <div className="flex flex-col shrink-0">
                              <button
                                type="button"
                                disabled={lIdx === 0}
                                onClick={() => handleMoveLesson(mod.id, les.id, -1)}
                                className="p-0.5 text-[#4D625A] disabled:opacity-30 cursor-pointer"
                                title="Move lesson up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={lIdx === mod.lessons.length - 1}
                                onClick={() => handleMoveLesson(mod.id, les.id, 1)}
                                className="p-0.5 text-[#4D625A] disabled:opacity-30 cursor-pointer"
                                title="Move lesson down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {courseQuizzes.length > 0 && onStartCourseQuiz && (
              <div className="pt-4 border-t border-[#E5DDD0] space-y-2">
                <p className="text-xs font-semibold text-[#172B24]">Course Assessments</p>
                {courseQuizzes.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onStartCourseQuiz(q.id)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#FFF3ED] hover:bg-[#FFE1D2] border border-[#F5CBB9] text-xs font-semibold text-[#A43F21] cursor-pointer"
                  >
                    Take: {q.title}
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* Main Lesson Viewer / Rich Text Editor */}
          <div className="lg:col-span-8 bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-6">
            {!activeEntry ? (
              <p className="text-sm text-[#4D625A]">Add a module and lesson from Edit Course to begin.</p>
            ) : studioMode === 'study' ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5DDD0]">
                  <div>
                    <p className="text-xs font-medium text-[#237A5D] mb-1">{activeEntry.module.title}</p>
                    <h2 className="font-display text-2xl font-bold text-[#172B24]">
                      {activeEntry.lesson.title}
                    </h2>
                    <p className="text-xs text-[#4D625A] mt-1 font-mono tabular-nums">
                      Estimated reading & practice: {activeEntry.lesson.durationMinutes} min
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteOpen((o) => !o)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] hover:bg-[#F5EFE4] text-xs font-semibold text-[#172B24] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Quick Note
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleLessonComplete(activeEntry.module.id, activeEntry.lesson)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        activeEntry.lesson.completed
                          ? 'bg-[#EEF9F4] text-[#1B614A] border border-[#C6E8D9]'
                          : 'bg-[#237A5D] hover:bg-[#1B614A] text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {activeEntry.lesson.completed ? 'Lesson Completed' : 'Mark Lesson Complete'}
                    </button>
                  </div>
                </div>

                {noteOpen && (
                  <form
                    onSubmit={handleSaveQuickLessonNote}
                    className="p-4 rounded-xl bg-[#FBF7F0] border border-[#E5DDD0] space-y-2.5"
                  >
                    <label className="block text-xs font-semibold text-[#172B24]">
                      Save a note linked to "{activeEntry.lesson.title}"
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={lessonNoteBody}
                      onChange={(e) => setLessonNoteBody(e.target.value)}
                      placeholder="Write a key takeaway, formula, or question..."
                      className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setNoteOpen(false)}
                        className="px-3 py-1.5 text-xs text-[#4D625A] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
                      >
                        Save Note
                      </button>
                    </div>
                  </form>
                )}

                {/* Sanitized Rich-Text Lesson Content */}
                <div
                  className="lesson-prose"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(activeEntry.lesson.contentHtml) }}
                />

                {/* Local Video & Image Attachments */}
                {lessonAttachments.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-[#E5DDD0]">
                    <h3 className="font-display text-base font-bold text-[#172B24]">
                      Attached Local Media
                    </h3>
                    <div className="grid gap-4">
                      {lessonAttachments.map((att) => (
                        <AttachmentViewer key={att.id} attachment={att} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Lesson Pagination */}
                <div className="pt-5 border-t border-[#E5DDD0] flex items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={activeIndex <= 0}
                    onClick={() =>
                      activeIndex > 0 && setSelectedLessonId(flatLessons[activeIndex - 1].lesson.id)
                    }
                    className="px-4 py-2 rounded-lg border border-[#E5DDD0] text-xs font-semibold text-[#172B24] disabled:opacity-40 cursor-pointer"
                  >
                    Previous Lesson
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                    onClick={() =>
                      activeIndex < flatLessons.length - 1 &&
                      setSelectedLessonId(flatLessons[activeIndex + 1].lesson.id)
                    }
                    className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next Lesson
                  </button>
                </div>
              </>
            ) : (
              /* Edit Lesson Mode */
              <div className="space-y-5">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#4D625A] mb-1">Lesson Title</label>
                    <input
                      type="text"
                      value={activeEntry.lesson.title}
                      onChange={(e) =>
                        updateActiveCourse((c) => ({
                          ...c,
                          modules: c.modules.map((m) =>
                            m.id !== activeEntry.module.id
                              ? m
                              : {
                                  ...m,
                                  lessons: m.lessons.map((l) =>
                                    l.id !== activeEntry.lesson.id ? l : { ...l, title: e.target.value }
                                  ),
                                }
                          ),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4D625A] mb-1">Duration (min)</label>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={activeEntry.lesson.durationMinutes}
                      onChange={(e) =>
                        updateActiveCourse((c) => ({
                          ...c,
                          modules: c.modules.map((m) =>
                            m.id !== activeEntry.module.id
                              ? m
                              : {
                                  ...m,
                                  lessons: m.lessons.map((l) =>
                                    l.id !== activeEntry.lesson.id
                                      ? l
                                      : { ...l, durationMinutes: Math.max(1, Number(e.target.value)) }
                                  ),
                                }
                          ),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4D625A] mb-1.5">
                    Rich Text Lesson Content
                  </label>
                  <RichTextEditor
                    editorKey={activeEntry.lesson.id}
                    value={activeEntry.lesson.contentHtml}
                    onChange={(html) =>
                      updateActiveCourse((c) => ({
                        ...c,
                        modules: c.modules.map((m) =>
                          m.id !== activeEntry.module.id
                            ? m
                            : {
                                ...m,
                                lessons: m.lessons.map((l) =>
                                  l.id !== activeEntry.lesson.id ? l : { ...l, contentHtml: html }
                                ),
                              }
                        ),
                      }))
                    }
                  />
                </div>

                {/* Local Video & Image Attachments Uploader */}
                <div className="pt-3 border-t border-[#E5DDD0] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#172B24]">
                        Local Video & Image Attachments
                      </p>
                      <p className="text-xs text-[#4D625A]">
                        Upload MP4/WebM videos or PNG/JPG images (up to 50 MB) from your computer into IndexedDB.
                      </p>
                    </div>
                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept="video/*,image/*"
                      onChange={handleAttachLocalMedia}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FFE9DE] hover:bg-[#FAD7C5] border border-[#F5B89E] text-xs font-semibold text-[#172B24] cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-[#C8522E]" />
                      <ImageIcon className="w-3.5 h-3.5 text-[#C8522E]" />
                      Attach Local File
                    </button>
                  </div>

                  {lessonAttachments.length > 0 && (
                    <div className="grid gap-3">
                      {lessonAttachments.map((att) => (
                        <AttachmentViewer
                          key={att.id}
                          attachment={att}
                          canRemove
                          onRemove={() =>
                            updateActiveCourse((c) => ({
                              ...c,
                              modules: c.modules.map((m) =>
                                m.id !== activeEntry.module.id
                                  ? m
                                  : {
                                      ...m,
                                      lessons: m.lessons.map((l) =>
                                        l.id !== activeEntry.lesson.id
                                          ? l
                                          : {
                                              ...l,
                                              attachmentIds: l.attachmentIds.filter((x) => x !== att.id),
                                            }
                                      ),
                                    }
                              ),
                            }))
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>

                {activeCourse.modules.length > 1 || activeEntry.module.lessons.length > 1 ? (
                  <div className="pt-3 border-t border-[#E5DDD0] flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveCourse((c) => ({
                          ...c,
                          modules: c.modules
                            .map((m) =>
                              m.id !== activeEntry.module.id
                                ? m
                                : {
                                    ...m,
                                    lessons: m.lessons.filter((l) => l.id !== activeEntry.lesson.id),
                                  }
                            )
                            .filter((m) => m.lessons.length > 0),
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A43F21] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Current Lesson
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Course Catalog & Management View ----------
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B24]">Courses & Lesson Studio</h1>
          <p className="text-sm text-[#4D625A]">
            Create custom courses, attach local lecture videos, reorder your curriculum, or import packages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportCoursePackage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#F5EFE4] text-xs font-semibold text-[#172B24] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Course JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create New Course
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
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

      {/* Search & Filters */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#4D625A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search courses by title, topic, or description..."
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-lg bg-[#F5EFE4] border border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => setEnrollFilter('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                enrollFilter === 'all' ? 'bg-white text-[#172B24]' : 'text-[#4D625A]'
              }`}
            >
              All ({courses.length})
            </button>
            <button
              type="button"
              onClick={() => setEnrollFilter('enrolled')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                enrollFilter === 'enrolled' ? 'bg-white text-[#172B24]' : 'text-[#4D625A]'
              }`}
            >
              Enrolled ({courses.filter((c) => c.enrolled).length})
            </button>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs font-semibold text-[#172B24]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center">
          <BookOpen className="w-8 h-8 text-[#4D625A] mx-auto mb-3" />
          <h2 className="font-display text-lg font-bold text-[#172B24] mb-1">No matching courses</h2>
          <p className="text-sm text-[#4D625A] mb-4">
            Adjust your search or create a new self-paced course.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
          >
            Create Course
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course, idx) => {
            const prog = computeCourseProgress(course);
            const isConfirmingDelete = confirmDeleteCourseId === course.id;
            return (
              <article
                key={course.id}
                className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#F5EFE4] border-b border-[#E5DDD0] overflow-hidden">
                  <img
                    src={course.coverImage}
                    alt={course.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#4D625A] mb-2">
                      <span>
                        {course.category} · {course.difficulty}
                      </span>
                      <span className="font-mono tabular-nums">{course.estimatedHours}h</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#172B24] mb-1.5">{course.title}</h2>
                    <p className="text-sm text-[#4D625A] line-clamp-2 mb-4">{course.description}</p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs text-[#4D625A] mb-1">
                        <span className="font-mono tabular-nums">
                          {prog.completedLessons}/{prog.totalLessons} lessons
                        </span>
                        <span className="font-mono font-semibold text-[#237A5D] tabular-nums">
                          {prog.percent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F5EFE4] overflow-hidden">
                        <div className="h-full bg-[#237A5D]" style={{ width: `${prog.percent}%` }} />
                      </div>
                    </div>

                    {isConfirmingDelete ? (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0EAE0] text-xs">
                        <span className="text-[#A43F21] font-semibold">Delete course?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              deleteCourse(course.id);
                              setConfirmDeleteCourseId(null);
                            }}
                            className="px-2.5 py-1 rounded bg-[#C8522E] text-white font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCourseId(null)}
                            className="px-2 py-1 text-[#4D625A] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-2 border-t border-[#F0EAE0]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCourseId(course.id);
                            setStudioMode('study');
                          }}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer"
                        >
                          Open Course
                        </button>

                        <button
                          type="button"
                          onClick={() => saveCourse({ ...course, enrolled: !course.enrolled })}
                          className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                            course.enrolled
                              ? 'border-[#C6E8D9] bg-[#EEF9F4] text-[#1B614A]'
                              : 'border-[#E5DDD0] bg-[#FBF7F0] text-[#4D625A]'
                          }`}
                        >
                          {course.enrolled ? 'Enrolled' : 'Enroll'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMoveCourse(course.id, -1)}
                          disabled={idx === 0}
                          title="Move course earlier"
                          className="p-2 rounded-lg border border-[#E5DDD0] text-[#4D625A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveCourse(course.id, 1)}
                          disabled={idx === filteredCourses.length - 1}
                          title="Move course later"
                          className="p-2 rounded-lg border border-[#E5DDD0] text-[#4D625A] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCourseId(course.id)}
                          title="Delete course"
                          className="p-2 rounded-lg border border-[#E5DDD0] text-[#A43F21] hover:bg-[#FFF3ED] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Course Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#172B24]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateCourse}
            className="bg-white border border-[#E5DDD0] rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#172B24]">Create New Course</h2>

            {formError && (
              <p className="p-2.5 rounded-lg bg-[#FFF3ED] border border-[#E59C82] text-xs text-[#A43F21]">
                {formError}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#172B24] mb-1">Course Title</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Linear Algebra & Eigenvalues"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B24] mb-1">Subtitle</label>
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Short subtitle"
                className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#172B24] mb-1">Category</label>
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B24] mb-1">Difficulty</label>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as Course['difficulty'])}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
                >
                  <option value="Foundational">Foundational</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B24] mb-1">Est. Hours</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={newHours}
                  onChange={(e) => setNewHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B24] mb-1">Cover Theme</label>
              <select
                value={newCover}
                onChange={(e) => setNewCover(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              >
                {COVER_OPTIONS.map((opt) => (
                  <option key={opt.url} value={opt.url}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B24] mb-1">Description</label>
              <textarea
                rows={3}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe what learners will master in this course..."
                className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#4D625A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
              >
                Create & Open Editor
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
