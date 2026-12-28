'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MailStatus } from '@/components/reports/MailStatus';
import { EmailReportActions, labels } from '@/components/reports/EmailReportActions';

interface ClassItem {
  id: string;
  name: string;
  members: Array<{
    memberRole: string;
    user: {
      id: string;
      fullName: string;
      email: string;
      parentEmail: string | null;
      parentPhone: string | null;
    };
  }>;
}

interface ReportItem {
  classId: string;
  emailLogs: {
    sentAt: string;
    subject: string;
    status: string;
    errorMessage?: string;
    recipientEmail: string;
  }[];
  id: string;
  periodLabel: string;
  taComment: string;
  shareToken: string;
  createdAt: string;
  student: { fullName: string; parentEmail: string | null; parentPhone: string | null };
  class: { name: string };
}

export function TaReportsClient() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [sessions, setSessions] = useState<
      { id: string; topic: string; version: string; sessionDate: string; students: string[] }[]
    >([]),
    [sessionId, selectSession] = useState('');
  const current = sessions.find((s) => s.id === sessionId);
  const [classId, setClassId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [periodLabel, setPeriodLabel] = useState(
    () => 'Báo cáo ' + new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
  );
  const [taComment, setTaComment] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  async function loadAll() {
    const [cRes, rRes] = await Promise.all([fetch('/api/classes'), fetch('/api/reports/generate')]);
    if (cRes.ok) {
      const cData = await cRes.json();
      const list: ClassItem[] = cData.classes || [];
      setClasses(list);
      if (!classId && list.length) {
        const start =
          list.find((c) => c.id === new URLSearchParams(location.search).get('classId')) || list[0];
        setClassId(start.id);
        const firstStu = start.members.find((m) => m.memberRole === 'student');
        if (firstStu) setStudentId(firstStu.user.id);
      }
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setReports(rData.reports || []);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!classId) return;
    let alive = true;
    fetch('/api/classes/' + classId + '/sessions?graded=1')
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (alive) setSessions(d.sessions);
      })
      .catch(() => {
        if (alive) setStatusMsg('Không tải được danh sách buổi đã chấm.');
      });
    return () => {
      alive = false;
    };
  }, [classId]);
  const currentClass = classes.find((c) => c.id === classId);
  const students = (currentClass?.members || []).filter(
    (m) => m.memberRole === 'student' && (!current || current.students.includes(m.user.id)),
  );

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          studentId,
          periodLabel,
          taComment,
          sessionId: current?.id,
          version: current?.version,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTaComment('');
        setStatusMsg('Đã tạo Báo cáo Phụ huynh & Link chia sẻ bảo mật!');
        loadAll();
      } else {
        setStatusMsg(data.error || 'Lỗi tạo báo cáo.');
      }
    } catch {
      setStatusMsg('Không tạo được báo cáo. Kiểm tra kết nối.');
    }
  }

  return (
    <div className="space-y-6">
      <MailStatus />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Báo cáo Phụ huynh</h1>
          <p className="text-sm text-slate-500">
            Tổng hợp tự động chuyên cần, BTVN, điểm thi SAT & kỹ năng yếu kèm link gửi phụ huynh qua
            Zalo/Email.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      <form
        onSubmit={handleGenerate}
        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
      >
        <h2 className="font-bold text-slate-800">Tạo báo cáo mới</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select
            value={classId}
            onChange={(e) => {
              setTaComment('');
              setSessions([]);
              selectSession('');
              setClassId(e.target.value);
              const nextCls = classes.find((c) => c.id === e.target.value);
              const firstStu = nextCls?.members.find((m) => m.memberRole === 'student');
              setStudentId(firstStu?.user.id || '');
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Phạm vi báo cáo"
            className="control"
            value={sessionId}
            onChange={(e) => {
              const next = sessions.find((s) => s.id === e.target.value);
              selectSession(e.target.value);
              setTaComment('');
              const ids =
                currentClass?.members
                  .filter((m) => m.memberRole === 'student' && (!next || next.students.includes(m.user.id)))
                  .map((m) => m.user.id) || [];
              if (!ids.includes(studentId)) setStudentId(ids[0] || '');
            }}
          >
            <option value="">Toàn khóa</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.sessionDate).toLocaleDateString('vi-VN')} · {s.topic}
              </option>
            ))}
          </select>
          <select
            value={studentId}
            onChange={(e) => {
              setTaComment('');
              setStudentId(e.target.value);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {students.map((s) => (
              <option key={s.user.id} value={s.user.id}>
                {s.user.fullName} · {s.user.email}
              </option>
            ))}
          </select>

          <input
            required
            readOnly={!!current}
            value={current?.topic || periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="Kỳ báo cáo (VD: Tuần 1 - Tháng 12)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <p className="text-sm text-slate-600">
          {current
            ? 'Dùng điểm, điểm danh và nhận xét riêng của từng học sinh đã lưu trong buổi này.'
            : 'Tổng hợp toàn khóa. Tên kỳ chỉ là tiêu đề. Nhận xét dưới đây chỉ áp dụng cho em đang chọn. Chọn một buổi đã lưu để gửi nhận xét riêng cho từng em.'}
        </p>
        {classId && (
          <Link
            className="quiet"
            href={'/ta/gradebook/' + classId + (current ? '?sessionId=' + current.id : '')}
          >
            Chỉnh điểm và nhận xét trong bảng điểm →
          </Link>
        )}
        {!current && (
          <textarea
            rows={3}
            value={taComment}
            onChange={(e) => setTaComment(e.target.value)}
            placeholder="Nhận xét cá nhân hóa của Trợ giảng/Giáo viên gửi phụ huynh..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            disabled={!studentId}
            className="px-5 py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm disabled:opacity-50 cursor-pointer"
          >
            Tổng hợp &amp; Xuất link báo cáo
          </button>

          <EmailReportActions
            sessionId={current?.id}
            version={current?.version}
            key={classId + sessionId + students.map((s) => s.user.id + s.user.parentEmail).join(',')}
            recipients={students.map((s) => s.user)}
            onRefresh={loadAll}
            classId={classId}
            studentId={studentId}
            periodLabel={current?.topic || periodLabel}
            taComment={taComment}
          />
        </div>
      </form>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">
          Danh sách báo cáo đã tạo ({reports.filter((r) => r.classId === classId).length})
        </h2>
        {reports
          .filter((r) => r.classId === classId)
          .map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-slate-900">
                  {r.student.fullName} — <span className="text-[#003366]">{r.periodLabel}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Lớp: {r.class.name} · PH Email: {r.student.parentEmail || '—'} · SĐT:{' '}
                  {r.student.parentPhone || '—'}
                </div>
                <button
                  className="quiet"
                  onClick={async () => {
                    const taComment = prompt('Sửa nhận xét trên báo cáo đã lưu', r.taComment);
                    if (taComment === null) return;
                    const res = await fetch('/api/reports/generate', {
                      method: 'PATCH',
                      body: JSON.stringify({ id: r.id, taComment }),
                    });
                    if (res.ok) loadAll();
                    else alert('Chưa lưu được nhận xét.');
                  }}
                >
                  Sửa nhận xét
                </button>
                <div className="text-sm mt-2">
                  {new Date(r.createdAt).toLocaleString('vi-VN')} ·{' '}
                  {r.emailLogs.length ? 'Nhật ký gửi' : 'Đã tạo liên kết'}
                </div>
                {r.emailLogs.map((log, i) => (
                  <p className="text-sm" key={i}>
                    <b>
                      {log.subject.startsWith('[Gửi thử]') ? 'Thử · ' : ''}
                      {labels[log.status] || log.status}
                    </b>{' '}
                    · {log.recipientEmail} · {new Date(log.sentAt).toLocaleString('vi-VN')} {log.errorMessage}
                  </p>
                ))}
                {r.taComment && <p className="text-xs text-slate-600 mt-1 italic">“{r.taComment}”</p>}
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/parent-report/${r.shareToken}`}
                  target="_blank"
                  className="px-3.5 py-2 rounded-lg bg-[#FFD700] text-[#003366] font-black text-xs hover:bg-amber-300"
                >
                  Mở trang Phụ huynh
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/parent-report/${r.shareToken}`;
                    navigator.clipboard?.writeText(url);
                    setStatusMsg(`Đã copy link: ${url}`);
                  }}
                  className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Copy Link
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
