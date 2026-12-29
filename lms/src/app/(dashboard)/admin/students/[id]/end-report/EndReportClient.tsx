'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SkillMasteryChart } from '@/components/SkillMasteryChart';
import type { SkillMasterySummary } from '@/lib/sat/skill-mastery';
import type { ScoreGrowthSummary } from '@/lib/sat/growth';

interface EndReportData {
  student: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    parentName: string | null;
    parentEmail: string | null;
    parentPhone: string | null;
    targetScore: number | null;
    createdAt: string;
    classes: Array<{ id: string; name: string; courseLevel: string }>;
  };
  scoreJourney: Array<{
    id: string;
    title: string;
    examTitle: string;
    section: string;
    examType: string;
    rawCorrect: number;
    rawTotal: number;
    accuracyPercent: number;
    totalScore: number | null;
    submittedAt: string;
  }>;
  scoreGrowth: ScoreGrowthSummary;
  manualCount: number;
  skillMastery: SkillMasterySummary;
  attendance: {
    totalSessions: number;
    presentOrLate: number;
    absent: number;
    ratePercent: number;
  };
  vocabSummary: {
    personalTotal: number;
    personalMastered: number;
    setMasteredWords: number;
    completedVocabSets: number;
    totalMastered: number;
  };
  finalComment: string;
  teacherName: string;
  commentUpdatedAt: string | null;
}

