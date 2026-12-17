'use client';

import { useEffect, useState } from 'react';

const TABS = [
  { key: 'diagnostic', label: '1. Diagnostic' },
  { key: 'roadmap_docs', label: '2. Lộ trình & Tài liệu' },
  { key: 'periodic_tests', label: '3. Kiểm tra định kỳ' },
  { key: 'topical_practice', label: '4. Luyện tập chuyên đề' },
  { key: 'homework_manual', label: '5. BTVN Dịch/Vocab' },
] as const;

interface LessonItem {
  id: string;
  title: string;
  lessonType: string;
  contentUrl: string | null;
  status: string;
}

interface SectionItem {
  id: string;
  title: string;
  categoryTab: string;
  status: string;
  lessons: LessonItem[];
}

interface CourseItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  isFree: boolean;
  priceVnd: number;
  status: string;
  sections: SectionItem[];
  activationCodes: Array<{ id: string; code: string; usedCount: number; maxUses: number }>;
  _count: { enrollments: number };
}

export function AdminCoursesClient() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('diagnostic');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Create course
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isFree, setIsFree] = useState(false);

  // Create section
  const [secTitle, setSecTitle] = useState('');

  // Create lesson
  const [lessonSecId, setLessonSecId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState('document_pdf');
  const [contentUrl, setContentUrl] = useState('');

  async function loadCourses() {
    const res = await fetch('/api/admin/courses');
    if (res.ok) {
      const data = await res.json();
      const list: CourseItem[] = data.courses || [];
      setCourses(list);
      if (!selectedCourseId && list.length) setSelectedCourseId(list[0].id);
    }
  }

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentCourse = courses.find((c) => c.id === selectedCourseId);
  const tabSections = (currentCourse?.sections || []).filter((s) => s.categoryTab === activeTab);

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_course', title, description, isFree }),
    });
    if (res.ok) {
      setTitle('');
      setDescription('');
      setStatusMsg('Đã tạo khóa học mới.');
      loadCourses();
    }
  }

  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId) return;
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_section',
        courseId: selectedCourseId,
        title: secTitle,
        categoryTab: activeTab,
      }),
    });
    if (res.ok) {
      setSecTitle('');
      setStatusMsg('Đã thêm chương mới vào tab.');
      loadCourses();
    }
  }

  async function handleCreateLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonSecId) return;
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_lesson',
        sectionId: lessonSecId,
        title: lessonTitle,
        lessonType,
        contentUrl,
      }),
    });
    if (res.ok) {
      setLessonTitle('');
      setContentUrl('');
      setStatusMsg('Đã thêm bài học.');
      loadCourses();
    }
  }

  async function toggleStatus(target: 'section' | 'lesson', id: string, currentStatus: string) {
    const nextStatus = currentStatus === 'active' ? 'archived' : 'active';
    await fetch(`/api/admin/courses/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, status: nextStatus }),
    });
    loadCourses();
  }

  async function handleGenerateCode() {
    if (!selectedCourseId) return;
    const res = await fetch('/api/admin/activation-codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: selectedCourseId, maxUses: 50 }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`Đã tạo mã kích hoạt: ${data.activationCode.code}`);
      loadCourses();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Kho Khóa Học Phân Khu Thông Minh</h1>
          <p className="text-sm text-slate-500">
            Quản lý nội dung theo 5 Tab phân khu, hỗ trợ Ẩn/Lưu trữ (Archive) và Mã kích hoạt.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Course Selector + Create Course */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <label className="block text-xs font-bold uppercase text-slate-500">Chọn khóa học</label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold bg-white"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c._count.enrollments} HV)
              </option>
            ))}
          </select>

          {currentCourse && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Mã kích hoạt:</span>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="px-2.5 py-1 rounded bg-[#003366] text-[#FFD700] text-xs font-bold cursor-pointer"
                >
                  + Tạo mã mới
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentCourse.activationCodes.map((ac) => (
                  <span
                    key={ac.id}
                    className="text-xs font-mono px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900"
                  >
                    {ac.code} ({ac.usedCount}/{ac.maxUses})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleCreateCourse} className="lg:col-span-2 bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="font-bold text-sm text-slate-800">Tạo khóa học mới</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên khóa học..."
              className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 px-2">
              <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
              Khóa miễn phí (Public)
            </label>
          </div>
          <div className="flex gap-2">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả ngắn..."
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-sm cursor-pointer">
              Tạo khóa học
            </button>
          </div>
        </form>
      </div>

      {/* 5 Category Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-4 py-3 text-xs font-bold cursor-pointer border-b-2 transition ${
                activeTab === t.key
                  ? 'border-[#003366] text-[#003366] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-5">
          {/* Add section & lesson */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateSection} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex gap-2">
              <input
                required
                value={secTitle}
                onChange={(e) => setSecTitle(e.target.value)}
                placeholder="Tên chương mới trong tab này..."
                className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              />
              <button className="px-3.5 py-1.5 rounded-lg bg-[#003366] text-white font-bold text-xs cursor-pointer">
                + Thêm chương
              </button>
            </form>

            <form onSubmit={handleCreateLesson} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                required
                value={lessonSecId}
                onChange={(e) => setLessonSecId(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="">Chọn chương</option>
                {tabSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <input
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="Tên bài học..."
                className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              />
              <select
                value={lessonType}
                onChange={(e) => setLessonType(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="document_pdf">PDF / Tài liệu</option>
                <option value="video_embed">Video / Zoom</option>
                <option value="webtest_exam">Webtest SAT</option>
                <option value="manual_submission">Nộp Dịch/Vocab</option>
              </select>
              <div className="flex gap-1">
                <input
                  value={contentUrl}
                  onChange={(e) => setContentUrl(e.target.value)}
                  placeholder="URL / ID"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                />
                <button className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer">
                  +
                </button>
              </div>
            </form>
          </div>

          {/* Sections list */}
          {tabSections.length === 0 ? (
            <p className="text-xs text-slate-400">Chưa có chương nào trong tab này.</p>
          ) : (
            <div className="space-y-3">
              {tabSections.map((sec) => (
                <div
                  key={sec.id}
                  className={`p-4 rounded-xl border ${
                    sec.status === 'archived'
                      ? 'bg-slate-100 border-slate-300 opacity-65'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-bold text-sm text-[#003366]">
                      {sec.title}
                      {sec.status === 'archived' && (
                        <span className="ml-2 text-[10px] uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                          Đã lưu trữ (Ẩn)
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleStatus('section', sec.id, sec.status)}
                      className="text-xs font-bold px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      {sec.status === 'active' ? 'Ẩn / Archive' : 'Hiện lại'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {sec.lessons.map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between text-xs px-3 py-2 rounded bg-slate-50 border border-slate-200"
                      >
                        <div>
                          <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 mr-2">
                            {l.lessonType}
                          </span>
                          <span className={l.status === 'archived' ? 'line-through text-slate-400' : 'font-semibold'}>
                            {l.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleStatus('lesson', l.id, l.status)}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          {l.status === 'active' ? 'Archive' : 'Khôi phục'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
