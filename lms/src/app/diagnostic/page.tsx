'use client';

import { useState } from 'react';
import { ExamRunnerFrame, type RunnerPayload } from '@/components/exam/ExamRunnerFrame';

export default function DiagnosticFunnelPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [targetScore, setTargetScore] = useState('1500');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [runnerData, setRunnerData] = useState<{
    payload: RunnerPayload;
    watermarkText: string;
  } | null>(null);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          parentPhone,
          parentEmail,
          targetScore: Number(targetScore),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể bắt đầu bài test.');
        return;
      }
      setRunnerData({
        payload: data.runnerPayload,
        watermarkText: data.watermarkText,
      });
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  if (runnerData) {
    return <ExamRunnerFrame payload={runnerData.payload} watermarkText={runnerData.watermarkText} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0F5286] via-[#003366] to-[#002244] flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-[#0F5286] text-white p-6 border-b-4 border-[#FFD700]">
          <p className="text-xs font-bold uppercase tracking-widest text-[#FFD700]">
            SAT Thủ Khoa Đức An · Zero-Day Diagnostic
          </p>
          <h1 className="text-2xl font-black mt-1">Kiểm Tra Năng Lực Đầu Vào Digital SAT</h1>
          <p className="text-xs text-blue-100 mt-1">
            Làm bài miễn phí trên giao diện chuẩn Bluebook &amp; nhận lộ trình xếp lớp cá nhân hóa.
          </p>
        </div>

        <form onSubmit={handleStart} className="p-6 space-y-3.5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Họ và tên học viên *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Minh Anh"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email học viên *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hocvien@gmail.com"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">SĐT học viên</label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="090xxxxxxx"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">SĐT Phụ huynh</label>
              <input
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="091xxxxxxx"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Phụ huynh</label>
              <input
                type="email"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="phuhuynh@gmail.com"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Mục tiêu điểm SAT</label>
            <select
              value={targetScore}
              onChange={(e) => setTargetScore(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="1300">1300+ (Foundation)</option>
              <option value="1400">1400+ (Intermediate)</option>
              <option value="1500">1500+ (Advanced)</option>
              <option value="1550">1550+ (Mastery)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#0F5286] hover:bg-[#004488] text-[#FFD700] font-black text-sm shadow-lg transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Đang khởi tạo bài thi...' : 'Bắt đầu làm bài Test Đầu Vào →'}
          </button>
        </form>
      </div>
    </div>
  );
}