export function EndReportClient({ studentId }: { studentId: string }) {
  const [data, setData] = useState<EndReportData | null>(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [teacherName, setTeacherName] = useState('Thầy Nghiêm Đức An');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  useEffect(() => {
    fetch(`/api/admin/students/${studentId}/end-report`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Không tải được báo cáo.');
        setData(json);
        setComment(json.finalComment || '');
        setTeacherName(json.teacherName || 'Thầy Nghiêm Đức An');
      })
      .catch((err) => setError(err.message));
  }, [studentId]);

  function generateAutoDraft() {
    if (!data) return;
    const { student, scoreGrowth, attendance, skillMastery, vocabSummary } = data;
    const parts: string[] = [];
    parts.push(
      `Trong quá trình đồng hành tại SAT Thủ Khoa Đức An, học viên ${student.fullName} duy trì tỷ lệ chuyên cần ${attendance.ratePercent}% (${attendance.presentOrLate}/${attendance.totalSessions} buổi) và đã hoàn thành ${data.scoreJourney.length} bài thi/luyện đề chuẩn Bluebook.`,
    );
    if (scoreGrowth.baselineScore && scoreGrowth.latestScore) {
      const deltaStr =
        scoreGrowth.delta != null && scoreGrowth.delta > 0
          ? ` (tăng +${scoreGrowth.delta} điểm so với đầu vào)`
          : '';
      parts.push(
        `Về tiến độ điểm số: từ mức khởi điểm ${scoreGrowth.baselineScore} lên ${scoreGrowth.latestScore}${deltaStr}, điểm cao nhất đạt ${scoreGrowth.bestScore}.`,
      );
    }
    if (skillMastery.strongest) {
      parts.push(
        `Điểm mạnh nổi bật: ${skillMastery.strongest.domain} (${skillMastery.strongest.labelVi}) đạt độ chính xác ${skillMastery.strongest.accuracyPercent}%.`,
      );
    }
    if (skillMastery.weakest) {
      parts.push(
        `Mục tiêu tối ưu giai đoạn tới: tập trung rèn thêm mảng ${skillMastery.weakest.domain} (${skillMastery.weakest.labelVi} — hiện ${skillMastery.weakest.accuracyPercent}%) và ôn lại Kho lỗi sai định kỳ để bứt phá ngưỡng mục tiêu${student.targetScore ? ` ${student.targetScore}+` : ''}.`,
      );
    }
    if (vocabSummary.totalMastered > 0) {
      parts.push(
        `Tích lũy từ vựng SAT: đã làm chủ ${vocabSummary.totalMastered} từ học thuật và hoàn thành ${vocabSummary.completedVocabSets} bộ từ vựng.`,
      );
    }
    setComment(parts.join('\n\n'));
  }

  async function handleSaveComment() {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch(`/api/admin/students/${studentId}/end-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ finalComment: comment, teacherName }),
      });
      const json = await res.json();
      if (res.ok) {
        setSaveMsg('Đã lưu nhận xét tổng kết!');
      } else {
        setSaveMsg(json.error || 'Lỗi lưu nhận xét.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-red-600 font-bold text-sm">{error}</p>
        <Link href={`/admin/students/${studentId}`} className="text-xs font-bold text-[#003366] underline">
          ← Quay lại hồ sơ học viên
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="p-8 text-center text-slate-500 text-sm">Đang tổng hợp Báo cáo Tổng kết Khóa học...</div>;
  }

  const { student, scoreJourney, scoreGrowth, attendance, skillMastery, vocabSummary } = data;
  const classNames = student.classes.map((c) => c.name).join(' · ') || 'Học viên cá nhân';
  const todayLabel = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12 print:max-w-none print:pb-0 print:space-y-4">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm print:hidden">
        <Link
          href={`/admin/students/${studentId}`}
          className="text-xs font-bold text-[#003366] hover:underline"
        >
          ← Quay lại hồ sơ {student.fullName}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {saveMsg && <span className="text-xs font-bold text-emerald-700">{saveMsg}</span>}
          <button
            type="button"
            onClick={generateAutoDraft}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Tự gợi ý nhận xét
          </button>
          <button
            type="button"
            onClick={handleSaveComment}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : 'Lưu nhận xét'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-black shadow cursor-pointer"
          >
            In / Lưu PDF
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:shadow-none print:border-0 print:rounded-none">
        {/* Branded Header */}
        <header className="bg-[#003366] text-white px-7 py-6 border-b-4 border-[#FFD700] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-ducan.png"
              alt="SAT Thủ Khoa Đức An"
              className="w-14 h-14 rounded-xl bg-white p-1 object-contain shrink-0"
            />
            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-[#FFD700]">
                SAT THỦ KHOA ĐỨC AN · END-OF-COURSE REPORT
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-0.5">
                BÁO CÁO TỔNG KẾT HÀNH TRÌNH DIGITAL SAT
              </h1>
              <p className="text-xs text-blue-100 mt-0.5">
                Ngày xuất báo cáo: {todayLabel} · Lớp: {classNames}
              </p>
            </div>
          </div>
          {student.targetScore && (
            <div className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-center">
              <div className="text-[10px] uppercase tracking-wider text-blue-200 font-bold">Mục tiêu SAT</div>
              <div className="text-2xl font-black text-[#FFD700]">{student.targetScore}+</div>
            </div>
          )}
        </header>

        <div className="p-7 space-y-6 print:p-5 print:space-y-5">
          {/* Student & Parent Info Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs">
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Thông tin Học viên
              </div>
              <div className="text-base font-black text-[#003366]">{student.fullName}</div>
              <div className="text-slate-600">
                Email: <span className="font-mono">{student.email}</span>
              </div>
              {student.phone && <div className="text-slate-600">SĐT: {student.phone}</div>}
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Thông tin Phụ huynh &amp; Lớp học
              </div>
              <div className="font-bold text-slate-800">{student.parentName || 'Phụ huynh học viên'}</div>
              {student.parentEmail && (
                <div className="text-slate-600">
                  Email PH: <span className="font-mono">{student.parentEmail}</span>
                </div>
              )}
              {student.parentPhone && <div className="text-slate-600">SĐT PH: {student.parentPhone}</div>}
              <div className="text-slate-600">Lớp: {classNames}</div>
            </div>
          </section>

          {/* 4 KPI Summary Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-[11px] font-bold text-slate-500">Điểm Đầu vào → Hiện tại</div>
              <div className="text-xl font-black text-[#003366] mt-1">
                {scoreGrowth.baselineScore ?? '—'} → {scoreGrowth.latestScore ?? '—'}
              </div>
              <div className="text-xs font-bold mt-0.5 text-emerald-700">
                {scoreGrowth.delta != null
                  ? scoreGrowth.delta >= 0
                    ? `+${scoreGrowth.delta} điểm tăng trưởng`
                    : `${scoreGrowth.delta} điểm`
                  : `${scoreJourney.length} bài kiểm tra`}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50">
              <div className="text-[11px] font-bold text-amber-800">Điểm Cao Nhất</div>
              <div className="text-2xl font-black text-amber-700 mt-1">
                {scoreGrowth.bestScore ?? '—'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Độ chính xác TB: {skillMastery.overallAccuracy}%
              </div>
            </div>

            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
              <div className="text-[11px] font-bold text-emerald-800">Tỷ lệ Chuyên cần</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{attendance.ratePercent}%</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {attendance.presentOrLate}/{attendance.totalSessions} buổi · Vắng {attendance.absent}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50">
              <div className="text-[11px] font-bold text-blue-800">Từ vựng SAT đã thuộc</div>
              <div className="text-2xl font-black text-[#003366] mt-1">{vocabSummary.totalMastered} từ</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {vocabSummary.completedVocabSets} bộ hoàn thành · {data.manualCount} bài Dịch/Vocab
              </div>
            </div>
          </section>

          {/* 8 College Board Skill Mastery Domains */}
          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#003366] border-b-2 border-[#FFD700] pb-1.5 inline-block">
              1. Phân tích 8 Nhóm Kỹ năng Chuẩn College Board
            </h2>
            <SkillMasteryChart summary={skillMastery} />
          </section>

          {/* Score Journey Table */}
          <section className="space-y-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#003366] border-b-2 border-[#FFD700] pb-1.5 inline-block">
              2. Lộ trình Điểm số (Diagnostic → Kiểm tra định kỳ &amp; Luyện đề)
            </h2>
            {scoreJourney.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Chưa có dữ liệu bài thi Webtest đã nộp.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Ngày nộp</th>
                      <th className="p-2.5">Bài kiểm tra / Đề thi</th>
                      <th className="p-2.5 text-center">Số câu đúng</th>
                      <th className="p-2.5 text-center">Tỷ lệ</th>
                      <th className="p-2.5 text-right">Điểm quy đổi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scoreJourney.map((row) => (
                      <tr key={row.id} className="border-b border-slate-100 last:border-0">
                        <td className="p-2.5 font-mono text-slate-500 whitespace-nowrap">
                          {new Date(row.submittedAt).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="p-2.5 font-bold text-slate-800">{row.title}</td>
                        <td className="p-2.5 text-center font-mono">
                          {row.rawCorrect}/{row.rawTotal}
                        </td>
                        <td className="p-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              row.accuracyPercent >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.accuracyPercent >= 60
                                  ? 'bg-blue-100 text-[#003366]'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {row.accuracyPercent}%
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-black text-[#003366]">
                          {row.totalScore != null ? row.totalScore : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Teacher Final Comment & Signature */}
          <section className="space-y-3 pt-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#003366] border-b-2 border-[#FFD700] pb-1.5 inline-block">
              3. Nhận xét Tổng kết &amp; Định hướng Giai đoạn tiếp theo
            </h2>

            {/* Editable on screen */}
            <div className="space-y-2 print:hidden">
              <textarea
                rows={5}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Nhập nhận xét tổng kết khóa học của Thầy Đức An / Trợ giảng (hoặc bấm 'Tự gợi ý nhận xét' ở góc trên)..."
                className="w-full p-3 border border-slate-300 rounded-xl text-sm leading-relaxed focus:outline-none focus:border-[#003366]"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-bold text-slate-600">Người ký xác nhận:</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold w-64"
                />
              </div>
            </div>

            {/* Clean prose for print (and preview) */}
            <div className="hidden print:block p-4 rounded-xl bg-slate-50 border-l-4 border-[#003366] text-sm leading-relaxed text-slate-800 whitespace-pre-line">
              {comment ||
                'Học viên đã hoàn thành chương trình học theo đúng tiến độ. Tiếp tục duy trì nhịp luyện đề chuẩn Bluebook và rà soát Kho lỗi sai để đạt mục tiêu SAT tốt nhất.'}
            </div>

            <div className="flex justify-end pt-4">
              <div className="text-center w-64">
                <div className="text-xs text-slate-500">Hà Nội, ngày {todayLabel}</div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 mt-1">
                  Đại diện Chuyên môn
                </div>
                <div className="h-10" />
                <div className="text-sm font-black text-[#003366]">{teacherName}</div>
                <div className="text-[11px] text-slate-500">Hệ thống Luyện thi SAT Thủ Khoa Đức An</div>
              </div>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
