'use client';

import { useState } from 'react';
import Link from 'next/link';

type LoginProps = {
  title: string;
  description: string;
  placeholder: string;
  endpoint: string;
  destination: string;
};

export function LoginForm({ title, description, placeholder, endpoint, destination }: LoginProps) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        window.location.replace(destination);
        return;
      }
      setError(data.error || 'Đăng nhập thất bại. Vui lòng thử lại.');
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại.');
    }
    setLoading(false);
  }

  return (
    <main className="min-h-dvh grid place-items-center bg-gradient-to-br from-[#002244] via-[#003366] to-[#06518d] p-4">
      <section className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b-4 border-[#FFD700] bg-[#002f5d] px-6 py-7 sm:px-8">
          <p className="text-sm font-bold uppercase tracking-widest text-[#FFD700]">SAT Thủ Khoa Đức An</p>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-blue-100">{description}</p>
        </div>
        <form method="post" onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
          <div>
            <label htmlFor="email" className="mb-2 block font-semibold text-slate-800">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              required
              placeholder={placeholder}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-base"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block font-semibold text-slate-800">Mật khẩu</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 py-3 pl-3.5 pr-20 text-base"
              />
              <button
                type="button"
                aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute inset-y-0 right-0 rounded-lg px-4 text-sm font-bold text-[#004488]"
                onClick={() => setVisible(!visible)}
              >
                {visible ? 'Ẩn' : 'Hiện'}
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#003366] py-3 font-bold text-white transition hover:bg-[#004488]"
          >
            {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
          <Link href="/" className="block text-center text-sm font-medium text-[#004488] hover:underline">
            Về trang chủ
          </Link>
        </form>
      </section>
    </main>
  );
}
