'use client';
import { useState } from 'react';
import { MathContent } from '@/components/MathContent';
type Item = {
  id: string;
  type: string;
  correctAnswer: string;
  skill: string;
  difficulty: string;
  stemHtml: string;
  explAnswerHtml: string;
};
export function BulkEditor({
  examId,
  moduleId,
  questions,
  refresh,
}: {
  examId: string;
  moduleId: string;
  questions: Item[];
  refresh: () => Promise<void>;
}) {
  const [items, setItems] = useState(questions);
  const [ids, setIds] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function patch(selected: string[], values: Partial<Item>) {
    setItems((prev) => prev.map((q) => (selected.includes(q.id) ? { ...q, ...values } : q)));
  }
  async function save() {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/exams/' + examId + '/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'bulk',
          moduleId,
          changes: items
            .filter((q) => ids.includes(q.id))
            .map(({ id, correctAnswer, skill, difficulty, stemHtml, explAnswerHtml }) => ({
              id,
              correctAnswer,
              skill,
              difficulty,
              stemHtml,
              explAnswerHtml,
            })),
        }),
      });
      if (!res.ok) {
        setMessage((await res.json()).error);
        return;
      }
      await refresh();
    } catch {
      setMessage('Chưa xác nhận được thay đổi. Tải lại để kiểm tra.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="panel">
      <summary className="font-bold">Sửa hàng loạt · {questions.length} câu</summary>
      <fieldset disabled={busy}>
        <div className="bar my-3">
          <label>
            <input
              type="checkbox"
              checked={ids.length === items.length}
              onChange={(e) => setIds(e.target.checked ? items.map((q) => q.id) : [])}
            />{' '}
            Chọn tất cả
          </label>
          <button
            type="button"
            className="quiet"
            disabled={!ids.length}
            onClick={() => {
              const skill = prompt('Kỹ năng chung');
              if (skill !== null) patch(ids, { skill });
            }}
          >
            Gán kỹ năng
          </button>
          <select
            disabled={!ids.length}
            value=""
            onChange={(e) => patch(ids, { difficulty: e.target.value })}
          >
            <option value="" disabled>
              Gán độ khó
            </option>
            <option value="easy">Dễ</option>
            <option value="medium">Vừa</option>
            <option value="hard">Khó</option>
          </select>
          <button type="button" className="action" disabled={!ids.length} onClick={save}>
            Lưu {ids.length} câu
          </button>
          {message}
        </div>
        <div className="max-h-[58vh] overflow-auto">
          {items.map((q, i) => (
            <div key={q.id} className="py-3 border-t border-slate-200">
              <div className="bar">
                <label>
                  <input
                    type="checkbox"
                    checked={ids.includes(q.id)}
                    onChange={(e) =>
                      setIds(e.target.checked ? [...ids, q.id] : ids.filter((x) => x !== q.id))
                    }
                  />{' '}
                  Câu {i + 1}
                </label>
                {q.skill} · {q.difficulty}
              </div>
              {ids.includes(q.id) && (
                <div className="grid md:grid-cols-2 gap-2">
                  <div>
                    <label>
                      Đáp án{' '}
                      <input
                        value={q.correctAnswer}
                        onChange={(e) => patch([q.id], { correctAnswer: e.target.value })}
                      />
                    </label>
                    <textarea
                      aria-label="Đề bài"
                      className="w-full"
                      value={q.stemHtml}
                      onChange={(e) => patch([q.id], { stemHtml: e.target.value })}
                    />
                    <textarea
                      aria-label="Lời giải"
                      className="w-full"
                      value={q.explAnswerHtml}
                      onChange={(e) => patch([q.id], { explAnswerHtml: e.target.value })}
                    />
                  </div>
                  <MathContent html={q.stemHtml + '<hr>' + q.explAnswerHtml} />
                </div>
              )}
            </div>
          ))}
        </div>
      </fieldset>
    </details>
  );
}
