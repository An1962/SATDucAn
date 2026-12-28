'use client';

import { scoreText } from '@/lib/sat/marks';
import { SkillMasteryChart } from '@/components/SkillMasteryChart';
import type { SkillMasterySummary } from '@/lib/sat/skill-mastery';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

interface ReportPayload {
  id: string;
  periodLabel: string;
  taComment: string;
  createdAt: string;
  student: { fullName: string };
  class: { name: string; courseLevel: string; scheduleText: string | null };
  skillMastery?: SkillMasterySummary;
  summary: {
    attendance: {
      totalSessions: number;
      presentCount: number;
      lateCount: number;
      absentExcusedCount: number;
      absentUnexcusedCount: number;
      attendanceRatePercent: number;
    };
    homework: {
      assignedCount: number;
      completedCount: number;
      completionRatePercent: number;
    };
    testResults: Array<{
      title: string;
      status?: string;
      taFeedback?: string;
      taskType: string;
      rawCorrect: number;
      rawTotal: number;
      totalScore: number | null;
      manualScore: number | null;
    }>;
    weakSkills: Array<{ skill: string; count: number }>;
    unresolvedErrorCount: number;
  };
}

export default function PublicParentReportPage() {
  const params = useParams<{ token: string }>();
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/reports/share/${params.token}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Không thể tải báo cáo.');
        setReport(data.report);
      })
      .catch((err) => setError(err.message));
  }, [params.token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white p-6 rounded-2xl border border-red-200 max-w-md w-full text-center">
          <p className="font-bold text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600 font-semibold">
        Đang tải báo cáo học tập...
      </div>
    );
  }

  const { summary } = report;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:py-0">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-lg overflow-hidden border border-slate-200 print:shadow-none print:border-0">
        {/* Header */}
        <div className="bg-[#003366] text-white p-6 border-b-4 border-[#FFD700] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#FFD700]">
              SAT Thủ Khoa Đức An — Báo Cáo Phụ Huynh
            </p>
            <h1 className="text-2xl font-black mt-1">{report.student.fullName}</h1>
            <p className="text-sm text-blue-100 mt-0.5">
              Lớp: {report.class.name} · Kỳ: {report.periodLabel}
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-[#FFD700] text-[#003366] font-black text-xs hover:bg-amber-300 print:hidden cursor-pointer"
          >
            In / Lưu PDF
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs font-bold uppercase text-emerald-700">Chuyên cần</div>
              <div className="text-3xl font-black text-emerald-800 mt-1">
                {summary.attendance?.totalSessions ? summary.attendance.attendanceRatePercent + '%' : '—'}
              </div>
              <div className="text-xs text-emerald-700 mt-1">
                {(summary.attendance?.presentCount ?? 0) + (summary.attendance?.lateCount ?? 0)} tham dự /{' '}
                {summary.attendance?.totalSessions ?? 0} buổi
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <div className="text-xs font-bold uppercase text-[#003366]">Hoàn thành BTVN</div>
              <div className="text-3xl font-black text-[#003366] mt-1">
                {summary.homework?.assignedCount ? summary.homework.completionRatePercent + '%' : '—'}
              </div>
              <div className="text-xs text-blue-800 mt-1">
                {summary.homework?.completedCount ?? 0} / {summary.homework?.assignedCount ?? 0} bài đã nộp
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-xs font-bold uppercase text-amber-800">Lỗi sai cần ôn</div>
              <div className="text-3xl font-black text-amber-900 mt-1">
                {summary.unresolvedErrorCount ?? 0}
              </div>
              <div className="text-xs text-amber-800 mt-1">Câu đang lưu trong Kho lỗi sai</div>
            </div>
          </div>

          {/* Test results */}
          <div>
            <h2 className="font-bold text-slate-900 mb-2">Kết quả bài tập & Thi thử</h2>
            {summary.testResults?.length ? (
              <div className="space-y-2">
                {summary.testResults.map((t, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-sm"
                  >
                    <span className="font-semibold text-slate-800">
                      {t.title}
                      {t.taFeedback && <small className="block text-slate-600">{t.taFeedback}</small>}
                    </span>
                    <span className="font-bold text-[#003366]">{scoreText(t)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Chưa có bài kiểm tra nào trong kỳ.</p>
            )}
          </div>

          {/* College Board Skill Mastery Breakdown */}
          {report.skillMastery && report.skillMastery.totalAnswered > 0 && (
            <SkillMasteryChart summary={report.skillMastery} compact />
          )}

          {/* Weak Skills */}
          {summary.weakSkills?.length > 0 && (
            <div>
              <h2 className="font-bold text-slate-900 mb-2">Chuyên đề cần củng cố</h2>
              <div className="flex flex-wrap gap-2">
                {summary.weakSkills.map((w) => (
                  <span
                    key={w.skill}
                    className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-bold"
                  >
                    {w.skill} ({w.count} câu sai)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* TA Comment */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs font-bold uppercase text-slate-500 mb-1">
              Nhận xét của Trợ giảng / Giáo viên
            </div>
            <p className="text-sm text-slate-800 whitespace-pre-line">
              {report.taComment || 'Chưa có nhận xét.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
