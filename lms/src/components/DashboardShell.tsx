'use client';

import { Bell } from './Bell';
import { Reminders } from './Homework';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { SessionUser } from '@/lib/auth';

interface NavGroup {
  title: string;
  items: Array<{ href: string; label: string; adminOnly?: boolean }>;
}

const STAFF_GROUPS: NavGroup[] = [
  {
    title: 'Vận hành lớp học',
    items: [
      { href: '/ta/gradebook', label: 'Điểm danh & Bảng điểm' },
      { href: '/admin/classes', label: 'Lớp học & Checklist' },
      { href: '/admin/students', label: 'Học viên' },
      { href: '/admin/staff', label: 'Nhân sự & Phân quyền TA', adminOnly: true },
      { href: '/ta/assignments', label: 'Chi tiết bài nộp' },
    ],
  },
  {
    title: 'Nội dung & Đề thi',
    items: [
      { href: '/admin/qa', label: 'Hỏi đáp & Báo lỗi' },
      { href: '/admin/review-slides', label: 'Trình chiếu chữa bài' },
      { href: '/admin/courses', label: 'Khóa học' },
      { href: '/admin/exams', label: 'Ngân hàng đề' },
      { href: '/admin/vocab', label: 'Bộ từ vựng SAT' },
      { href: '/admin/instructors', label: 'Giảng viên', adminOnly: true },
    ],
  },
  {
    title: 'Tuyển sinh & Báo cáo',
    items: [
      { href: '/admin/landing', label: 'Trang giới thiệu', adminOnly: true },
      { href: '/admin/leads', label: 'Khách tự đăng ký (Leads)', adminOnly: true },
      { href: '/admin/students/import', label: 'Nhập Excel & Google Sheets' },
      { href: '/ta/reports', label: 'Báo cáo Phụ huynh' },
      { href: '/admin/analytics', label: 'Thống kê trung tâm', adminOnly: true },
      { href: '/admin/go-live', label: 'Go-Live & Hướng dẫn', adminOnly: true },
    ],
  },
];

