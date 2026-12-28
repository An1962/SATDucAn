'use client';

import { useEffect, useState } from 'react';

const sources: Record<string, string> = {
  landing_vi: 'Landing VI',
  landing_en: 'Landing EN 1-on-1',
  diagnostic: 'Diagnostic',
};
type Row = {
  id: string;
  fullName: string;
  contact: string;
  schoolOrScore: string;
  targetDateOrScore: string;
  timeZone: string;
  source: string;
  createdAt: string;
  status: string;
  note: string;
};
interface LeadUser {
  leadStatus: string;
  leadNote: string;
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
  const [inquiries, setInquiries] = useState<Row[]>([]),
    [filter, setFilter] = useState('');
  const visible = [
    ...inquiries,
    ...leads.map((l) => {
      const a = l.attempts[0];
      return {
        id: l.id,
        fullName: l.fullName,
        contact: [l.email, l.phone].filter(Boolean).join(' · '),
        source: 'diagnostic',
        status: l.leadStatus,
        note: l.leadNote || '',
        createdAt: l.createdAt,
        schoolOrScore: a
          ? a.assignment.title +
            ' · ' +
            (a.status === 'in_progress' ? 'Đang làm' : a.rawCorrect + '/' + a.rawTotal + ' đúng')
          : 'Chưa thi',
        targetDateOrScore: String(l.targetScore || ''),
        timeZone: [l.parentPhone, l.parentEmail].filter(Boolean).join(' · '),
      };
    }),
  ]
    .filter((l) => !filter || l.source === filter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [maxDevices, setMaxDevices] = useState(2);
  const [enforceDeviceLimit, setEnforceDeviceLimit] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadData() {
    const res = await fetch('/api/admin/leads');
    if (res.ok) {
      const data = await res.json();
      setLeads(data.leads || []);
      setInquiries(data.inquiries || []);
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
          <h1 className="text-2xl font-black text-slate-900">
            Khách Tự Đăng Ký (Leads) &amp; Bảo Mật Thiết Bị
          </h1>
          <p className="text-sm text-slate-500">
            Theo dõi học viên tự đăng ký làm bài đầu vào từ <code>/diagnostic</code> và cấu hình chống chia sẻ
            tài khoản.
          </p>
        </div>
        {statusMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Security Config */}
      <form
        onSubmit={handleSaveSecurity}
        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4"
      >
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

      <section className="panel space-y-4">
        <div className="bar">
          <h2 className="font-bold">Đăng ký tư vấn và thi đầu vào</h2>
          <select aria-label="Nguồn đăng ký" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả nguồn</option>
            {Object.entries(sources).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {!visible.length && <p>Chưa có đăng ký.</p>}
        {visible.map((l) => (
          <form
            key={l.source + l.id}
            className="border-t py-3 grid gap-3 md:grid-cols-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const values = Object.fromEntries(new FormData(f));
              const out = f.querySelector('output')!;
              out.textContent = 'Đang lưu…';
              try {
                const r = await fetch('/api/admin/leads', {
                  method: 'PATCH',
                  body: JSON.stringify({ action: 'follow', id: l.id, source: l.source, ...values }),
                });
                out.textContent = r.ok ? 'Đã lưu' : 'Không lưu được';
              } catch {
                out.textContent = 'Kiểm tra lại kết nối';
              }
            }}
          >
            <div className="break-words">
              <strong>{l.fullName}</strong>
              <p>{l.contact}</p>
              <small>
                {sources[l.source]} · {new Date(l.createdAt).toLocaleString('vi-VN')}
              </small>
            </div>
            <div>
              {l.schoolOrScore}
              <p>{l.targetDateOrScore && 'Mục tiêu · ' + l.targetDateOrScore}</p>
              <p>{l.timeZone}</p>
            </div>
            <div className="space-y-2">
              <select aria-label={'Trạng thái ' + l.fullName} name="status" defaultValue={l.status}>
                <option value="new">Mới</option>
                <option value="contacted">Đã liên hệ</option>
                <option value="enrolled">Đã nhập học</option>
              </select>
              <textarea
                className="w-full"
                name="note"
                placeholder="Ghi chú tư vấn"
                defaultValue={l.note}
                maxLength={1500}
              />
              <button className="action">Lưu</button> <output />
            </div>
          </form>
        ))}
      </section>
    </div>
  );
}
