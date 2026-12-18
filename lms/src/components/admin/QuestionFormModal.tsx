'use client';

import { useEffect, useState } from 'react';
import { escapeHTML } from '@/lib/sat/sanitizer';
import { MathContent } from '@/components/MathContent';

export interface EditableQuestionData {
  id?: string;
  type: 'mcq' | 'spr';
  skill: string;
  difficulty: '' | 'easy' | 'medium' | 'hard';
  stimulusHtml: string;
  stemHtml: string;
  options: { A: string; B: string; C: string; D: string };
  correctAnswer: string;
  explPassageHtml: string;
  explAnswerHtml: string;
}

interface QuestionFormModalProps {
  open: boolean;
  title?: string;
  initial?: EditableQuestionData | null;
  onClose: () => void;
  onSave: (data: EditableQuestionData) => Promise<void>;
}

const EMPTY_DATA: EditableQuestionData = {
  type: 'mcq',
  skill: '',
  difficulty: '',
  stimulusHtml: '',
  stemHtml: '',
  options: { A: '', B: '', C: '', D: '' },
  correctAnswer: 'A',
  explPassageHtml: '',
  explAnswerHtml: '',
};

export function QuestionFormModal({
  open,
  title,
  initial,
  onClose,
  onSave,
}: QuestionFormModalProps) {
  const [form, setForm] = useState<EditableQuestionData>(EMPTY_DATA);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(initial ? { ...EMPTY_DATA, ...initial, options: { ...EMPTY_DATA.options, ...initial.options } } : EMPTY_DATA);
    }
  }, [open, initial]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-base text-[#003366]">
            {title || (initial?.id ? 'Chỉnh sửa câu hỏi (Live Preview KaTeX)' : 'Thêm câu hỏi mới (Live Preview KaTeX)')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
          >
            Đóng
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-2">
          {/* Left: Form Editor */}
          <div className="overflow-y-auto p-5 space-y-3 border-r border-slate-200 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Loại câu</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value === 'spr' ? 'spr' : 'mcq' })}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="mcq">Trắc nghiệm (MCQ)</option>
                  <option value="spr">Điền số (SPR)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Độ khó</label>
                <select
                  value={form.difficulty}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      difficulty: (e.target.value as EditableQuestionData['difficulty']) || '',
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Chưa gắn</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Đáp án đúng {form.type === 'spr' && '(dùng // nếu nhiều đáp án)'}
                </label>
                {form.type === 'mcq' ? (
                  <select
                    value={form.correctAnswer}
                    onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-bold"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </select>
                ) : (
                  <input
                    value={form.correctAnswer}
                    onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
                    placeholder="VD: 15/2//7.5//7.50"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Phân loại kỹ năng (Skill)</label>
              <input
                value={form.skill}
                onChange={(e) => setForm({ ...form, skill: e.target.value })}
                placeholder="VD: Algebra — Linear Equations"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Bài đọc / Dữ kiện / Bảng / SVG (Stimulus HTML &amp; LaTeX)
              </label>
              <textarea
                rows={4}
                value={form.stimulusHtml}
                onChange={(e) => setForm({ ...form, stimulusHtml: e.target.value })}
                placeholder="Nhập đoạn văn, HTML bảng, thẻ <img> hoặc <svg>..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Câu hỏi chính (Stem HTML &amp; LaTeX)
              </label>
              <textarea
                rows={3}
                value={form.stemHtml}
                onChange={(e) => setForm({ ...form, stemHtml: e.target.value })}
                placeholder="VD: If $2x + 3 = 11$, what is the value of $x$?"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
              />
            </div>

            {form.type === 'mcq' && (
              <div className="grid grid-cols-2 gap-2">
                {(['A', 'B', 'C', 'D'] as const).map((k) => (
                  <div key={k}>
                    <label className="font-bold text-slate-700 block mb-1">Đáp án {k}</label>
                    <input
                      value={form.options[k]}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          options: { ...form.options, [k]: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
                    />
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="font-bold text-slate-700 block mb-1">Giải thích bài đọc (Optional)</label>
              <textarea
                rows={2}
                value={form.explPassageHtml}
                onChange={(e) => setForm({ ...form, explPassageHtml: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Lời giải chi tiết &amp; Mẹo Desmos</label>
              <textarea
                rows={4}
                value={form.explAnswerHtml}
                onChange={(e) => setForm({ ...form, explAnswerHtml: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 sticky bottom-0 bg-white py-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 font-bold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#004488] text-white font-bold disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : 'Lưu câu hỏi'}
              </button>
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="overflow-y-auto p-5 bg-slate-50 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#003366]">
                Live Preview (KaTeX + SVG + Bảo toàn $)
              </span>
              <span className="text-xs font-bold text-emerald-700">
                Đáp án: <MathContent className="inline" html={escapeHTML(form.correctAnswer || '—')} />
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 text-sm">
              {form.skill && (
                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-semibold">
                  {form.skill}
                </span>
              )}
              {form.stimulusHtml && (
                <MathContent className="text-slate-700 border-b border-slate-100 pb-3" html={form.stimulusHtml} />
              )}
              <MathContent
                className="font-semibold text-slate-900"
                html={form.stemHtml || '<p class="text-slate-400">Chưa nhập nội dung câu hỏi...</p>'}
              />
              {form.type === 'mcq' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {(['A', 'B', 'C', 'D'] as const).map((k) => {
                    const isCorrect = form.correctAnswer.toUpperCase() === k;
                    return (
                      <div
                        key={k}
                        className={`p-2.5 rounded-lg border flex gap-2 text-xs ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <b>{k}.</b>
                        <MathContent html={form.options[k] || ''} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(form.explPassageHtml || form.explAnswerHtml) && (
              <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-200 space-y-2 text-xs">
                <div className="font-bold text-[#003366]">Lời giải chi tiết</div>
                {form.explPassageHtml && <MathContent html={form.explPassageHtml} />}
                {form.explAnswerHtml && <MathContent html={form.explAnswerHtml} />}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
