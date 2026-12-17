'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface CourseItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  isFree: boolean;
  priceVnd: number;
  status: string;
  createdAt: string;
  instructors: Array<{ instructor: { fullName: string } }>;
  _count: { enrollments: number };
}

export function AdminCoursesClient() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [query, setQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  async function loadCourses() {
    const res = await fetch('/api/admin/courses');
    if (res.ok) {
      const data = await res.json();
      setCourses(data.courses || []);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_course', title: newTitle, isFree: false }),
    });
    const data = await res.json();
    if (res.ok && data.course?.id) {
      setShowCreateModal(false);
      setNewTitle('');
      router.push(`/admin/courses/${data.course.id}`);
    } else {
      setStatusMsg(data.error || 'Không thể tạo khóa học.');
    }
  }

  async function handleDuplicate(courseId: string) {
    setStatusMsg('Đang sao chép khóa học...');
    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate_course', courseId }),
    });
    if (res.ok) {
      setStatusMsg('Đã sao chép khóa học thành công!');
      loadCourses();
    }
  }

  const filtered = courses.filter((c) =>
    !query.trim() ? true : c.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Kho Khóa Học Online</h1>
          <p className="text-sm text-slate-500">
            Chuyển đổi Lưới / Bảng, tạo nhanh khóa học, sao chép khóa hoặc vào chi tiết 4 Tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên khóa học..."
            className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white w-52"
          />
          <div className="flex rounded-lg border border-slate-300 overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-2 text-xs font-bold cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#003366] text-[#FFD700]' : 'text-slate-600'
              }`}
            >
              Lưới
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-2 text-xs font-bold cursor-pointer ${
                viewMode === 'list' ? 'bg-[#003366] text-[#FFD700]' : 'text-slate-600'
              }`}
            >
              Bảng
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] font-black text-xs cursor-pointer"
          >
            + Tạo khóa học
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-blue-50 text-[#003366]">
                    {c.isFree ? 'Miễn phí' : `${c.priceVnd.toLocaleString('vi-VN')}đ`}
                  </span>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {c.status}
                  </span>
                </div>
                <h2 className="font-bold text-lg text-slate-900 mt-2">{c.title}</h2>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description || 'Chưa có mô tả'}</p>
                <div className="text-[11px] text-slate-500 mt-2">
                  Giảng viên:{' '}
                  {c.instructors.map((i) => i.instructor.fullName).join(', ') || 'Chưa gắn'} ·{' '}
                  <b>{c._count.enrollments}</b> HV
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/courses/${c.id}`}
                  className="flex-1 text-center py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-xs"
                >
                  Quản lý chi tiết (4 Tab) →
                </Link>
                <button
                  type="button"
                  onClick={() => handleDuplicate(c.id)}
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Sao chép
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-3">Tên khóa học</th>
                <th className="p-3">Học phí</th>
                <th className="p-3">Học viên</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-3 font-bold text-[#003366]">
                    <Link href={`/admin/courses/${c.id}`} className="hover:underline">
                      {c.title}
                    </Link>
                  </td>
                  <td className="p-3">{c.isFree ? 'Miễn phí' : `${c.priceVnd.toLocaleString('vi-VN')}đ`}</td>
                  <td className="p-3">{c._count.enrollments}</td>
                  <td className="p-3 uppercase font-mono text-[10px]">{c.status}</td>
                  <td className="p-3 text-right space-x-2">
                    <Link
                      href={`/admin/courses/${c.id}`}
                      className="px-3 py-1 rounded bg-[#003366] text-white font-bold"
                    >
                      Chi tiết
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(c.id)}
                      className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      Sao chép
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-[#003366] text-white border-b-4 border-[#FFD700] flex items-center justify-between">
              <h2 className="font-bold text-sm">Tạo khóa học mới</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-bold px-2 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                Huỷ
              </button>
            </div>
            <form onSubmit={handleCreateCourse} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên khóa học *</label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="VD: SAT Level C — Target 1550+"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button className="w-full py-2.5 rounded-lg bg-[#003366] text-[#FFD700] font-black text-sm cursor-pointer">
                Tạo khóa học &amp; Mở chi tiết →
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
