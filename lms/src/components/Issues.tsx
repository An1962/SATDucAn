'use client';
import { useState, useEffect } from 'react';
import { MathContent } from './MathContent';
type Issue = {
  id: string;
  description: string;
  status: string;
  response: string;
  question?: {
    stimulusHtml: string;
    stemHtml: string;
    orderIndex: number;
    module: { moduleIndex: number; exam: { id: string; title: string } };
  };
};
export function Issues({ staff = false }: { staff?: boolean }) {
  const [rows, set] = useState<Issue[]>([]);
  const reload = () =>
    fetch('/api/issues')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) set(data);
      });
  useEffect(() => {
    void reload().catch(() => {});
  }, []);
  if (!staff && !rows.length) return null;
  return (
    <details
      id="qa"
      className="panel"
      open={typeof window !== 'undefined' && location.search.includes('qa=1')}
    >
      <summary>
        Hỏi bài & báo lỗi · {rows.length} ({rows.filter((i) => i.status === 'open').length} chờ giải đáp)
      </summary>
      {rows.map((i) => (
        <article className="py-3 space-y-2 border-b" key={i.id}>
          {i.question && (
            <>
              <b>
                {i.question.module.exam.title} · Module {i.question.module.moduleIndex} · Câu{' '}
                {i.question.orderIndex + 1}
              </b>
              <MathContent html={i.question.stimulusHtml || ''} />
              <MathContent html={i.question.stemHtml} />
              {staff && (
                <a className="quiet" href={'/admin/exams/' + i.question.module.exam.id + '/edit'}>
                  Mở đề để sửa
                </a>
              )}
            </>
          )}
          <MathContent html={i.description} />
          {i.status === 'resolved' && <b>Đã chữa xong</b>}
          {i.response && <MathContent html={i.response} />}
          {staff && (
            <form
              className="bar"
              onSubmit={async (e) => {
                e.preventDefault();
                const response = new FormData(e.currentTarget).get('response');
                const r = await fetch('/api/issues', {
                  method: 'PATCH',
                  body: JSON.stringify({ id: i.id, response }),
                });
                if (r.ok) reload();
                else alert('Chưa gửi được giải đáp.');
              }}
            >
              <textarea
                className="flex-1"
                name="response"
                required
                placeholder="Giải đáp cho học sinh"
                defaultValue={i.response}
              />
              <button className="action">Gửi giải đáp</button>
            </form>
          )}
        </article>
      ))}
    </details>
  );
}
