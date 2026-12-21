'use client';

import { useEffect, useState } from 'react';

interface Instructor {
  account?: { email: string; role: string; isLocked: boolean };
  id: string;
  fullName: string;
  roleBadge: string;
  shortBio: string;
  isArchived: boolean;
}

export function AdminInstructorsClient() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [fullName, setFullName] = useState('');
  const [roleBadge, setRoleBadge] = useState('Giảng viên 1600 SAT');
  const [shortBio, setShortBio] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  async function loadData() {
    const res = await fetch('/api/admin/instructors');
    if (res.ok) {
      const data = await res.json();
      setInstructors(data.instructors || []);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/instructors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, roleBadge, shortBio }),
    });
    if (res.ok) {
      setFullName('');
      setShortBio('');
      setStatusMsg('Đã thêm hồ sơ giảng viên.');
      loadData();
    }
  }

  async function toggleArchive(inst: Instructor) {
    await fetch('/api/admin/instructors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: inst.id, isArchived: !inst.isArchived }),
    });
    loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Đội ngũ Giảng viên &amp; Tác giả 1600 SAT</h1>
        <p className="text-sm text-slate-500">Quản lý hồ sơ giảng viên hiển thị trên trang khóa học.</p>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="font-bold text-sm text-slate-800">Thêm hồ sơ giảng viên</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Họ và tên giảng viên"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={roleBadge}
            onChange={(e) => setRoleBadge(e.target.value)}
            placeholder="Danh hiệu (VD: 1600/1600 SAT)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={shortBio}
            onChange={(e) => setShortBio(e.target.value)}
            placeholder="Thành tích / Mô tả ngắn..."
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <button className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-sm cursor-pointer">
          Lưu hồ sơ
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {instructors.map((inst) => (
          <div
            key={inst.id}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex justify-between gap-4"
          >
            <div>
              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                {inst.roleBadge}
              </span>
              <h3 className="font-bold text-lg text-[#003366] mt-1">{inst.fullName}</h3>
              <p className="text-xs text-slate-600 mt-1">{inst.shortBio}</p>
              <details>
                <summary>
                  Phân quyền ·{' '}
                  {inst.account?.isLocked ? 'Đã khóa' : inst.account?.role || 'Chưa cấp tài khoản'}
                </summary>
                <form
                  className="panel bar"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const values = Object.fromEntries(new FormData(e.currentTarget));
                    if (!confirm('Xác nhận cấp / đổi quyền ' + values.role + ' cho ' + inst.fullName + '?'))
                      return;
                    const res = await fetch('/api/admin/instructors', {
                      method: 'PATCH',
                      body: JSON.stringify({ ...values, id: inst.id, action: 'access' }),
                    });
                    if (!res.ok) return alert((await res.json()).error);
                    loadData();
                  }}
                >
                  {inst.account ? (
                    <b>{inst.account.email}</b>
                  ) : (
                    <>
                      <input type="email" required name="email" placeholder="Email giảng viên" />
                      <input
                        type="password"
                        minLength={10}
                        required
                        name="password"
                        placeholder="Mật khẩu ban đầu"
                      />
                    </>
                  )}
                  <select
                    name="role"
                    defaultValue={inst.account?.isLocked ? 'locked' : inst.account?.role || 'ta'}
                  >
                    <option value="ta">Trợ giảng · lớp học, chấm và soạn đề</option>
                    <option value="admin">Admin · toàn quyền</option>
                    {inst.account && <option value="locked">Khóa quyền truy cập</option>}
                  </select>
                  <button className="action">Lưu quyền</button>
                </form>
              </details>
            </div>
            <button
              type="button"
              onClick={() => toggleArchive(inst)}
              className="self-start px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {inst.isArchived ? 'Khôi phục' : 'Archive'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
