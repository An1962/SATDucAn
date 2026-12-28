'use client';

import { completion, media } from '@/lib/progress';
import { SubmitTask } from '@/components/Homework';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { WatermarkOverlay } from '@/components/WatermarkOverlay';
import { MathContent } from '@/components/MathContent';

function mediaSource(url: string | null, video: boolean) {
  if (!url) return '';
  if (
    !video &&
    (/^\/api\/uploads\/[\w.-]+$/.test(url) ||
      /^data:(application\/pdf|image\/(?:png|jpeg|gif|webp));base64,[A-Za-z0-9+/=]+$/.test(url))
  )
    return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const drive = parsed.hostname === 'drive.google.com' && parsed.pathname.match(/^\/file\/d\/([\w-]+)/);
    if (drive) return 'https://drive.google.com/file/d/' + drive[1] + '/preview';
    if (video) {
      const host = parsed.hostname.replace(/^(?:www|m)\./, '');
      const id =
        host === 'youtu.be'
          ? parsed.pathname.split('/')[1]
          : host === 'youtube.com'
            ? parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)/)?.[1]
            : null;
      if (id && /^[\w-]{11}$/.test(id)) return 'https://www.youtube-nocookie.com/embed/' + id;
    }
    return parsed.href;
  } catch {
    return '';
  }
}
const TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'diagnostic', label: 'Diagnostic' },
  { key: 'roadmap_docs', label: 'Lộ trình & Tài liệu' },
  { key: 'periodic_tests', label: 'Kiểm tra định kỳ' },
  { key: 'topical_practice', label: 'Luyện tập chuyên đề' },
  { key: 'homework_manual', label: 'BTVN Dịch / Vocab' },
] as const;

interface Lesson {
  id: string;
  title: string;
  lessonType: string;
  contentUrl: string | null;
  assignmentId: string | null;
}

interface Section {
  id: string;
  title: string;
  categoryTab: string;
  lessons: Lesson[];
}

interface CourseDetail {
  categoriesJson: string;
  id: string;
  title: string;
  slug: string;
  description: string;
  sections: Section[];
  instructors: Array<{
    instructor: {
      id: string;
      fullName: string;
      roleBadge: string;
      shortBio: string;
    };
  }>;
}

interface AttemptSummary {
  id: string;
  assignmentId: string;
  title: string;
  taskType: string;
  status: string;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  manualScore: number | null;
  submittedAt: string | null;
}

