'use client';

import Link from 'next/link';
import { ClassPlan } from '@/components/admin/ClassPlan';
import { useEffect, useState } from 'react';

interface Member {
  id: string;
  memberRole: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    parentPhone: string | null;
    parentEmail: string | null;
  };
}

interface ClassItem {
  id: string;
  name: string;
  courseLevel: string;
  scheduleText: string | null;
  members: Member[];
}

interface ExamItem {
  id: string;
  title: string;
  section: string;
}

interface AssignmentItem {
  id: string;
  title: string;
  taskType: string;
  dueAt: string | null;
  class: { id: string; name: string };
  exam: { id: string; title: string } | null;
  attempts: Array<{
    id: string;
    status: string;
    rawCorrect: number;
    rawTotal: number;
    manualScore: number | null;
    taFeedback: string | null;
    student: { id: string; fullName: string; email: string };
  }>;
}

export function AdminClassesClient() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // Create class form
  const [className, setClassName] = useState('');
  const [courseLevel, setCourseLevel] = useState('Target 1500+');
  const [scheduleText, setScheduleText] = useState('');

  // Add member form
  const [selectedClassId, setSelectedClassId] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'student' | 'ta'>('student');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  // Assign homework form
  const [assignClassId, setAssignClassId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [taskType, setTaskType] = useState<'webtest' | 'manual_task'>('webtest');
  const [assignExamId, setAssignExamId] = useState('');
  const [instructions, setInstructions] = useState('');

  async function refreshAll() {
    const [cRes, eRes, aRes] = await Promise.all([
      fetch('/api/classes'),
      fetch('/api/exams'),
      fetch('/api/assignments'),
    ]);
    if (cRes.ok) {
      const cData = await cRes.json();
      setClasses(cData.classes || []);
      if (!selectedClassId && cData.classes?.length) setSelectedClassId(cData.classes[0].id);
      if (!assignClassId && cData.classes?.length) setAssignClassId(cData.classes[0].id);
    }
    if (eRes.ok) {
      const eData = await eRes.json();
      setExams(eData.exams || []);
      if (!assignExamId && eData.exams?.length) setAssignExamId(eData.exams[0].id);
    }
    if (aRes.ok) {
      const aData = await aRes.json();
      setAssignments(aData.assignments || []);
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/classes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: className, courseLevel, scheduleText }),
    });
    const data = await res.json();
    if (res.ok) {
      setClassName('');
      setScheduleText('');
      setStatusMsg('Đã tạo lớp học mới.');
      refreshAll();
    } else {
      setStatusMsg(data.error || 'Lỗi tạo lớp.');
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassId) return;
    const currentForm = e.currentTarget as HTMLFormElement;
    const res = await fetch(`/api/classes/${selectedClassId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: memberEmail,
        fullName: memberName,
        password: new FormData(e.currentTarget as HTMLFormElement).get('newPassword'),
        memberRole,
        parentEmail,
        parentPhone,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      currentForm.reset();
      setMemberEmail('');
      setMemberName('');
      setParentEmail('');
      setParentPhone('');
      setStatusMsg('Đã thêm thành viên vào lớp.');
      refreshAll();
    } else {
      setStatusMsg(data.error || 'Lỗi thêm thành viên.');
    }
  }

  async function handleCreateAssignment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/assignments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId: assignClassId,
        title: assignTitle,
        taskType,
        examId: taskType === 'webtest' ? assignExamId : null,
        instructions,
        answerPolicy: 'immediate',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAssignTitle('');
      setInstructions('');
      setStatusMsg('Đã giao bài thành công.');
      refreshAll();
    } else {
      setStatusMsg(data.error || 'Lỗi giao bài.');
    }
  }

  async function handleGradeManual(attemptId: string) {
    const scoreStr = prompt('Nhập điểm bài thủ công (VD: 9.5):', '10');
    if (scoreStr == null) return;
    const feedback = prompt('Nhận xét của Trợ giảng:', 'Hoàn thành tốt!') ?? '';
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
      setStatusMsg('Đã chấm điểm bài manual_task.');
      refreshAll();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Quản lý Lớp học & Giao bài</h1>
          <p className="text-sm text-slate-500">
            Quản lý lớp, thành viên (có email/SĐT phụ huynh), giao đề Webtest hoặc Manual Task.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      <div className="bar">
        <b>Quản lý nhóm</b>
        <select
          value={selectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value);
            setAssignClassId(e.target.value);
          }}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {selectedClassId && (
        <ClassPlan
          id={selectedClassId}
          key={selectedClassId + '-' + classes.find((c) => c.id === selectedClassId)?.members.length}
          refresh={refreshAll}
        />
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form 1: Create Class */}
        <form
          onSubmit={handleCreateClass}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
        >
          <h2 className="font-bold text-slate-800">1. Tạo lớp học mới</h2>
          <input
            required
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="Tên lớp (VD: SAT K27-B2)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={courseLevel}
            onChange={(e) => setCourseLevel(e.target.value)}
            placeholder="Trình độ (VD: Foundation, 1500+)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={scheduleText}
            onChange={(e) => setScheduleText(e.target.value)}
            placeholder="Lịch học (VD: T2-T5 19:30)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button className="w-full py-2 rounded-lg bg-[#003366] text-white font-bold text-sm hover:bg-[#004488] cursor-pointer">
            Tạo lớp
          </button>
        </form>

        {/* Form 2: Add Member */}
        <form
          onSubmit={handleAddMember}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
        >
          <h2 className="font-bold text-slate-800">2. Thêm Học sinh / Trợ giảng</h2>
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
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="Email thành viên"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as 'student' | 'ta')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="student">Học sinh</option>
              <option value="ta">Trợ giảng</option>
            </select>
          </div>
          <input
            className="control w-full"
            type="password"
            autoComplete="new-password"
            placeholder="Mật khẩu nếu tạo mới (ít nhất 8 ký tự)"
            name="newPassword"
          />
          <input
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="Họ tên (bắt buộc nếu tạo mới)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="email"
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              placeholder="Email phụ huynh"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="SĐT phụ huynh"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <button className="w-full py-2 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 cursor-pointer">
            Thêm vào lớp
          </button>
        </form>

        {/* Form 3: Assign Homework */}
        <form
          onSubmit={handleCreateAssignment}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
        >
          <h2 className="font-bold text-slate-800">3. Giao đề / BTVN</h2>
          <select
            value={assignClassId}
            onChange={(e) => setAssignClassId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as 'webtest' | 'manual_task')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="webtest">Webtest (SAT Runner)</option>
              <option value="manual_task">Manual Task (Dịch/Vocab)</option>
            </select>
            {taskType === 'webtest' && (
              <select
                value={assignExamId}
                onChange={(e) => setAssignExamId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            )}
          </div>
          <input
            required
            value={assignTitle}
            onChange={(e) => setAssignTitle(e.target.value)}
            placeholder="Tiêu đề bài giao"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Hướng dẫn làm bài (tuỳ chọn)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button className="w-full py-2 rounded-lg bg-amber-500 text-[#003366] font-black text-sm hover:bg-amber-400 cursor-pointer">
            Giao bài ngay
          </button>
        </form>
      </div>

      {/* Classes list */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="font-bold text-slate-800 mb-3">Danh sách lớp học ({classes.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((cls) => (
            <div key={cls.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-[#003366]">{cls.name}</h3>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/ta/gradebook/${cls.id}`}
                    className="text-xs font-bold px-2.5 py-1 rounded bg-[#003366] text-[#FFD700] hover:bg-[#004488]"
                  >
                    Bảng điểm (Ma trận)
                  </Link>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                    {cls.courseLevel}
                  </span>
                </div>
              </div>
              {cls.scheduleText && <p className="text-xs text-slate-500 mt-1">{cls.scheduleText}</p>}
              <div className="mt-3 space-y-1">
                {cls.members.map((m) => (
                  <div
                    key={m.id}
                    className="text-xs flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200"
                  >
                    <span>
                      <b className="uppercase text-[10px] text-slate-500 mr-1.5">[{m.memberRole}]</b>
                      {m.user.fullName} ({m.user.email})
                    </span>
                    {m.user.parentEmail && <span className="text-slate-400">PH: {m.user.parentEmail}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Assignments & Submissions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="font-bold text-slate-800 mb-3">Bài đã giao & Kết quả nộp ({assignments.length})</h2>
        <div className="space-y-3">
          {assignments.map((a) => (
            <div key={a.id} className="p-4 rounded-lg border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 mr-2">
                    {a.taskType}
                  </span>
                  <span className="font-bold text-slate-900">{a.title}</span>
                  <span className="text-xs text-slate-500 ml-2">— Lớp: {a.class.name}</span>
                </div>
                <span className="text-xs text-slate-500">{a.attempts.length} lượt làm</span>
              </div>

              {a.attempts.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {a.attempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded border border-slate-200"
                    >
                      <span>
                        <b>{att.student.fullName}</b> — Trạng thái: <code>{att.status}</code>
                      </span>
                      <div className="flex items-center gap-3">
                        {a.taskType === 'webtest' ? (
                          <span className="font-bold text-[#003366]">
                            {att.rawCorrect}/{att.rawTotal} đúng
                          </span>
                        ) : (
                          <>
                            <span className="font-bold text-emerald-700">
                              {att.manualScore != null ? `Điểm: ${att.manualScore}` : 'Chưa chấm'}
                            </span>
                            <button
                              onClick={() => handleGradeManual(att.id)}
                              className="px-2.5 py-1 rounded bg-[#003366] text-white font-bold cursor-pointer"
                            >
                              Chấm điểm
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
