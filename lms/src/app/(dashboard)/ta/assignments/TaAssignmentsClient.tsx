'use client';

import { useEffect, useState } from 'react';

interface AttemptItem {
  id: string;
  status: string;
  submittedAt: string | null;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  module2Tier: string | null;
  manualScore: number | null;
  taFeedback: string | null;
  stateJson: string;
  student: { id: string; fullName: string; email: string };
}

interface AssignmentItem {
  id: string;
  title: string;
  taskType: string;
  dueAt: string | null;
  answerPolicy: string;
  class: { id: string; name: string };
  attempts: AttemptItem[];
}

export function TaAssignmentsClient() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadData() {
    const res = await fetch('/api/assignments');
    if (res.ok) {
      const data = await res.json();
      setAssignments(data.assignments || []);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleGradeManual(attemptId: string) {
    const scoreStr = prompt('Nhập điểm bài thủ công (thang 10):', '9');
    if (scoreStr == null) return;
    const feedback = prompt('Nhận xét của Trợ giảng:', 'Làm bài đầy đủ, từ vựng tốt.') ?? '';
    const res = await fetch(`/api/attempts/${attemptId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'grade_manual',
        manualScore: Number(scoreStr),
        taFeedback: feedback,
      }),
    });
    if (res.ok) {
      setStatusMsg('Đã lưu điểm & nhận xét.');
      loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Theo dõi & Chấm bài (Trợ giảng)</h1>
          <p className="text-sm text-slate-500">
            Theo dõi tiến độ nộp bài đúng hạn/trễ hạn, điểm Adaptive 200–800 và chấm bài Manual Task.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {assignments.map((a) => (
          <div key={a.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-[#003366] mr-2">
                  {a.class.name}
                </span>
                <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 mr-2">
                  {a.taskType}
                </span>
                <span className="font-bold text-slate-900">{a.title}</span>
              </div>
              <div className="text-xs text-slate-500">
                Hạn nộp: {a.dueAt ? new Date(a.dueAt).toLocaleString('vi-VN') : 'Không giới hạn'} · Policy:{' '}
                <code>{a.answerPolicy}</code>
              </div>
            </div>

            {a.attempts.length === 0 ? (
              <p className="text-xs text-slate-400 mt-3">Chưa có học sinh nào làm bài này.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-200">
                      <th className="py-2 pr-3">Học sinh</th>
                      <th className="py-2 pr-3">Trạng thái</th>
                      <th className="py-2 pr-3">Tiến độ hạn</th>
                      <th className="py-2 pr-3">Kết quả</th>
                      <th className="py-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.attempts.map((att) => {
                      const isLate =
                        a.dueAt && att.submittedAt && new Date(att.submittedAt) > new Date(a.dueAt);
                      return (
                        <tr key={att.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2.5 pr-3 font-semibold text-slate-800">
                            {att.student.fullName}
                            {a.taskType === 'manual_task' && <Submission id={att.id} raw={att.stateJson} />}
                            <div className="text-[11px] font-normal text-slate-400">{att.student.email}</div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-mono">{att.status}</span>
                          </td>
                          <td className="py-2.5 pr-3">
                            {att.submittedAt ? (
                              isLate ? (
                                <span className="text-red-600 font-bold">Nộp trễ</span>
                              ) : (
                                <span className="text-emerald-600 font-bold">Đúng hạn</span>
                              )
                            ) : (
                              <span className="text-amber-600 font-semibold">Đang làm</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-[#003366]">
                            {a.taskType === 'webtest' ? (
                              <>
                                {att.rawCorrect}/{att.rawTotal} đúng
                                {att.totalScore != null && (
                                  <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                    {att.totalScore}/800 ({att.module2Tier})
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                {att.manualScore != null ? `${att.manualScore} điểm` : 'Chờ chấm'}
                                {att.taFeedback && (
                                  <div className="text-[11px] font-normal text-slate-500">
                                    {att.taFeedback}
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            {a.taskType === 'manual_task' && (
                              <button
                                onClick={() => handleGradeManual(att.id)}
                                className="px-3 py-1 rounded bg-[#003366] text-white font-bold hover:bg-[#004488] cursor-pointer"
                              >
                                Chấm / Nhận xét
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Submission({ id, raw }: { id: string; raw: string }) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  return (
    <div className="whitespace-pre-wrap break-all">
      {/^https:\/\/\S+$/.test(data?.note) ? (
        <a className="underline" target="_blank" rel="noreferrer" href={data.note}>
          Mở liên kết
        </a>
      ) : (
        data?.note
      )}
      {data?.fileName && (
        <a className="block underline" href={'/api/attempts/' + id + '/file'}>
          Tải {data.fileName}
        </a>
      )}
    </div>
  );
}
