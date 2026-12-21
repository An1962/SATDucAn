'use client';

import { useState } from 'react';

interface EmailReportActionsProps {
  classId: string;
  assignmentIds?: string[];
  comments?: Record<string, string>;
  studentId?: string;
  reportId?: string;
  periodLabel?: string;
  taComment?: string;
}

export function EmailReportActions({
  classId,
  assignmentIds,
  comments,
  studentId,
  reportId,
  periodLabel,
  taComment,
}: EmailReportActionsProps) {
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewSubject, setPreviewSubject] = useState('');
  const [batchResults, setBatchResults] = useState<Array<{
    studentName: string;
    parentEmail: string | null;
    status: string;
    errorMessage?: string;
  }> | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function handlePreview() {
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/reports/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'preview',
          classId,
          assignmentIds,
          comments,
          studentId,
          reportId,
          periodLabel,
          taComment,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPreviewSubject(data.subject || '');
        setPreviewHtml(data.html || '');
      } else {
        setStatusMsg(data.error || 'Không thể xem trước email.');
      }
    } catch {
      setStatusMsg('Không nhận được phản hồi. Kiểm tra lịch sử gửi trước khi thử lại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleTestSend() {
    const testEmail = prompt('Nhập email nhận thử báo cáo:', '');
    if (!testEmail) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/reports/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'test',
          classId,
          assignmentIds,
          comments,
          studentId,
          reportId,
          periodLabel,
          taComment,
          testEmail,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(
          data.status === 'dry_run'
            ? `Đã chạy DRY_RUN tới ${testEmail} (chưa cấu hình SMTP trong .env).`
            : data.status === 'sent'
              ? `Đã gửi email thành công tới ${testEmail}!`
              : `Gửi thất bại: ${data.errorMessage || 'SMTP error'}`,
        );
      } else {
        setStatusMsg(data.error || 'Lỗi gửi thử.');
      }
    } catch {
      setStatusMsg('Không nhận được phản hồi. Kiểm tra lịch sử gửi trước khi thử lại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBatchSend() {
    if (!confirm('Tự động sinh báo cáo và gửi email cho toàn bộ phụ huynh trong lớp?')) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const roster = await fetch('/api/classes');
      if (!roster.ok) throw Error();
      const ids: string[] =
        (await roster.json()).classes
          .find((c: { id: string }) => c.id === classId)
          ?.members.filter((m: { memberRole: string }) => m.memberRole === 'student')
          .map((m: { userId: string }) => m.userId) || [];
      setBatchResults([]);
      if (!ids.length) {
        setStatusMsg('Lớp chưa có học sinh.');
        return;
      }
      for (let i = 0; i < ids.length; i += 5) {
        const studentIds = ids.slice(i, i + 5);
        const res = await fetch('/api/reports/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'batch',
            classId,
            assignmentIds,
            periodLabel,
            taComment,
            studentIds,
            comments: comments ? Object.fromEntries(studentIds.map((id) => [id, comments[id]])) : undefined,
          }),
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        setBatchResults((prev) => [...(prev || []), ...data.results]);
        setStatusMsg('Đã xử lý ' + Math.min(i + 5, ids.length) + '/' + ids.length + ' học sinh.');
      }
    } catch {
      setStatusMsg('Không nhận được phản hồi. Kiểm tra lịch sử gửi trước khi thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || !classId}
          onClick={handlePreview}
          className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs cursor-pointer disabled:opacity-50"
        >
          Xem trước Email
        </button>
        <button
          type="button"
          disabled={busy || !classId}
          onClick={handleTestSend}
          className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[#0F5286] font-bold text-xs cursor-pointer disabled:opacity-50"
        >
          Gửi thử
        </button>
        <button
          type="button"
          disabled={busy || !classId}
          onClick={handleBatchSend}
          className="px-3.5 py-2 rounded-lg bg-[#0F5286] hover:bg-[#004488] text-[#FFD700] font-black text-xs cursor-pointer disabled:opacity-50"
        >
          Gửi báo cáo hàng loạt cho cả lớp
        </button>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          {statusMsg}
        </div>
      )}

      {batchResults && (
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
          <div className="font-bold text-slate-800">Kết quả gửi email hàng loạt:</div>
          {batchResults.map((r, i) => (
            <div
              key={i}
              className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200"
            >
              <span>
                <b>{r.studentName}</b> ({r.parentEmail || 'Chưa có parent_email'})
              </span>
              <span className="font-mono font-bold uppercase text-[#0F5286]">{r.status}</span>
            </div>
          ))}
        </div>
      )}

      {previewHtml && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3 bg-[#0F5286] text-white flex items-center justify-between">
              <div className="text-xs font-bold truncate pr-4">Subject: {previewSubject}</div>
              <button
                type="button"
                onClick={() => setPreviewHtml(null)}
                className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <iframe
              srcDoc={previewHtml}
              title="Email Preview"
              className="w-full h-[70vh] border-0 bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
