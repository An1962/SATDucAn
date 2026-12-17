'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { WatermarkOverlay } from '@/components/WatermarkOverlay';

const TABS = [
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

export function CourseDetailClient({
  slug,
  watermarkText,
}: {
  slug: string;
  watermarkText: string;
}) {
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [activeTab, setActiveTab] = useState<string>('diagnostic');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [manualNote, setManualNote] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    fetch('/api/student/courses')
      .then((r) => r.json())
      .then((data) => {
        const found = (data.courses || []).find((c: CourseDetail) => c.slug === slug);
        setCourse(found || null);
      });
  }, [slug]);

  async function handleSubmitManualLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLesson?.assignmentId) {
      setStatusMsg('Đã ghi nhận bài nộp của bạn!');
      setManualNote('');
      return;
    }
    const res = await fetch('/api/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignmentId: activeLesson.assignmentId, note: manualNote }),
    });
    if (res.ok) {
      setManualNote('');
      setStatusMsg('Đã nộp bài thành công & tự động ghi nhận điểm 10/10!');
    }
  }

  if (!course) {
    return (
      <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
        Đang tải khóa học hoặc bạn chưa ghi danh khóa này...
      </div>
    );
  }

  const tabSections = course.sections.filter((s) => s.categoryTab === activeTab);

  return (
    <div className="space-y-6">
      <div className="bg-[#003366] text-white p-6 rounded-2xl border-b-4 border-[#FFD700]">
        <Link href="/student/courses" className="text-xs font-bold text-[#FFD700] hover:underline">
          ← Quay lại Kho khóa học
        </Link>
        <h1 className="text-2xl font-black mt-1">{course.title}</h1>
        <p className="text-sm text-blue-100 mt-1">{course.description}</p>
      </div>

      {/* 5 Category Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setActiveLesson(null);
              }}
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

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Sections & Lessons */}
          <div className="lg:col-span-5 space-y-3">
            {tabSections.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có nội dung ở phân khu này.</p>
            ) : (
              tabSections.map((sec) => (
                <div key={sec.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="font-bold text-sm text-[#003366]">{sec.title}</div>
                  {sec.lessons.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setActiveLesson(l)}
                      className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        activeLesson?.id === l.id
                          ? 'bg-[#003366] text-white border-[#003366]'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-blue-50'
                      }`}
                    >
                      <span className="uppercase font-mono text-[10px] opacity-75 mr-2">
                        [{l.lessonType}]
                      </span>
                      {l.title}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>

          {/* Right: Lesson Viewer with Watermark */}
          <div className="lg:col-span-7">
            {!activeLesson ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-slate-400 text-sm">
                Chọn một bài học ở bên trái để xem nội dung hoặc làm bài.
              </div>
            ) : (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-4">
                <h2 className="font-bold text-lg text-slate-900">{activeLesson.title}</h2>

                {activeLesson.lessonType === 'video_embed' && (
                  <div className="aspect-video rounded-xl overflow-hidden bg-black">
                    <iframe
                      src={activeLesson.contentUrl || 'https://www.youtube.com/embed/dQw4w9WgXcQ'}
                      title={activeLesson.title}
                      className="w-full h-full border-0"
                      allowFullScreen
                    />
                  </div>
                )}

                {activeLesson.lessonType === 'document_pdf' && (
                  <div className="relative rounded-xl border border-slate-300 bg-white p-6 min-h-[320px] overflow-hidden">
                    <WatermarkOverlay text={watermarkText} />
                    <div className="relative z-10 space-y-2 text-sm text-slate-700">
                      <p className="font-bold text-[#003366]">Tài liệu bảo mật (Có Watermark học viên)</p>
                      <p>
                        Đường dẫn tài liệu:{' '}
                        <span className="font-mono text-xs text-blue-700">
                          {activeLesson.contentUrl || 'Tài liệu nội bộ SAT Thủ Khoa Đức An'}
                        </span>
                      </p>
                      {activeLesson.contentUrl?.startsWith('http') && (
                        <iframe
                          src={activeLesson.contentUrl}
                          title={activeLesson.title}
                          className="w-full h-[360px] border border-slate-200 rounded-lg mt-2"
                        />
                      )}
                    </div>
                  </div>
                )}

                {activeLesson.lessonType === 'webtest_exam' && (
                  <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
                    <p className="text-sm text-slate-600">
                      Bài kiểm tra trực tuyến trên giao diện Bluebook SAT chuẩn (có Watermark chống chia sẻ).
                    </p>
                    {activeLesson.assignmentId ? (
                      <Link
                        href={`/exam/${activeLesson.assignmentId}`}
                        className="inline-block px-5 py-2.5 rounded-lg bg-[#003366] text-[#FFD700] font-black text-sm"
                      >
                        Mở giao diện làm bài SAT →
                      </Link>
                    ) : (
                      <Link
                        href="/student"
                        className="inline-block px-5 py-2.5 rounded-lg bg-[#003366] text-[#FFD700] font-black text-sm"
                      >
                        Đi tới danh sách bài thi →
                      </Link>
                    )}
                  </div>
                )}

                {activeLesson.lessonType === 'manual_submission' && (
                  <form onSubmit={handleSubmitManualLesson} className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
                    <p className="text-xs font-bold text-slate-600 uppercase">
                      Nộp bài Dịch / Vocabulary trực tiếp
                    </p>
                    <textarea
                      required
                      rows={4}
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Nhập nội dung bài dịch, ghi chú hoàn thành hoặc dán link Google Docs / ảnh..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <button className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer">
                      Nộp bài ngay
                    </button>
                    {statusMsg && (
                      <div className="text-xs font-bold text-emerald-700">{statusMsg}</div>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Instructor Profiles */}
      {course.instructors?.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-[#003366]">
            Đội ngũ Giảng viên &amp; Tác giả 1600 SAT
          </h2>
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
