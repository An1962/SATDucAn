'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface AnalyticsPayload {
  courseStats: {
    total: number;
    published: number;
    free: number;
    paid: number;
    examCount: number;
  };
  studentStats: {
    total: number;
    selfRegistered: number;
    adminCreated: number;
    activeWithAttempts: number;
    locked: number;
  };
  weeklyGrowth: Array<{ label: string; count: number }>;
  performanceStats: {
    avgPercent: number;
    avgScaled: number | null;
    attendanceRatePercent: number;
    unresolvedErrors: number;
    submittedCount: number;
  };
  recentStudents: Array<{
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    source: string;
    createdAt: string;
  }>;
}

export function AdminAnalyticsClient() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  if (!data?.courseStats) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tải thống kê trung tâm...</div>;
  }

  const { courseStats, studentStats, weeklyGrowth, performanceStats, recentStudents } = data;
  const freePct = courseStats.total > 0 ? Math.round((courseStats.free / courseStats.total) * 100) : 0;
  const maxGrowth = Math.max(1, ...weeklyGrowth.map((w) => w.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Dashboard Tổng Quan Trung Tâm</h1>
        <p className="text-sm text-slate-500">
          Theo dõi khóa học, tăng trưởng học viên, chất lượng làm bài và danh sách học viên/leads mới.
        </p>
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Khóa học & Đề thi */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Khóa học Online &amp; Đề thi</h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-50 text-[#003366]">
              {courseStats.examCount} đề thi v5
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">Tổng khóa</div>
              <div className="text-xl font-black text-[#003366]">{courseStats.total}</div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700 font-semibold">Xuất bản</div>
              <div className="text-xl font-black text-emerald-800">{courseStats.published}</div>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-[11px] text-blue-700 font-semibold">Miễn phí</div>
              <div className="text-xl font-black text-blue-900">{courseStats.free}</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[11px] text-amber-800 font-semibold">Có phí</div>
              <div className="text-xl font-black text-amber-900">{courseStats.paid}</div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
              <span>Tỷ lệ Khóa Miễn phí ({freePct}%) vs Có phí ({100 - freePct}%)</span>
            </div>
            <div className="w-full h-3 rounded-full bg-amber-200 overflow-hidden flex">
              <div className="h-full bg-[#003366]" style={{ width: `${freePct}%` }} />
            </div>
          </div>
        </div>

        {/* Học viên & Tăng trưởng tuần */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Học viên &amp; Tăng trưởng 7 ngày</h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-red-50 text-red-700">
              {studentStats.locked} đang khóa
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-semibold">Tổng HV</div>
              <div className="text-xl font-black text-[#003366]">{studentStats.total}</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[11px] text-amber-800 font-semibold">Tự đăng ký</div>
              <div className="text-xl font-black text-amber-900">{studentStats.selfRegistered}</div>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-[11px] text-blue-700 font-semibold">Admin tạo</div>
              <div className="text-xl font-black text-blue-900">{studentStats.adminCreated}</div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700 font-semibold">Tương tác</div>
              <div className="text-xl font-black text-emerald-800">{studentStats.activeWithAttempts}</div>
            </div>
          </div>

          {/* 7-day bar chart */}
          <div className="flex items-end gap-2 h-20 pt-2">
            {weeklyGrowth.map((w) => (
              <div key={w.label} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full bg-slate-100 rounded-t flex items-end justify-center h-14 overflow-hidden">
                  <div
                    className="w-full bg-[#003366] rounded-t transition-all"
                    style={{ height: `${Math.max(8, Math.round((w.count / maxGrowth) * 100))}%` }}
                    title={`${w.label}: ${w.count} học viên`}
                  />
                </div>
                <span className="text-[10px] text-slate-500 font-mono">{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Chuyên cần & Điểm số */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Điểm TB Webtest (%)</div>
          <div className="text-2xl font-black text-[#003366] mt-1">{performanceStats.avgPercent}%</div>
          <div className="text-xs text-slate-400 mt-0.5">{performanceStats.submittedCount} bài đã nộp</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Điểm TB Adaptive</div>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {performanceStats.avgScaled != null ? `${performanceStats.avgScaled}/800` : '—'}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            {performanceStats.unresolvedErrors} câu lỗi sai đang ôn (SM-2)
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-bold text-slate-500">Tỷ lệ chuyên cần</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {performanceStats.attendanceRatePercent}%
          </div>
          <div className="text-xs text-slate-400 mt-0.5">Tổng hợp toàn bộ buổi điểm danh</div>
        </div>
      </div>

      {/* Học viên mới & Leads gần đây */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-slate-900">Học viên mới &amp; Leads gần đây</h2>
          <Link href="/admin/students" className="text-xs font-bold text-[#003366] hover:underline">
            Xem tất cả học viên →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="p-2.5">Học viên</th>
                <th className="p-2.5">Email</th>
                <th className="p-2.5">Điện thoại</th>
                <th className="p-2.5">Nguồn</th>
                <th className="p-2.5">Thời gian khởi tạo</th>
              </tr>
            </thead>
            <tbody>
              {recentStudents.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-[#003366]">
                    <Link href={`/admin/students/${s.id}`} className="hover:underline">
                      {s.fullName}
                    </Link>
                  </td>
                  <td className="p-2.5 font-mono text-slate-700">{s.email}</td>
                  <td className="p-2.5">{s.phone || '—'}</td>
                  <td className="p-2.5">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px]">
                      {s.source}
                    </span>
                  </td>
                  <td className="p-2.5 text-slate-500">
                    {new Date(s.createdAt).toLocaleString('vi-VN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
