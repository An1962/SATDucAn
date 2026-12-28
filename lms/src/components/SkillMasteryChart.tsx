'use client';

import type { DomainStat, SkillMasterySummary } from '@/lib/sat/skill-mastery';

function barColor(level: DomainStat['level']) {
  if (level === 'strong') return 'bg-emerald-500';
  if (level === 'developing') return 'bg-[#004488]';
  return 'bg-amber-500';
}

function badgeStyle(level: DomainStat['level']) {
  if (level === 'strong') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (level === 'developing') return 'bg-blue-50 text-[#004488] border-blue-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

function DomainList({ title, items }: { title: string; items: DomainStat[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#004488] border-b border-slate-100 pb-1.5">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400 italic">Chưa có dữ liệu làm bài phần này.</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.domain} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-slate-800 block truncate">{item.domain}</span>
                  <span className="text-[11px] text-slate-500">{item.labelVi}</span>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-md border font-extrabold text-[11px] ${badgeStyle(
                    item.level,
                  )}`}
                >
                  {item.accuracyPercent}% ({item.correct}/{item.total})
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${barColor(item.level)}`}
                  style={{ width: `${Math.max(4, item.accuracyPercent)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SkillMasteryChart({
  summary,
  compact = false,
}: {
  summary?: SkillMasterySummary | null;
  compact?: boolean;
}) {
  if (!summary || summary.totalAnswered === 0) return null;

  return (
    <section
      className={
        compact
          ? 'rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4'
          : 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className={compact ? 'font-bold text-slate-900 text-sm' : 'font-black text-[#003366] text-base'}>
            Phân tích kỹ năng Digital SAT (College Board)
          </h2>
          <p className="text-xs text-slate-500">
            Tổng hợp {summary.totalAnswered} câu đã làm · Độ chính xác chung{' '}
            <strong className="text-[#004488]">{summary.overallAccuracy}%</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
          {summary.strongest && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Thế mạnh: {summary.strongest.domain} ({summary.strongest.accuracyPercent}%)
            </span>
          )}
          {summary.weakest && summary.weakest.accuracyPercent < 80 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              Cần ôn thêm: {summary.weakest.domain} ({summary.weakest.accuracyPercent}%)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <DomainList title="Reading & Writing (4 nhóm kỹ năng)" items={summary.rw} />
        <DomainList title="Math (4 nhóm kỹ năng)" items={summary.math} />
      </div>
    </section>
  );
}
