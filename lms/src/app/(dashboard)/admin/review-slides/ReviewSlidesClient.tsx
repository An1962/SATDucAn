'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { MathContent } from '@/components/MathContent';

interface SlideItem {
  id: string;
  examId: string;
  examTitle: string;
  moduleIndex: number;
  section: string;
  orderIndex: number;
  type: string;
  skill: string;
  difficulty: string;
  stimulusHtml: string;
  stemHtml: string;
  options: Record<string, string>;
  correctAnswer: string;
  explPassageHtml: string;
  explAnswerHtml: string;
  wrongCount: number;
  totalAttempts: number;
  wrongRate: number;
  askCount: number;
  studentNotes: string[];
}

export function ReviewSlidesClient() {
  const searchParams = useSearchParams();
  const [classId, setClassId] = useState(searchParams.get('classId') || '');
  const [assignmentId, setAssignmentId] = useState(searchParams.get('assignmentId') || '');
  const [limit, setLimit] = useState(10);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [assignments, setAssignments] = useState<Array<{ id: string; title: string; classId: string }>>([]);
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [revealAnswer, setRevealAnswer] = useState(false);
  const [fontScale, setFontScale] = useState(105);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (assignmentId) params.set('assignmentId', assignmentId);
    params.set('limit', String(limit));

    fetch(`/api/admin/review-slides?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setSlides(data.slides || []);
        setClasses(data.classes || []);
        setAssignments(data.assignments || []);
        setIndex(0);
        setRevealAnswer(false);
      })
      .finally(() => setLoading(false));
  }, [classId, assignmentId, limit]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowRight') {
        setIndex((i) => Math.min(slides.length - 1, i + 1));
        setRevealAnswer(false);
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
        setRevealAnswer(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        setRevealAnswer((v) => !v);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slides.length]);

  const current = slides[index] || null;

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-gradient-to-r from-[#004488] to-[#003366] text-white rounded-2xl p-4 border-b-4 border-[#FFD700] flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#FFD700]">
            Chế độ Trình chiếu Chữa bài trên lớp
          </span>
          <h1 className="text-xl font-black">Top Câu Sai &amp; Hỏi Nhiều Nhất</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-900">
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setAssignmentId('');
            }}
            className="px-3 py-1.5 rounded-lg bg-white font-semibold"
          >
            <option value="">Tất cả lớp</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp: {c.name}
              </option>
            ))}
          </select>

          <select
            value={assignmentId}
            onChange={(e) => setAssignmentId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white font-semibold max-w-[220px]"
          >
            <option value="">Tất cả bài thi</option>
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>

          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-white font-bold"
          >
            <option value={5}>Top 5 câu</option>
            <option value={10}>Top 10 câu</option>
            <option value={15}>Top 15 câu</option>
          </select>

          <div className="inline-flex rounded-lg overflow-hidden border border-white/25 bg-white/10 text-white font-bold">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(85, s - 10))}
              className="px-2.5 py-1.5 hover:bg-white/20 cursor-pointer"
              title="Giảm cỡ chữ"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(145, s + 10))}
              className="px-2.5 py-1.5 hover:bg-white/20 cursor-pointer"
              title="Tăng cỡ chữ"
            >
              A+
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500">
          Đang tổng hợp Top câu sai &amp; câu học sinh hỏi nhiều nhất...
        </div>
      ) : !current ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 space-y-2">
          <p className="font-bold text-slate-700">Chưa có câu sai hoặc câu hỏi nào theo bộ lọc này.</p>
          <p className="text-xs text-slate-500">
            Hãy chọn lớp/bài thi khác hoặc đợi học sinh nộp bài để hệ thống tự xếp hạng.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden">
          {/* Slide Header */}
          <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[#003366] text-[#FFD700] font-black">
                Slide {index + 1} / {slides.length}
              </span>
              <span className="font-bold text-slate-800">
                {current.examTitle} · M{current.moduleIndex} · Câu {current.orderIndex + 1}
              </span>
              {current.skill && (
                <span className="px-2 py-0.5 rounded bg-blue-50 text-[#004488] border border-blue-200 font-bold">
                  {current.skill}
                </span>
              )}
              {current.totalAttempts > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-extrabold">
                  Sai {current.wrongRate}% ({current.wrongCount}/{current.totalAttempts} HS)
                </span>
              )}
              {current.askCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold">
                  {current.askCount} HS hỏi chữa
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/admin/exams/${current.examId}/edit`}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Sửa câu này
              </Link>
              <button
                type="button"
                onClick={() => setRevealAnswer((v) => !v)}
                className={`px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                  revealAnswer
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#FFD700] text-[#003366] hover:bg-amber-300'
                }`}
              >
                {revealAnswer ? 'Ẩn Đáp án & Lời giải (Space)' : 'Hiện Đáp án & Lời giải (Space)'}
              </button>
            </div>
          </div>

          {/* Slide Body — Projector Friendly */}
          <div
            className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8"
            style={{ fontSize: `${fontScale}%` }}
          >
            {current.stimulusHtml && (
              <div className="lg:col-span-6 lg:border-r lg:border-slate-200 lg:pr-6">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Dữ kiện / Bài đọc
                </div>
                <MathContent html={current.stimulusHtml} />
              </div>
            )}

            <div className={current.stimulusHtml ? 'lg:col-span-6 space-y-5' : 'lg:col-span-12 max-w-4xl mx-auto w-full space-y-5'}>
              <div>
                <MathContent html={current.stemHtml} />
              </div>

              {current.type === 'mcq' && (
                <div className="space-y-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                    const opt = current.options[letter];
                    if (!opt) return null;
                    const isCorrect =
                      revealAnswer && current.correctAnswer.trim().toUpperCase() === letter;
                    return (
                      <div
                        key={letter}
                        className={`p-3.5 rounded-xl border-2 flex items-start gap-3 transition ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center font-black text-xs ${
                            isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-400 text-slate-700'
                          }`}
                        >
                          {letter}
                        </span>
                        <div className="min-w-0 flex-1">
                          <MathContent html={opt} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {revealAnswer && (
                <div className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50/70 p-4 space-y-2">
                  <div className="text-sm font-black text-emerald-800">
                    Đáp án đúng: {current.correctAnswer || '(Chưa nhập đáp án)'}
                  </div>
                  {current.explPassageHtml && (
                    <div className="text-sm text-slate-700">
                      <MathContent html={current.explPassageHtml} />
                    </div>
                  )}
                  {current.explAnswerHtml && (
                    <div className="text-sm text-slate-800">
                      <MathContent html={current.explAnswerHtml} />
                    </div>
                  )}
                </div>
              )}

              {current.studentNotes.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-1">
                  <div className="text-xs font-extrabold text-amber-900">
                    Thắc mắc học sinh gửi về câu này:
                  </div>
                  <ul className="list-disc pl-5 text-xs text-amber-950 space-y-1">
                    {current.studentNotes.map((n, idx) => (
                      <li key={idx}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Slide Navigation Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => {
                setIndex((i) => Math.max(0, i - 1));
                setRevealAnswer(false);
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
            >
              ← Câu trước
            </button>
            <div className="flex gap-1.5 flex-wrap justify-center">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setIndex(idx);
                    setRevealAnswer(false);
                  }}
                  className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer ${
                    idx === index
                      ? 'bg-[#004488] text-[#FFD700]'
                      : 'bg-white border border-slate-300 text-slate-600'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={index >= slides.length - 1}
              onClick={() => {
                setIndex((i) => Math.min(slides.length - 1, i + 1));
                setRevealAnswer(false);
              }}
              className="px-4 py-2 rounded-xl bg-[#004488] text-white text-xs font-bold cursor-pointer"
            >
              Câu tiếp →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
