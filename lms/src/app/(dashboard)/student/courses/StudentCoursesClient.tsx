'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface CourseSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  isFree: boolean;
  sections: Array<{ id: string }>;
}

export function StudentCoursesClient() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [code, setCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [busy, setBusy] = useState(false),
    [loading, wait] = useState(true),
    [failed, fail] = useState(false);
  async function loadCourses() {
    wait(true);
    fail(false);
    try {
      const res = await fetch('/api/student/courses');
      if (res.status === 401) {
        location.assign('/login');
        return;
      }
      if (!res.ok) throw Error();
      {
        const data = await res.json();
        setCourses(data.courses || []);
      }
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !code.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/student/courses/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setCode('');
        setStatusMsg(`Đã kích hoạt thành công khóa học "${data.courseTitle}"!`);
        loadCourses();
      } else {
        setStatusMsg(data.error || 'Mã kích hoạt không hợp lệ.');
      }
    } catch {
      setStatusMsg('Không thể kích hoạt. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Khóa học của bạn</h1>
          <p className="text-sm text-slate-500">Chọn khóa để học tiếp hoặc nhập mã để mở khóa mới.</p>
        </div>

        <form onSubmit={handleRedeem} className="flex items-center gap-2 max-w-full">
          <input
            required
            aria-label="Mã kích hoạt"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Nhập mã kích hoạt (VD: SAT-...)"
            className="min-w-0 flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          />
          <button
            disabled={busy || !code.trim()}
            className="disabled:opacity-60 shrink-0 px-4 py-2 rounded-lg bg-[#003366] text-[#FFD700] font-bold text-sm cursor-pointer"
          >
            {busy ? 'Đang xử lý…' : 'Kích hoạt'}
          </button>
        </form>
      </div>

      {loading ? (
        <p role="status">Đang tải khóa học…</p>
      ) : failed ? (
        <button onClick={loadCourses} className="quiet">
          Tải lại khóa học
        </button>
      ) : (
        !courses.length && <p>Bạn chưa có khóa học. Hãy nhập mã hoặc liên hệ trợ giảng.</p>
      )}
      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {courses.map((c) => (
          <div
            key={c.id}
            className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
          >
            <div>
              <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003366]">
                {c.isFree ? 'Miễn phí' : 'Đã ghi danh'}
              </span>
              <h2 className="font-bold text-lg text-slate-900 mt-2">{c.title}</h2>
              <p className="text-xs text-slate-500 mt-1">{c.description}</p>
            </div>
            <Link
              href={`/student/courses/${c.slug}`}
              className="inline-flex justify-center w-full py-2.5 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm transition"
            >
              Vào học ngay →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
