'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StudentCrmTab } from '@/components/admin/StudentCrmTab';

interface StudentDetail {
  id: string;
  email: string;
  fullName: string;
  isLocked: boolean;
  source: string;
  phone: string | null;
  parentName: string | null;
  parentPhone: string | null;
  parentEmail: string | null;
  targetScore: number | null;
  sessions: Array<{
    id: string;
    deviceInfo: string;
    ipAddress: string | null;
    revokedAt: string | null;
    lastActiveAt: string;
  }>;
  enrollments: Array<{
    id: string;
    source: string;
    expiresAt: string | null;
    course: { id: string; title: string; slug: string };
  }>;
  classMemberships: Array<{
    id: string;
    class: { id: string; name: string; courseLevel: string };
  }>;
  attempts: Array<{
    id: string;
    taskType: string;
    status: string;
    rawCorrect: number;
    rawTotal: number;
    totalScore: number | null;
    manualScore: number | null;
    submittedAt: string | null;
    assignment: { id: string; title: string };
  }>;
  attendanceRecords: Array<{ status: string }>;
}

const TABS = [
  { key: 'info', label: '1. Thông tin & Bảo mật' },
  { key: 'courses', label: '2. Khóa học sở hữu' },
  { key: 'classes', label: '3. Lớp học' },
  { key: 'history', label: '4. Lịch sử học & Điểm' },
  { key: 'crm', label: '5. Học phí & Chăm sóc PH' },
] as const;

