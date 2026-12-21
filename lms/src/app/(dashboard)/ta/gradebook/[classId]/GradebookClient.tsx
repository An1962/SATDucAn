'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmailReportActions } from '@/components/reports/EmailReportActions';

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  parentEmail: string | null;
}

interface AssignmentCol {
  course: string;
  assigned: boolean;
  id: string;
  title: string;
  taskType: string;
  autoFullScoreOnSubmit: boolean;
}

interface SessionItem {
  id: string;
  topic: string;
  sessionDate: string;
}

interface ScoreCell {
  attemptId: string | null;
  status: string;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  manualScore: number | null;
  dirty?: boolean;
  taFeedback: string;
}

export function GradebookClient({ classId }: { classId: string }) {
  const router = useRouter();
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [classInfo, setClassInfo] = useState<{ id: string; name: string; courseLevel: string } | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('new');
  const [newTopic, setNewTopic] = useState(() => `Buổi học ${new Date().toLocaleDateString('vi-VN')}`);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [columns, setAssignments] = useState<AssignmentCol[]>([]);
  const [picked, select] = useState<string[]>([]);
  const [comments, note] = useState<Record<string, string>>({});
  const [history, archive] = useState<{ topic: string; date: string; rows: Record<string, string>[] }[]>([]);
  const assignments = columns.filter((c) => picked.includes(c.id));
  const [preview, view] = useState('');
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, { status: string; note: string }>>(
    {},
  );
  const [scoresDraft, setScoresDraft] = useState<Record<string, Record<string, ScoreCell>>>({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then((d) => setClasses(d.classes || []));
  }, []);

  async function loadGradebook(sessionParam?: string, keepDraft = false) {
    const qs = sessionParam && sessionParam !== 'new' ? `?sessionId=${sessionParam}` : '';
    const res = await fetch(`/api/classes/${classId}/gradebook${qs}`);
    if (!res.ok) throw new Error('Không tải được bảng điểm.');
    const data = await res.json();
    setClassInfo(data.classInfo);
    setSessions(data.sessions || []);
    setStudents(data.students || []);
    setAssignments(data.assignments || []);
    archive(data.history || []);
    const saved = data.savedSession ? JSON.parse(data.savedSession) : null;
    select(
      saved?.ids ?? data.assignments.filter((a: AssignmentCol) => a.assigned).map((a: AssignmentCol) => a.id),
    );
    note(saved?.comments || {});
    view(data.students[0]?.id || '');
    if (data.activeSessionId) {
      setSelectedSessionId(data.activeSessionId);
    }

    const attInit: Record<string, { status: string; note: string }> = {};
    for (const s of data.students || []) {
      attInit[s.id] = data.attendanceMap?.[s.id] || { status: 'present', note: '' };
    }
    setAttendanceDraft(attInit);
    if (!keepDraft) setScoresDraft(data.scoresMap || {});
    else
      setScoresDraft((prev) => {
        const scores = data.scoresMap || {};
        for (const student of data.students) {
          for (const assignment of data.assignments) {
            const draft = prev[student.id]?.[assignment.id];
            if (draft?.dirty) scores[student.id][assignment.id] = draft;
          }
        }
        return scores;
      });
  }

  useEffect(() => {
    loadGradebook().catch((err) => setStatusMsg(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  function updateManualCell(studentId: string, assignmentId: string, patch: Partial<ScoreCell>) {
    setScoresDraft((prev) => {
      const cur = prev[studentId]?.[assignmentId] || {
        attemptId: null,
        status: 'not_started',
        rawCorrect: 0,
        rawTotal: 0,
        totalScore: null,
        manualScore: null,
        taFeedback: '',
      };
      return {
        ...prev,
        [studentId]: {
          ...prev[studentId],
          [assignmentId]: { ...cur, ...patch, dirty: true },
        },
      };
    });
  }

  function result(s: string, a: AssignmentCol) {
    const c = scoresDraft[s]?.[a.id];
    if (!c || (c.status === 'not_started' && c.manualScore == null) || c.status === 'in_progress')
      return 'Chưa nộp';
    return a.taskType === 'manual_task'
      ? c.manualScore == null
        ? 'Chờ chấm'
        : c.manualScore === 0
          ? 'Chưa nộp (0)'
          : c.manualScore + '/10'
      : (c.totalScore != null ? c.totalScore + '/800 · ' : '') + c.rawCorrect + '/' + c.rawTotal;
  }
  function suggestion(s: string) {
    const missing = assignments.filter((a) => result(s, a).startsWith('Chưa'));
    const needs = assignments.filter((a) => {
      const c = scoresDraft[s]?.[a.id];
      return c && c.rawTotal > 0 && c.rawCorrect / c.rawTotal < 0.7;
    });
    const attendance = attendanceDraft[s]?.status || 'present';
    return (
      (attendance === 'present' ? 'Có mặt. ' : attendance === 'late' ? 'Đi muộn. ' : 'Vắng mặt. ') +
      (assignments.length
        ? 'Hoàn thành ' + (assignments.length - missing.length) + '/' + assignments.length + ' bài. '
        : '') +
      assignments.map((a) => a.title + ' – ' + result(s, a)).join(' · ') +
      (needs.length ? '. Cần ôn thêm ' + needs.map((a) => a.title).join(', ') + '.' : '') +
      (missing.length ? ' Vui lòng hoàn thành các bài còn thiếu.' : '')
    );
  }
  const feedback = Object.fromEntries(students.map((s) => [s.id, comments[s.id] ?? suggestion(s.id)]));
  const snapshot = students.flatMap((s) =>
    (assignments.length ? assignments : [null]).map((a) => ({
      'Học sinh': s.fullName,
      Email: s.email,
      'Điểm danh': attendanceDraft[s.id]?.status || 'present',
      Bài: a?.title || '',
      Khóa: a?.course || '',
      Điểm: a ? result(s.id, a) : '',
      'Góp ý bài': a ? scoresDraft[s.id]?.[a.id]?.taFeedback : '',
      'Nhận xét': feedback[s.id],
    })),
  );
  async function exportHistory() {
    const x = await import('xlsx'),
      book = x.utils.book_new();
    x.utils.book_append_sheet(
      book,
      x.utils.json_to_sheet(
        history
          .slice()
          .sort((a, b) => a.date.localeCompare(b.date))
          .flatMap((h) => h.rows.map((r) => ({ Buổi: h.topic, 'Cập nhật': h.date, ...r }))),
      ),
      'Lịch sử',
    );
    x.writeFile(book, 'Bang-diem-lop.xlsx');
  }
  async function handleSaveAll() {
    setSaving(true);
    setStatusMsg('');
    try {
      const attendance = students.map((s) => ({
        studentId: s.id,
        status: attendanceDraft[s.id]?.status || 'present',
        note: attendanceDraft[s.id]?.note || '',
      }));

      const manualUpdates: Array<{
        studentId: string;
        assignmentId: string;
        attemptId: string | null;
        manualScore: number | null;
        taFeedback: string;
      }> = [];

      for (const s of students) {
        for (const a of assignments) {
          if (a.taskType !== 'manual_task') continue;
          const cell = scoresDraft[s.id]?.[a.id];
          if (!cell?.dirty) continue;
          if (cell.manualScore != null && (cell.manualScore < 0 || cell.manualScore > 10)) {
            setStatusMsg('Điểm phải nằm trong khoảng 0 đến 10.');
            return;
          }
          if (cell.manualScore != null || cell.taFeedback || cell.attemptId) {
            manualUpdates.push({
              studentId: s.id,
              assignmentId: a.id,
              attemptId: cell.attemptId,
              manualScore: cell.manualScore,
              taFeedback: cell.taFeedback,
            });
          }
        }
      }

      const res = await fetch(`/api/classes/${classId}/gradebook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: selectedSessionId,
          snapshot,
          comments,
          assignmentIds: picked,
          topic: newTopic,
          attendance,
          manualUpdates,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg('Đã lưu toàn bộ bảng điểm & điểm danh!');
        setSelectedSessionId(data.sessionId || selectedSessionId);
        await loadGradebook(data.sessionId || selectedSessionId);
      } else {
        setStatusMsg(data.error || 'Lỗi lưu bảng điểm.');
      }
    } catch {
      setStatusMsg('Mất kết nối. Vui lòng tải lại để kiểm tra bảng điểm.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Bảng Ma Trận Điểm Danh &amp; Chấm BTVN</h1>
          <p className="text-sm text-slate-500">
            Lớp: <b className="text-[#003366]">{classInfo?.name || '...'}</b> · Tự động đổ điểm Webtest &amp;
            chấm nhanh 1 click bài Dịch / Vocabulary.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            disabled={saving}
            value={classId}
            onChange={(e) => router.push(`/ta/gradebook/${e.target.value}`)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-semibold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            onClick={handleSaveAll}
            disabled={saving || !students.length}
            className="px-5 py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] font-black text-sm shadow cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : 'Lưu toàn bộ bảng điểm'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Session selector + Email actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase">Buổi học:</span>
          <select
            disabled={saving}
            value={selectedSessionId}
            onChange={(e) => {
              if (e.target.value === 'new') {
                setSelectedSessionId('new');
                note({});
                setAttendanceDraft({});
              } else {
                setSaving(true);
                loadGradebook(e.target.value, true)
                  .catch((err) => setStatusMsg(err.message))
                  .finally(() => setSaving(false));
              }
            }}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-semibold"
          >
            <option value="new">+ Tạo buổi điểm danh mới</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.sessionDate).toLocaleDateString('vi-VN')} — {s.topic}
              </option>
            ))}
          </select>
          {selectedSessionId === 'new' && (
            <input
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Tên buổi học mới..."
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          )}
        </div>

        <button className="quiet" disabled={!history.length} onClick={exportHistory}>
          Xuất lịch sử toàn khóa ({history.length} buổi)
        </button>
      </div>

      <details className="panel">
        <summary>Chọn bài cần chấm · {assignments.length} bài</summary>
        <div className="grid md:grid-cols-2 gap-2 my-3">
          {columns.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={picked.includes(c.id)}
                onChange={(e) =>
                  select(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))
                }
              />{' '}
              {c.course} · {c.title}
            </label>
          ))}
        </div>
      </details>
      {/* Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <fieldset disabled={saving}>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-[#003366] text-white">
                <th className="p-3 border-r border-white/15 sticky left-0 bg-[#003366] min-w-[180px]">
                  Học sinh
                </th>
                <th className="p-3 border-r border-white/15 min-w-[140px]">Điểm danh</th>
                <th className="p-3 border-r border-white/15 min-w-[150px]">Ghi chú buổi học</th>
                {assignments.map((a) => (
                  <th key={a.id} className="p-3 border-r border-white/15 min-w-[175px]">
                    <div className="font-bold">{a.title}</div>
                    <div className="text-[10px] uppercase text-[#FFD700] mt-0.5">
                      {a.taskType === 'webtest' ? 'Webtest (Tự động)' : 'Manual Task (10đ)'}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {classInfo && !students.length && (
                <tr>
                  <td className="p-4" colSpan={3 + assignments.length}>
                    Lớp chưa có học sinh.
                  </td>
                </tr>
              )}
              {students.map((stu, idx) => (
                <tr key={stu.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="p-3 border-t border-r border-slate-200 sticky left-0 bg-inherit font-bold text-slate-900">
                    {stu.fullName}
                    <div className="text-[11px] font-normal text-slate-400">
                      {stu.parentEmail || stu.email}
                    </div>
                  </td>

                  <td className="p-2.5 border-t border-r border-slate-200">
                    <select
                      value={attendanceDraft[stu.id]?.status || 'present'}
                      onChange={(e) =>
                        setAttendanceDraft((prev) => ({
                          ...prev,
                          [stu.id]: {
                            ...prev[stu.id],
                            status: e.target.value,
                            note: prev[stu.id]?.note || '',
                          },
                        }))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white font-semibold"
                    >
                      <option value="present">Có mặt</option>
                      <option value="late">Đi muộn</option>
                      <option value="absent_excused">Nghỉ có phép</option>
                      <option value="absent_unexcused">Nghỉ không phép</option>
                    </select>
                  </td>

                  <td className="p-2.5 border-t border-r border-slate-200">
                    <input
                      value={attendanceDraft[stu.id]?.note || ''}
                      onChange={(e) =>
                        setAttendanceDraft((prev) => ({
                          ...prev,
                          [stu.id]: {
                            ...prev[stu.id],
                            status: prev[stu.id]?.status || 'present',
                            note: e.target.value,
                          },
                        }))
                      }
                      placeholder="Ghi chú..."
                      className="w-full px-2 py-1.5 border border-slate-300 rounded"
                    />
                  </td>

                  {assignments.map((a) => {
                    const cell = scoresDraft[stu.id]?.[a.id];
                    if (a.taskType === 'webtest') {
                      const hasScore = cell && ['submitted', 'graded'].includes(cell.status);
                      return (
                        <td key={a.id} className="p-2.5 border-t border-r border-slate-200">
                          {hasScore ? (
                            <div className="font-bold text-[#003366]">
                              {cell.totalScore != null
                                ? `${cell.totalScore}/800 (${cell.rawCorrect}/${cell.rawTotal})`
                                : `${cell.rawCorrect}/${cell.rawTotal} đúng`}
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              {cell?.status === 'in_progress' ? 'Đang làm' : 'Chưa làm'}
                            </span>
                          )}
                        </td>
                      );
                    }

                    return (
                      <td key={a.id} className="p-2 border-t border-r border-slate-200 space-y-1">
                        <div className="flex items-center gap-1">
                          {[10, 0].map((score) => (
                            <button
                              key={score}
                              type="button"
                              aria-pressed={cell?.manualScore === score}
                              onClick={() => updateManualCell(stu.id, a.id, { manualScore: score })}
                              className="px-2 py-1 rounded border font-bold whitespace-nowrap aria-pressed:bg-blue-900 aria-pressed:text-white"
                            >
                              {score === 10 ? 'Đã nộp (10)' : 'Chưa nộp (0)'}
                            </button>
                          ))}
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.5}
                            value={cell?.manualScore ?? ''}
                            onChange={(e) =>
                              updateManualCell(stu.id, a.id, {
                                manualScore: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            placeholder="Điểm"
                            className="w-14 px-1.5 py-1 border border-slate-300 rounded text-center font-bold"
                          />
                        </div>
                        <input
                          value={cell?.taFeedback || ''}
                          onChange={(e) => updateManualCell(stu.id, a.id, { taFeedback: e.target.value })}
                          placeholder="Nhận xét ngắn..."
                          className="w-full px-2 py-1 border border-slate-200 rounded text-[11px]"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
      </div>
      <section className="panel space-y-3">
        <h2 className="font-bold">Nhận xét và báo cáo phụ huynh</h2>
        <p>
          Lưu bảng điểm trước khi gửi để báo cáo dùng điểm và chuyên cần mới nhất. Chọn lại buổi để sửa lịch
          sử.
        </p>
        {students.map((s) => (
          <div className="bar" key={s.id}>
            <label className="w-48">
              {s.fullName}
              <small className="block break-all">{s.email}</small>
            </label>
            <textarea
              className="border rounded-lg p-2 flex-1 min-w-56"
              aria-label={'Nhận xét ' + s.email}
              value={feedback[s.id]}
              onChange={(e) => note({ ...comments, [s.id]: e.target.value })}
            />
            <button
              className="quiet"
              onClick={() => {
                const next = { ...comments };
                delete next[s.id];
                note(next);
              }}
            >
              Tạo lại
            </button>
          </div>
        ))}
        {students.length > 0 && (
          <>
            <select aria-label="Học sinh xem trước" value={preview} onChange={(e) => view(e.target.value)}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} · {s.email}
                </option>
              ))}
            </select>
            <EmailReportActions
              key={preview}
              classId={classId}
              assignmentIds={picked}
              comments={feedback}
              studentId={preview}
              periodLabel={sessions.find((s) => s.id === selectedSessionId)?.topic || newTopic}
            />
          </>
        )}
      </section>
    </div>
  );
}
