'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface ErrorLogItem {
  id: string;
  userAnswer: string;
  userNote: string;
  starred: boolean;
  stage: number;
  dueAt: string;
  times: number;
  lapses: number;
  resolved: boolean;
  question: {
    id: string;
    type: string;
    skill: string;
    difficulty: string;
    stimulusHtml: string;
    stemHtml: string;
    correctAnswer: string;
    explAnswerHtml: string;
  };
}

export function ErrorLogsClient() {
  const router = useRouter();
  const [logs, setLogs] = useState<ErrorLogItem[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillFilter, setSkillFilter] = useState('');
  const [dueOnly, setDueOnly] = useState(false);
  const [flashIndex, setFlashIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadLogs() {
    const qs = new URLSearchParams();
    if (skillFilter) qs.set('skill', skillFilter);
    if (dueOnly) qs.set('dueOnly', '1');
    const res = await fetch('/api/error-logs?' + qs.toString());
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs || []);
      setSkills(data.skills || []);
    }
  }

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillFilter, dueOnly]);

  async function handleReviewGrade(id: string, grade: 'again' | 'hard' | 'good' | 'easy') {
    const res = await fetch(`/api/error-logs/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade }),
    });
    if (res.ok) {
      setRevealed(false);
      if (flashIndex != null && flashIndex + 1 < logs.length) {
        setFlashIndex(flashIndex + 1);
      } else {
        setFlashIndex(null);
      }
      loadLogs();
    }
  }

  async function handleSaveNote(id: string, userNote: string) {
    const res = await fetch(`/api/error-logs/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userNote }),
    });
    if (res.ok) {
      setStatusMsg('Đã lưu ghi chú.');
      loadLogs();
    }
  }

  async function handleToggleStar(item: ErrorLogItem) {
    await fetch(`/api/error-logs/${item.id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ starred: !item.starred }),
    });
    loadLogs();
  }

  async function handleCreatePracticeSet() {
    setStatusMsg('Đang tạo đề ôn tập từ kho lỗi sai...');
    const res = await fetch('/api/error-logs/practice-set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ errorLogIds: logs.map((l) => l.id) }),
    });
    const data = await res.json();
    if (res.ok && data.assignmentId) {
      router.push(`/exam/${data.assignmentId}`);
    } else {
      setStatusMsg(data.error || 'Không thể tạo đề ôn.');
    }
  }

  const activeFlash = flashIndex != null ? logs[flashIndex] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Kho Lỗi Sai & Ôn Tập Thông Minh (SM-2)</h1>
          <p className="text-sm text-slate-500">
            Tự động thu thập câu trả lời sai, ghi chú cá nhân, ôn Flashcard theo lịch lặp lại ngắt quãng.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {logs.length > 0 && (
            <>
              <button
                onClick={() => {
                  setFlashIndex(0);
                  setRevealed(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#003366] font-black text-sm cursor-pointer"
              >
                Ôn Flashcard ({logs.length})
              </button>
              <button
                onClick={handleCreatePracticeSet}
                className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm cursor-pointer"
              >
                Tạo đề ôn tập ngay
              </button>
            </>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-4">
        <select
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
        >
          <option value="">Tất cả kỹ năng (Skills)</option>
          {skills.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={dueOnly}
            onChange={(e) => setDueOnly(e.target.checked)}
            className="accent-[#003366]"
          />
          Chỉ hiện câu đến hạn ôn (Due)
        </label>
      </div>

      {/* Flashcard SM-2 Modal */}
      {activeFlash && (
        <div className="bg-white p-6 rounded-2xl border-2 border-[#003366] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase px-2.5 py-1 rounded bg-blue-50 text-[#003366]">
              Flashcard {(flashIndex ?? 0) + 1} / {logs.length} · Stage {activeFlash.stage}
            </span>
            <button
              onClick={() => setFlashIndex(null)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Đóng
            </button>
          </div>

          <div
            className="prose prose-sm max-w-none p-4 rounded-lg bg-slate-50 border border-slate-200"
            dangerouslySetInnerHTML={{
              __html: activeFlash.question.stimulusHtml + '<hr/>' + activeFlash.question.stemHtml,
            }}
          />

          {!revealed ? (
            <button
              onClick={() => setRevealed(true)}
              className="w-full py-2.5 rounded-lg bg-[#003366] text-white font-bold text-sm cursor-pointer"
            >
              Hiện đáp án & Lời giải
            </button>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm">
                <div className="font-bold text-emerald-800 mb-1">
                  Đáp án đúng: {activeFlash.question.correctAnswer} (Bạn từng chọn: {activeFlash.userAnswer || 'Bỏ trống'})
                </div>
                <div
                  className="text-slate-700"
                  dangerouslySetInnerHTML={{ __html: activeFlash.question.explAnswerHtml }}
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'again')}
                  className="py-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-bold text-xs cursor-pointer"
                >
                  Quên (Again)
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'hard')}
                  className="py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold text-xs cursor-pointer"
                >
                  Khó (Hard)
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'good')}
                  className="py-2 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold text-xs cursor-pointer"
                >
                  Nhớ (Good)
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'easy')}
                  className="py-2 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-xs cursor-pointer"
                >
                  Dễ (Easy)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* List */}
      {logs.length === 0 ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Chưa có câu lỗi sai nào. Khi bạn làm sai câu nào trong bài thi, hệ thống sẽ tự động lưu tại đây!
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((item) => (
            <div key={item.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {item.question.skill || 'General'}
                  </span>
                  {item.question.difficulty && (
                    <span className="uppercase font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                      {item.question.difficulty}
                    </span>
                  )}
                  <span className="text-slate-400">
                    Stage {item.stage} · Lapses {item.lapses} · Đáp án sai: <b>{item.userAnswer || '—'}</b>
                  </span>
                </div>
                <button
                  onClick={() => handleToggleStar(item)}
                  className={`text-sm font-bold cursor-pointer ${
                    item.starred ? 'text-amber-500' : 'text-slate-300'
                  }`}
                >
                  ★
                </button>
              </div>

              <div
                className="text-sm text-slate-800 line-clamp-3"
                dangerouslySetInnerHTML={{ __html: item.question.stemHtml }}
              />

              <div className="flex items-center gap-2 pt-1">
                <input
                  defaultValue={item.userNote}
                  placeholder="Ghi chú lý do sai (nhấn Enter hoặc nút Lưu)..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSaveNote(item.id, (e.target as HTMLInputElement).value);
                    }
                  }}
                  id={`note-${item.id}`}
                  className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
                <button
                  onClick={() => {
                    const el = document.getElementById(`note-${item.id}`) as HTMLInputElement | null;
                    if (el) handleSaveNote(item.id, el.value);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Lưu ghi chú
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
