'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  parentName: string | null;
  parentPhone: string | null;
  parentEmail: string | null;
  source: string;
  isLocked: boolean;
  createdAt: string;
  classMemberships: Array<{ class: { id: string; name: string } }>;
}

const TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'self_registered', label: 'Tự đăng ký (/diagnostic)' },
  { key: 'admin_created', label: 'Admin tạo / Import' },
  { key: 'locked', label: 'Đang bị khóa' },
] as const;

export function AdminStudentsClient() {
  const [tab, setTab] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Quick create form
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [classId, setClassId] = useState('');
  const [courseId, setCourseId] = useState('');

  async function loadStudents(activeTab = tab, q = query) {
    const qs = new URLSearchParams({ tab: activeTab });
    if (q.trim()) qs.set('q', q.trim());
    const res = await fetch('/api/admin/students?' + qs.toString());
    if (res.ok) {
      const data = await res.json();
      setStudents(data.students || []);
      setClasses(data.classes || []);
      setCourses(data.courses || []);
    }
  }

  useEffect(() => {
    loadStudents(tab, query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        email,
        password,
        phone,
        parentName,
        parentPhone,
        parentEmail,
        classId,
        courseId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setShowCreateModal(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setParentName('');
      setParentPhone('');
      setParentEmail('');
      setStatusMsg('Đã tạo học viên mới thành công.');
      loadStudents();
    } else {
      setStatusMsg(data.error || 'Không thể tạo học viên.');
    }
  }

  async function handleToggleLock(s: StudentRow) {
    const res = await fetch(`/api/admin/students/${s.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_lock', isLocked: !s.isLocked }),
    });
    if (res.ok) {
      setStatusMsg(!s.isLocked ? `Đã khóa tài khoản ${s.fullName}.` : `Đã mở khóa tài khoản ${s.fullName}.`);
      loadStudents();
    }
  }

  async function handleResetPassword(s: StudentRow) {
    const newPassword = prompt(`Nhập mật khẩu mới cho ${s.fullName} (≥ 6 ký tự):`, '');
    if (!newPassword) return;
    const res = await fetch(`/api/admin/students/${s.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset_password', newPassword }),
    });
    if (res.ok) {
      setStatusMsg(`Đã đặt lại mật khẩu cho ${s.fullName}.`);
    }
  }

  function handleExportExcel() {
    const rows = students.map((s) => ({
      'Họ và tên': s.fullName,
      Email: s.email,
      SĐT: s.phone || '',
      'Tên PH': s.parentName || '',
      'Email Phụ huynh': s.parentEmail || '',
      'SĐT Phụ huynh': s.parentPhone || '',
      Nguồn: s.source,
      'Lớp đang học': s.classMemberships.map((m) => m.class.name).join(', '),
      'Trạng thái': s.isLocked ? 'Đã khóa' : 'Hoạt động',
      'Ngày tạo': new Date(s.createdAt).toLocaleDateString('vi-VN'),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'HocVien');
    XLSX.writeFile(wb, `danh_sach_hoc_vien_${tab}.xlsx`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Quản lý Học viên</h1>
          <p className="text-sm text-slate-500">
            Tra cứu nhanh học viên, lọc theo nguồn đăng ký, gán lớp/khóa học, khóa tài khoản và xuất Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
          >
            Xuất Excel (.xlsx)
          </button>
          <Link
            href="/admin/students/import"
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800"
          >
            Import Excel/CSV
          </Link>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-black cursor-pointer"
          >
            + Thêm học viên
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  tab === t.key
                    ? 'bg-[#003366] text-[#FFD700]'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadStudents(tab, query);
            }}
            className="flex items-center gap-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên, email hoặc SĐT..."
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white w-56"
            />
            <button className="px-3 py-1.5 rounded-lg bg-[#003366] text-white text-xs font-bold cursor-pointer">
              Tìm
            </button>
          </form>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-3">Họ tên</th>
                <th className="p-3">Email</th>
                <th className="p-3">SĐT</th>
                <th className="p-3">Nguồn</th>
                <th className="p-3">Ngày tạo</th>
                <th className="p-3">Lớp đang học</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody>
              {students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400">
                    Không có học viên nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3 font-bold text-[#003366]">
                      <Link href={`/admin/students/${s.id}`} className="hover:underline">
                        {s.fullName}
                      </Link>
                    </td>
                    <td className="p-3 font-mono text-slate-700">{s.email}</td>
                    <td className="p-3 text-slate-600">{s.phone || '—'}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-700">
                        {s.source}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="p-3 text-slate-700">
                      {s.classMemberships.map((m) => m.class.name).join(', ') || '—'}
                    </td>
                    <td className="p-3">
                      {s.isLocked ? (
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold">Đã khóa</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold">
                          Hoạt động
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                      <Link
                        href={`/admin/students/${s.id}`}
                        className="px-2.5 py-1 rounded bg-[#003366] text-white font-bold"
                      >
                        Chi tiết
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleLock(s)}
                        className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                          s.isLocked
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {s.isLocked ? 'Mở khóa' : 'Khóa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPassword(s)}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                      >
                        Đặt lại MK
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Create Student Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 bg-[#003366] text-white border-b-4 border-[#FFD700] flex items-center justify-between">
              <h2 className="font-bold text-sm">Thêm học viên mới</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-bold px-2 py-1 rounded bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                Hủy
              </button>
            </div>
            <form onSubmit={handleQuickCreate} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Họ và tên *"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email *"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (ít nhất 8 ký tự)"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[\s.\-()]/g, ''))}
                  placeholder="SĐT học viên (không dấu cách, VD: 0362863856)"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  className="border rounded-lg p-2"
                  placeholder="Họ tên phụ huynh"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                />
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="Email phụ huynh"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value.replace(/[\s.\-()]/g, ''))}
                  placeholder="SĐT phụ huynh (không dấu cách)"
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">-- Gán lớp (tuỳ chọn) --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">-- Gán khóa học (tuỳ chọn) --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <button className="w-full py-2.5 rounded-lg bg-[#003366] text-[#FFD700] font-black text-sm cursor-pointer">
                Tạo tài khoản học viên
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
