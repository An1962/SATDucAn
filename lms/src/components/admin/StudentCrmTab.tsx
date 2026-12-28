'use client';

import { useEffect, useState } from 'react';

interface PaymentRow {
  id: string;
  periodLabel: string;
  amountVnd: number;
  status: string;
  paidAt: string | null;
  note: string;
  createdAt: string;
}

interface CareNoteRow {
  id: string;
  channel: string;
  content: string;
  createdByName: string;
  createdAt: string;
}

const CHANNEL_LABELS: Record<string, string> = {
  zalo: 'Zalo PH',
  phone: 'Gọi điện',
  email: 'Email',
  meeting: 'Gặp trực tiếp',
  other: 'Khác',
};

const STATUS_BADGE: Record<string, string> = {
  paid: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-amber-100 text-amber-800',
  pending: 'bg-slate-200 text-slate-700',
};

const STATUS_LABEL: Record<string, string> = {
  paid: 'Đã đóng',
  partial: 'Đóng 1 phần',
  pending: 'Chưa đóng',
};

export function StudentCrmTab({ studentId }: { studentId: string }) {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [notes, setNotes] = useState<CareNoteRow[]>([]);
  const [totalPaidVnd, setTotalPaidVnd] = useState(0);

  // New payment form
  const [periodLabel, setPeriodLabel] = useState('');
  const [amountVnd, setAmountVnd] = useState('');
  const [status, setStatus] = useState('paid');
  const [paymentNote, setPaymentNote] = useState('');

  // New care note form
  const [channel, setChannel] = useState('zalo');
  const [content, setContent] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const res = await fetch(`/api/admin/students/${studentId}/crm`);
    if (!res.ok) return;
    const data = await res.json();
    setPayments(data.payments || []);
    setNotes(data.notes || []);
    setTotalPaidVnd(data.totalPaidVnd || 0);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  async function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await fetch(`/api/admin/students/${studentId}/crm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'payment',
        periodLabel,
        amountVnd: Number(amountVnd.replace(/\D/g, '')) || 0,
        status,
        note: paymentNote,
      }),
    });
    if (res.ok) {
      setPeriodLabel('');
      setAmountVnd('');
      setPaymentNote('');
      setMsg('Đã ghi nhận đợt học phí.');
      await load();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg(d.error || 'Không lưu được đợt học phí.');
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await fetch(`/api/admin/students/${studentId}/crm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'note', channel, content }),
    });
    if (res.ok) {
      setContent('');
      setMsg('Đã lưu nhật ký trao đổi với phụ huynh.');
      await load();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg(d.error || 'Không lưu được ghi chú.');
    }
  }

  async function handleStatusChange(paymentId: string, nextStatus: string) {
    const res = await fetch(`/api/admin/students/${studentId}/crm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId, status: nextStatus }),
    });
    if (res.ok) await load();
  }

  async function handleDelete(kind: 'payment' | 'note', itemId: string) {
    const res = await fetch(
      `/api/admin/students/${studentId}/crm?kind=${kind}&itemId=${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    );
    if (res.ok) await load();
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-[#003366]">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tuition Payments */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-sm text-[#003366]">Quản lý Đợt đóng Học phí</h2>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
              Tổng đã đóng: {totalPaidVnd.toLocaleString('vi-VN')} ₫
            </span>
          </div>

          <form onSubmit={handleAddPayment} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                required
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="Tên đợt (VD: Đợt 1 — Core 1226)"
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              />
              <input
                value={amountVnd}
                onChange={(e) => setAmountVnd(e.target.value)}
                placeholder="Số tiền VNĐ (VD: 8000000)"
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="paid">Đã đóng đủ</option>
                <option value="partial">Đóng 1 phần</option>
                <option value="pending">Chưa đóng / Hẹn đóng</option>
              </select>
              <input
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Ghi chú (CK ngân hàng, mã GD...)"
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              />
            </div>
            <button className="px-4 py-2 rounded-lg bg-[#004488] text-white font-bold text-xs cursor-pointer">
              + Thêm đợt học phí
            </button>
          </form>

          <div className="space-y-2">
            {payments.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Chưa ghi nhận đợt học phí nào.</p>
            ) : (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">
                      {p.periodLabel} ·{' '}
                      <span className="text-[#004488]">{p.amountVnd.toLocaleString('vi-VN')} ₫</span>
                    </div>
                    {p.note && <div className="text-slate-500 mt-0.5">{p.note}</div>}
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {new Date(p.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={p.status}
                      onChange={(e) => handleStatusChange(p.id, e.target.value)}
                      className={`px-2 py-1 rounded font-bold text-[11px] border-0 cursor-pointer ${
                        STATUS_BADGE[p.status] || 'bg-slate-100'
                      }`}
                    >
                      <option value="paid">{STATUS_LABEL.paid}</option>
                      <option value="partial">{STATUS_LABEL.partial}</option>
                      <option value="pending">{STATUS_LABEL.pending}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDelete('payment', p.id)}
                      className="text-red-600 font-bold hover:underline cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Parent Care Notes */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
          <h2 className="font-bold text-sm text-[#003366]">Nhật ký Chăm sóc &amp; Trao đổi Phụ huynh</h2>

          <form onSubmit={handleAddNote} className="space-y-2.5">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
            >
              {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  Kênh: {label}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Ghi chú nội dung trao đổi với phụ huynh (VD: Mẹ báo con bận thi giữa kỳ tuần này, xin nộp BTVN muộn 1 ngày...)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
            />
            <button className="px-4 py-2 rounded-lg bg-[#004488] text-white font-bold text-xs cursor-pointer">
              + Lưu nhật ký trao đổi
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {notes.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Chưa có ghi chú trao đổi nào.</p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="p-3 rounded-lg bg-white border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-[#004488] font-bold text-[11px]">
                      {CHANNEL_LABELS[n.channel] || n.channel}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>
                        {n.createdByName} · {new Date(n.createdAt).toLocaleString('vi-VN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete('note', n.id)}
                        className="text-red-600 font-bold hover:underline cursor-pointer"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                  <p className="text-slate-700 whitespace-pre-line">{n.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
