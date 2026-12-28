import { MathContent } from '@/components/MathContent';
import { SkillMasteryChart } from '@/components/SkillMasteryChart';
import type { SkillMasterySummary } from '@/lib/sat/skill-mastery';
import Link from 'next/link';
import { useState, useEffect } from 'react';
type Data = {
  due: number;
  practiced: number;
  points: { score: number; date: string; section: string }[];
  skillMastery?: SkillMasterySummary;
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
      </summary>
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
