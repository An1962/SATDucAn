'use client';
import { BulkEditor } from '@/components/admin/BulkEditor';
import { ExamImport } from '@/components/admin/ExamImport';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { escapeHTML } from '@/lib/sat/sanitizer';
import { MathContent } from '@/components/MathContent';
import { QuestionBankModal } from '@/components/admin/QuestionBankModal';
import { EditableQuestionData, QuestionFormModal } from '@/components/admin/QuestionFormModal';

interface QuestionRow {
  id: string;
  orderIndex: number;
  type: string;
  skill: string;
  difficulty: string;
  stimulusHtml: string;
  stemHtml: string;
  optionsJson: string;
  correctAnswer: string;
  explPassageHtml: string;
  explAnswerHtml: string;
}

interface ModuleRow {
  id: string;
  section: string;
  moduleIndex: number;
  difficultyTier: string;
  timeLimitMin: number;
  routingThreshold: number | null;
  questions: QuestionRow[];
}

interface ExamDetail {
  id: string;
  title: string;
  examType: string;
  section: string;
  enableDesmos: boolean;
  trackTabSwitch: boolean;
  modules: ModuleRow[];
}

interface LinkedCourse {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
}

function parseOptions(json: string): { A: string; B: string; C: string; D: string } {
  try {
    const p = JSON.parse(json || '{}');
    return { A: p.A || '', B: p.B || '', C: p.C || '', D: p.D || '' };
  } catch {
    return { A: '', B: '', C: '', D: '' };
  }
}

