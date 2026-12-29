'use client';

import { useEffect, useState } from 'react';

interface ClassLite {
  id: string;
  name: string;
  courseLevel: string;
}

interface StaffItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'admin' | 'ta';
  isLocked: boolean;
  createdAt: string;
  activeSessions: number;
  assignedClasses: ClassLite[];
}

export function AdminStaffClient() {
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [allClasses, setAllClasses] = useState<ClassLite[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState('');
  const [msg, setMsg] = useState('');
  const [createdCreds, setCreatedCreds] = useState<{ email: string; tempPassword: string } | null>(null);

  // Create form
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'ta' | 'admin'>('ta');
  const [password, setPassword] = useState('');
  const [selectedCreateClassIds, setSelectedCreateClassIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Inline class assignment editor per TA
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editingClassIds, setEditingClassIds] = useState<string[]>([]);

  async function load() {
    const res = await fetch('/api/admin/staff');
    if (!res.ok) return;
    const data = await res.json();
    setStaff(data.staff || []);
    setAllClasses(data.allClasses || []);
    setCurrentAdminId(data.currentAdminId || '');
  }

  useEffect(() => {
    void load();
  }, []);

  function toggleId(list: string[], id: string) {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setCreatedCreds(null);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          role,
          password,
          classIds: role === 'ta' ? selectedCreateClassIds : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Không tạo được tài khoản.');
        return;
      }
      setCreatedCreds({ email: data.staff.email, tempPassword: data.tempPassword });
      setMsg(`Đã tạo tài khoản ${role === 'ta' ? 'Trợ giảng' : 'Admin'} thành công!`);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setSelectedCreateClassIds([]);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function patchStaff(payload: Record<string, unknown>, okMsg: string) {
    setMsg('');
    const res = await fetch('/api/admin/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(data.error || 'Thao tác thất bại.');
      return false;
    }
    setMsg(okMsg);
    await load();
    return true;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#003366]">Quản Lý Nhân Sự &amp; Phân Quyền Trợ Giảng</h1>
        <p className="text-sm text-slate-500 mt-1">
          Tạo/khóa tài khoản Trợ giảng (TA) và phân công lớp phụ trách. Trợ giảng chỉ được xem, điểm danh, chấm điểm và gửi báo cáo đúng các lớp đã được gán.
        </p>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-sm font-semibold text-[#003366]">
          {msg}
        </div>
      )}

      {createdCreds && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-300 text-sm text-emerald-900">
          <strong>Thông tin đăng nhập nhân sự mới (lưu lại để gửi):</strong> Email:{' '}
          <code className="font-bold">{createdCreds.email}</code> · Mật khẩu tạm:{' '}
          <code className="font-bold">{createdCreds.tempPassword}</code>
        </div>
      )}

      {/* Create Staff Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <h2 className="font-extrabold text-[#003366]">+ Thêm tài khoản Trợ giảng / Admin mới</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
            placeholder="Email đăng nhập *"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[\s.\-()]/g, ''))}
            placeholder="SĐT (không dấu cách)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value === 'admin' ? 'admin' : 'ta')}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="ta">Trợ giảng (TA — theo lớp)</option>
            <option value="admin">Quản trị viên (Admin — toàn quyền)</option>
          </select>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu (bỏ trống tự sinh)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        {role === 'ta' && allClasses.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
            <div className="text-xs font-bold text-[#003366]">
              Chọn lớp Trợ giảng này phụ trách ({selectedCreateClassIds.length} lớp):
            </div>
            <div className="flex flex-wrap gap-2">
              {allClasses.map((c) => {
                const active = selectedCreateClassIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCreateClassIds((prev) => toggleId(prev, c.id))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                      active
                        ? 'bg-[#004488] text-white border-[#004488]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#004488]'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-[#004488] hover:bg-[#003366] text-white font-bold text-sm cursor-pointer"
        >
          {saving ? 'Đang tạo...' : 'Tạo tài khoản nhân sự'}
        </button>
      </form>

      {/* Staff List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h2 className="font-extrabold text-[#003366] text-sm">
            Danh sách Nhân sự ({staff.length})
          </h2>
          <span className="text-xs text-slate-500">
            Admin có toàn quyền · TA chỉ thao tác trên các lớp được gán
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {staff.map((s) => {
            const isSelf = s.id === currentAdminId;
            const isEditing = editingStaffId === s.id;
            return (
              <div key={s.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-base text-slate-900">{s.fullName}</strong>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${
                          s.role === 'admin'
                            ? 'bg-[#003366] text-[#FFD700]'
                            : 'bg-blue-100 text-[#004488]'
                        }`}
                      >
                        {s.role === 'admin' ? 'Admin' : 'Trợ giảng'}
                      </span>
                      {s.isLocked ? (
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[11px] font-bold">
                          Đã khóa
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                          Hoạt động
                        </span>
                      )}
                      {isSelf && (
                        <span className="text-[11px] font-bold text-slate-400">(Tài khoản của bạn)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-mono">
                      {s.email}
                      {s.phone ? ` · ${s.phone}` : ''} · {s.activeSessions} phiên đang mở
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {s.role === 'ta' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingStaffId(null);
                          } else {
                            setEditingStaffId(s.id);
                            setEditingClassIds(s.assignedClasses.map((c) => c.id));
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[#004488] text-xs font-bold hover:bg-blue-100 cursor-pointer"
                      >
                        {isEditing ? 'Đóng phân công' : 'Phân công lớp'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        const pwd = prompt(`Nhập mật khẩu mới (≥6 ký tự) cho ${s.fullName}:`);
                        if (!pwd || pwd.trim().length < 6) return;
                        await patchStaff(
                          { staffId: s.id, action: 'reset_password', newPassword: pwd.trim() },
                          `Đã đặt lại mật khẩu cho ${s.fullName}.`,
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Đặt lại mật khẩu
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() =>
                          patchStaff(
                            { staffId: s.id, action: 'toggle_lock', isLocked: !s.isLocked },
                            !s.isLocked
                              ? `Đã khóa tài khoản ${s.fullName} & thu hồi phiên đăng nhập.`
                              : `Đã mở khóa tài khoản ${s.fullName}.`,
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          s.isLocked
                            ? 'bg-emerald-600 text-white'
                            : 'bg-red-50 border border-red-200 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        {s.isLocked ? 'Mở khóa' : 'Khóa tài khoản'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Assigned classes chips */}
                {s.role === 'ta' && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-slate-500">Lớp phụ trách:</span>
                    {s.assignedClasses.length === 0 ? (
                      <span className="text-amber-700 font-semibold">
                        Chưa gán lớp nào (TA sẽ không thấy lớp nào cho tới khi được phân công)
                      </span>
                    ) : (
                      s.assignedClasses.map((c) => (
                        <span
                          key={c.id}
                          className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#003366] font-bold"
                        >
                          {c.name}
                        </span>
                      ))
                    )}
                  </div>
                )}

                {/* Inline class assignment editor */}
                {isEditing && (
                  <div className="rounded-xl bg-blue-50/60 border border-blue-200 p-4 space-y-3">
                    <div className="text-xs font-extrabold text-[#003366]">
                      Tick chọn các lớp giao cho Trợ giảng {s.fullName}:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {allClasses.map((c) => {
                        const checked = editingClassIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setEditingClassIds((prev) => toggleId(prev, c.id))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                              checked
                                ? 'bg-[#004488] text-white border-[#004488]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await patchStaff(
                            { staffId: s.id, action: 'assign_classes', classIds: editingClassIds },
                            `Đã lưu phân công ${editingClassIds.length} lớp cho ${s.fullName}.`,
                          );
                          if (ok) setEditingStaffId(null);
                        }}
                        className="px-4 py-2 rounded-lg bg-[#004488] text-white text-xs font-black cursor-pointer"
                      >
                        Lưu phân công lớp
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStaffId(null)}
                        className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
