'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Đăng nhập thất bại.');
        return;
      }
      if (data.user?.role === 'student') {
        router.push('/student');
      } else {
        router.push('/admin/classes');
      }
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#002244] via-[#003366] to-[#004488] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="bg-[#003366] px-6 py-6 text-white border-b-4 border-[#FFD700]">
          <p className="text-xs font-bold uppercase tracking-widest text-[#FFD700]">SAT Thủ Khoa Đức An</p>
          <h1 className="text-2xl font-black mt-1">Đăng nhập Hệ thống LMS</h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@satducan.vn"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#004488]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Mật khẩu</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#004488]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>

          {process.env.NEXT_PUBLIC_E2E === '1' && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-bold text-slate-500 uppercase mb-2">
                Điền nhanh tài khoản test (Seed):
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@satducan.vn');
                    setPassword('Admin@123');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('ta@satducan.vn');
                    setPassword('Ta@12345');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Trợ giảng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('student@satducan.vn');
                    setPassword('Student@123');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Học sinh
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