export function StudentDetailClient({ studentId }: { studentId: string }) {
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [allCourses, setAllCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [allClasses, setAllClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [tab, setTab] = useState<string>('info');
  const [statusMsg, setStatusMsg] = useState('');

  // Form states
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [parentsList, setParentsList] = useState<Array<{ name: string; phone: string; email: string }>>([
    { name: '', phone: '', email: '' },
  ]);
  const [targetScore, setTargetScore] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');

  async function loadDetail() {
    const res = await fetch(`/api/admin/students/${studentId}`);
    if (!res.ok) return;
    const data = await res.json();
    const s: StudentDetail = data.student;
    setStudent(s);
    setAllCourses(data.allCourses || []);
    setAllClasses(data.allClasses || []);
    setFullName(s.fullName);
    setPhone(s.phone || '');
    const splitField = (v: string | null) =>
      String(v || '')
        .split(/[,;\r\n]+/)
        .map((x) => x.trim())
        .filter(Boolean);
    const names = splitField(s.parentName);
    const phones = splitField(s.parentPhone);
    const emails = splitField(s.parentEmail);
    const count = Math.max(1, names.length, phones.length, emails.length);
    setParentsList(
      Array.from({ length: count }, (_, idx) => ({
        name: names[idx] || '',
        phone: phones[idx] || '',
        email: emails[idx] || '',
      })),
    );
    setTargetScore(s.targetScore ? String(s.targetScore) : '');
    if (!selectedCourseId && data.allCourses?.length) setSelectedCourseId(data.allCourses[0].id);
    if (!selectedClassId && data.allClasses?.length) setSelectedClassId(data.allClasses[0].id);
  }

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  async function sendPatch(payload: Record<string, unknown>, msg: string) {
    const res = await fetch(`/api/admin/students/${studentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setStatusMsg(msg);
      loadDetail();
    } else {
      const d = await res.json().catch(() => ({}));
      setStatusMsg(d.error || 'Thao tác thất bại.');
    }
  }

  if (!student) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tải hồ sơ học viên...</div>;
  }

  const totalAtt = student.attendanceRecords.length;
  const presentAtt = student.attendanceRecords.filter(
    (r) => r.status === 'present' || r.status === 'late',
  ).length;
  const attRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/students" className="text-xs font-bold text-[#003366] hover:underline">
            ← Quay lại Danh sách học viên
          </Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="text-2xl font-black text-slate-900">{student.fullName}</h1>
            <Link
              href={`/admin/students/${studentId}/end-report`}
              className="px-3 py-1.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-black shadow-sm"
            >
              Báo cáo Tổng kết PDF
            </Link>
            <a className="quiet" href={'/api/admin/history?studentId=' + studentId}>
              Xuất báo cáo tổng hợp cả khóa (.xlsx)
            </a>
            {student.isLocked ? (
              <span className="px-2.5 py-0.5 rounded bg-red-100 text-red-700 text-xs font-bold">Đã khóa</span>
            ) : (
              <span className="px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-xs font-bold">
                Hoạt động
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-mono">
            {student.email} · Nguồn: {student.source}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            sendPatch(
              { action: 'toggle_lock', isLocked: !student.isLocked },
              !student.isLocked ? 'Đã khóa tài khoản & thu hồi toàn bộ phiên!' : 'Đã mở khóa tài khoản!',
            )
          }
          className={`px-4 py-2 rounded-lg text-xs font-black cursor-pointer ${
            student.isLocked ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {student.isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản ngay'}
        </button>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* 4 Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-4 py-3 text-xs font-bold cursor-pointer border-b-2 transition ${
                tab === t.key
                  ? 'border-[#003366] text-[#003366] bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'info' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Info Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const joinedNames = parentsList.map((p) => p.name.trim()).filter(Boolean).join(', ');
                    const joinedPhones = parentsList.map((p) => p.phone.trim()).filter(Boolean).join(', ');
                    const joinedEmails = parentsList.map((p) => p.email.trim()).filter(Boolean).join(', ');
                    sendPatch(
                      {
                        action: 'update_info',
                        fullName,
                        phone,
                        parentName: joinedNames,
                        parentPhone: joinedPhones,
                        parentEmail: joinedEmails,
                        targetScore,
                      },
                      'Đã lưu thông tin học viên & danh sách phụ huynh.',
                    );
                  }}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <h2 className="font-bold text-sm text-slate-900">Thông tin cá nhân &amp; Phụ huynh</h2>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Họ và tên"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[\s.\-()]/g, ''))}
                      placeholder="SĐT học viên (không dấu cách)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <input
                      type="number"
                      value={targetScore}
                      onChange={(e) => setTargetScore(e.target.value)}
                      placeholder="Mục tiêu SAT"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Phụ huynh (hỗ trợ nhiều PH / nhiều Email nhận điểm)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setParentsList((prev) => [...prev, { name: '', phone: '', email: '' }])
                        }
                        className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-[#003366] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                      >
                        + Thêm phụ huynh
                      </button>
                    </div>
                    {parentsList.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-500">
                            Phụ huynh #{idx + 1}
                          </span>
                          {parentsList.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setParentsList((prev) => prev.filter((_, j) => j !== idx))
                              }
                              className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            value={p.name}
                            onChange={(e) =>
                              setParentsList((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, name: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Họ tên phụ huynh"
                            className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                          />
                          <input
                            type="email"
                            value={p.email}
                            onChange={(e) =>
                              setParentsList((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, email: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Email phụ huynh"
                            className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                          />
                          <input
                            value={p.phone}
                            onChange={(e) =>
                              setParentsList((prev) =>
                                prev.map((row, j) =>
                                  j === idx
                                    ? { ...row, phone: e.target.value.replace(/[\s.\-()]/g, '') }
                                    : row,
                                ),
                              )
                            }
                            placeholder="SĐT phụ huynh"
                            className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-xs cursor-pointer">
                    Lưu thông tin
                  </button>
                </form>

                {/* Reset Password */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendPatch({ action: 'reset_password', newPassword }, 'Đã đặt lại mật khẩu!');
                    setNewPassword('');
                  }}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 h-fit"
                >
                  <h2 className="font-bold text-sm text-slate-900">Đặt lại mật khẩu</h2>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nhập mật khẩu mới (≥ 6 ký tự)..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <button className="px-4 py-2 rounded-lg bg-amber-500 text-[#003366] font-black text-xs cursor-pointer">
                    Cập nhật mật khẩu
                  </button>
                </form>
              </div>

              {/* User Sessions */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-900">
                    Thiết bị đang đăng nhập (`user_sessions`)
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      sendPatch({ action: 'revoke_all_sessions' }, 'Đã đăng xuất toàn bộ thiết bị!')
                    }
                    className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold text-xs cursor-pointer"
                  >
                    Đăng xuất tất cả thiết bị
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Thiết bị (User-Agent)</th>
                        <th className="p-2.5">IP</th>
                        <th className="p-2.5">Hoạt động cuối</th>
                        <th className="p-2.5">Trạng thái</th>
                        <th className="p-2.5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {student.sessions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-slate-400">
                            Chưa ghi nhận phiên đăng nhập nào.
                          </td>
                        </tr>
                      ) : (
                        student.sessions.map((ses) => (
                          <tr key={ses.id} className="border-b border-slate-100 last:border-0">
                            <td className="p-2.5 max-w-xs truncate">{ses.deviceInfo || 'Browser'}</td>
                            <td className="p-2.5 font-mono">{ses.ipAddress || '—'}</td>
                            <td className="p-2.5">{new Date(ses.lastActiveAt).toLocaleString('vi-VN')}</td>
                            <td className="p-2.5">
                              {ses.revokedAt ? (
                                <span className="text-red-600 font-semibold">Đã thu hồi</span>
                              ) : (
                                <span className="text-emerald-600 font-bold">Đang hoạt động</span>
                              )}
                            </td>
                            <td className="p-2.5 text-right">
                              {!ses.revokedAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendPatch(
                                      { action: 'revoke_session', sessionId: ses.id },
                                      'Đã thu hồi phiên thiết bị.',
                                    )
                                  }
                                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-red-50 text-red-700 font-bold cursor-pointer"
                                >
                                  Thu hồi
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'courses' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {allCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    sendPatch(
                      { action: 'add_enrollment', courseId: selectedCourseId },
                      'Đã gán khóa học cho học viên!',
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-[#003366] text-[#FFD700] font-black text-xs cursor-pointer"
                >
                  + Thêm khóa học (1 click)
                </button>
              </div>

              <div className="space-y-2">
                {student.enrollments.map((en) => (
                  <div
                    key={en.id}
                    className="p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{en.course.title}</div>
                      <div className="text-xs text-slate-500">
                        Nguồn: <code>{en.source}</code> · Hết hạn:{' '}
                        {en.expiresAt ? new Date(en.expiresAt).toLocaleDateString('vi-VN') : 'Không giới hạn'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          sendPatch(
                            { action: 'extend_enrollment', enrollmentId: en.id },
                            'Đã gia hạn thêm 30 ngày.',
                          )
                        }
                        className="px-3 py-1 rounded bg-blue-50 text-[#003366] font-bold text-xs cursor-pointer"
                      >
                        Gia hạn +30 ngày
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendPatch({ action: 'remove_enrollment', enrollmentId: en.id }, 'Đã gỡ khóa học.')
                        }
                        className="px-3 py-1 rounded bg-red-50 text-red-700 font-bold text-xs cursor-pointer"
                      >
                        Gỡ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'classes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {allClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    sendPatch(
                      { action: 'assign_class', classId: selectedClassId },
                      'Đã gán học viên vào lớp!',
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-[#003366] text-[#FFD700] font-black text-xs cursor-pointer"
                >
                  + Gán lớp (1 click)
                </button>
              </div>

              <div className="space-y-2">
                {student.classMemberships.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between"
                  >
                    <div className="font-bold text-sm text-slate-900">
                      {m.class.name}{' '}
                      <span className="text-xs font-normal text-slate-500">({m.class.courseLevel})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        sendPatch({ action: 'remove_class', membershipId: m.id }, 'Đã xóa khỏi lớp.')
                      }
                      className="px-3 py-1 rounded bg-red-50 text-red-700 font-bold text-xs cursor-pointer"
                    >
                      Rời lớp
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800">
                Tỷ lệ chuyên cần: {attRate}% ({presentAtt}/{totalAtt} buổi điểm danh)
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Bài thi / BTVN</th>
                      <th className="p-2.5">Loại</th>
                      <th className="p-2.5">Trạng thái</th>
                      <th className="p-2.5">Kết quả</th>
                      <th className="p-2.5 text-right">Xem bài</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student.attempts.map((a) => (
                      <tr key={a.id} className="border-b border-slate-100 last:border-0">
                        <td className="p-2.5 font-semibold text-slate-800">{a.assignment.title}</td>
                        <td className="p-2.5 font-mono text-[10px] uppercase">{a.taskType}</td>
                        <td className="p-2.5">{a.status}</td>
                        <td className="p-2.5 font-bold text-[#003366]">
                          {a.taskType === 'webtest'
                            ? a.totalScore != null
                              ? `${a.totalScore}/800 (${a.rawCorrect}/${a.rawTotal})`
                              : `${a.rawCorrect}/${a.rawTotal} đúng`
                            : a.manualScore != null
                              ? `${a.manualScore}/10`
                              : 'Đã nộp'}
                        </td>
                        <td className="p-2.5 text-right">
                          {a.taskType === 'webtest' && (
                            <Link
                              href={`/exam/${a.assignment.id}`}
                              className="text-blue-700 font-bold hover:underline"
                            >
                              Mở đề
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'crm' && <StudentCrmTab studentId={studentId} />}
        </div>
      </div>
    </div>
  );
}
