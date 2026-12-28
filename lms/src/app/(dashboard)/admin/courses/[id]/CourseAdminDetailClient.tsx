'use client';
import { completion } from '@/lib/progress';

import { MathContent } from '@/components/MathContent';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { ExamImport } from '@/components/admin/ExamImport';

const CATEGORY_TABS = [
  { key: 'diagnostic', label: '1. Diagnostic' },
  { key: 'roadmap_docs', label: '2. Lộ trình & Tài liệu' },
  { key: 'periodic_tests', label: '3. Kiểm tra định kỳ' },
  { key: 'topical_practice', label: '4. Luyện tập chuyên đề' },
  { key: 'homework_manual', label: '5. BTVN Dịch/Vocab' },
] as const;

const MAIN_TABS = [
  { key: 'info', label: '1. Thông tin' },
  { key: 'curriculum', label: '2. Nội dung học' },
  { key: 'results', label: '3. Kết quả' },
  { key: 'progress', label: '4. Tiến độ' },
] as const;

interface LessonItem {
  id: string;
  sectionId: string;
  title: string;
  lessonType: string;
  contentUrl: string | null;
  examId: string | null;
  assignmentId: string | null;
  openAt: string | null;
  closeAt: string | null;
  resultReleaseAt: string | null;
  enableDesmos: boolean;
  trackTabSwitch: boolean;
  maxAttempts: number;
  answerPolicy: string;
  status: string;
}

interface SectionItem {
  id: string;
  title: string;
  categoryTab: string;
  status: string;
  orderIndex: number;
  lessons: LessonItem[];
}

interface CourseDetail {
  categoriesJson: string;
  id: string;
  title: string;
  slug: string;
  description: string;
  isFree: boolean;
  priceVnd: number;
  showInstructors: boolean;
  status: string;
  sections: SectionItem[];
  instructors: Array<{ instructorId: string; instructor: { id: string; fullName: string } }>;
  activationCodes: Array<{ id: string; code: string; usedCount: number; maxUses: number }>;
  enrollments: Array<{
    id: string;
    user: { id: string; fullName: string; email: string; phone: string | null };
  }>;
}

interface AttemptItem {
  id: string;
  assignmentId: string;
  status: string;
  elapsedSec: number;
  tabSwitchCount: number;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  manualScore: number | null;
  submittedAt: string | null;
  student: { id: string; fullName: string; email: string };
  answers: Array<{
    questionId: string;
    isCorrect: boolean;
    userAnswer: string;
    timeSpentSec: number;
    question: {
      id: string;
      orderIndex: number;
      stemHtml: string;
      correctAnswer: string;
      stimulusHtml: string;
      optionsJson: string;
      module: { moduleIndex: number };
    };
  }>;
}

