'use client';

import { useEffect, useState } from 'react';

interface LeadUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  parentPhone: string | null;
  parentEmail: string | null;
  targetScore: number | null;
  createdAt: string;
  attempts: Array<{
    status: string;
    rawCorrect: number;
    rawTotal: number;
    totalScore: number | null;
    assignment: { title: string };
  }>;
}

export function AdminLeadsClient() {
  const [leads, setLeads] = useState<LeadUser[]>([]);
  const [maxDevices, setMaxDevices] = useState(2);
  const [enforceDeviceLimit, setEnforceDeviceLimit] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadData() {
    const res = await fetch('/api/admin/leads');
    if (res.ok) {
      const data = await res.json();
      setLeads(data.leads || []);
      if (data.securitySettings) {
        setMaxDevices(data.securitySettings.maxDevices ?? 2);
        setEnforceDeviceLimit(Boolean(data.securitySettings.enforceDeviceLimit));
      }
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSaveSecurity(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_security',
        maxDevices,
        enforceDeviceLimit,
      }),
    });
    if (res.ok) {
      setStatusMsg('Đã cập nhật cấu hình giới hạn thiết bị đăng nhập.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Khách Tự Đăng Ký (Leads) &amp; Bảo Mật Thiết Bị</h1>
          <p className="text-sm text-slate-500">
            Theo dõi học viên tự đăng ký làm bài đầu vào từ <code>/diagnostic</code> và cấu hình chống chia sẻ tài khoản.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Security Config */}
      <form onSubmit={handleSaveSecurity} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={enforceDeviceLimit}
            onChange={(e) => setEnforceDeviceLimit(e.target.checked)}
            className="accent-[#003366]"
          />
          Bật giới hạn thiết bị đăng nhập đồng thời
        </label>

        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-600 font-semibold">Số thiết bị tối đa:</span>
          <input
            type="number"
            min={1}
            max={10}
            value={maxDevices}
            onChange={(e) => setMaxDevices(Number(e.target.value))}
            className="w-16 px-2 py-1 border border-slate-300 rounded text-center font-bold"
          />
        </div>

        <button className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-xs cursor-pointer">
          Lưu cấu hình bảo mật
        </button>
      </form>

      {/* Leads Table */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <h2 className="font-bold text-slate-800 mb-3">Danh sách Leads ({leads.length})</h2>
        {leads.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có học viên nào tự đăng ký qua /diagnostic.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Học viên</th>
                <th className="py-2 pr-3">Liên hệ</th>
                <th className="py-2 pr-3">Phụ huynh</th>
                <th className="py-2 pr-3">Mục tiêu</th>
                <th className="py-2">Kết quả Diagnostic</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => {
                const att = l.attempts[0];
                return (
                  <tr key={l.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{l.fullName}</td>
                    <td className="py-2.5 pr-3">
                      {l.email}
                      <div className="text-slate-400">{l.phone || '—'}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {l.parentPhone || '—'}
                      <div className="text-slate-400">{l.parentEmail || ''}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-[#003366]">{l.targetScore || '—'}</td>
                    <td className="py-2.5">
                      {att ? (
                        att.status === 'submitted' ? (
                          <span className="font-bold text-emerald-700">
                            {att.rawCorrect}/{att.rawTotal} đúng
                          </span>
                        ) : (
                          <span className="text-amber-600 font-semibold">Đang làm bài</span>
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
