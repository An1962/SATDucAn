'use client';

import { useEffect, useState } from 'react';

interface Metrics {
  classCount: number;
  studentCount: number;
  taCount: number;
  examCount: number;
  assignmentCount: number;
  submittedCount: number;
  avgPercent: number;
  avgScaled: number | null;
  attendanceRatePercent: number;
  unresolvedErrors: number;
}

export function AdminAnalyticsClient() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((r) => r.json())
      .then((d) => setMetrics(d.metrics || null));
  }, []);

  if (!metrics) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tải thống kê trung tâm...</div>;
  }

  const cards = [
    { label: 'Lớp học đang hoạt động', value: metrics.classCount },
    { label: 'Học sinh', value: metrics.studentCount },
    { label: 'Trợ giảng (TA)', value: metrics.taCount },
    { label: 'Đề thi trong ngân hàng', value: metrics.examCount },
    { label: 'Bài tập / Đề đã giao', value: metrics.assignmentCount },
    { label: 'Lượt bài đã nộp', value: metrics.submittedCount },
    { label: 'Điểm TB Webtest (%)', value: `${metrics.avgPercent}%` },
    { label: 'Điểm TB Adaptive', value: metrics.avgScaled != null ? `${metrics.avgScaled}/800` : '—' },
    { label: 'Tỷ lệ chuyên cần', value: `${metrics.attendanceRatePercent}%` },
    { label: 'Lỗi sai đang ôn (SM-2)', value: metrics.unresolvedErrors },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Thống kê Toàn Trung Tâm (Admin)</h1>
        <p className="text-sm text-slate-500">
          Tổng quan sĩ số, chất lượng làm bài, chuyên cần và kho lỗi sai trên toàn hệ thống.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold text-slate-500">{c.label}</div>
            <div className="text-2xl font-black text-[#003366] mt-1">{c.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