export function ExamEditorClient({ examId, returnTo }: { examId: string; returnTo?: string }) {
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [linkedCourses, setLinkedCourses] = useState<LinkedCourse[]>([]);
  const [activeModuleId, setActiveModuleId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');

  // Metadata state
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState('homework');
  const [section, setSection] = useState('math');
  const [enableDesmos, setEnableDesmos] = useState(true);
  const [trackTabSwitch, setTrackTabSwitch] = useState(false);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<EditableQuestionData | null>(null);
  const [bankOpen, setBankOpen] = useState(false);
  const [bankMode, setBankMode] = useState<'single' | 'multi'>('multi');
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);

  // Append JSON/Text panel
  const [published, setPublished] = useState(true);
  const [showAppend, setShowAppend] = useState(false);

  const loadExam = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/exams/${examId}`);
      const data = await res.json();
      if (res.ok && data.exam) {
        setExam(data.exam);
        setPublished(data.exam.isPublished);
        setLinkedCourses(data.linkedCourses || []);
        setTitle(data.exam.title);
        setExamType(data.exam.examType);
        setSection(data.exam.section);
        setEnableDesmos(Boolean(data.exam.enableDesmos));
        setTrackTabSwitch(Boolean(data.exam.trackTabSwitch));
        setActiveModuleId((prev) =>
          prev && data.exam.modules.some((m: ModuleRow) => m.id === prev)
            ? prev
            : data.exam.modules[0]?.id || '',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  const activeModule = useMemo(
    () => exam?.modules.find((m) => m.id === activeModuleId) || exam?.modules[0] || null,
    [exam, activeModuleId],
  );

  async function saveMetadata() {
    if (!exam) return;
    setStatus('Đang lưu cấu hình mã đề...');
    const res = await fetch(`/api/admin/exams/${exam.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        isPublished: published,
        examType,
        section,
        enableDesmos,
        trackTabSwitch,
        modules: exam.modules.map((m) => ({
          id: m.id,
          timeLimitMin: m.timeLimitMin,
          routingThreshold: m.routingThreshold,
          difficultyTier: m.difficultyTier,
        })),
      }),
    });
    if (res.ok) {
      setStatus('Đã lưu thông tin mã đề.');
      loadExam();
    } else {
      const d = await res.json().catch(() => ({}));
      setStatus(d.error || 'Lỗi lưu mã đề.');
    }
  }

  async function handleAddModule() {
    if (!exam) return;
    const res = await fetch(`/api/admin/exams/${exam.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addModule: {
          section: section === 'rw' ? 'rw' : 'math',
          moduleIndex: exam.modules.length + 1,
          difficultyTier: 'base',
          timeLimitMin: 35,
        },
      }),
    });
    if (res.ok) {
      setStatus('Đã thêm module mới.');
      loadExam();
    }
  }

  async function handleDeleteModule(modId: string, modIndex: number, qCount: number) {
    if (!exam || exam.modules.length <= 1) return;
    if (
      !confirm(
        `Xóa Module ${modIndex} (${qCount} câu hỏi)? Các module còn lại sẽ tự đánh số lại.`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/exams/${exam.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deleteModuleId: modId }),
    });
    if (res.ok) {
      setStatus(`Đã xóa Module ${modIndex}.`);
      setActiveModuleId('');
      loadExam();
    } else {
      const d = await res.json().catch(() => ({}));
      setStatus(d.error || 'Không thể xóa module.');
    }
  }

  async function handleSaveQuestion(data: EditableQuestionData) {
    if (!activeModule) return;
    if (data.id) {
      const res = await fetch(`/api/admin/questions/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setStatus('Đã cập nhật câu hỏi.');
        loadExam();
      }
    } else {
      const res = await fetch(`/api/admin/exams/${examId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          moduleId: activeModule.id,
          ...data,
        }),
      });
      if (res.ok) {
        setStatus('Đã thêm câu hỏi mới vào module.');
        loadExam();
      }
    }
  }

  async function handleBankConfirm(selectedIds: string[]) {
    if (!activeModule) return;
    if (bankMode === 'single' && swapTargetId) {
      const res = await fetch(`/api/admin/exams/${examId}/questions/${swapTargetId}/replace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceQuestionId: selectedIds[0] }),
      });
      if (res.ok) {
        setStatus('Đã thay thế câu hỏi từ Ngân hàng (giữ nguyên vị trí & an toàn dữ liệu cũ).');
        setSwapTargetId(null);
        await loadExam();
      } else {
        const data = await res.json().catch(() => ({}));
        setStatus(data.error || 'Không thay thế được câu hỏi.');
      }
    } else {
      const res = await fetch(`/api/admin/exams/${examId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'clone_from_bank',
          moduleId: activeModule.id,
          questionIds: selectedIds,
        }),
      });
      if (res.ok) {
        setStatus(`Đã nhân bản ${selectedIds.length} câu từ Ngân hàng vào module.`);
        loadExam();
      }
    }
  }

  async function handleMove(questionId: string, dir: 'up' | 'down') {
    const res = await fetch(`/api/admin/questions/${questionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moveDirection: dir }),
    });
    if (res.ok) loadExam();
  }

  async function handleDuplicateQuestion(questionId: string) {
    const res = await fetch(`/api/admin/questions/${questionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate' }),
    });
    if (res.ok) {
      setStatus('Đã nhân bản câu hỏi.');
      loadExam();
    }
  }

  async function handleDeleteQuestion(questionId: string) {
    if (
      !confirm(
        'Xóa câu hỏi này khỏi đề? (Nếu học sinh đã làm câu này, hệ thống sẽ tự ẩn an toàn để bảo toàn điểm cũ.)',
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/questions/${questionId}`, { method: 'DELETE' });
    if (res.ok) {
      const d = await res.json();
      setStatus(
        d.action === 'archived'
          ? 'Câu hỏi đã được ẩn khỏi đề (vẫn giữ lịch sử bài làm của học sinh).'
          : 'Đã xóa câu hỏi khỏi đề.',
      );
      loadExam();
    }
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Đang tải trình chỉnh sửa đề thi...</div>;
  }

  if (!exam) {
    return (
      <div className="p-8 space-y-3">
        <p className="text-red-600 font-bold">Không tìm thấy mã đề.</p>
        <Link href={returnTo || '/admin/exams'} className="text-blue-600 underline text-sm">
          ← Quay lại
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href={returnTo || '/admin/exams'}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            ← {returnTo ? 'Quay lại bài học' : 'Ngân hàng đề'}
          </Link>
          <div>
            <h1 className="text-lg font-black text-[#003366]">Trình chỉnh sửa đề thi (Exam Editor)</h1>
            <div className="text-xs text-slate-500 flex flex-wrap gap-2 items-center">
              <span>Mã: {exam.id}</span>
              {linkedCourses.length > 0 && (
                <span>
                  · Đang gắn ở: {linkedCourses.map((c) => `${c.courseTitle} (${c.lessonTitle})`).join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>
        {status && (
          <div className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
            {status}
          </div>
        )}
      </div>

      <label className="bar font-semibold">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Cho
        phép học sinh luyện đề này sau khi lưu cấu hình
      </label>
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="md:col-span-2">
            <label className="font-bold text-slate-700 block mb-1">Tên mã đề</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Loại đề</label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="homework">Bài tập (Homework)</option>
              <option value="topical">Chuyên đề (Topical)</option>
              <option value="full_sat">Full SAT / Thi thử</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Phần thi</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="math">Math</option>
              <option value="rw">Reading &amp; Writing</option>
              <option value="full">Full (RW + Math)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={enableDesmos}
                onChange={(e) => setEnableDesmos(e.target.checked)}
              />
              Bật máy tính Desmos
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={trackTabSwitch}
                onChange={(e) => setTrackTabSwitch(e.target.checked)}
              />
              Theo dõi chuyển tab (Anti-cheat)
            </label>
          </div>
          <button
            onClick={saveMetadata}
            className="px-4 py-2 rounded-lg bg-[#004488] text-white font-bold hover:bg-[#003366]"
          >
            Lưu cấu hình đề &amp; module
          </button>
        </div>
      </div>

      {/* Module Selector + Actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {exam.modules.map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveModuleId(m.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
                  activeModule?.id === m.id
                    ? 'bg-[#004488] text-white border-[#004488]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Module {m.moduleIndex} ({m.section.toUpperCase()} · {m.difficultyTier}) — {m.questions.length}{' '}
                câu
              </button>
            ))}
            <button
              onClick={handleAddModule}
              className="px-3 py-2 rounded-lg border border-dashed border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              + Thêm Module
            </button>
            {activeModule && exam.modules.length > 1 && (
              <button
                onClick={() =>
                  handleDeleteModule(
                    activeModule.id,
                    activeModule.moduleIndex,
                    activeModule.questions.length,
                  )
                }
                className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100"
              >
                × Xóa Module {activeModule.moduleIndex}
              </button>
            )}
          </div>

          {activeModule && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600 font-semibold">
                Thời gian (phút):
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={activeModule.timeLimitMin}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 35;
                    setExam({
                      ...exam,
                      modules: exam.modules.map((m) =>
                        m.id === activeModule.id ? { ...m, timeLimitMin: val } : m,
                      ),
                    });
                  }}
                  className="w-16 px-2 py-1 border border-slate-300 rounded"
                />
              </label>
              <label className="flex items-center gap-1.5 text-slate-600 font-semibold">
                Ngưỡng Adaptive:
                <input
                  type="number"
                  placeholder="Auto"
                  value={activeModule.routingThreshold ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? null : Number(e.target.value);
                    setExam({
                      ...exam,
                      modules: exam.modules.map((m) =>
                        m.id === activeModule.id ? { ...m, routingThreshold: val } : m,
                      ),
                    });
                  }}
                  className="w-16 px-2 py-1 border border-slate-300 rounded"
                />
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setEditingQuestion(null);
              setFormOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
          >
            + Thêm lẻ 1 câu mới
          </button>
          <button
            onClick={() => {
              setBankMode('multi');
              setSwapTargetId(null);
              setBankOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-[#0F5286] text-white text-xs font-bold hover:bg-[#003366]"
          >
            + Thêm câu từ Ngân hàng
          </button>
          <button
            onClick={() => setShowAppend((v) => !v)}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
          >
            + Tải Word / JSON / Văn bản
          </button>
        </div>

        {showAppend && activeModule && (
          <ExamImport
            key={activeModule.id}
            moduleId={activeModule.id}
            examId={examId}
            onSaved={async () => {
              setShowAppend(false);
              await loadExam();
              setStatus('Đã nối câu hỏi vào module.');
            }}
          />
        )}
      </div>

      {activeModule && activeModule.questions.length > 0 && (
        <BulkEditor
          key={JSON.stringify(
            activeModule.questions.map((q) => [
              q.id,
              q.skill,
              q.difficulty,
              q.correctAnswer,
              q.stemHtml,
              q.explAnswerHtml,
            ]),
          )}
          examId={examId}
          moduleId={activeModule.id}
          questions={activeModule.questions}
          refresh={loadExam}
        />
      )}
      <div className="space-y-3">
        {!activeModule || activeModule.questions.length === 0 ? (
          <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
            Module này chưa có câu hỏi nào. Bấm <b>+ Thêm lẻ 1 câu mới</b> hoặc <b>+ Thêm câu từ Ngân hàng</b>{' '}
            để bắt đầu.
          </div>
        ) : (
          activeModule.questions.map((q, idx) => {
            const opts = parseOptions(q.optionsJson);
            return (
              <div key={q.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-md bg-[#003366] text-white font-black">
                      Câu {idx + 1}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold uppercase">
                      {q.type}
                    </span>
                    {q.skill && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                        {q.skill}
                      </span>
                    )}
                    {q.difficulty && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                        {q.difficulty}
                      </span>
                    )}
                    <span className="font-bold text-emerald-700">
                      Đáp án: <MathContent className="inline" html={escapeHTML(q.correctAnswer || '—')} />
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      disabled={idx === 0}
                      onClick={() => handleMove(q.id, 'up')}
                      title="Đẩy lên"
                      className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30 font-bold"
                    >
                      ↑
                    </button>
                    <button
                      disabled={idx === activeModule.questions.length - 1}
                      onClick={() => handleMove(q.id, 'down')}
                      title="Đẩy xuống"
                      className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30 font-bold"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => {
                        setEditingQuestion({
                          id: q.id,
                          type: q.type === 'spr' ? 'spr' : 'mcq',
                          skill: q.skill || '',
                          difficulty:
                            q.difficulty === 'easy' || q.difficulty === 'medium' || q.difficulty === 'hard'
                              ? q.difficulty
                              : '',
                          stimulusHtml: q.stimulusHtml || '',
                          stemHtml: q.stemHtml || '',
                          options: opts,
                          correctAnswer: q.correctAnswer || '',
                          explPassageHtml: q.explPassageHtml || '',
                          explAnswerHtml: q.explAnswerHtml || '',
                        });
                        setFormOpen(true);
                      }}
                      className="px-2.5 py-1 rounded bg-blue-50 text-blue-800 border border-blue-200 font-bold hover:bg-blue-100"
                    >
                      Chỉnh sửa câu
                    </button>
                    <button
                      onClick={() => {
                        setBankMode('single');
                        setSwapTargetId(q.id);
                        setBankOpen(true);
                      }}
                      className="px-2.5 py-1 rounded bg-amber-50 text-amber-900 border border-amber-200 font-bold hover:bg-amber-100"
                    >
                      Thay thế từ Ngân hàng
                    </button>
                    <button
                      onClick={() => handleDuplicateQuestion(q.id)}
                      className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
                    >
                      Nhân bản
                    </button>
                    <button
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="px-2.5 py-1 rounded bg-red-50 text-red-700 border border-red-200 font-bold hover:bg-red-100"
                    >
                      Xóa
                    </button>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {q.stimulusHtml && <MathContent className="text-slate-700" html={q.stimulusHtml} />}
                  <MathContent className="font-semibold text-slate-900" html={q.stemHtml} />
                  {q.type === 'mcq' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">
                      {(['A', 'B', 'C', 'D'] as const).map((k) => {
                        const isCorrect = q.correctAnswer.toUpperCase() === k;
                        return (
                          <div
                            key={k}
                            className={`p-2 rounded border flex gap-1.5 ${
                              isCorrect ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <b>{k}.</b>
                            <MathContent html={opts[k] || ''} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <QuestionFormModal
        open={formOpen}
        initial={editingQuestion}
        onClose={() => setFormOpen(false)}
        onSave={handleSaveQuestion}
      />

      <QuestionBankModal
        open={bankOpen}
        mode={bankMode}
        excludeId={swapTargetId}
        onClose={() => {
          setBankOpen(false);
          setSwapTargetId(null);
        }}
        onConfirm={handleBankConfirm}
      />
    </div>
  );
}
