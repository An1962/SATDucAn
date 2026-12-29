'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MathContent } from '@/components/MathContent';
import { hot } from '@/lib/workflow';
type Log = {
  id: string;
  questionId: string;
  category: string;
  status: string;
  description: string;
  response: string;
  answeredAt: string;
  answeredById: string;
  createdAt: string;
  student: string;
  email: string;
  classes: string[];
  courses: string[];
  question?: {
    stemHtml: string;
    stimulusHtml: string;
    correctAnswer: string;
    optionsJson: string;
    orderIndex: number;
    module: { moduleIndex: number; exam: { title: string; id: string } };
  };
};
const statuses: Record<string, string> = {
  open: 'Chờ trả lời',
  answered: 'Đã trả lời',
  resolved: 'Đã chữa xong',
};
const types: Record<string, string> = { ask_teacher: 'Hỏi bài', report_error: 'Báo lỗi' };
function options(s: string) {
  try {
    return Object.entries(JSON.parse(s) || {}).map(([k, v]) => k + '. ' + String(v));
  } catch {
    return [];
  }
}
export function QA() {
  const [logs, set] = useState<Log[]>([]),
    [grouped, group] = useState(true),
    [filters, filter] = useState(['', '', '', '']),
    [msg, show] = useState('Đang tải…'),
    [busy, wait] = useState(false);
  async function load() {
    try {
      const r = await fetch('/api/issues');
      if (!r.ok) throw Error();
      set(await r.json());
      show('');
    } catch {
      show('Không tải được danh sách. Hãy tải lại trang.');
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const rows = logs.filter(
    (l) =>
      (!filters[0] || l.classes.includes(filters[0])) &&
      (!filters[1] || l.courses.includes(filters[1])) &&
      (!filters[2] || filters[2] === l.category) &&
      (!filters[3] || filters[3] === l.status),
  );
  async function update(l: Log, response: string, resolve = false) {
    if (busy) return;
    if (grouped && !confirm('Áp dụng cho tất cả yêu cầu của câu này, kể cả đã trả lời?')) return;
    wait(true);
    try {
      const r = await fetch('/api/issues', {
        method: 'PATCH',
        body: JSON.stringify({ id: l.id, batch: grouped, response, resolve }),
      });
      if (!r.ok) throw Error();
      await load();
      window.dispatchEvent(new Event('qa-change'));
      show(resolve ? 'Đã chữa xong.' : 'Đã gửi giải đáp.');
    } catch {
      alert('Không cập nhật được. Hãy thử lại.');
    } finally {
      wait(false);
    }
  }
  async function download() {
    const x = await import('xlsx');
    const book = x.utils.book_new();
    x.utils.book_append_sheet(
      book,
      x.utils.json_to_sheet(
        logs.map((l) => ({
          Mã: l.id,
          'Thời điểm': l.createdAt,
          'Học sinh': l.student,
          Email: l.email,
          Lớp: l.classes.join(', '),
          Khóa: l.courses.join(', '),
          Đề: l.question?.module.exam.title,
          Module: l.question?.module.moduleIndex,
          Câu: (l.question?.orderIndex ?? 0) + 1,
          'Mã câu': l.questionId,
          Loại: types[l.category],
          'Nội dung': l.description,
          'Trạng thái': statuses[l.status],
          'Giải đáp': l.response,
          'Người trả lời': l.answeredById,
          'Trả lời lúc': l.answeredAt,
        })),
      ),
      'Hỏi đáp',
    );
    x.writeFile(book, 'hoi-dap.xlsx');
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Hỏi đáp &amp; báo lỗi</h1>
        <Link
          href="/admin/review-slides"
          className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-[#FFD700] text-xs font-black shadow-sm transition"
        >
          Trình chiếu chữa bài (Top câu hỏi/sai) →
        </Link>
      </div>
      <div className="bar">
        <button className={grouped ? 'action' : 'quiet'} onClick={() => group(true)}>
          Câu được hỏi nhiều
        </button>
        <button className={!grouped ? 'action' : 'quiet'} onClick={() => group(false)}>
          Chi tiết ({logs.length})
        </button>
        <button disabled={!logs.length} className="quiet" onClick={download}>
          Xuất toàn bộ Excel (.xlsx)
        </button>
      </div>
      {!grouped && (
        <div className="panel bar">
          {['Lớp', 'Khóa học', 'Loại', 'Trạng thái'].map((label, i) => (
            <select
              key={label}
              aria-label={label}
              value={filters[i]}
              onChange={(e) => filter(filters.map((v, j) => (i === j ? e.target.value : v)))}
            >
              <option value="">Tất cả · {label}</option>
              {(i < 2
                ? [...new Set(logs.flatMap((l) => (i ? l.courses : l.classes)))].map((v) => [v, v])
                : Object.entries(i === 2 ? types : statuses)
              ).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          ))}
        </div>
      )}
      <p role="status">{msg || (!(grouped ? logs : rows).length ? 'Chưa có yêu cầu.' : '')}</p>
      {(grouped ? hot(logs) : rows.map((r) => [r])).map((list) => {
        const l = list[0],
          q = l.question;
        return (
          <article className="panel space-y-3" key={(grouped ? 'batch' : 'single') + l.id + l.answeredAt}>
            <div className="bar">
              <strong>
                {list.length} lượt · {q?.module.exam.title} · Module {q?.module.moduleIndex} · Câu{' '}
                {(q?.orderIndex ?? 0) + 1}
              </strong>
              {q && (
                <a className="quiet" href={'/admin/exams/' + q.module.exam.id + '/edit'}>
                  Mở sửa đề
                </a>
              )}
            </div>
            {q && (
              <details>
                <summary className="cursor-pointer font-bold">Đề và đáp án</summary>
                <MathContent html={q.stimulusHtml || ''} />
                <MathContent html={q.stemHtml} />
                {options(q.optionsJson).map((s, i) => (
                  <MathContent key={i} html={s} />
                ))}
                <b>Đáp án</b>
                <MathContent html={q.correctAnswer} />
              </details>
            )}
            {list.map((r) => (
              <div key={r.id} className="border-t pt-2">
                <strong>
                  {r.student} · {r.email}
                </strong>{' '}
                · {r.classes.join(', ')} · {types[r.category]} · {statuses[r.status]} ·{' '}
                {new Date(r.createdAt).toLocaleString('vi-VN')}
                <MathContent html={r.description} />
                {r.response && <MathContent className="bg-blue-50 p-2" html={r.response} />}
              </div>
            ))}
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void update(l, String(new FormData(e.currentTarget).get('reply')));
              }}
            >
              <textarea
                name="reply"
                className="w-full"
                required
                maxLength={4000}
                placeholder={grouped ? 'Giải đáp chung' : 'Giải đáp cho học sinh'}
                defaultValue={grouped ? '' : l.response}
              />
              <button className="action" disabled={busy}>
                {grouped ? 'Áp dụng giải đáp cho tất cả học sinh hỏi câu này' : 'Gửi trả lời'}
              </button>{' '}
              <button type="button" className="quiet" disabled={busy} onClick={() => update(l, '', true)}>
                Đã chữa xong
              </button>
            </form>
          </article>
        );
      })}
    </div>
  );
}