export function CourseDetailClient({ slug, watermarkText }: { slug: string; watermarkText: string }) {
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [marked, mark] = useState<Set<string>>(new Set()),
    [saving, wait] = useState(false);
  async function complete(id: string) {
    wait(true);
    try {
      const r = await fetch('/api/student/lessons/' + id + '/progress', { method: 'POST' });
      if (!r.ok) throw Error();
      mark((prev) => new Set([...prev, id]));
    } catch {
      alert('Không thể ghi nhận hoàn thành. Kiểm tra lịch mở bài hoặc thử lại.');
    } finally {
      wait(false);
    }
  }
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  const [notice, setNotice] = useState('Đang tải khóa học…');
  useEffect(() => {
    let live = true;
    fetch('/api/student/courses')
      .then((r) => {
        if (r.status === 401) location.assign('/login');
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!live) return;
        const found = (data.courses || []).find((c: CourseDetail) => c.slug === slug);
        if (!found) setNotice('Khóa học không có sẵn hoặc bạn chưa ghi danh.');
        setCourse(found || null);
        mark(new Set<string>(data.completed || []));
        const lessons: Lesson[] = found?.sections.flatMap((s: Section) => s.lessons) ?? [];
        const ids = new Set(lessons.map((l) => l.assignmentId).filter(Boolean));
        setAttempts((data.attempts || []).filter((a: AttemptSummary) => ids.has(a.assignmentId)));
        const requested = new URLSearchParams(location.search).get('lesson');
        const lesson = lessons.find((l) => l.id === requested);
        setActiveLesson(lesson ?? null);
        if (lesson) requestAnimationFrame(() => document.getElementById('lesson-player')?.scrollIntoView());
        if (found?.sections) {
          const initOpen: Record<string, boolean> = {};
          found.sections.forEach((s: Section) => {
            initOpen[s.id] = true;
          });
          setOpenSections(initOpen);
        }
      })
      .catch(() => {
        if (live) setNotice('Không tải được khóa học. Vui lòng tải lại trang.');
      });
    return () => {
      live = false;
    };
  }, [slug]);

  const completedAssignmentIds = useMemo(() => {
    const set = new Set<string>();
    attempts.forEach((a) => {
      if (a.status === 'submitted' || a.status === 'graded') {
        set.add(a.assignmentId);
      }
    });
    return set;
  }, [attempts]);

  const allLessons = useMemo(() => {
    if (!course) return [];
    return course.sections.flatMap((s) => s.lessons);
  }, [course]);

  const filteredSections = useMemo(() => {
    if (!course) return [];
    const q = searchQuery.trim().toLowerCase();
    return course.sections
      .filter((s) => activeTab === 'all' || s.categoryTab === activeTab)
      .map((s) => ({
        ...s,
        lessons: q ? s.lessons.filter((l) => l.title.toLowerCase().includes(q)) : s.lessons,
      }))
      .filter((s) => !q || s.lessons.length > 0);
  }, [course, activeTab, searchQuery]);

  const progressStats = useMemo(() => {
    const {
      done: completedLessons,
      total: totalLessons,
      pct,
    } = completion(allLessons, marked, completedAssignmentIds);
    const testsDone = attempts.filter(
      (a) => a.taskType === 'webtest' && (a.status === 'submitted' || a.status === 'graded'),
    ).length;
    const hwDone = attempts.filter(
      (a) => a.taskType === 'manual_task' && (a.status === 'submitted' || a.status === 'graded'),
    ).length;
    return { totalLessons, completedLessons, testsDone, hwDone, pct };
  }, [allLessons, completedAssignmentIds, attempts, marked]);

  const activeIdx = activeLesson ? allLessons.findIndex((l) => l.id === activeLesson.id) : -1;
  const prevLesson = activeIdx > 0 ? allLessons[activeIdx - 1] : null;
  const nextLesson = activeIdx >= 0 && activeIdx + 1 < allLessons.length ? allLessons[activeIdx + 1] : null;

  if (!course) {
    return (
      <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
        {notice}{' '}
        <Link className="quiet" href="/student/courses">
          Danh sách khóa học
        </Link>
      </div>
    );
  }

  const lessonAttempts = activeLesson?.assignmentId
    ? attempts.filter((a) => a.assignmentId === activeLesson.assignmentId)
    : [];
  const latestLessonAttempt = lessonAttempts[0];
  const source = mediaSource(activeLesson?.contentUrl ?? null, activeLesson?.lessonType === 'video_embed');
  const imageFile = /^data:image|\.(?:png|jpe?g|webp|gif|svg)(?:[?#]|$)/i.test(source);
  function openLesson(item: Lesson | null) {
    const url = new URL(location.href);
    if (item) url.searchParams.set('lesson', item.id);
    else url.searchParams.delete('lesson');
    window.history.replaceState(null, '', url);
    setActiveLesson(item);
    requestAnimationFrame(() => document.getElementById('lesson-player')?.scrollIntoView({ block: 'start' }));
  }

  return (
    <div className="space-y-5">
      {/* 2-column Course Player */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Collapsible Left Sidebar */}
        <aside
          className={`${
            sidebarCollapsed ? 'lg:w-12' : 'w-full lg:w-80'
          } bg-white rounded-xl border border-slate-200 shadow-sm shrink-0 overflow-hidden transition-all duration-200`}
        >
          {/* Sidebar Header */}
          <div className="bg-[#003366] text-white px-3 py-2.5 flex items-center justify-between gap-2">
            {!sidebarCollapsed && (
              <Link
                href="/student/courses"
                className="text-xs font-bold text-[#FFD700] hover:underline truncate"
              >
                ‹ Quay lại Kho khóa học
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Mở cây bài giảng' : 'Thu gọn cây bài giảng'}
              className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-xs font-black cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? '›' : '‹'}
            </button>
          </div>

          {!sidebarCollapsed && (
            <div className="p-3.5 space-y-3">
              <div>
                <button
                  type="button"
                  onClick={() => openLesson(null)}
                  className="text-left font-black text-sm text-[#003366] hover:underline cursor-pointer"
                >
                  {course.title}
                </button>
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>Tiến độ khóa học</span>
                    <span>{progressStats.pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${progressStats.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm bài giảng..."
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#003366]"
              />

              {/* Compact 5-Tab Filter */}
              <div className="flex flex-wrap gap-1">
                {(course.categoriesJson && course.categoriesJson !== '[]'
                  ? [TABS[0], ...JSON.parse(course.categoriesJson)]
                  : TABS
                ).map((t: { key: string; label: string }) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                      activeTab === t.key
                        ? 'bg-[#003366] text-[#FFD700]'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Accordion + Vertical Timeline */}
              <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                {filteredSections.map((sec) => {
                  const isOpen = openSections[sec.id] !== false;
                  return (
                    <div key={sec.id} className="border border-slate-200 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenSections((prev) => ({ ...prev, [sec.id]: !isOpen }))}
                        className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-left text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        <span className="truncate pr-2">{sec.title}</span>
                        <span className="text-slate-400">{isOpen ? '▾' : '▸'}</span>
                      </button>

                      {isOpen && (
                        <div className="p-2 space-y-1 bg-white">
                          {sec.lessons.map((l) => {
                            const done = Boolean(
                              media(l)
                                ? marked.has(l.id)
                                : l.assignmentId && completedAssignmentIds.has(l.assignmentId),
                            );
                            const isSelected = activeLesson?.id === l.id;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => {
                                  openLesson(l);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-start gap-2 transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#003366] text-white font-bold'
                                    : 'hover:bg-blue-50 text-slate-700'
                                }`}
                              >
                                <span
                                  className={`mt-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] shrink-0 border ${
                                    done
                                      ? 'bg-emerald-500 border-emerald-500 text-white'
                                      : isSelected
                                        ? 'border-white/70'
                                        : 'border-slate-300'
                                  }`}
                                >
                                  {done ? '✓' : ''}
                                </span>
                                <span className="leading-snug">{l.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <section id="lesson-player" className="scroll-mt-20 flex-1 min-w-0 w-full space-y-4">
          {/* Top Bar with Prev/Next & whitespace-nowrap */}
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 basis-full sm:flex-1">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                {activeLesson ? `Bài học (${activeIdx + 1}/${allLessons.length})` : 'Tổng quan khóa học'}
              </div>
              <h1 className="font-black text-base sm:text-lg text-slate-900 break-words">
                {activeLesson ? activeLesson.title : course.title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeLesson && (
                <>
                  <button
                    type="button"
                    disabled={!prevLesson}
                    onClick={() => prevLesson && openLesson(prevLesson)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 whitespace-nowrap disabled:opacity-40 cursor-pointer"
                  >
                    ← Bài trước
                  </button>
                  <button
                    type="button"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && openLesson(nextLesson)}
                    className="px-3 py-1.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-bold whitespace-nowrap disabled:opacity-40 cursor-pointer"
                  >
                    Bài sau →
                  </button>
                </>
              )}
              {!activeLesson && allLessons.length > 0 && (
                <button
                  type="button"
                  onClick={() => openLesson(allLessons[0])}
                  className="px-4 py-2 rounded-lg bg-[#003366] text-[#FFD700] text-xs font-black whitespace-nowrap cursor-pointer"
                >
                  Bắt đầu bài đầu tiên →
                </button>
              )}
            </div>
          </div>

          {/* Overview Mode vs Lesson Mode */}
          {!activeLesson ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500">Bài kiểm tra đã làm</div>
                  <div className="text-2xl font-black text-[#003366] mt-1">{progressStats.testsDone}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500">Bài tập (Dịch/Vocab) đã nộp</div>
                  <div className="text-2xl font-black text-emerald-600 mt-1">{progressStats.hwDone}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-500">Tiến độ khóa học</div>
                  <div className="text-2xl font-black text-amber-600 mt-1">{progressStats.pct}%</div>
                </div>
              </div>

              {/* Score History Table */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h2 className="font-bold text-slate-900 mb-3">Lịch sử điểm Bài Kiểm tra</h2>
                {attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">Bạn chưa hoàn thành bài kiểm tra nào.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Bài tập / Đề thi</th>
                          <th className="py-2 pr-3">Loại</th>
                          <th className="py-2 pr-3">Kết quả</th>
                          <th className="py-2 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attempts.map((a) => (
                          <tr key={a.id} className="border-b border-slate-100 last:border-0">
                            <td className="py-2.5 pr-3 font-semibold text-slate-800">{a.title}</td>
                            <td className="py-2.5 pr-3 uppercase font-mono text-[10px] text-slate-500">
                              {a.taskType}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-[#003366]">
                              {a.taskType === 'webtest'
                                ? a.totalScore != null
                                  ? `${a.totalScore}/800 (${a.rawCorrect}/${a.rawTotal})`
                                  : `${a.rawCorrect}/${a.rawTotal} đúng`
                                : a.manualScore != null
                                  ? `${a.manualScore}/10`
                                  : a.status}
                            </td>
                            <td className="py-2.5 text-right">
                              {a.taskType === 'webtest' && (
                                <Link
                                  href={
                                    '/exam/' +
                                    a.assignmentId +
                                    (a.status === 'in_progress' ? '' : '?reviewAttemptId=' + a.id)
                                  }
                                  className="text-blue-700 font-bold hover:underline"
                                >
                                  {a.status === 'in_progress' ? 'Làm tiếp' : 'Xem lại'}
                                </Link>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {activeLesson.lessonType === 'video_embed' && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  {source ? (
                    <>
                      <div className="aspect-video rounded-xl overflow-hidden bg-black">
                        <iframe
                          src={source}
                          title={activeLesson.title}
                          className="w-full h-full border-0"
                          allowFullScreen
                        />
                      </div>
                      <a
                        className="quiet mt-2"
                        href={activeLesson.contentUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Mở video riêng ↗
                      </a>
                    </>
                  ) : (
                    <p>Video chưa có sẵn. Hãy chọn bài tiếp theo hoặc liên hệ trợ giảng.</p>
                  )}
                </div>
              )}
              {activeLesson.lessonType === 'document_pdf' && (
                <div className="relative rounded-xl border border-slate-300 bg-white p-4 overflow-hidden shadow-sm">
                  {!source ? (
                    <p>Tài liệu chưa có sẵn. Hãy chọn bài tiếp theo hoặc liên hệ trợ giảng.</p>
                  ) : (
                    <>
                      <WatermarkOverlay text={watermarkText} />
                      {imageFile ? (
                        <MathContent
                          html={
                            '<img alt="Tài liệu bài học" src="' +
                            source.replaceAll('&', '&amp;').replaceAll('"', '&quot;') +
                            '"/>'
                          }
                        />
                      ) : (
                        <iframe
                          src={source}
                          title={activeLesson.title}
                          className="w-full h-[65vh] border border-slate-200 rounded-lg"
                        />
                      )}
                    </>
                  )}
                </div>
              )}
              {media(activeLesson) && source && (
                <button
                  className={marked.has(activeLesson.id) ? 'quiet' : 'action'}
                  disabled={saving || marked.has(activeLesson.id)}
                  onClick={() => complete(activeLesson.id)}
                >
                  {marked.has(activeLesson.id)
                    ? '✓ Đã hoàn thành'
                    : saving
                      ? 'Đang lưu…'
                      : 'Đánh dấu đã hoàn thành'}
                </button>
              )}
              {activeLesson.lessonType === 'webtest_exam' && (
                <div className="space-y-3">
                  {/* Pre-exam 3-card SATFelis parity */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-xs font-bold uppercase text-slate-400 mb-1">Mô tả bài kiểm tra</div>
                    <MathContent
                      className="text-sm text-slate-700"
                      html="<p>Làm bài trên giao diện chuẩn <strong>Digital SAT Bluebook</strong> tích hợp máy tính đồ thị <strong>Desmos</strong>, công cụ Highlight và Answer Eliminator.</p>"
                    />
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-400">Bài kiểm tra</div>
                      <div className="font-bold text-slate-900 mt-0.5">{activeLesson.title}</div>
                      <div className="text-xs text-slate-500 mt-1">Lưu tiến độ tự động</div>
                    </div>
                    <Link
                      href={
                        activeLesson.assignmentId
                          ? latestLessonAttempt && latestLessonAttempt.status !== 'in_progress'
                            ? '/student?task=' + activeLesson.assignmentId
                            : '/exam/' + activeLesson.assignmentId
                          : '/student'
                      }
                      className="px-6 py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] font-black text-sm whitespace-nowrap"
                    >
                      {latestLessonAttempt?.status === 'in_progress'
                        ? 'Làm tiếp bài kiểm tra →'
                        : latestLessonAttempt
                          ? 'Kết quả và lượt làm →'
                          : 'Bắt đầu làm →'}
                    </Link>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-xs font-bold uppercase text-slate-400 mb-1">Kết quả gần nhất</div>
                    {latestLessonAttempt && latestLessonAttempt.status !== 'in_progress' ? (
                      <div className="text-sm font-bold text-[#003366]">
                        {latestLessonAttempt.totalScore != null
                          ? `Điểm quy đổi: ${latestLessonAttempt.totalScore}/800 (${latestLessonAttempt.rawCorrect}/${latestLessonAttempt.rawTotal} đúng)`
                          : `${latestLessonAttempt.rawCorrect}/${latestLessonAttempt.rawTotal} câu đúng`}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">
                        {latestLessonAttempt ? 'Bạn đang làm bài.' : 'Chưa có lượt làm bài nào.'}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeLesson.lessonType === 'manual_submission' &&
                (activeLesson.assignmentId ? (
                  <>
                    {latestLessonAttempt && (
                      <p className="font-semibold text-[#003366]">
                        {latestLessonAttempt.status === 'missing'
                          ? 'Chưa nộp'
                          : latestLessonAttempt.manualScore != null
                            ? 'Đã chấm · ' + latestLessonAttempt.manualScore + '/10'
                            : 'Đã nộp · Chờ chấm'}{' '}
                        <Link className="quiet" href={'/student?task=' + activeLesson.assignmentId}>
                          Lịch sử và nhận xét
                        </Link>
                      </p>
                    )}
                    <SubmitTask
                      key={activeLesson.id}
                      id={activeLesson.assignmentId}
                      done={() => window.location.reload()}
                    />
                  </>
                ) : (
                  <p>Bài chưa mở nhận bài nộp.</p>
                ))}
            </div>
          )}
        </section>
      </div>

      {/* Instructor Profiles */}
      {course.instructors?.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-[#003366]">Đội ngũ Giảng viên &amp; Tác giả 1600 SAT</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {course.instructors.map(({ instructor }) => (
              <div key={instructor.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded bg-amber-100 text-amber-900">
                  {instructor.roleBadge}
                </span>
                <h3 className="font-bold text-base text-slate-900 mt-1.5">{instructor.fullName}</h3>
                <p className="text-xs text-slate-600 mt-1">{instructor.shortBio}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
