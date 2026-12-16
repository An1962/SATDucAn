'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface AttemptRow {
  id: string;
  status: string;
  rawCorrect: number;
  rawTotal: number;
  manualScore: number | null;
  taFeedback: string | null;
}

interface AssignmentRow {
  id: string;
  title: string;
  taskType: string;
  instructions: string | null;
  dueAt: string | null;
  maxAttempts: number;
  class: { id: string; name: string };
  exam: {
    id: string;
    title: string;
    section: string;
    modules: Array<{ timeLimitMin: number; _count: { questions: number } }>;
  } | null;
  attempts: AttemptRow[];
}

export function StudentHomeClient() {
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadAssignments() {
    setLoading(true);
    const res = await fetch('/api/assignments');
    if (res.ok) {
      const data = await res.json();
      setAssignments(data.assignments || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAssignments();
  }, []);

  async function handleSubmitManual(assignmentId: string) {
    const note = prompt('Nhập ghi chú nộp bài (VD: Đã học 40 từ Unit 1):', 'Đã hoàn thành');
    if (note == null) return;
    const res = await fetch('/api/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignmentId, note }),
    });
    if (res.ok) {
      setStatusMsg('Đã nộp bài manual_task thành công.');
      loadAssignments();
    } else {
      const data = await res.json();
      setStatusMsg(data.error || 'Không thể nộp bài.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Bài tập & Đề thi của tôi</h1>
          <p className="text-sm text-slate-500">
            Làm bài trực tiếp trên giao diện Bluebook SAT hoặc nộp bài tập thủ công.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Đang tải danh sách bài tập...
        </div>
      ) : assignments.length === 0 ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Bạn chưa có bài tập nào được giao.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assignments.map((a) => {
            const latest = a.attempts[0];
            const inProgress = latest?.status === 'in_progress';
            const totalQ = a.exam?.modules.reduce((acc, m) => acc + m._count.questions, 0) || 0;
            const timeMin = a.exam?.modules[0]?.timeLimitMin || 32;

            return (
              <div key={a.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003366]">
                      {a.class.name}
                    </span>
                    <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {a.taskType === 'webtest' ? 'Webtest SAT' : 'Manual Task'}
                    </span>
                  </div>

                  <h2 className="font-bold text-lg text-slate-900">{a.title}</h2>
                  {a.instructions && (
                    <p className="text-xs text-slate-500 mt-1">{a.instructions}</p>
                  )}

                  {a.taskType === 'webtest' && (
                    <div className="text-xs text-slate-500 mt-2">
                      {totalQ} câu · {timeMin} phút · Đã làm {a.attempts.length}/{a.maxAttempts} lượt
                    </div>
                  )}

                  {latest && (
                    <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      {a.taskType === 'webtest' ? (
                        latest.status === 'in_progress' ? (
                          <span className="font-semibold text-amber-700">Đang làm dở — có thể làm tiếp</span>
                        ) : (
                          <span className="font-bold text-emerald-700">
                            Kết quả gần nhất: {latest.rawCorrect}/{latest.rawTotal} câu đúng
                          </span>
                        )
                      ) : (
                        <div>
                          <span className="font-semibold">
                            Trạng thái: {latest.status === 'graded' ? `Đã chấm (${latest.manualScore} điểm)` : 'Đã nộp — chờ trợ giảng chấm'}
                          </span>
                          {latest.taFeedback && (
                            <p className="text-slate-600 mt-1">Nhận xét: {latest.taFeedback}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  {a.taskType === 'webtest' ? (
                    <Link
                      href={`/exam/${a.id}`}
                      className="inline-flex items-center justify-center w-full py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm transition"
                    >
                      {inProgress ? 'Làm tiếp bài thi' : latest ? 'Làm lại lượt mới' : 'Bắt đầu làm bài'}
                    </Link>
                  ) : (
                    <button
                      onClick={() => handleSubmitManual(a.id)}
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition cursor-pointer"
                    >
                      {latest ? 'Nộp lại ghi chú' : 'Xác nhận hoàn thành'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
