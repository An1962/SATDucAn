'use client';

import { SearchFields } from '@/components/admin/SearchFields';
import { useCallback, useEffect, useState } from 'react';
import { escapeHTML } from '@/lib/sat/sanitizer';
import { MathContent } from '@/components/MathContent';

export interface BankQuestionItem {
  id: string;
  type: string;
  skill: string;
  difficulty: string;
  stimulusHtml: string;
  stemHtml: string;
  optionsJson: string;
  correctAnswer: string;
  explPassageHtml: string;
  explAnswerHtml: string;
  module: {
    id: string;
    section: string;
    moduleIndex: number;
    exam: { id: string; title: string; section: string; examType: string };
  };
}

interface QuestionBankModalProps {
  open: boolean;
  mode: 'single' | 'multi';
  title?: string;
  excludeId?: string | null;
  onClose: () => void;
  onConfirm: (selectedIds: string[]) => Promise<void> | void;
}

export function QuestionBankModal({
  open,
  mode,
  title,
  excludeId,
  onClose,
  onConfirm,
}: QuestionBankModalProps) {
  const [fields, setFields] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [section, setSection] = useState('');
  const [type, setType] = useState('');
  const [skill, setSkill] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [examId, setExamId] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<BankQuestionItem[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [skills, setSkills] = useState<string[]>([]);
  const [exams, setExams] = useState<Array<{ id: string; title: string; section: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchBank = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        fields.forEach((field) => sp.append('field', field));
        if (q.trim()) sp.set('q', q.trim());
        if (section) sp.set('section', section);
        if (type) sp.set('type', type);
        if (skill) sp.set('skill', skill);
        if (difficulty) sp.set('difficulty', difficulty);
        if (examId) sp.set('examId', examId);
        sp.set('page', String(page));
        sp.set('limit', '12');

        const res = await fetch(`/api/admin/questions?${sp.toString()}`, { signal });
        const data = await res.json();
        if (res.ok) {
          setItems(data.questions || []);
          setTotalPages(data.pagination?.totalPages || 1);
          setTotal(data.pagination?.total || 0);
          if (data.facets?.skills) setSkills(data.facets.skills);
          if (data.facets?.exams) setExams(data.facets.exams);
        }
      } catch {
        if (!signal.aborted) setItems([]);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [fields, q, section, type, skill, difficulty, examId, page],
  );

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetchBank(controller.signal);
    return () => controller.abort();
  }, [open, fetchBank]);

  useEffect(() => {
    if (!open) {
      setSelected([]);
      setQ('');
      setPage(1);
    }
  }, [open]);

  if (!open) return null;

  function toggleId(id: string) {
    if (mode === 'single') {
      setSelected([id]);
    } else {
      setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  }

  async function handleConfirm() {
    if (!selected.length) return;
    setSubmitting(true);
    try {
      await onConfirm(selected);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-bold text-base text-[#003366]">
              {title ||
                (mode === 'single'
                  ? 'Chọn 1 câu hỏi để thay thế từ Ngân hàng'
                  : 'Chọn câu hỏi từ Ngân hàng để thêm vào đề')}
            </h3>
            <p className="text-xs text-slate-500">
              Câu hỏi được nhân bản thành bản ghi độc lập, không làm ảnh hưởng đề gốc.
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            Đóng
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-slate-100 grid grid-cols-2 md:grid-cols-6 gap-2 bg-white">
          <SearchFields
            value={fields}
            change={(v) => {
              setFields(v);
              setPage(1);
            }}
          />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm từ khóa, công thức, đáp án..."
            className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs"
          />
          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="">Tất cả phần</option>
            <option value="rw">Reading &amp; Writing</option>
            <option value="math">Math</option>
          </select>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="">MCQ &amp; SPR</option>
            <option value="mcq">MCQ</option>
            <option value="spr">SPR</option>
          </select>
          <select
            value={skill}
            onChange={(e) => {
              setSkill(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="">Tất cả kỹ năng</option>
            {skills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="">Tất cả mã đề</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white md:col-span-2"
          >
            <option value="">Mọi độ khó</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <div className="md:col-span-4 flex items-center justify-end text-xs text-slate-500">
            Tìm thấy <b className="mx-1 text-slate-800">{total}</b> câu hỏi
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Đang tải Ngân hàng câu hỏi...</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">Không có câu hỏi nào khớp bộ lọc.</div>
          ) : (
            items
              .filter((item) => item.id !== excludeId)
              .map((item) => {
                const isChecked = selected.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleId(item.id)}
                    className={`cursor-pointer p-3.5 rounded-xl border transition ${
                      isChecked
                        ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type={mode === 'single' ? 'radio' : 'checkbox'}
                        checked={isChecked}
                        onChange={() => toggleId(item.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {item.module.exam.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold uppercase">
                            {item.module.section}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold uppercase">
                            {item.type}
                          </span>
                          {item.skill && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-medium">
                              {item.skill}
                            </span>
                          )}
                          {item.difficulty && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                              {item.difficulty}
                            </span>
                          )}
                          <span className="ml-auto font-bold text-[#003366]">
                            Đáp án:{' '}
                            <MathContent className="inline" html={escapeHTML(item.correctAnswer || '—')} />
                          </span>
                        </div>
                        {item.stimulusHtml && (
                          <MathContent className="text-slate-600 line-clamp-3" html={item.stimulusHtml} />
                        )}
                        <MathContent className="font-semibold text-slate-900" html={item.stemHtml} />
                      </div>
                    </div>
                  </div>
                );
              })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
            >
              ← Trước
            </button>
            <span className="text-slate-600">
              Trang {page}/{totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded border border-slate-200 disabled:opacity-40"
            >
              Sau →
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
            >
              Hủy
            </button>
            <button
              disabled={!selected.length || submitting}
              onClick={handleConfirm}
              className="px-4 py-2 rounded-lg bg-[#004488] text-white text-xs font-bold disabled:opacity-50"
            >
              {submitting
                ? 'Đang xử lý...'
                : mode === 'single'
                  ? 'Thay thế bằng câu đã chọn'
                  : `Thêm ${selected.length} câu đã chọn`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
