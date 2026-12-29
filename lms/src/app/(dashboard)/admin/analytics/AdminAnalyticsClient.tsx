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
  tuitionStats?: {
    totalCollectedVnd: number;
    totalPendingVnd: number;
    paidPaymentCount: number;
    pendingPaymentCount: number;
    overdueCount: number;
    pendingPayments: Array<{
      id: string;
      studentId: string;
      studentName: string;
      studentEmail: string;
      studentPhone: string | null;
      className: string;
      periodLabel: string;
      amountVnd: number;
      status: string;
      dueAt: string | null;
      isOverdue: boolean;
      note: string;
    }>;
  };
  classComparisons?: Array<{
    id: string;
    name: string;
    courseLevel: string;
    studentCount: number;
    attemptCount: number;
    avgPercent: number;
    avgScaled: number | null;
    attendanceRatePercent: number;
    tuitionPaidStudents: number;
    tuitionPendingStudents: number;
  }>;
  recentStudents: Array<{
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    source: string;
    createdAt: string;
  }>;
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + ' đ';
}

export function AdminAnalyticsClient() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [tuitionFilter, setTuitionFilter] = useState<'all' | 'overdue'>('all');
  const [tuitionQuery, setTuitionQuery] = useState('');

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  if (!data?.courseStats) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tải thống kê trung tâm...</div>;
  }

  const { courseStats, studentStats, weeklyGrowth, performanceStats, recentStudents } = data;
  const tuitionStats = data.tuitionStats ?? {
    totalCollectedVnd: 0,
    totalPendingVnd: 0,
    paidPaymentCount: 0,
    pendingPaymentCount: 0,
    overdueCount: 0,
    pendingPayments: [],
  };
  const classComparisons = data.classComparisons ?? [];
  const freePct = courseStats.total > 0 ? Math.round((courseStats.free / courseStats.total) * 100) : 0;
  const maxGrowth = Math.max(1, ...weeklyGrowth.map((w) => w.count));

  const filteredPending = tuitionStats.pendingPayments.filter((p) => {
    if (tuitionFilter === 'overdue' && !p.isOverdue) return false;
    const q = tuitionQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.studentName.toLowerCase().includes(q) ||
      p.className.toLowerCase().includes(q) ||
      p.periodLabel.toLowerCase().includes(q) ||
      p.studentEmail.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Dashboard Tổng Quan, Học phí &amp; Tiến độ Lớp</h1>
        <p className="text-sm text-slate-500">
          Theo dõi doanh thu học phí, học viên đến hạn đóng phí, so sánh điểm TB giữa các lớp và tăng trưởng toàn trung tâm.
        </p>
      </div>

      {/* Học phí Toàn Trung Tâm */}
      <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-slate-900">Tổng hợp Học phí &amp; Công nợ</h2>
            <p className="text-xs text-slate-500">
              Dữ liệu đồng bộ trực tiếp từ Tab 5 (Học phí &amp; Chăm sóc PH) của từng học viên.
            </p>
          </div>
          <Link href="/admin/students" className="text-xs font-bold text-[#003366] hover:underline">
            Cập nhật học phí từng học viên →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs font-bold text-emerald-800">Học phí đã thu</div>
            <div className="text-2xl font-black text-emerald-700 mt-1">
              {formatVnd(tuitionStats.totalCollectedVnd)}
            </div>
            <div className="text-xs text-emerald-700/80 mt-0.5">
              {tuitionStats.paidPaymentCount} khoản đã hoàn tất
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-xs font-bold text-amber-800">Đang chờ đóng / Đóng dở</div>
            <div className="text-2xl font-black text-amber-700 mt-1">
              {formatVnd(tuitionStats.totalPendingVnd)}
            </div>
            <div className="text-xs text-amber-800/80 mt-0.5">
              {tuitionStats.pendingPaymentCount} khoản cần theo dõi
            </div>
          </div>

          <div className="p-4 rounded-xl bg-red-50 border border-red-200">
            <div className="text-xs font-bold text-red-700">Quá hạn đóng phí</div>
            <div className="text-2xl font-black text-red-700 mt-1">
              {tuitionStats.overdueCount} khoản
            </div>
            <div className="text-xs text-red-700/80 mt-0.5">
              Cần nhắc phụ huynh qua Zalo / Email
            </div>
          </div>
        </div>

        {tuitionStats.pendingPayments.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTuitionFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tuitionFilter === 'all'
                      ? 'bg-[#003366] text-[#FFD700]'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Tất cả chờ đóng ({tuitionStats.pendingPayments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTuitionFilter('overdue')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tuitionFilter === 'overdue'
                      ? 'bg-red-600 text-white'
                      : 'bg-red-50 text-red-700 hover:bg-red-100'
                  }`}
                >
                  Quá hạn ({tuitionStats.overdueCount})
                </button>
              </div>
              <input
                type="text"
                value={tuitionQuery}
                onChange={(e) => setTuitionQuery(e.target.value)}
                placeholder="Tìm tên học viên, lớp, kỳ phí..."
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs w-64"
              />
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Học viên</th>
                    <th className="p-2.5">Lớp</th>
                    <th className="p-2.5">Kỳ học phí</th>
                    <th className="p-2.5 text-right">Số tiền</th>
                    <th className="p-2.5 text-center">Hạn đóng</th>
                    <th className="p-2.5 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPending.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-400">
                        Không có khoản học phí nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredPending.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                        <td className="p-2.5">
                          <Link
                            href={`/admin/students/${p.studentId}`}
                            className="font-bold text-[#003366] hover:underline"
                          >
                            {p.studentName}
                          </Link>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {p.studentPhone || p.studentEmail}
                          </div>
                        </td>
                        <td className="p-2.5 text-slate-700">{p.className}</td>
                        <td className="p-2.5 font-semibold text-slate-800">{p.periodLabel}</td>
                        <td className="p-2.5 text-right font-black text-slate-900">
                          {formatVnd(p.amountVnd)}
                        </td>
                        <td className="p-2.5 text-center font-mono">
                          {p.dueAt ? new Date(p.dueAt).toLocaleDateString('vi-VN') : '—'}
                        </td>
                        <td className="p-2.5 text-center">
                          {p.isOverdue ? (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold">
                              Quá hạn
                            </span>
                          ) : p.status === 'partial' ? (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              Đóng một phần
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                              Chờ đóng
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* So sánh Điểm TB & Chuyên cần giữa các Lớp */}
      <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-slate-900">So sánh Tiến độ Điểm số &amp; Chuyên cần giữa các Lớp</h2>
            <p className="text-xs text-slate-500">
              Đối chiếu sĩ số, độ chính xác Webtest, điểm Adaptive TB và tỷ lệ chuyên cần của từng lớp đang mở.
            </p>
          </div>
          <Link href="/admin/classes" className="text-xs font-bold text-[#003366] hover:underline">
            Quản lý lớp học →
          </Link>
        </div>

        {classComparisons.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Chưa có lớp học nào đang hoạt động.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Lớp học</th>
                  <th className="p-2.5 text-center">Sĩ số</th>
                  <th className="p-2.5 text-center">Bài nộp</th>
                  <th className="p-2.5">Độ chính xác TB</th>
                  <th className="p-2.5 text-center">Điểm Adaptive TB</th>
                  <th className="p-2.5 text-center">Chuyên cần</th>
                  <th className="p-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {classComparisons.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="p-2.5">
                      <div className="font-bold text-[#003366]">{c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.courseLevel}</div>
                    </td>
                    <td className="p-2.5 text-center font-bold">{c.studentCount}</td>
                    <td className="p-2.5 text-center font-mono">{c.attemptCount}</td>
                    <td className="p-2.5 min-w-[160px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.avgPercent >= 80
                                ? 'bg-emerald-500'
                                : c.avgPercent >= 60
                                  ? 'bg-[#004488]'
                                  : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.max(4, c.avgPercent)}%` }}
                          />
                        </div>
                        <span className="font-black text-slate-800 w-9 text-right">{c.avgPercent}%</span>
                      </div>
                    </td>
                    <td className="p-2.5 text-center font-black text-amber-700">
                      {c.avgScaled != null ? c.avgScaled : '—'}
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          c.attendanceRatePercent >= 85
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.attendanceRatePercent >= 70
                              ? 'bg-blue-100 text-[#003366]'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.attendanceRatePercent}%
                      </span>
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/ta/gradebook/${c.id}`}
                        className="text-[#003366] font-bold hover:underline"
                      >
                        Bảng điểm
                      </Link>
                      <Link
                        href={`/admin/review-slides?classId=${c.id}`}
                        className="text-amber-700 font-bold hover:underline"
                      >
                        Chữa bài
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
