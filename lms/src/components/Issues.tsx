'use client';
import { useState, useEffect } from 'react';
import { MathContent } from './MathContent';
type Issue = {
  id: string;
  description: string;
  response: string;
  question?: {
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
    void reload();
  }, []);
  if (!staff && !rows.length) return null;
  return (
    <details className="panel">
      <summary>
        Câu hỏi được báo cáo · {rows.length} ({rows.filter((i) => !i.response).length} chờ giải đáp)
      </summary>
      {rows.map((i) => (
        <article className="py-3 space-y-2 border-b" key={i.id}>
          {i.question && (
            <>
              <b>
                {i.question.module.exam.title} · Module {i.question.module.moduleIndex} · Câu{' '}
                {i.question.orderIndex + 1}
              </b>
              <MathContent html={i.question.stemHtml} />
              {staff && (
                <a className="quiet" href={'/admin/exams/' + i.question.module.exam.id + '/edit'}>
                  Mở đề để sửa
                </a>
              )}
            </>
          )}
          <p>{i.description}</p>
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
