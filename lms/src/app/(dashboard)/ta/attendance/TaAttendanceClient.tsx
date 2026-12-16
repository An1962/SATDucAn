'use client';

import { useEffect, useState } from 'react';

interface StudentMember {
  userId: string;
  memberRole: string;
  user: { id: string; fullName: string; email: string };
}

interface ClassItem {
  id: string;
  name: string;
  members: StudentMember[];
}

interface SessionItem {
  id: string;
  topic: string;
  sessionDate: string;
  records: Array<{
    id: string;
    status: string;
    note: string | null;
    student: { id: string; fullName: string };
  }>;
}

const STATUS_LABELS: Record<string, string> = {
  present: 'Có mặt',
  late: 'Đi muộn',
  absent_excused: 'Nghỉ có phép',
  absent_unexcused: 'Nghỉ không phép',
};

export function TaAttendanceClient() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [topic, setTopic] = useState('');
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then((data) => {
        const list = data.classes || [];
        setClasses(list);
        if (list.length) setSelectedClassId(list[0].id);
      });
  }, []);

  const currentClass = classes.find((c) => c.id === selectedClassId);
  const students = (currentClass?.members || []).filter((m) => m.memberRole === 'student');

  async function loadSessions(classId: string) {
    if (!classId) return;
    const res = await fetch(`/api/classes/${classId}/sessions`);
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions || []);
    }
  }

  useEffect(() => {
    if (selectedClassId) {
      loadSessions(selectedClassId);
      const cls = classes.find((c) => c.id === selectedClassId);
      const init: Record<string, string> = {};
      (cls?.members || [])
        .filter((m) => m.memberRole === 'student')
        .forEach((m) => {
          init[m.user.id] = 'present';
        });
      setDraftStatuses(init);
      setDraftNotes({});
    }
  }, [selectedClassId, classes]);

  async function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassId) return;
    const records = students.map((s) => ({
      studentId: s.user.id,
      status: draftStatuses[s.user.id] || 'present',
      note: draftNotes[s.user.id] || '',
    }));

    const res = await fetch(`/api/classes/${selectedClassId}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, sessionDate, records }),
    });
    if (res.ok) {
      setTopic('');
      setStatusMsg('Đã lưu điểm danh buổi học!');
      loadSessions(selectedClassId);
    } else {
      setStatusMsg('Lỗi lưu điểm danh.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Điểm danh Lớp học</h1>
          <p className="text-sm text-slate-500">
            Ghi nhận chuyên cần từng buổi học và đồng bộ tự động sang Báo cáo Phụ huynh.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Chọn lớp</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Ngày học</label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Chủ đề buổi học</label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="VD: Buổi 5 — Quadratic & Word Problems"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <form onSubmit={handleSaveSession} className="space-y-3">
          {students.length === 0 ? (
            <p className="text-xs text-slate-500">Lớp này chưa có học sinh nào.</p>
          ) : (
            <div className="space-y-2">
              {students.map((s) => (
                <div
                  key={s.user.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div className="md:col-span-4 text-sm font-bold text-slate-800">
                    {s.user.fullName}
                    <div className="text-xs font-normal text-slate-400">{s.user.email}</div>
                  </div>
                  <div className="md:col-span-4">
                    <select
                      value={draftStatuses[s.user.id] || 'present'}
                      onChange={(e) =>
                        setDraftStatuses((prev) => ({ ...prev, [s.user.id]: e.target.value }))
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                    >
                      {Object.entries(STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <input
                      value={draftNotes[s.user.id] || ''}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [s.user.id]: e.target.value }))
                      }
                      placeholder="Ghi chú thái độ / bài tập..."
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            disabled={students.length === 0}
            className="px-5 py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm disabled:opacity-50 cursor-pointer"
          >
            Lưu điểm danh buổi học
          </button>
        </form>
      </div>

      {/* History */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-800">Lịch sử điểm danh ({sessions.length} buổi)</h2>
        {sessions.map((ses) => (
          <div key={ses.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between text-sm font-bold text-[#003366]">
              <span>{ses.topic}</span>
              <span className="text-xs text-slate-500">
                {new Date(ses.sessionDate).toLocaleDateString('vi-VN')}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {ses.records.map((r) => (
                <span
                  key={r.id}
                  className="text-xs px-2.5 py-1 rounded bg-white border border-slate-200"
                >
                  <b>{r.student.fullName}:</b> {STATUS_LABELS[r.status] || r.status}
                  {r.note ? ` (${r.note})` : ''}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
