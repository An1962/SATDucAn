'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { MathContent } from '@/components/MathContent';
import { SatParser } from '@/lib/sat/parser';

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
    question: { id: string; orderIndex: number; stemHtml: string };
  }>;
}

export function CourseAdminDetailClient({ courseId }: { courseId: string }) {
  const [mainTab, setMainTab] = useState<'info' | 'curriculum' | 'results' | 'progress'>('curriculum');
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [allInstructors, setAllInstructors] = useState<Array<{ id: string; fullName: string; roleBadge: string }>>([]);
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
  const [progressQuery, setProgressQuery] = useState('');

  // Inline exam creation / upload inside lesson editor (Yêu cầu 1)
  const [examSourceMode, setExamSourceMode] = useState<'existing' | 'upload' | 'empty'>('existing');
  const [examSearchFilter, setExamSearchFilter] = useState('');
  const [inlineExamTitle, setInlineExamTitle] = useState('');
  const [inlineExamSection, setInlineExamSection] = useState<'math' | 'rw' | 'full'>('math');
  const [inlineTextSource, setInlineTextSource] = useState('');
  const [inlineStagedJson, setInlineStagedJson] = useState<Record<string, unknown> | null>(null);
  const [inlinePreviewQs, setInlinePreviewQs] = useState<Array<{ type: string; stimulus: string; stem: string; correct: string }>>([]);
  const [inlineBusy, setInlineBusy] = useState(false);

  async function loadDetail() {
    const res = await fetch(`/api/admin/courses/${courseId}`);
    if (!res.ok) return;
    const data = await res.json();
    const c: CourseDetail = data.course;
    setCourse(c);
    setAllInstructors(data.allInstructors || []);
    setAllExams(data.allExams || []);
    setAttempts(data.attempts || []);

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

  async function handleInlineExamFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editingLesson) return;
    setInlineBusy(true);
    try {
      if (file.name.toLowerCase().endsWith('.docx')) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('title', inlineExamTitle.trim() || editingLesson.title);
        fd.append('section', inlineExamSection === 'rw' ? 'rw' : 'math');
        fd.append('enableDesmos', String(editingLesson.enableDesmos));
        fd.append('trackTabSwitch', String(editingLesson.trackTabSwitch));
        const res = await fetch('/api/exams/import', { method: 'POST', body: fd });
        const d = await res.json();
        if (res.ok && d.exam) {
          setAllExams((prev) => [{ id: d.exam.id, title: d.exam.title, section: d.exam.section }, ...prev]);
          if (!(await saveLesson({ ...editingLesson, examId: d.exam.id }))) return;
          setExamSourceMode('existing');
          setStatusMsg(`Đã tải đề Word "${d.exam.title}" và gắn thẳng vào bài học!`);
        } else {
          setStatusMsg(d.error || 'Lỗi đọc file .docx.');
        }
      } else {
        const content = await file.text();
        const parsed = JSON.parse(content);
        const list = Array.isArray(parsed) ? parsed : parsed?.questions || [];
        setInlineStagedJson(Array.isArray(parsed) ? { questions: parsed } : parsed);
        setInlinePreviewQs(list.slice(0, 8));
        setStatusMsg(`Đã đọc ${list.length} câu từ JSON. Bấm "Tạo & Gắn đề vào bài học" để lưu.`);
      }
    } catch {
      setStatusMsg('File không hợp lệ.');
    } finally {
      setInlineBusy(false);
      e.target.value = '';
    }
  }

  async function handleCommitInlineUpload() {
    if (!editingLesson) return;
    setInlineBusy(true);
    try {
      const payload = inlineStagedJson
        ? {
            mode: 'json',
            bank: inlineStagedJson,
            title: inlineExamTitle.trim() || editingLesson.title,
            section: inlineExamSection,
            enableDesmos: editingLesson.enableDesmos,
            trackTabSwitch: editingLesson.trackTabSwitch,
          }
        : {
            mode: 'text',
            title: inlineExamTitle.trim() || editingLesson.title,
            section: inlineExamSection === 'rw' ? 'rw' : 'math',
            source: inlineTextSource,
            enableDesmos: editingLesson.enableDesmos,
            trackTabSwitch: editingLesson.trackTabSwitch,
          };
      const res = await fetch('/api/exams/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (res.ok && d.exam) {
        setAllExams((prev) => [{ id: d.exam.id, title: d.exam.title, section: d.exam.section }, ...prev]);
        if (!(await saveLesson({ ...editingLesson, examId: d.exam.id }))) return;
        setInlineStagedJson(null);
        setInlineTextSource('');
        setInlinePreviewQs([]);
        setExamSourceMode('existing');
        setStatusMsg(`Đã tạo đề "${d.exam.title}" và gắn vào bài học!`);
      } else {
        setStatusMsg(d.error || 'Lỗi tạo đề.');
      }
    } finally {
      setInlineBusy(false);
    }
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

  async function handleReorder(kind: 'reorder_section' | 'reorder_lesson', id: string, direction: 'up' | 'down') {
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

  const selectedAttempts = useMemo(() => {
    if (!selectedAssignId) return [];
    return attempts
      .filter((a) => a.assignmentId === selectedAssignId && (a.status === 'submitted' || a.status === 'graded'))
      .sort((a, b) => (b.totalScore ?? b.rawCorrect) - (a.totalScore ?? a.rawCorrect));
  }, [attempts, selectedAssignId]);

  const resultStats = useMemo(() => {
    const count = selectedAttempts.length;
    if (!count) return { count: 0, maxScore: '—', avgScore: '—', hardestQuestion: '—' };

    const scores = selectedAttempts.map((a) =>
      a.totalScore != null ? a.totalScore : a.rawTotal > 0 ? Math.round((a.rawCorrect / a.rawTotal) * 100) : a.manualScore ?? 0,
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
    const totalItems = assignmentLessons.length || 1;
    const rows = course.enrollments.map((en) => {
      const doneCount = assignmentLessons.filter((l) =>
        attempts.some(
          (a) =>
            a.student.id === en.user.id &&
            a.assignmentId === l.assignmentId &&
            (a.status === 'submitted' || a.status === 'graded'),
        ),
      ).length;
      return {
        'Học viên': en.user.fullName,
        Email: en.user.email,
        SĐT: en.user.phone || '',
        'Số bài đã làm': `${doneCount}/${assignmentLessons.length}`,
        'Tiến độ (%)': Math.round((doneCount / totalItems) * 100),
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
              onClick={() => setMainTab(t.key)}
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
                {CATEGORY_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setCatTab(t.key)}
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
                              setInlineTextSource('');
                              setInlineStagedJson(null);
                              setInlinePreviewQs([]);
                              setEditingLesson(l);
                            }}
                          >
                            <span className="truncate pr-2">{l.title}</span>
                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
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
                      Chọn một bài giảng bên trái (hoặc bấm + Bài) để chỉnh sửa nội dung, upload PDF, hẹn giờ &amp; nội quy thi.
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
                          onChange={(e) =>
                            setEditingLesson({ ...editingLesson, status: e.target.value })
                          }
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
                            onChange={(e) =>
                              setEditingLesson({ ...editingLesson, title: e.target.value })
                            }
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
                                href={`/admin/exams/${editingLesson.examId}/edit?returnTo=${encodeURIComponent(`/admin/courses/${courseId}`)}`}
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
                                      : ex.title.toLowerCase().includes(examSearchFilter.trim().toLowerCase()),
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
                            <div className="space-y-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                              <div className="grid grid-cols-3 gap-2">
                                <input
                                  value={inlineExamTitle}
                                  onChange={(e) => setInlineExamTitle(e.target.value)}
                                  placeholder="Tên mã đề mới (mặc định tên bài)..."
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
                                </select>
                              </div>
                              <div>
                                <label className="block font-bold text-slate-600 mb-1">
                                  Upload file Word (.docx) hoặc JSON v5:
                                </label>
                                <input
                                  type="file"
                                  accept=".docx,.json,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                  disabled={inlineBusy}
                                  onChange={handleInlineExamFile}
                                  className="block w-full text-xs"
                                />
                              </div>
                              <textarea
                                rows={3}
                                value={inlineTextSource}
                                onChange={(e) => {
                                  setInlineTextSource(e.target.value);
                                  setInlineStagedJson(null);
                                  setInlinePreviewQs(
                                    e.target.value.trim()
                                      ? SatParser.parse(e.target.value).questions.slice(0, 6)
                                      : [],
                                  );
                                }}
                                placeholder="Hoặc dán text SatParser (Câu 1: ...) để xem trước..."
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono text-[11px] bg-white"
                              />
                              {inlinePreviewQs.length > 0 && (
                                <div className="max-h-40 overflow-y-auto space-y-1.5 bg-white p-2 rounded border border-slate-200">
                                  {inlinePreviewQs.map((pq, idx) => (
                                    <div key={idx} className="text-[11px] border-b border-slate-100 pb-1">
                                      <b>Câu {idx + 1}:</b> <MathContent html={pq.stem} />
                                    </div>
                                  ))}
                                </div>
                              )}
                              {(inlineStagedJson || inlineTextSource.trim()) && (
                                <button
                                  type="button"
                                  disabled={inlineBusy}
                                  onClick={handleCommitInlineUpload}
                                  className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                                >
                                  {inlineBusy ? 'Đang tạo...' : 'Tạo & Gắn đề vào bài học'}
                                </button>
                              )}
                            </div>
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
                              editingLesson.resultReleaseAt
                                ? editingLesson.resultReleaseAt.slice(0, 16)
                                : ''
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
                    <div className="text-xs font-black text-red-800 mt-1">
                      {resultStats.hardestQuestion}
                    </div>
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
                          </td>
                          <td className="p-2.5">{a.elapsedSec}s</td>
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
                            {a.totalScore != null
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
                    {course.enrollments
                      .filter(
                        (en) =>
                          !progressQuery.trim() ||
                          en.user.fullName.toLowerCase().includes(progressQuery.toLowerCase()) ||
                          en.user.email.toLowerCase().includes(progressQuery.toLowerCase()),
                      )
                      .map((en) => {
                        const total = assignmentLessons.length || 1;
                        const done = assignmentLessons.filter((l) =>
                          attempts.some(
                            (a) =>
                              a.student.id === en.user.id &&
                              a.assignmentId === l.assignmentId &&
                              (a.status === 'submitted' || a.status === 'graded'),
                          ),
                        ).length;
                        const pct = Math.round((done / total) * 100);
                        return (
                          <tr key={en.id} className="border-b border-slate-100 last:border-0">
                            <td className="p-2.5 font-bold text-[#003366]">
                              <Link href={`/admin/students/${en.user.id}`} className="hover:underline">
                                {en.user.fullName}
                              </Link>
                            </td>
                            <td className="p-2.5 font-mono">{en.user.email}</td>
                            <td className="p-2.5">
                              {done}/{assignmentLessons.length}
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