export function DashboardShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const isStaff = user.role === 'admin' || user.role === 'ta';
  useEffect(() => {
    if (!isStaff) return;
    const run = () =>
      void fetch('/api/admin/students/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync: 'auto' }),
      }).catch(() => {});
    run();
    const timer = setInterval(run, 3600000);
    return () => clearInterval(timer);
  }, [isStaff]);
  const [openCount, count] = useState(0);
  useEffect(() => {
    if (!isStaff) return;
    const run = () =>
      void fetch('/api/issues?count=1')
        .then((r) => r.json())
        .then((v) => count(v.count || 0))
        .catch(() => {});
    run();
    const id = setInterval(run, 60000);
    window.addEventListener('qa-change', run);
    return () => {
      clearInterval(id);
      window.removeEventListener('qa-change', run);
    };
  }, [isStaff]);
  const roleLabel = user.role === 'admin' ? 'Admin' : user.role === 'ta' ? 'Trợ giảng' : 'Học sinh';

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Compact Top Header */}
      <header className="bg-[#003366] text-white border-b-4 border-[#FFD700] sticky top-0 z-40 shadow">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) setMobileMenuOpen((v) => !v);
                  else setSidebarCollapsed((v) => !v);
                }}
                title="Thu gọn / Mở rộng Sidebar"
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer shrink-0"
              >
                {sidebarCollapsed ? '☰' : '‹'}
              </button>
            )}
            <Link
              href={isStaff ? '/' : '/student'}
              className="font-black text-base sm:text-lg tracking-wide truncate"
            >
              SAT THỦ KHOA <span className="text-[#FFD700]">ĐỨC AN</span>
            </Link>

            {!isStaff && (
              <nav
                aria-label="Học tập"
                className="fixed inset-x-0 bottom-0 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)] text-[#003366] flex lg:static lg:border-none lg:bg-transparent lg:text-white lg:gap-1 lg:ml-5"
              >
                {[
                  ['/student', 'Bài tập', 'M4 5h16v16H4z M9 3h6v4H9z M8 12h8 M8 16h5'],
                  ['/student/courses', 'Khóa học', 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
                  ['/student/error-logs', 'Kho lỗi sai', 'M5 6a9 9 0 1 1-2 9 M5 2v5H1 M9 9l6 6m-6 0 6-6'],
                  ['/student/vocab', 'Từ vựng', 'M7 3h13v16H7z M4 6v16h13 M10 8h7m-7 4h4'],
                ].map(([href, label, path]) => {
                  const active =
                    pathname === href || (href !== '/student' && pathname.startsWith(href + '/'));
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={
                        'flex-1 flex flex-col items-center gap-1 py-2.5 lg:px-4 lg:rounded-lg whitespace-nowrap font-bold text-xs lg:text-sm ' +
                        (active ? 'bg-blue-50 lg:bg-[#ffda33] lg:text-[#003366]' : 'lg:hover:bg-white/10')
                      }
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="lg:hidden size-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={path} />
                      </svg>
                      {label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          {!isStaff ? (
            <>
              <Bell />
              <details className="relative shrink-0">
                <summary className="cursor-pointer rounded-lg bg-white/10 px-3 py-2 text-sm font-bold">
                  Tài khoản
                </summary>
                <div className="absolute right-0 mt-2 w-56 p-3 shadow-xl rounded-xl bg-white text-slate-900 border border-slate-200">
                  <strong className="block break-words px-2 py-2">{user.fullName}</strong>
                  <button
                    className="p-2 w-full text-left hover:bg-blue-50"
                    onClick={(e) => {
                      e.currentTarget.closest('details')?.removeAttribute('open');
                      setPwdMsg(null);
                      setShowPwdModal(true);
                    }}
                  >
                    Đổi mật khẩu
                  </button>
                  <button onClick={handleLogout} className="p-2 w-full text-left hover:bg-blue-50">
                    Đăng xuất
                  </button>
                </div>
              </details>
            </>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              {user.role === 'admin' && <Bell />}
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold leading-tight">{user.fullName}</div>
                <div className="text-[10px] uppercase tracking-wider text-[#FFD700] font-bold">
                  {roleLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPwdMsg(null);
                  setShowPwdModal(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap transition cursor-pointer"
              >
                Đổi mật khẩu
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap transition cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex min-w-0">
        {/* Collapsible Left Sidebar for Admin/TA */}
        {isStaff && (
          <aside
            className={`${mobileMenuOpen ? 'fixed inset-y-14 left-0 z-30 block' : 'hidden lg:block'} ${
              sidebarCollapsed ? 'lg:w-14' : 'lg:w-60'
            } w-60 bg-white border-r border-slate-200 shrink-0 transition-all duration-200 overflow-y-auto`}
          >
            <div className="p-3 space-y-5">
              {STAFF_GROUPS.map((group) => {
                const visibleItems = group.items.filter((item) => !item.adminOnly || user.role === 'admin');
                if (!visibleItems.length) return null;

                return (
                  <div key={group.title} className="space-y-1">
                    {!sidebarCollapsed && (
                      <div className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        {group.title}
                      </div>
                    )}
                    {visibleItems.map((item) => {
                      const active = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          title={item.label}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition ${
                            active
                              ? 'bg-[#003366] text-[#FFD700] font-bold'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-current shrink-0 opacity-75" />
                          {!sidebarCollapsed && (
                            <span className="truncate">
                              {item.label}
                              {item.href === '/admin/qa' && (
                                <b className="ml-1 px-1.5 rounded-full bg-amber-300 text-slate-900">
                                  {openCount}
                                </b>
                              )}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        <main
          className={'flex-1 min-w-0 max-w-7xl mx-auto w-full px-4 py-6 ' + (!isStaff ? 'pb-28 lg:pb-6' : '')}
        >
          {!isStaff && <Reminders user={user.id} />}
          {children}
        </main>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu mới (≥ 6 ký tự)
                </label>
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
    </div>
  );
}
