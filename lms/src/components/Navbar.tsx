'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { SessionUser } from '@/lib/auth';

export function Navbar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();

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

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-sm font-bold leading-tight">{user.fullName}</div>
            <div className="text-[11px] uppercase tracking-wider text-[#FFD700] font-bold">
              {roleLabel}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    </header>
  );
}
