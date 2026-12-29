'use client';

import { useEffect, useMemo, useState } from 'react';
import { scoreText, isComplete } from '@/lib/sat/marks';
import { matchAttendanceNames, type AttendanceBulkMatchResult } from '@/lib/roster';
import { useRouter } from 'next/navigation';
import { Submission } from '@/components/Submission';
import { EmailReportActions } from '@/components/reports/EmailReportActions';

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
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
  const [drawer, openDrawer] = useState<{ student: string; task: string; name: string } | null>(null);
  const [personalized, personalize] = useState(false);
  const [comments, note] = useState<Record<string, string>>({});
  const [historyCount, archive] = useState(0);
  const assignments = columns.filter((c) => picked.includes(c.id));
  const [version, stamp] = useState<string | null>(null),
    [dirty, mark] = useState(false),
    [frozen, freeze] = useState(false),
    [refreshScores, refresh] = useState(false),
    [filter, search] = useState(''),
    [courseFilter, setCourseFilter] = useState('all');

  // Bulk AI / paper attendance matcher
  const [bulkNames, setBulkNames] = useState('');
  const [bulkMode, setBulkMode] = useState<
    'offline' | 'online' | 'late' | 'absent_excused' | 'absent_unexcused'
  >('offline');
  const [bulkResult, setBulkResult] = useState<AttendanceBulkMatchResult | null>(null);
  const ambiguousStudentIds = useMemo(() => {
    const s = new Set<string>();
    for (const amb of bulkResult?.ambiguous || []) {
      for (const c of amb.candidates) s.add(c.id);
    }
    return s;
  }, [bulkResult]);

  const courseNames = useMemo(
    () => Array.from(new Set(columns.map((c) => c.course).filter(Boolean))).sort(),
    [columns],
  );

  function applyAttendanceForStudent(studentId: string, mode: typeof bulkMode) {
    const statusMap: Record<typeof bulkMode, string> = {
      offline: 'present',
      online: 'present',
      late: 'late',
      absent_excused: 'absent_excused',
      absent_unexcused: 'absent_unexcused',
    };
    const noteText = mode === 'online' ? 'Online' : mode === 'offline' ? 'Offline' : '';
    mark(true);
    setAttendanceDraft((prev) => ({
      ...prev,
      [studentId]: {
        status: statusMap[mode],
        note: noteText || prev[studentId]?.note || '',
      },
    }));
  }

  function handleRunBulkAttendance() {
    if (!bulkNames.trim()) return;
    const res = matchAttendanceNames(bulkNames, students);
    setBulkResult(res);
    for (const m of res.matched) {
      applyAttendanceForStudent(m.student.id, bulkMode);
    }
    setStatusMsg(
      `Đã tự động tick ${res.matched.length} học sinh` +
        (res.ambiguous.length ? ` · ${res.ambiguous.length} tên bị trùng (tô đỏ cần chọn)` : '') +
        (res.unmatched.length ? ` · ${res.unmatched.length} tên chưa khớp` : ''),
    );
  }
  const [preview, view] = useState('');
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, { status: string; note: string }>>(
    {},
  );
  const [scoresDraft, setScoresDraft] = useState<Record<string, Record<string, ScoreCell>>>({});
  const [saving, setSaving] = useState(false);
  const [reminding, setReminding] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleRemindClass() {
    if (reminding) return;
    setReminding(true);
    setStatusMsg('');
    try {
      const res = await fetch(`/api/classes/${classId}/remind`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sendEmail: true }),
      });
      const data = await res.json().catch(() => ({}));
      setStatusMsg(data.message || data.error || 'Đã gửi thông báo nhắc bài.');
    } catch {
      setStatusMsg('Mất kết nối khi gửi nhắc BTVN.');
    } finally {
      setReminding(false);
    }
  }

  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then((d) => setClasses(d.classes || []));
  }, []);

  async function loadGradebook(sessionParam?: string, live = false) {
    const qs = sessionParam ? '?sessionId=' + sessionParam + (live ? '&live=1' : '') : '';
    const res = await fetch(`/api/classes/${classId}/gradebook${qs}`);
    if (!res.ok) throw new Error('Không tải được bảng điểm.');
    const data = await res.json();
    setClassInfo(data.classInfo);
    setSessions(data.sessions || []);
    setStudents(data.students || []);
    setAssignments(data.assignments || []);
    archive(data.historyCount || 0);
    const saved = data.savedSession ? JSON.parse(data.savedSession) : null;
    select(
      saved?.ids ?? data.assignments.filter((a: AssignmentCol) => a.assigned).map((a: AssignmentCol) => a.id),
    );
    note(saved?.comments || {});
    personalize(Boolean(saved?.personalized));
    view(data.students[0]?.id || '');
    setSelectedSessionId(data.activeSessionId || 'new');
    setNewTopic(
      data.sessions.find((s: SessionItem) => s.id === data.activeSessionId)?.topic ||
        'Buổi học ' + new Date().toLocaleDateString('vi-VN'),
    );
    stamp(data.version);
    freeze(!!saved?.frozen);
    mark(live || !saved?.frozen);
    refresh(live);

    const attInit: Record<string, { status: string; note: string }> = {};
    for (const s of data.students || []) {
      attInit[s.id] = data.attendanceMap?.[s.id] || { status: 'present', note: '' };
    }
    setAttendanceDraft(attInit);
    setScoresDraft(data.scoresMap || {});
  }

  useEffect(() => {
    loadGradebook(new URLSearchParams(location.search).get('sessionId') || undefined).catch((err) =>
      setStatusMsg(err.message),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  function updateManualCell(studentId: string, assignmentId: string, patch: Partial<ScoreCell>) {
    mark(true);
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
          [assignmentId]: {
            ...cur,
            ...patch,
            dirty: true,
            status:
              patch.status ??
              (patch.manualScore != null
                ? 'graded'
                : patch.manualScore === null
                  ? cur.attemptId && isComplete(cur.status)
                    ? 'submitted'
                    : 'missing'
                  : cur.status),
          },
        },
      };
    });
  }

  function result(s: string, a: AssignmentCol) {
    const c = scoresDraft[s]?.[a.id];
    return c ? scoreText({ ...c, taskType: a.taskType }) : 'Chưa nộp';
  }
  function suggestion(s: string) {
    const missing = assignments.filter((a) => !isComplete(scoresDraft[s]?.[a.id]?.status));
    const needs = assignments.filter((a) => {
      const c = scoresDraft[s]?.[a.id];
      return (
        c &&
        isComplete(c.status) &&
        (c.manualScore != null ? c.manualScore < 7 : c.rawTotal > 0 && c.rawCorrect / c.rawTotal < 0.7)
      );
    });
    const attendance = attendanceDraft[s]?.status || 'present';
    return (
      (attendance === 'present' ? 'Có mặt. ' : attendance === 'late' ? 'Đi muộn. ' : 'Vắng mặt. ') +
      (assignments.length
        ? 'Hoàn thành ' + (assignments.length - missing.length) + '/' + assignments.length + ' bài. '
        : '') +
      assignments.map((a) => a.title + ' – ' + result(s, a)).join(' · ') +
      (needs.length ? '. Cần ôn thêm ' + needs.map((a) => a.title).join(', ') + '.' : '') +
      (missing.length
        ? ' Cần bổ sung: ' + missing.map((a) => a.title).join(', ') + '.'
        : personalized && assignments.length && !needs.length
          ? ' Đã hoàn thành đầy đủ, hãy duy trì nhịp luyện tập.'
          : '')
    );
  }
  const feedback = Object.fromEntries(
    students.map((s) => [
      s.id,
      comments[s.id] ?? (personalized ? s.fullName + ' · ' : '') + suggestion(s.id),
    ]),
  );
  const makeSnapshot = () =>
    students.flatMap((s) =>
      (assignments.length ? assignments : [null]).map((a, index) => ({
        'Học sinh': s.fullName,
        Email: s.email,
        'Điểm danh': (
          {
            present: 'Có mặt',
            late: 'Đi muộn',
            absent_excused: 'Nghỉ có phép',
            absent_unexcused: 'Nghỉ không phép',
          } as Record<string, string>
        )[attendanceDraft[s.id]?.status || 'present'],
        'Ghi chú': attendanceDraft[s.id]?.note || '',
        Bài: a?.title || '',
        Khóa: a?.course || '',
        Điểm: a ? result(s.id, a) : '',
        'Góp ý bài': a ? scoresDraft[s.id]?.[a.id]?.taFeedback : '',
        'Nhận xét': index === 0 ? feedback[s.id] : '',
      })),
    );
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
        missing: boolean;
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
              missing: cell.status === 'missing' || cell.status === 'not_started',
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
          version,
          refreshScores,
          feedback,
          snapshot: makeSnapshot(),
          attemptIds: Object.fromEntries(
            students.map((s) => [
              s.id,
              Object.fromEntries(assignments.map((a) => [a.id, scoresDraft[s.id]?.[a.id]?.attemptId])),
            ]),
          ),
          comments,
          personalized,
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

  const current = drawer ? scoresDraft[drawer.student]?.[drawer.task] : undefined;
  const missingPH = students.filter(
    (s) =>
      !s.parentEmail ||
      s.parentEmail.trim().length > 254 ||
      !/^[^\s@,;<>" ]+@[^\s@,;<>" ]+\.[^\s@,;<>" ]+$/.test(s.parentEmail.trim()),
  );
  return (
    <div className="space-y-5">
      {drawer && (
        <Submission
          name={drawer.name}
          id={current?.attemptId}
          score={current?.manualScore ?? null}
          comment={current?.taFeedback ?? ''}
          close={() => openDrawer(null)}
          save={(manualScore, taFeedback) =>
            updateManualCell(drawer.student, drawer.task, { manualScore, taFeedback })
          }
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Bảng Ma Trận Điểm Danh &amp; Chấm BTVN</h1>
          <p className="text-sm text-slate-500">
            Lớp: <b className="text-[#003366]">{classInfo?.name || '...'}</b> · Tự động đổ điểm Webtest &amp;
            chấm nhanh 1 click bài Dịch / Vocabulary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            disabled={saving}
            value={classId}
            onChange={(e) => {
              if (!dirty || confirm('Rời bảng điểm khi chưa lưu?'))
                router.push(`/ta/gradebook/${e.target.value}`);
            }}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-semibold"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRemindClass}
            disabled={reminding || !students.length}
            className="px-3.5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow cursor-pointer disabled:opacity-50"
          >
            {reminding ? 'Đang nhắc...' : 'Nhắc BTVN lớp này'}
          </button>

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
          <span className="text-xs font-bold text-slate-600 uppercase">Buổi học</span>
          <select
            disabled={saving}
            value={selectedSessionId}
            onChange={(e) => {
              if (dirty && version && !confirm('Bỏ các thay đổi chưa lưu của buổi này?')) return;
              setSaving(true);
              setStatusMsg('');
              loadGradebook(e.target.value)
                .catch((err) => setStatusMsg(err.message))
                .finally(() => setSaving(false));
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
          {
            <input
              value={newTopic}
              aria-label="Tên buổi học"
              disabled={saving}
              onChange={(e) => {
                mark(true);
                setNewTopic(e.target.value);
              }}
              placeholder="Tên buổi học mới..."
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          }
        </div>

        <a className="quiet" href={'/api/admin/history?classId=' + classId}>
          Xuất báo cáo tổng hợp cả khóa (.xlsx) · {historyCount} buổi
        </a>
      </div>

      <div className="bar text-sm">
        <b className={dirty ? 'text-amber-800' : 'text-emerald-800'}>
          {dirty ? 'Chưa lưu buổi này' : 'Đang xem điểm đã lưu theo buổi'}
        </b>
        {frozen && (
          <button
            className="quiet"
            disabled={saving}
            onClick={() => {
              if (
                !confirm('Tải điểm mới nhất thay cho điểm đang hiển thị? Chỉ cập nhật lịch sử khi bấm Lưu.')
              )
                return;
              setSaving(true);
              loadGradebook(selectedSessionId, true)
                .catch((err) => setStatusMsg(err.message))
                .finally(() => setSaving(false));
            }}
          >
            Lấy kết quả mới nhất
          </button>
        )}
        <button
          className="quiet"
          disabled={saving}
          onClick={() => {
            mark(true);
            setAttendanceDraft(
              Object.fromEntries(
                students.map((s) => [s.id, { status: 'present', note: attendanceDraft[s.id]?.note || '' }]),
              ),
            );
          }}
        >
          Đánh dấu cả lớp có mặt
        </button>
        <span>
          {students.filter((s) => (attendanceDraft[s.id]?.status || 'present').startsWith('absent')).length}{' '}
          vắng · {students.filter((s) => attendanceDraft[s.id]?.status === 'late').length} đi muộn ·{' '}
          {students.filter((s) => !s.parentEmail).length} thiếu email PH
        </span>
      </div>
      {/* Bulk Attendance Matcher (AI / Paper) */}
      <details className="panel">
        <summary className="font-bold cursor-pointer text-[#003366]">
          Nhập hàng loạt điểm danh từ danh sách tên (giấy / AI) — tự nhận diện &amp; tô đỏ trùng tên
        </summary>
        <div className="mt-3 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="font-bold text-slate-700">Trạng thái áp dụng:</label>
            <select
              value={bulkMode}
              onChange={(e) => setBulkMode(e.target.value as typeof bulkMode)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="offline">Có mặt (Offline)</option>
              <option value="online">Có mặt (Online)</option>
              <option value="late">Đi muộn</option>
              <option value="absent_excused">Nghỉ có phép</option>
              <option value="absent_unexcused">Nghỉ không phép</option>
            </select>
            <button
              type="button"
              disabled={!bulkNames.trim() || saving}
              onClick={handleRunBulkAttendance}
              className="px-4 py-1.5 rounded-lg bg-[#004488] text-white font-bold hover:bg-[#003366] disabled:opacity-40 cursor-pointer"
            >
              Tự nhận diện &amp; Tick điểm danh
            </button>
            {bulkResult && (
              <button
                type="button"
                onClick={() => {
                  setBulkResult(null);
                  setBulkNames('');
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-bold cursor-pointer"
              >
                Xóa kết quả lọc
              </button>
            )}
          </div>
          <textarea
            rows={4}
            value={bulkNames}
            onChange={(e) => setBulkNames(e.target.value)}
            placeholder="Dán danh sách tên từ giấy / AI (mỗi dòng 1 học sinh, VD:&#10;1. Trần Bảo An&#10;2. Nguyễn Minh Anh)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
          />

          {bulkResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="font-bold text-emerald-800">
                  ✓ Đã tự động tick ({bulkResult.matched.length})
                </div>
                {bulkResult.matched.map((m, i) => (
                  <div key={i} className="text-emerald-900">
                    {m.input} → <b>{m.student.fullName}</b>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-lg bg-red-50 border-2 border-red-400 space-y-2">
                <div className="font-black text-red-700">
                  ⚠ Trùng tên cần chọn tay ({bulkResult.ambiguous.length})
                </div>
                {bulkResult.ambiguous.length === 0 ? (
                  <div className="text-slate-500">Không có học sinh trùng tên.</div>
                ) : (
                  bulkResult.ambiguous.map((amb, i) => (
                    <div key={i} className="p-2 rounded bg-white border border-red-200 space-y-1">
                      <div className="font-bold text-red-700">
                        “{amb.input}” khớp {amb.candidates.length} em:
                      </div>
                      {amb.candidates.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            applyAttendanceForStudent(c.id, bulkMode);
                            setBulkResult((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    matched: [...prev.matched, { input: amb.input, student: c }],
                                    ambiguous: prev.ambiguous.filter((_, idx) => idx !== i),
                                  }
                                : null,
                            );
                          }}
                          className="block w-full text-left px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-900 font-semibold cursor-pointer"
                        >
                          ✓ Chọn {c.fullName} ({c.phone || c.email})
                        </button>
                      ))}
                    </div>
                  ))
                )}
              </div>

              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                <div className="font-bold text-amber-800">
                  ? Chưa tìm thấy trong lớp ({bulkResult.unmatched.length})
                </div>
                {bulkResult.unmatched.map((u, i) => (
                  <div key={i} className="text-amber-900">
                    • {u}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </details>

      <details className="panel" open={!frozen}>
        <summary className="font-bold cursor-pointer text-[#003366]">
          Chọn bài cần chấm theo Khóa học · Đang chọn {assignments.length} bài (tự đổ điểm Webtest)
        </summary>
        <div className="bar mt-3 flex-wrap">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-semibold"
          >
            <option value="all">Tất cả khóa học ({columns.length} bài)</option>
            {courseNames.map((cn) => (
              <option key={cn} value={cn}>
                Khóa: {cn}
              </option>
            ))}
          </select>
          <input
            placeholder="Tìm tên bài tập / đề thi..."
            value={filter}
            onChange={(e) => search(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
          />
          {courseFilter !== 'all' && (
            <button
              className="quiet"
              disabled={saving}
              onClick={() => {
                mark(true);
                const inCourse = columns.filter((c) => c.course === courseFilter).map((c) => c.id);
                select(Array.from(new Set([...picked, ...inCourse])));
              }}
            >
              Chọn hết bài trong khóa này
            </button>
          )}
          <button
            className="quiet"
            disabled={saving}
            onClick={() => {
              mark(true);
              select(columns.filter((c) => c.assigned).map((c) => c.id));
            }}
          >
            Chọn bài đã giao
          </button>
          <button
            className="quiet"
            disabled={saving}
            onClick={() => {
              mark(true);
              select([]);
            }}
          >
            Bỏ chọn hết
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-2 my-3 max-h-60 overflow-y-auto">
          {columns
            .filter(
              (c) =>
                (courseFilter === 'all' || c.course === courseFilter) &&
                (c.course + ' ' + c.title).toLowerCase().includes(filter.toLowerCase()),
            )
            .map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={picked.includes(c.id)}
                  onChangeCapture={() => mark(true)}
                  onChange={(e) =>
                    select(e.target.checked ? [...picked, c.id] : picked.filter((x) => x !== c.id))
                  }
                />
                <span className="font-semibold text-slate-800 flex-1">
                  <span className="text-slate-500">{c.course} · </span>
                  {c.title}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    c.taskType === 'webtest' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {c.taskType === 'webtest' ? 'Tự đổ điểm' : 'Manual'}
                </span>
              </label>
            ))}
        </div>
      </details>
      {/* Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <fieldset disabled={saving} onChangeCapture={() => mark(true)}>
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
              {students.map((stu, idx) => {
                const isAmbiguous = ambiguousStudentIds.has(stu.id);
                return (
                  <tr
                    key={stu.id}
                    className={
                      isAmbiguous
                        ? 'bg-red-100/90 ring-1 ring-inset ring-red-400'
                        : idx % 2 === 0
                          ? 'bg-white'
                          : 'bg-slate-50'
                    }
                  >
                    <td className="p-3 border-t border-r border-slate-200 sticky left-0 bg-inherit font-bold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{stu.fullName}</span>
                        {isAmbiguous && (
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black">
                            TRÙNG TÊN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {stu.phone ? `${stu.phone} · ` : ''}
                        {stu.email}
                        <br />
                        {stu.parentEmail || 'Thiếu email PH'}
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
                        <td
                          key={a.id}
                          className="p-2 border-t border-r border-slate-200 space-y-1 cursor-pointer"
                          onClick={(e) => {
                            if (!(e.target as HTMLElement).closest('input,button'))
                              openDrawer({
                                student: stu.id,
                                task: a.id,
                                name: stu.fullName + ' · ' + a.title,
                              });
                          }}
                        >
                          <button
                            type="button"
                            className="text-blue-800 font-bold underline"
                            onClick={() =>
                              openDrawer({
                                student: stu.id,
                                task: a.id,
                                name: stu.fullName + ' · ' + a.title,
                              })
                            }
                          >
                            Xem bài nộp
                          </button>
                          <div className="flex items-center gap-1">
                            {[10, 0].map((score) => (
                              <button
                                key={score}
                                type="button"
                                aria-pressed={
                                  cell?.manualScore === score && (score !== 0 || cell.status === 'missing')
                                }
                                onClick={() =>
                                  updateManualCell(stu.id, a.id, {
                                    manualScore: score,
                                    status: score === 0 ? 'missing' : 'graded',
                                  })
                                }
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
                );
              })}
            </tbody>
          </table>
        </fieldset>
      </div>
      <section className="panel space-y-3">
        <div className="bar justify-between">
          <h2 className="font-bold">Nhận xét và báo cáo phụ huynh</h2>
          <a className="quiet" href={'/ta/reports?classId=' + classId}>
            Nhật ký gửi của lớp →
          </a>
        </div>
        <p>
          Lưu bảng điểm trước khi gửi để báo cáo dùng điểm và chuyên cần mới nhất. Chọn lại buổi để sửa lịch
          sử.
        </p>
        <div className="bar">
          <button
            className="action"
            disabled={saving}
            onClick={() => {
              personalize(true);
              setStatusMsg('Đã cập nhật nhận xét theo điểm và chuyên cần, giữ nguyên các nhận xét nhập tay.');
              mark(true);
            }}
          >
            Tự sinh nhận xét cho cả lớp
          </button>
          <button
            className="quiet"
            disabled={saving}
            onClick={() => {
              if (confirm('Thay cả nhận xét đã nhập tay?')) {
                personalize(true);
                note({});
                mark(true);
              }
            }}
          >
            Tạo lại toàn bộ
          </button>
        </div>
        {students.map((s) => (
          <div className="bar" key={s.id}>
            <label className="w-48">
              {s.fullName}
              <small className="block break-all">{s.email}</small>
            </label>
            <textarea
              disabled={saving}
              onChangeCapture={() => mark(true)}
              className="border rounded-lg p-2 flex-1 min-w-56"
              aria-label={'Nhận xét ' + s.email}
              value={feedback[s.id]}
              onChange={(e) => note({ ...comments, [s.id]: e.target.value })}
            />
            <button
              className="quiet"
              onClick={() => {
                mark(true);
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
            <div className="p-3 rounded-xl bg-blue-50 space-y-2">
              <strong>
                {students.length - missingPH.length} học sinh đủ email PH · {missingPH.length} học sinh thiếu
                email PH hoặc email không hợp lệ
              </strong>
              {missingPH.map((s) => (
                <div className="bar" key={s.id}>
                  {s.fullName} · {s.email}
                  <button
                    className="quiet"
                    onClick={async () => {
                      const text =
                        'Kính gửi phụ huynh em ' + s.fullName + ', ' + newTopic + ' · ' + feedback[s.id];
                      try {
                        await navigator.clipboard.writeText(text);
                        setStatusMsg('Đã sao chép tin nhắn cho ' + s.fullName);
                      } catch {
                        window.prompt('Sao chép tin nhắn', text);
                      }
                    }}
                  >
                    Copy tin nhắn Zalo
                  </button>
                </div>
              ))}
            </div>
            <select aria-label="Học sinh xem trước" value={preview} onChange={(e) => view(e.target.value)}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} · {s.email}
                </option>
              ))}
            </select>
            {saving || dirty || !version ? (
              <p role="status" className="text-amber-800">
                Lưu buổi học để xem trước và gửi đúng kết quả.
              </p>
            ) : (
              <EmailReportActions
                key={selectedSessionId + version}
                sessionId={selectedSessionId}
                version={version}
                recipients={students.map((s) => (missingPH.includes(s) ? { ...s, parentEmail: null } : s))}
                classId={classId}
                studentId={preview}
                periodLabel={newTopic}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