export function CourseAdminDetailClient({ courseId }: { courseId: string }) {
  const [mainTab, setMainTab] = useState<'info' | 'curriculum' | 'results' | 'progress'>('curriculum');
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [allInstructors, setAllInstructors] = useState<
    Array<{ id: string; fullName: string; roleBadge: string }>
  >([]);
  const [allExams, setAllExams] = useState<Array<{ id: string; title: string; section: string }>>([]);
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // Tab 1 Info states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [priceVnd, setPriceVnd] = useState(0);
  const [courseStatus, setCourseStatus] = useState('published');
  const [showInstructors, setShowInstructors] = useState(true);
  const [selectedInstIds, setSelectedInstIds] = useState<string[]>([]);

  // Tab 2 Curriculum states
  const [catTab, setCatTab] = useState<string>('diagnostic');
  const [newSecTitle, setNewSecTitle] = useState('');
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // Tab 3 Results & Tab 4 Progress states
  const [selectedAssignId, setSelectedAssignId] = useState('');
  const [marked, mark] = useState<{ userId: string; lessonId: string }[]>([]),
    [learners, people] = useState<CourseDetail['enrollments']>([]);
  function measure(id: string) {
    return completion(
      course?.sections
        .filter((s) => s.status === 'active')
        .flatMap((s) => s.lessons.filter((l) => l.status === 'active')) ?? [],
      new Set(marked.filter((m) => m.userId === id).map((m) => m.lessonId)),
      new Set(
        attempts
          .filter((a) => a.student.id === id && ['submitted', 'graded'].includes(a.status))
          .map((a) => a.assignmentId),
      ),
    );
  }
  const [progressQuery, setProgressQuery] = useState('');

  // Inline exam creation / upload inside lesson editor (Yêu cầu 1)
  const [examSourceMode, setExamSourceMode] = useState<'existing' | 'upload' | 'empty'>('existing');
  const [examSearchFilter, setExamSearchFilter] = useState('');
  const [inlineExamTitle, setInlineExamTitle] = useState('');
  const [inlineExamSection, setInlineExamSection] = useState<'math' | 'rw' | 'full'>('math');

  const [inlineBusy, setInlineBusy] = useState(false);

  async function loadDetail() {
    const res = await fetch(`/api/admin/courses/${courseId}`);
    if (!res.ok) return;
    const data = await res.json();
    const c: CourseDetail = data.course;
    setCourse(c);
    if (!course) {
      const id = new URLSearchParams(window.location.search).get('lessonId');
      const section = c.sections.find((s) => s.lessons.some((l) => l.id === id));
      if (section) {
        setCatTab(section.categoryTab);
        setEditingLesson(section.lessons.find((l) => l.id === id)!);
      }
    }
    setAllInstructors(data.allInstructors || []);
    setAllExams(data.allExams || []);
    setAttempts(data.attempts || []);
    mark(data.progress || []);
    people(data.learners.map((user: CourseDetail['enrollments'][number]['user']) => ({ id: user.id, user })));

    setTitle(c.title);
    setDescription(c.description);
    setIsFree(c.isFree);
    setPriceVnd(c.priceVnd);
    setCourseStatus(c.status);
    setShowInstructors(c.showInstructors);
    setSelectedInstIds(c.instructors.map((i) => i.instructorId));

    if (!selectedAssignId) {
      const firstLessonWithAssign = c.sections.flatMap((s) => s.lessons).find((l) => l.assignmentId);
      if (firstLessonWithAssign?.assignmentId) setSelectedAssignId(firstLessonWithAssign.assignmentId);
    }
  }

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  async function handleSaveInfo(e: React.FormEvent) {
    e.preventDefault();
    await Promise.all([
      fetch(`/api/admin/courses/${courseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          isFree,
          priceVnd,
          status: courseStatus,
          showInstructors,
        }),
      }),
      fetch(`/api/admin/courses/${courseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'sync_instructors', instructorIds: selectedInstIds }),
      }),
    ]);
    setStatusMsg('Đã lưu thông tin khóa học & danh sách giảng viên!');
    loadDetail();
  }

  async function handleCreateInlineEmptyExam() {
    if (!editingLesson) return;
    setInlineBusy(true);
    try {
      const res = await fetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_empty',
          title: inlineExamTitle.trim() || editingLesson.title,
          section: inlineExamSection,
          enableDesmos: editingLesson.enableDesmos,
          trackTabSwitch: editingLesson.trackTabSwitch,
        }),
      });
      const d = await res.json();
      if (res.ok && d.exam) {
        setAllExams((prev) => [{ id: d.exam.id, title: d.exam.title, section: d.exam.section }, ...prev]);
        if (!(await saveLesson({ ...editingLesson, examId: d.exam.id }))) return;
        setExamSourceMode('existing');
        setStatusMsg(`Đã tạo đề trống "${d.exam.title}". Bấm "Chỉnh sửa nội dung đề thi" để thêm câu!`);
      } else {
        setStatusMsg(d.error || 'Không tạo được đề.');
      }
    } catch {
      setStatusMsg('Không thể tạo hoặc gắn đề. Vui lòng kiểm tra lại bài học.');
    } finally {
      setInlineBusy(false);
    }
  }

  async function handleAddSection(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_section',
        courseId,
        title: newSecTitle,
        categoryTab: catTab,
      }),
    });
    if (res.ok) {
      setNewSecTitle('');
      setStatusMsg('Đã thêm chương mới.');
      loadDetail();
    }
  }

  async function handleAddLesson(sectionId: string) {
    const lTitle = prompt('Tên bài giảng mới:', 'Bài học mới');
    if (!lTitle) return;
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_lesson', sectionId, title: lTitle, lessonType: 'document_pdf' }),
    });
    const data = await res.json();
    if (res.ok && data.lesson) {
      setEditingLesson(data.lesson);
      loadDetail();
    }
  }

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    if (editingLesson) await saveLesson(editingLesson);
  }

  async function saveLesson(lesson: NonNullable<typeof editingLesson>) {
    setEditingLesson(lesson);
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_lesson',
        lessonId: lesson.id,
        ...lesson,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Chưa lưu được bài giảng. Hãy thử Lưu bài giảng.');
      return false;
    }
    setEditingLesson(data.lesson);
    setStatusMsg('Đã lưu cấu hình bài giảng!');
    await loadDetail();
    return true;
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editingLesson) return;
    setUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && data.url) {
        setEditingLesson({ ...editingLesson, contentUrl: data.url });
        setStatusMsg(`Đã tải lên (${data.storage}): ${data.url}`);
      } else {
        setStatusMsg(data.error || 'Lỗi upload PDF/Ảnh.');
      }
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  }

  async function handleReorder(
    kind: 'reorder_section' | 'reorder_lesson',
    id: string,
    direction: 'up' | 'down',
  ) {
    await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: kind, id, direction }),
    });
    loadDetail();
  }

  async function handleToggleArchive(target: 'section' | 'lesson', id: string, currentStatus: string) {
    await fetch(`/api/admin/courses/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, status: currentStatus === 'active' ? 'archived' : 'active' }),
    });
    loadDetail();
  }

  const assignmentLessons = useMemo(() => {
    if (!course) return [];
    return course.sections.flatMap((s) => s.lessons).filter((l) => Boolean(l.assignmentId));
  }, [course]);

  const [latest, onlyLatest] = useState(true),
    [nameFilter, find] = useState('');
  const [details, inspect] = useState<AttemptItem | null>(null);
  const selectedAttempts = useMemo(() => {
    const seen = new Set<string>();
    return attempts
      .filter((a) => {
        if (
          !a.submittedAt ||
          (selectedAssignId !== 'all' && a.assignmentId !== selectedAssignId) ||
          !(a.student.fullName + ' ' + a.student.email).toLowerCase().includes(nameFilter.toLowerCase())
        )
          return false;
        const key = a.assignmentId + '/' + a.student.id;
        if (latest && seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort(
        (a, b) =>
          (b.totalScore ?? b.manualScore ?? b.rawCorrect) - (a.totalScore ?? a.manualScore ?? a.rawCorrect),
      );
  }, [attempts, selectedAssignId, latest, nameFilter]);

  const resultStats = useMemo(() => {
    const count = selectedAttempts.length;
    if (!count) return { count: 0, maxScore: '—', avgScore: '—', hardestQuestion: '—' };

    const scores = selectedAttempts.map((a) =>
      a.totalScore != null
        ? a.totalScore
        : a.rawTotal > 0
          ? Math.round((a.rawCorrect / a.rawTotal) * 100)
          : (a.manualScore ?? 0),
    );
    const maxScore = Math.max(...scores);
    const avgScore = Math.round(scores.reduce((x, y) => x + y, 0) / count);

    const wrongMap = new Map<string, { label: string; wrong: number; total: number }>();
    for (const a of selectedAttempts) {
      for (const ans of a.answers) {
        const cur = wrongMap.get(ans.questionId) || {
          label: `Câu ${ans.question.orderIndex + 1}`,
          wrong: 0,
          total: 0,
        };
        cur.total += 1;
        if (!ans.isCorrect) cur.wrong += 1;
        wrongMap.set(ans.questionId, cur);
      }
    }
    const hardest = Array.from(wrongMap.values()).sort((a, b) => b.wrong - a.wrong)[0];
    const hardestLabel =
      hardest && hardest.total > 0
        ? `${hardest.label} (${hardest.wrong} sai / ${Math.round((hardest.wrong / hardest.total) * 100)}%)`
        : '—';

    return { count, maxScore, avgScore, hardestQuestion: hardestLabel };
  }, [selectedAttempts]);

  function exportResultsExcel() {
    const rows = selectedAttempts.map((a, idx) => ({
      'Xếp hạng': idx + 1,
      Bài: assignmentLessons.find((l) => l.assignmentId === a.assignmentId)?.title,
      'Email học sinh': a.student.email,
      'Học viên': a.student.fullName,
      Email: a.student.email,
      'Thời gian (giây)': a.elapsedSec,
      'Không tập trung (rời tab)': a.tabSwitchCount,
      'Số câu đúng': `${a.rawCorrect}/${a.rawTotal}`,
      'Điểm Scaled': a.totalScore ?? '',
      'Điểm Manual': a.manualScore ?? '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'KetQua');
    XLSX.writeFile(wb, `ket_qua_${course?.slug || 'course'}.xlsx`);
  }

  function exportProgressExcel() {
    if (!course) return;
    const rows = learners.map((en) => {
      const { done: doneCount, total, pct } = measure(en.user.id);
      return {
        'Học viên': en.user.fullName,
        Email: en.user.email,
        SĐT: en.user.phone || '',
        'Số bài đã làm': `${doneCount}/${total}`,
        'Tiến độ (%)': pct,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TienDo');
    XLSX.writeFile(wb, `tien_do_${course.slug}.xlsx`);
  }

  if (!course) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tải chi tiết khóa học...</div>;
  }

  const categories: { key: string; label: string }[] =
    course.categoriesJson && course.categoriesJson !== '[]'
      ? JSON.parse(course.categoriesJson)
      : [...CATEGORY_TABS];
  async function renameCategory(key?: string) {
    const label = prompt(
      key ? 'Đổi tên mục' : 'Thêm mục nội dung',
      categories.find((c) => c.key === key)?.label || '',
    )?.trim();
    if (!label) return;
    const next = key || 'group_' + Date.now();
    const updated = key
      ? categories.map((c) => (c.key === key ? { key, label } : c))
      : [...categories, { key: next, label }];
    const res = await fetch('/api/admin/courses/' + courseId, {
      method: 'PATCH',
      body: JSON.stringify({ categories: updated }),
    });
    if (res.ok) {
      setCatTab(next);
      setEditingLesson(null);
      await loadDetail();
    }
  }
  const tabSections = course.sections.filter((s) => s.categoryTab === catTab);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/courses" className="text-xs font-bold text-[#003366] hover:underline">
            ← Trở lại Danh sách khóa học
          </Link>
          <h1 className="text-2xl font-black text-slate-900 mt-1">{course.title}</h1>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {statusMsg}
          </div>
        )}
      </div>

      {/* 4 Main Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {MAIN_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setMainTab(t.key);
                if (t.key === 'progress') void loadDetail();
              }}
              className={`px-5 py-3 text-xs font-bold cursor-pointer border-b-2 transition ${
                mainTab === t.key
                  ? 'border-[#003366] text-[#003366] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {/* TAB 1: THÔNG TIN */}
          {mainTab === 'info' && (
            <form onSubmit={handleSaveInfo} className="max-w-2xl space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên khóa học</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả khóa học</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={courseStatus}
                  onChange={(e) => setCourseStatus(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="published">Published (Đã xuất bản)</option>
                  <option value="draft">Draft (Bản nháp)</option>
                  <option value="archived">Archived (Lưu trữ)</option>
                </select>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                  Khóa miễn phí
                </label>
                {!isFree && (
                  <input
                    type="number"
                    value={priceVnd}
                    onChange={(e) => setPriceVnd(Number(e.target.value))}
                    placeholder="Học phí (VND)"
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                )}
              </div>

              {/* Giảng viên 1600 SAT */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Giảng viên chỉ định (1600 SAT)</span>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={showInstructors}
                      onChange={(e) => setShowInstructors(e.target.checked)}
                    />
                    Công khai giảng viên cho học viên
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allInstructors.map((inst) => {
                    const active = selectedInstIds.includes(inst.id);
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() =>
                          setSelectedInstIds((prev) =>
                            active ? prev.filter((x) => x !== inst.id) : [...prev, inst.id],
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#003366] text-[#FFD700] border-[#003366]'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {inst.fullName} ({inst.roleBadge})
                      </button>
                    );
                  })}
                </div>
              </div>

              <button className="px-5 py-2.5 rounded-lg bg-[#003366] text-[#FFD700] font-black text-sm cursor-pointer">
                Lưu thông tin khóa học
              </button>
            </form>
          )}

          {/* TAB 2: NỘI DUNG HỌC (2 CỘT) */}
          {mainTab === 'curriculum' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <button className="quiet" onClick={() => renameCategory()}>
                  + Mục
                </button>
                <button className="quiet" onClick={() => renameCategory(catTab)}>
                  Đổi tên mục
                </button>
                {categories.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setCatTab(t.key);
                      setEditingLesson(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      catTab === t.key
                        ? 'bg-[#003366] text-[#FFD700]'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Curriculum Tree */}
                <div className="lg:col-span-5 space-y-3">
                  <form onSubmit={handleAddSection} className="flex gap-2">
                    <input
                      required
                      value={newSecTitle}
                      onChange={(e) => setNewSecTitle(e.target.value)}
                      placeholder="Tên chương mới..."
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <button className="px-3 py-1.5 rounded-lg bg-[#003366] text-white font-bold text-xs cursor-pointer">
                      + Chương
                    </button>
                  </form>

                  {tabSections.map((sec) => (
                    <div
                      key={sec.id}
                      className={`p-3 rounded-xl border ${
                        sec.status === 'archived' ? 'bg-slate-100 opacity-60' : 'bg-slate-50 border-slate-200'
                      } space-y-2`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-[#003366] truncate">{sec.title}</span>
                        <button
                          title="Đổi tên chương"
                          onClick={async () => {
                            const title = prompt('Tên chương', sec.title)?.trim();
                            if (title) {
                              await fetch('/api/admin/courses/' + sec.id, {
                                method: 'PATCH',
                                body: JSON.stringify({ target: 'section', title }),
                              });
                              loadDetail();
                            }
                          }}
                        >
                          ✎
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReorder('reorder_section', sec.id, 'up')}
                            className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorder('reorder_section', sec.id, 'down')}
                            className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive('section', sec.id, sec.status)}
                            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold cursor-pointer"
                          >
                            {sec.status === 'active' ? 'Ẩn' : 'Hiện'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddLesson(sec.id)}
                            className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            + Bài
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {sec.lessons.map((l) => (
                          <div
                            key={l.id}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                              editingLesson?.id === l.id
                                ? 'bg-[#003366] text-white border-[#003366]'
                                : 'bg-white border-slate-200 hover:bg-blue-50'
                            }`}
                            onClick={() => {
                              if (inlineBusy) return;
                              setExamSourceMode('existing');
                              setInlineExamTitle('');

                              setEditingLesson(l);
                            }}
                          >
                            <span className="truncate pr-2">{l.title}</span>
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch('/api/admin/courses', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ action: 'duplicate_lesson', lessonId: l.id }),
                                  });
                                  loadDetail();
                                }}
                                title="Sao chép bài"
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleArchive('lesson', l.id, l.status)}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                {l.status === 'active' ? 'Ẩn' : 'Hiện'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Right Column: Lesson Editor */}
                <div className="lg:col-span-7">
                  {!editingLesson ? (
                    <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-slate-400 text-sm">
                      Chọn một bài giảng bên trái (hoặc bấm + Bài) để chỉnh sửa nội dung, upload PDF, hẹn giờ
                      &amp; nội quy thi.
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSaveLesson}
                      className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-sm text-[#003366]">Chỉnh sửa Bài giảng</h3>
                        <select
                          value={editingLesson.status}
                          onChange={(e) => setEditingLesson({ ...editingLesson, status: e.target.value })}
                          className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold bg-white"
                        >
                          <option value="active">Đăng ngay (Active)</option>
                          <option value="hidden">Lưu nháp (Hidden)</option>
                          <option value="archived">Lưu trữ (Archived)</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Tiêu đề</label>
                          <input
                            required
                            value={editingLesson.title}
                            onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">Loại bài</label>
                          <select
                            value={editingLesson.lessonType}
                            onChange={(e) =>
                              setEditingLesson({ ...editingLesson, lessonType: e.target.value })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                          >
                            <option value="document_pdf">PDF / Tài liệu</option>
                            <option value="video_embed">Video / Zoom Embed</option>
                            <option value="webtest_exam">Bài thi từ Ngân hàng đề</option>
                            <option value="manual_submission">BTVN Dịch / Vocabulary</option>
                          </select>
                        </div>
                      </div>

                      {(editingLesson.lessonType === 'document_pdf' ||
                        editingLesson.lessonType === 'video_embed') && (
                        <div className="space-y-2">
                          <label className="block text-[11px] font-bold text-slate-600">
                            URL tài liệu / Video hoặc Upload PDF lên Supabase Storage
                          </label>
                          <input
                            value={editingLesson.contentUrl || ''}
                            onChange={(e) =>
                              setEditingLesson({ ...editingLesson, contentUrl: e.target.value })
                            }
                            placeholder="https://... hoặc upload file bên dưới"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                          />
                          {editingLesson.lessonType === 'document_pdf' && (
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              disabled={uploadingPdf}
                              onChange={handlePdfUpload}
                              className="block text-xs text-slate-600"
                            />
                          )}
                        </div>
                      )}

                      {editingLesson.lessonType === 'webtest_exam' && (
                        <div className="space-y-3 p-3.5 rounded-lg bg-white border border-slate-200">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => setExamSourceMode('existing')}
                                className={`px-2.5 py-1 rounded font-bold border ${
                                  examSourceMode === 'existing'
                                    ? 'bg-[#004488] text-white border-[#004488]'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                Chọn mã đề có sẵn
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExamSourceMode('upload');
                                  setInlineExamTitle(editingLesson.title);
                                }}
                                className={`px-2.5 py-1 rounded font-bold border ${
                                  examSourceMode === 'upload'
                                    ? 'bg-[#004488] text-white border-[#004488]'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                + Tải đề mới tại đây
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExamSourceMode('empty');
                                  setInlineExamTitle(editingLesson.title);
                                }}
                                className={`px-2.5 py-1 rounded font-bold border ${
                                  examSourceMode === 'empty'
                                    ? 'bg-[#004488] text-white border-[#004488]'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                + Tạo đề trống thêm từng câu
                              </button>
                            </div>

                            {editingLesson.examId && (
                              <Link
                                href={`/admin/exams/${editingLesson.examId}/edit?returnTo=${encodeURIComponent(`/admin/courses/${courseId}?lessonId=${editingLesson.id}`)}`}
                                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black hover:bg-amber-400"
                              >
                                ✎ Chỉnh sửa nội dung đề thi (Danh sách câu hỏi)
                              </Link>
                            )}
                          </div>

                          {examSourceMode === 'existing' && (
                            <div className="space-y-1.5">
                              <input
                                value={examSearchFilter}
                                onChange={(e) => setExamSearchFilter(e.target.value)}
                                placeholder="Tìm nhanh tên mã đề..."
                                className="w-full px-3 py-1.5 border border-slate-200 rounded text-xs"
                              />
                              <select
                                value={editingLesson.examId || ''}
                                onChange={(e) =>
                                  setEditingLesson({ ...editingLesson, examId: e.target.value })
                                }
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                              >
                                <option value="">-- Chọn đề thi --</option>
                                {allExams
                                  .filter((ex) =>
                                    !examSearchFilter.trim()
                                      ? true
                                      : ex.title
                                          .toLowerCase()
                                          .includes(examSearchFilter.trim().toLowerCase()),
                                  )
                                  .map((ex) => (
                                    <option key={ex.id} value={ex.id}>
                                      {ex.title} ({ex.section.toUpperCase()})
                                    </option>
                                  ))}
                              </select>
                            </div>
                          )}

                          {examSourceMode === 'upload' && (
                            <ExamImport
                              key={editingLesson.id}
                              title={editingLesson.title}
                              onBusy={setInlineBusy}
                              desmos={editingLesson.enableDesmos}
                              track={editingLesson.trackTabSwitch}
                              onSaved={async (exam) => {
                                setAllExams((prev) => [exam, ...prev]);
                                const linked = await saveLesson({ ...editingLesson, examId: exam.id });
                                setExamSourceMode('existing');
                                if (linked)
                                  setStatusMsg(
                                    'Đã lưu đề. Chọn Chỉnh sửa nội dung đề thi để kiểm tra từng câu.',
                                  );
                              }}
                            />
                          )}

                          {examSourceMode === 'empty' && (
                            <div className="space-y-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                              <div className="grid grid-cols-3 gap-2">
                                <input
                                  value={inlineExamTitle}
                                  onChange={(e) => setInlineExamTitle(e.target.value)}
                                  placeholder="Tên mã đề trống..."
                                  className="col-span-2 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                                />
                                <select
                                  value={inlineExamSection}
                                  onChange={(e) =>
                                    setInlineExamSection(e.target.value as 'math' | 'rw' | 'full')
                                  }
                                  className="px-2 py-1.5 border border-slate-300 rounded bg-white"
                                >
                                  <option value="math">Math</option>
                                  <option value="rw">RW</option>
                                  <option value="full">Full SAT</option>
                                </select>
                              </div>
                              <button
                                type="button"
                                disabled={inlineBusy}
                                onClick={handleCreateInlineEmptyExam}
                                className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                              >
                                {inlineBusy ? 'Đang tạo...' : 'Tạo đề trống & Gắn vào bài học'}
                              </button>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <label className="flex items-center gap-2 font-semibold">
                              <input
                                type="checkbox"
                                checked={editingLesson.enableDesmos}
                                onChange={(e) =>
                                  setEditingLesson({ ...editingLesson, enableDesmos: e.target.checked })
                                }
                              />
                              Bật máy tính đồ thị Desmos
                            </label>
                            <label className="flex items-center gap-2 font-semibold">
                              <input
                                type="checkbox"
                                checked={editingLesson.trackTabSwitch}
                                onChange={(e) =>
                                  setEditingLesson({
                                    ...editingLesson,
                                    trackTabSwitch: e.target.checked,
                                  })
                                }
                              />
                              Theo dõi rời tab (Anti-cheat)
                            </label>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Số lượt làm tối đa
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={editingLesson.maxAttempts}
                                onChange={(e) =>
                                  setEditingLesson({
                                    ...editingLesson,
                                    maxAttempts: Number(e.target.value),
                                  })
                                }
                                className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Hiển thị đáp án
                              </label>
                              <select
                                value={editingLesson.answerPolicy}
                                onChange={(e) =>
                                  setEditingLesson({ ...editingLesson, answerPolicy: e.target.value })
                                }
                                className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs bg-white"
                              >
                                <option value="immediate">Ngay sau khi nộp</option>
                                <option value="after_deadline">Sau hạn đóng</option>
                                <option value="never">Ẩn đáp án</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Scheduling */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Mở lúc</label>
                          <input
                            type="datetime-local"
                            value={editingLesson.openAt ? editingLesson.openAt.slice(0, 16) : ''}
                            onChange={(e) =>
                              setEditingLesson({ ...editingLesson, openAt: e.target.value || null })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Đóng lúc</label>
                          <input
                            type="datetime-local"
                            value={editingLesson.closeAt ? editingLesson.closeAt.slice(0, 16) : ''}
                            onChange={(e) =>
                              setEditingLesson({ ...editingLesson, closeAt: e.target.value || null })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            Công bố kết quả
                          </label>
                          <input
                            type="datetime-local"
                            value={
                              editingLesson.resultReleaseAt ? editingLesson.resultReleaseAt.slice(0, 16) : ''
                            }
                            onChange={(e) =>
                              setEditingLesson({
                                ...editingLesson,
                                resultReleaseAt: e.target.value || null,
                              })
                            }
                            className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                      </div>

                      <button className="px-5 py-2 rounded-lg bg-[#003366] text-[#FFD700] font-black text-xs cursor-pointer">
                        Lưu bài giảng
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KẾT QUẢ */}
          {mainTab === 'results' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 space-y-2">
                <div className="text-xs font-bold text-slate-500 uppercase">Chọn bài kiểm tra</div>
                <input
                  className="control w-full"
                  placeholder="Tên hoặc email học sinh"
                  value={nameFilter}
                  onChange={(e) => find(e.target.value)}
                />
                <select
                  className="control w-full"
                  value={String(latest)}
                  onChange={(e) => onlyLatest(e.target.value === 'true')}
                >
                  <option value="true">Lần nộp gần nhất từng bài</option>
                  <option value="false">Tất cả lượt nộp</option>
                </select>
                <button
                  className={selectedAssignId === 'all' ? 'action' : 'quiet'}
                  onClick={() => setSelectedAssignId('all')}
                >
                  Tất cả bài kiểm tra
                </button>
                {assignmentLessons.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => l.assignmentId && setSelectedAssignId(l.assignmentId)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      selectedAssignId === l.assignmentId
                        ? 'bg-[#003366] text-[#FFD700] border-[#003366]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {l.title}
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-500">Đã hoàn thành</div>
                    <div className="text-xl font-black text-[#003366]">{resultStats.count}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[11px] font-bold text-emerald-700">Điểm cao nhất</div>
                    <div className="text-xl font-black text-emerald-800">{resultStats.maxScore}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="text-[11px] font-bold text-blue-700">Điểm trung bình</div>
                    <div className="text-xl font-black text-blue-900">{resultStats.avgScore}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                    <div className="text-[11px] font-bold text-red-700">Câu sai nhiều nhất</div>
                    <div className="text-xs font-black text-red-800 mt-1">{resultStats.hardestQuestion}</div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={exportResultsExcel}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                  >
                    Xuất Excel (.xlsx)
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Hạng</th>
                        <th className="p-2.5">Học viên</th>
                        <th className="p-2.5">Thời gian</th>
                        <th className="p-2.5">Không tập trung (rời tab)</th>
                        <th className="p-2.5">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedAttempts.map((a, idx) => (
                        <tr key={a.id} className="border-b border-slate-100 last:border-0">
                          <td className="p-2.5 font-bold">#{idx + 1}</td>
                          <td className="p-2.5 font-bold text-[#003366]">
                            <Link href={`/admin/students/${a.student.id}`} className="hover:underline">
                              {a.student.fullName}
                            </Link>
                            <div>{a.student.email}</div>
                            <div>
                              {assignmentLessons.find((l) => l.assignmentId === a.assignmentId)?.title}
                            </div>
                          </td>
                          <td className="p-2.5">
                            {a.elapsedSec}s ·{' '}
                            {
                              attempts.filter(
                                (t) =>
                                  t.assignmentId === a.assignmentId &&
                                  t.student.id === a.student.id &&
                                  t.submittedAt,
                              ).length
                            }{' '}
                            lượt<div>{a.submittedAt && new Date(a.submittedAt).toLocaleString('vi-VN')}</div>
                            <button className="quiet" onClick={() => inspect(a)}>
                              Xem bài làm
                            </button>
                          </td>
                          <td className="p-2.5">
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                a.tabSwitchCount > 0
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {a.tabSwitchCount} lần
                            </span>
                          </td>
                          <td className="p-2.5 font-bold text-[#003366]">
                            {a.manualScore != null
                              ? a.manualScore + '/10'
                              : a.totalScore != null
                                ? `${a.totalScore}/800 (${a.rawCorrect}/${a.rawTotal})`
                                : `${a.rawCorrect}/${a.rawTotal}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {details && (
            <div className="fixed inset-0 bg-slate-950/50 z-50 p-4 overflow-auto" role="dialog">
              <section className="panel mx-auto max-w-3xl">
                <header className="bar sticky top-0 bg-white p-3 z-10">
                  <h2>
                    {details.student.fullName} · {details.elapsedSec}s
                  </h2>
                  <button className="action ml-auto" onClick={() => inspect(null)}>
                    Đóng
                  </button>
                </header>
                {[...details.answers]
                  .sort(
                    (a, b) =>
                      a.question.module.moduleIndex - b.question.module.moduleIndex ||
                      a.question.orderIndex - b.question.orderIndex,
                  )
                  .map((a) => (
                    <article className="border-t py-5 space-y-2" key={a.questionId}>
                      <b>
                        Module {a.question.module.moduleIndex} · Câu {a.question.orderIndex + 1} ·{' '}
                        {a.timeSpentSec ? a.timeSpentSec + 's' : 'Chưa ghi nhận thời gian'}
                      </b>
                      <MathContent html={a.question.stimulusHtml} />
                      <MathContent html={a.question.stemHtml} />
                      {Object.entries(JSON.parse(a.question.optionsJson || '{}')).map(([k, v]) =>
                        v ? (
                          <div key={k} className="bar">
                            <b>{k}</b>
                            <MathContent html={String(v)} />
                          </div>
                        ) : null,
                      )}
                      <p className={a.isCorrect ? 'text-green-700' : 'text-red-700'}>
                        Đã chọn {a.userAnswer || 'Bỏ qua'} · Đáp án đúng {a.question.correctAnswer}
                      </p>
                    </article>
                  ))}
                {!details.answers.length && <a href="/ta/assignments">Mở bài nộp thủ công</a>}
              </section>
            </div>
          )}
          {/* TAB 4: TIẾN ĐỘ */}
          {mainTab === 'progress' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={progressQuery}
                  onChange={(e) => setProgressQuery(e.target.value)}
                  placeholder="Lọc theo tên hoặc email học viên..."
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs w-64"
                />
                <button
                  type="button"
                  onClick={exportProgressExcel}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                >
                  Xuất Excel Tiến độ (.xlsx)
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Học viên</th>
                      <th className="p-2.5">Email</th>
                      <th className="p-2.5">Bài đã hoàn thành</th>
                      <th className="p-2.5">Tiến độ khóa học</th>
                    </tr>
                  </thead>
                  <tbody>
                    {learners
                      .filter(
                        (en) =>
                          !progressQuery.trim() ||
                          en.user.fullName.toLowerCase().includes(progressQuery.toLowerCase()) ||
                          en.user.email.toLowerCase().includes(progressQuery.toLowerCase()),
                      )
                      .map((en) => {
                        const { done, total, pct } = measure(en.user.id);
                        return (
                          <tr key={en.id} className="border-b border-slate-100 last:border-0">
                            <td className="p-2.5 font-bold text-[#003366]">
                              <Link href={`/admin/students/${en.user.id}`} className="hover:underline">
                                {en.user.fullName}
                              </Link>
                            </td>
                            <td className="p-2.5 font-mono">{en.user.email}</td>
                            <td className="p-2.5">
                              {done}/{total}
                            </td>
                            <td className="p-2.5 font-bold text-emerald-700">{pct}%</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
