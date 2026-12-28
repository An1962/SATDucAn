import { MathContent } from '@/components/MathContent';
import { SkillMasteryChart } from '@/components/SkillMasteryChart';
import type { SkillMasterySummary } from '@/lib/sat/skill-mastery';
import type { ScoreGrowthSummary, StudyStreakSummary } from '@/lib/sat/growth';
import Link from 'next/link';
import { useState, useEffect } from 'react';
type Data = {
  due: number;
  practiced: number;
  points: { score: number; date: string; section: string; title?: string }[];
  skillMastery?: SkillMasterySummary;
  streak?: StudyStreakSummary;
  growth?: ScoreGrowthSummary;
  className?: string;
  leaderboard?: Array<{
    studentId: string;
    name: string;
    completedCount: number;
    avgScore: number | null;
    isMe: boolean;
  }>;
};
export function ProgressChart() {
  const [data, set] = useState<Data>();
  useEffect(() => {
    fetch('/api/student/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then(set)
      .catch(() => {});
  }, []);
  if (!data) return null;
  const pts = data.points.map((p, i) => ({
    ...p,
    x: 28 + (i * 500) / Math.max(data.points.length - 1, 1),
    y: 115 - (p.score - 200) / 6.5,
  }));
  const svg =
    '<svg viewBox="0 0 556 144" width="556" xmlns="http://www.w3.org/2000/svg"><path d="M10 120H546 M10 70H546 M10 20H546" stroke="#dbe5f0"/><polyline fill="none" stroke="#0369a1" stroke-width="3" points="' +
    pts.map((p) => p.x + ',' + p.y).join(' ') +
    '"/>' +
    pts
      .map(
        (p) =>
          '<circle cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r="4" fill="#075985"/><text x="' +
          p.x +
          '" y="' +
          (p.y - 9) +
          '" font-size="14" text-anchor="middle">' +
          p.score +
          '</text><text x="' +
          p.x +
          '" y="138" font-size="11" text-anchor="middle">' +
          p.section +
          '</text>',
      )
      .join('') +
    '</svg>';
  return (
    <details className="panel">
      <summary className="cursor-pointer font-bold">
        Tiến độ điểm SAT của tôi · {data.practiced} câu đã luyện · {data.due} câu đến hạn
        {data.streak && data.streak.currentStreak > 0
          ? ` · 🔥 Chuỗi ${data.streak.currentStreak} ngày`
          : ''}
      </summary>

      {/* Streak & Score Growth Strip */}
      {(data.streak || data.growth) && (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {data.streak && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-[11px] font-extrabold uppercase text-amber-800">
                Chuỗi ngày học liên tiếp
              </div>
              <div className="text-2xl font-black text-amber-900 mt-0.5">
                🔥 {data.streak.currentStreak} ngày
              </div>
              <div className="flex gap-1 mt-2">
                {data.streak.activeLast7Days.map((active, idx) => (
                  <span
                    key={idx}
                    title={active ? 'Có học' : 'Chưa học'}
                    className={`h-2.5 flex-1 rounded-full ${
                      active ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[11px] text-amber-800 mt-1">
                Kỷ lục: {data.streak.longestStreak} ngày
              </div>
            </div>
          )}

          {data.growth && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
              <div className="text-[11px] font-extrabold uppercase text-[#004488]">
                Tiến bộ điểm số
              </div>
              <div className="text-2xl font-black text-[#003366] mt-0.5">
                {data.growth.delta != null
                  ? `${data.growth.delta >= 0 ? '+' : ''}${data.growth.delta} điểm`
                  : data.growth.latestScore != null
                    ? `${data.growth.latestScore} điểm`
                    : '—'}
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                {data.growth.baselineScore != null
                  ? `Đầu vào: ${data.growth.baselineScore} → Cao nhất: ${data.growth.bestScore}`
                  : 'Hoàn thành bài thi đầu tiên để theo dõi'}
              </div>
            </div>
          )}

          {data.leaderboard && data.leaderboard.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-extrabold uppercase text-[#003366]">
                Bảng xếp hạng lớp {data.className ? `(${data.className})` : ''}
              </div>
              <div className="mt-1.5 space-y-1 text-xs">
                {data.leaderboard.slice(0, 3).map((row, idx) => (
                  <div
                    key={row.studentId}
                    className={`flex items-center justify-between gap-2 ${
                      row.isMe ? 'font-black text-[#004488]' : 'text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      #{idx + 1} {row.name} {row.isMe ? '(Bạn)' : ''}
                    </span>
                    <span className="shrink-0 font-bold">
                      {row.completedCount} bài{row.avgScore ? ` · TB ${row.avgScore}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {pts.length ? (
        <>
          <p className="text-sm mt-2">Điểm từng phần thi /800 · từ cũ đến mới</p>
          <MathContent html={svg} />
          <p className="text-sm">{pts.map((p) => p.date + ' ' + p.section + ' ' + p.score).join(' · ')}</p>
        </>
      ) : (
        <p>Biểu đồ sẽ xuất hiện sau khi có điểm quy đổi đầu tiên.</p>
      )}
      <Link href="/student/error-logs" className="quiet mt-2">
        Ôn lỗi sai →
      </Link>
      {data.skillMastery && data.skillMastery.totalAnswered > 0 && (
        <div className="mt-4">
          <SkillMasteryChart summary={data.skillMastery} compact />
        </div>
      )}
    </details>
  );
}
