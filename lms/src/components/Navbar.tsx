'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { SessionUser } from '@/lib/auth';

export function Navbar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    if (newPassword !== confirmPassword) {
      setPwdMsg({ type: 'err', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwdMsg({ type: 'ok', text: data.message || 'Đổi mật khẩu thành công!' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPwdMsg({ type: 'err', text: data.error || 'Không thể đổi mật khẩu.' });
      }
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const isStaff = user.role === 'admin' || user.role === 'ta';
  const roleLabel =
    user.role === 'admin' ? 'Admin' : user.role === 'ta' ? 'Trợ giảng' : 'Học sinh';

  return (
    <header className="bg-[#003366] text-white border-b-4 border-[#FFD700] sticky top-0 z-40 shadow">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-black text-lg tracking-wide">
            SAT THỦ KHOA <span className="text-[#FFD700]">ĐỨC AN</span>
          </Link>

          <nav className="flex items-center gap-2 text-sm font-semibold">
            {isStaff ? (
              <>
                <Link
                  href="/admin/classes"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/admin/classes')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Lớp học & Giao bài
                </Link>
                <Link
                  href="/admin/exams"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/admin/exams')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Ngân hàng đề (v5)
                </Link>
                <Link
                  href="/ta/assignments"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/ta/assignments')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Chấm bài & Theo dõi
                </Link>
                <Link
                  href="/ta/attendance"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/ta/attendance')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Điểm danh
                </Link>
                <Link
                  href="/ta/gradebook"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/ta/gradebook')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Bảng điểm (Ma trận)
                </Link>
                <Link
                  href="/ta/reports"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/ta/reports')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Báo cáo PH
                </Link>
                <Link
                  href="/admin/courses"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/admin/courses')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Khóa học
                </Link>
                {user.role === 'admin' && (
                  <>
                    <Link
                      href="/admin/instructors"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        pathname.startsWith('/admin/instructors')
                          ? 'bg-[#FFD700] text-[#003366]'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      Giảng viên
                    </Link>
                    <Link
                      href="/admin/leads"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        pathname.startsWith('/admin/leads')
                          ? 'bg-[#FFD700] text-[#003366]'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      Leads
                    </Link>
                    <Link
                      href="/admin/students/import"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        pathname.startsWith('/admin/students/import')
                          ? 'bg-[#FFD700] text-[#003366]'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      Import HV
                    </Link>
                    <Link
                      href="/admin/analytics"
                      className={`px-3 py-1.5 rounded-lg transition ${
                        pathname.startsWith('/admin/analytics')
                          ? 'bg-[#FFD700] text-[#003366]'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      Thống kê
                    </Link>
                  </>
                )}
              </>
            ) : (
              <>
                <Link
                  href="/student"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname === '/student'
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Bài tập & Thi thử
                </Link>
                <Link
                  href="/student/courses"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/student/courses')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Khóa học
                </Link>
                <Link
                  href="/student/error-logs"
                  className={`px-3 py-1.5 rounded-lg transition ${
                    pathname.startsWith('/student/error-logs')
                      ? 'bg-[#FFD700] text-[#003366]'
                      : 'hover:bg-white/10'
                  }`}
                >
                  Kho lỗi sai (SM-2)
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-sm font-bold leading-tight">{user.fullName}</div>
            <div className="text-[11px] uppercase tracking-wider text-[#FFD700] font-bold">
              {roleLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPwdMsg(null);
              setShowPwdModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
          >
            Đổi mật khẩu
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
      </div>

      {showPwdModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 text-slate-900">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-[#003366] text-white border-b-4 border-[#FFD700] flex items-center justify-between">
              <h2 className="font-bold text-sm">Đổi mật khẩu tài khoản</h2>
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                className="text-xs font-bold px-2 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3">
              {pwdMsg && (
                <div
                  className={`p-2.5 rounded-lg text-xs font-semibold ${
                    pwdMsg.type === 'ok'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border border-red-200 text-red-700'
                  }`}
                >
                  {pwdMsg.text}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mật khẩu mới (≥ 6 ký tự)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Xác nhận mật khẩu mới</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingPwd}
                className="w-full py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {savingPwd ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
              </button>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
