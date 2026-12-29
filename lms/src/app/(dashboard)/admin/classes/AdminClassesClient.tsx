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

export function AdminClassesClient() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [revision, refreshPlan] = useState(0);
  const [due, setDue] = useState(''),
    [lock, setLock] = useState(true),
    [auto, setAuto] = useState(true),
    [posting, post] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [reminding, setReminding] = useState(false);

  async function handleRemindClass() {
    if (!selectedClassId || reminding) return;
    setReminding(true);
    setStatusMsg('');
    try {
      const res = await fetch(`/api/classes/${selectedClassId}/remind`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sendEmail: true }),
      });
      const data = await res.json().catch(() => ({}));
      setStatusMsg(data.message || data.error || 'Đã gửi nhắc bài.');
    } catch {
      setStatusMsg('Không kết nối được máy chủ khi gửi nhắc bài.');
    } finally {
      setReminding(false);
    }
  }

  // Create class form
  const [className, setClassName] = useState('');
  const [courseLevel, setCourseLevel] = useState('Target 1500+');
  const [scheduleText, setScheduleText] = useState('');

  // Add member form
  const [selectedClassId, setSelectedClassId] = useState('');
  const [memberMode, setMemberMode] = useState<'pick' | 'create'>('pick');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentPool, setStudentPool] = useState<Array<{ id: string; fullName: string; email: string; phone: string | null }>>([]);
  const [pickedStudentIds, setPickedStudentIds] = useState<string[]>([]);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'student' | 'ta'>('student');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  // Assign homework form

  const [assignTitle, setAssignTitle] = useState('');
  const [taskType, setTaskType] = useState<'webtest' | 'manual_task'>('webtest');
  const [assignExamId, setAssignExamId] = useState('');
  const [instructions, setInstructions] = useState('');

  async function refreshAll() {
    const [cRes, eRes] = await Promise.all([fetch('/api/classes'), fetch('/api/exams')]);
    if (cRes.ok) {
      const cData = await cRes.json();
      setClasses(cData.classes || []);
      if (!selectedClassId && cData.classes?.length) setSelectedClassId(cData.classes[0].id);
    }
    if (eRes.ok) {
      const eData = await eRes.json();
      const list = eData.exams.filter(
        (e: { isPublished: boolean; modules: { moduleIndex: number; _count: { questions: number } }[] }) =>
          e.isPublished && e.modules.some((m) => m.moduleIndex === 1 && m._count.questions > 0),
      );
      setExams(list);
      setAssignExamId((prev) => (list.some((e: ExamItem) => e.id === prev) ? prev : list[0]?.id || ''));
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = studentSearch.trim();
    const timer = setTimeout(() => {
      fetch('/api/admin/students' + (q ? '?q=' + encodeURIComponent(q) : ''))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.students) setStudentPool(d.students);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  async function handleAddPickedStudents() {
    if (!selectedClassId || !pickedStudentIds.length) return;
    const res = await fetch(`/api/classes/${selectedClassId}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'add', ids: pickedStudentIds }),
    });
    if (res.ok) {
      setStatusMsg(`Đã thêm ${pickedStudentIds.length} học sinh vào lớp!`);
      setPickedStudentIds([]);
      refreshPlan((n) => n + 1);
      refreshAll();
    } else {
      const d = await res.json().catch(() => ({}));
      setStatusMsg(d.error || 'Không thể thêm học sinh.');
    }
  }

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
      setSelectedClassId(data.class.id);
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
    post(true);
    try {
      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: selectedClassId,
          dueAt: due ? new Date(due).toISOString() : null,
          lockAfter: lock,
          autoFullScoreOnSubmit: auto,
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
        refreshPlan((n) => n + 1);
        setDue('');
        setStatusMsg('Đã giao bài thành công.');
        refreshAll();
      } else {
        setStatusMsg(data.error || 'Lỗi giao bài.');
      }
    } catch {
      setStatusMsg('Chưa nhận được phản hồi. Kiểm tra danh sách bài trước khi giao lại.');
    } finally {
      post(false);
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

      <div className="bar flex-wrap">
        <b>Quản lý nhóm</b>
        <select
          value={selectedClassId}
          onChange={(e) => {
            setSelectedClassId(e.target.value);
          }}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {selectedClassId && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleRemindClass}
              disabled={reminding}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
            >
              {reminding ? 'Đang nhắc...' : 'Nhắc BTVN lớp này (1-click)'}
            </button>
            <Link
              href={`/admin/review-slides?classId=${selectedClassId}`}
              className="px-3 py-1.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-black shadow-sm"
            >
              Trình chiếu chữa bài →
            </Link>
          </div>
        )}
      </div>
      {selectedClassId && (
        <ClassPlan
          id={selectedClassId}
          key={
            revision +
            '-' +
            selectedClassId +
            '-' +
            classes.find((c) => c.id === selectedClassId)?.members.length
          }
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
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-slate-800">2. Thêm Học sinh / Trợ giảng</h2>
            <div className="flex gap-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setMemberMode('pick')}
                className={`px-2 py-1 rounded ${memberMode === 'pick' ? 'bg-[#003366] text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Chọn sẵn
              </button>
              <button
                type="button"
                onClick={() => setMemberMode('create')}
                className={`px-2 py-1 rounded ${memberMode === 'create' ? 'bg-[#003366] text-white' : 'bg-slate-100 text-slate-600'}`}
              >
                Nhập mới / TA
              </button>
            </div>
          </div>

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

          {memberMode === 'pick' ? (
            <div className="space-y-2.5">
              <input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Tìm học sinh theo tên, SĐT hoặc email..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {studentPool.length === 0 ? (
                  <div className="p-3 text-slate-400 text-center">Không tìm thấy học sinh phù hợp.</div>
                ) : (
                  studentPool.slice(0, 30).map((st) => {
                    const checked = pickedStudentIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`flex items-start gap-2 p-2 cursor-pointer hover:bg-slate-50 ${checked ? 'bg-blue-50/70' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPickedStudentIds((prev) =>
                              prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id],
                            )
                          }
                          className="mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{st.fullName}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {st.phone || 'Chưa có SĐT'} · {st.email}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
              <button
                type="button"
                disabled={!pickedStudentIds.length}
                onClick={handleAddPickedStudents}
                className="w-full py-2 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
              >
                Thêm {pickedStudentIds.length || ''} học sinh đã chọn vào lớp
              </button>
            </div>
          ) : (
            <form onSubmit={handleAddMember} className="space-y-2.5">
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
                  onChange={(e) => setParentPhone(e.target.value.replace(/[\s.\-()]/g, ''))}
                  placeholder="SĐT PH (vd: 0362863856)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button className="w-full py-2 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 cursor-pointer">
                Thêm vào lớp
              </button>
            </form>
          )}
        </div>

        {/* Form 3: Assign Homework */}
        <form
          onSubmit={handleCreateAssignment}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
        >
          <h2 className="font-bold text-slate-800">3. Giao đề / BTVN</h2>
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
          <label className="block text-sm">
            Hạn nộp (tùy chọn)
            <input
              type="datetime-local"
              className="control w-full"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          {due && (
            <label className="block">
              <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> Khóa khi
              hết hạn
            </label>
          )}
          {taskType === 'manual_task' ? (
            <label className="block">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Tự chấm 10
              khi nộp
            </label>
          ) : (
            <p className="text-sm">Chỉ hiện đề đã công bố và có câu hỏi.</p>
          )}
          <button
            disabled={posting || !selectedClassId || (taskType === 'webtest' && !assignExamId)}
            className="w-full py-2 rounded-lg bg-amber-500 text-[#003366] font-black text-sm hover:bg-amber-400 cursor-pointer"
          >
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
    </div>
  );
}
