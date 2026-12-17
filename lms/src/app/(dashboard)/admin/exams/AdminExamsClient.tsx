'use client';

import { useEffect, useMemo, useState } from 'react';
import { MathContent } from '@/components/MathContent';
import { SatParser } from '@/lib/sat/parser';

interface ExamRow {
  id: string;
  title: string;
  section: string;
  examType: string;
  enableDesmos: boolean;
  trackTabSwitch: boolean;
  createdAt: string;
  modules: Array<{
    id: string;
    timeLimitMin: number;
    _count: { questions: number };
  }>;
}

interface PreviewQuestion {
  type: string;
  skill?: string;
  stimulus: string;
  stem: string;
  options: { A?: string; B?: string; C?: string; D?: string };
  correct: string;
  explAnswer?: string;
}

export function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [status, setStatus] = useState('');
  const [textTitle, setTextTitle] = useState('');
  const [textSection, setTextSection] = useState<'rw' | 'math'>('math');
  const [textSource, setTextSource] = useState('');
  const [enableDesmos, setEnableDesmos] = useState(true);
  const [trackTabSwitch, setTrackTabSwitch] = useState(false);

  // Staged JSON v5 or DOCX for live preview before saving
  const [stagedJsonBank, setStagedJsonBank] = useState<Record<string, unknown> | null>(null);
  const [stagedJsonQuestions, setStagedJsonQuestions] = useState<PreviewQuestion[]>([]);
  const [stagedDocxFile, setStagedDocxFile] = useState<File | null>(null);
  const [docxTitle, setDocxTitle] = useState('');
  const [docxSection, setDocxSection] = useState<'rw' | 'math'>('math');
  const [docxQuestions, setDocxQuestions] = useState<PreviewQuestion[]>([]);

  async function loadExams() {
    const res = await fetch('/api/exams');
    if (res.ok) {
      const data = await res.json();
      setExams(data.exams || []);
    }
  }

  useEffect(() => {
    loadExams();
  }, []);

  const parsedTextPreview = useMemo(() => {
    if (!textSource.trim()) return [];
    return SatParser.parse(textSource).questions.slice(0, 15).map((q) => ({
      type: q.type,
      stimulus: q.stimulus,
      stem: q.stem,
      options: q.options,
      correct: q.correct,
    }));
  }, [textSource]);

  async function handleJsonSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : parsed?.questions || [];
      setStagedJsonBank(parsed);
      setStagedJsonQuestions(list.slice(0, 15));
      setStatus(`Đã nạp xem trước ${list.length} câu từ JSON v5. Bấm "Lưu đề JSON" để ghi vào DB.`);
    } catch {
      setStatus('File JSON không hợp lệ.');
    }
    e.target.value = '';
  }

  async function handleCommitJson() {
    if (!stagedJsonBank) return;
    setStatus('Đang lưu đề JSON v5...');
    const res = await fetch('/api/exams/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'json',
        bank: stagedJsonBank,
        enableDesmos,
        trackTabSwitch,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã lưu thành công đề "${data.exam.title}".`);
      setStagedJsonBank(null);
      setStagedJsonQuestions([]);
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi nhập JSON.');
    }
  }

  async function handleTextImport(e: React.FormEvent) {
    e.preventDefault();
    setStatus('Đang phân tích & lưu đề...');
    const res = await fetch('/api/exams/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'text',
        title: textTitle,
        section: textSection,
        source: textSource,
        enableDesmos,
        trackTabSwitch,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã lưu đề "${data.exam.title}".`);
      setTextTitle('');
      setTextSource('');
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi nhập đề.');
    }
  }

  async function handleToggleExamFlag(exam: ExamRow, field: 'enableDesmos' | 'trackTabSwitch') {
    await fetch('/api/exams', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: exam.id, [field]: !exam[field] }),
    });
    loadExams();
  }

  async function handleDuplicateExam(examId: string) {
    const res = await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate', examId }),
    });
    if (res.ok) {
      setStatus('Đã sao chép đề thi!');
      loadExams();
    }
  }

  async function handleDocxSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Đang phân tích file Word (.docx) — OMML, gạch chân đáp án, ảnh & lời giải...');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('previewOnly', '1');
    try {
      const res = await fetch('/api/exams/import', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok && Array.isArray(data.questions)) {
        setStagedJsonBank(null);
        setStagedJsonQuestions([]);
        setStagedDocxFile(file);
        setDocxTitle(file.name.replace(/\.docx$/i, ''));
        setDocxQuestions(data.questions);
        setStatus(
          `Đã đọc ${data.stats.total} câu từ .docx (${data.stats.mcq} MCQ, ${data.stats.spr} SPR, ${data.stats.withAnswers} có đáp án, ${data.stats.withExplanations} có lời giải, ${data.stats.imagesExtracted} ảnh).`,
        );
      } else {
        setStatus(data.error || 'Không thể đọc file .docx.');
      }
    } catch {
      setStatus('Lỗi kết nối khi phân tích .docx.');
    }
    e.target.value = '';
  }

  async function handleCommitDocx() {
    if (!stagedDocxFile) return;
    setStatus('Đang lưu đề Word (.docx) vào Ngân hàng đề...');
    const formData = new FormData();
    formData.append('file', stagedDocxFile);
    formData.append('title', docxTitle || stagedDocxFile.name.replace(/\.docx$/i, ''));
    formData.append('section', docxSection);
    formData.append('enableDesmos', String(enableDesmos));
    formData.append('trackTabSwitch', String(trackTabSwitch));
    const res = await fetch('/api/exams/import', { method: 'POST', body: formData });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã lưu thành công đề "${data.exam.title}"!`);
      setStagedDocxFile(null);
      setDocxQuestions([]);
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi lưu đề .docx.');
    }
  }

  const previewList: PreviewQuestion[] =
    docxQuestions.length > 0
      ? docxQuestions
      : stagedJsonQuestions.length > 0
      ? stagedJsonQuestions
      : parsedTextPreview;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Ngân hàng đề &amp; Live Preview LaTeX</h1>
          <p className="text-sm text-slate-500">
            Nhập đề JSON v5 hoặc paste text SatParser kèm xem trước công thức KaTeX (chống lỗi $) + cấu hình Desmos &amp; Anti-cheat.
          </p>
        </div>
        {status && (
          <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
            {status}
          </div>
        )}
      </div>

      {/* Config Switches */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-6 text-xs font-bold text-slate-800">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={enableDesmos}
            onChange={(e) => setEnableDesmos(e.target.checked)}
          />
          Bật máy tính đồ thị Desmos cho đề này
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={trackTabSwitch}
            onChange={(e) => setTrackTabSwitch(e.target.checked)}
          />
          Theo dõi số lần rời tab (Anti-cheat)
        </label>
      </div>

      {/* Side-by-side Import + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="font-bold text-sm text-slate-800">
              Cách 1: Nhập file Word (.docx) — OMML, Gạch chân đáp án, Ảnh &amp; Lời giải
            </h2>
            <input
              type="file"
              accept=".docx"
              onChange={handleDocxSelect}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-amber-500 file:text-[#003366] cursor-pointer"
            />
            {stagedDocxFile && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={docxTitle}
                    onChange={(e) => setDocxTitle(e.target.value)}
                    placeholder="Tên đề thi"
                    className="col-span-2 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                  <select
                    value={docxSection}
                    onChange={(e) => setDocxSection(e.target.value as 'rw' | 'math')}
                    className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="math">Toán học</option>
                    <option value="rw">Đọc &amp; Viết</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleCommitDocx}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                >
                  Lưu đề .docx ({docxQuestions.length} câu) vào Ngân hàng đề →
                </button>
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="font-bold text-sm text-slate-800">Cách 2: Nhập file JSON (sat-bluebook-ducan v5)</h2>
            <input
              type="file"
              accept=".json"
              onChange={handleJsonSelect}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#003366] file:text-white cursor-pointer"
            />
            {stagedJsonBank && (
              <button
                type="button"
                onClick={handleCommitJson}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer"
              >
                Lưu đề JSON vào Ngân hàng đề →
              </button>
            )}
          </div>

          <form onSubmit={handleTextImport} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h2 className="font-bold text-sm text-slate-800">Cách 3: Paste văn bản chuẩn SatParser</h2>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
                placeholder="Tên đề thi"
                className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <select
                value={textSection}
                onChange={(e) => setTextSection(e.target.value as 'rw' | 'math')}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
              >
                <option value="math">Toán học</option>
                <option value="rw">Đọc &amp; Viết</option>
              </select>
            </div>
            <textarea
              required
              rows={7}
              value={textSource}
              onChange={(e) => setTextSource(e.target.value)}
              placeholder={'Câu 1:\nA shirt costs $20 to $50. Solve $x^2 + 3x = 10$.\nA. $2$\nB. $3$\nC. $4$\nD. $5$\nĐáp án: A'}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
            />
            <button className="px-4 py-2 rounded-lg bg-[#003366] text-[#FFD700] font-black text-xs cursor-pointer">
              Phân tích &amp; Lưu đề
            </button>
          </form>
        </div>

        {/* Live Preview KaTeX */}
        <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 max-h-[560px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="font-bold text-sm text-[#003366]">
              Live Preview (KaTeX + SVG + Bảo toàn $)
            </h2>
            <span className="text-xs text-slate-400">{previewList.length} câu</span>
          </div>
          {previewList.length === 0 ? (
            <p className="text-xs text-slate-400">
              Dán văn bản hoặc chọn file JSON ở bên trái để xem trước công thức toán học ngay lập tức.
            </p>
          ) : (
            <div className="space-y-4">
              {previewList.map((q, idx) => (
                <div key={idx} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-[#003366]">
                    Câu {idx + 1} ({q.type.toUpperCase()}) — Đáp án: {q.correct || '—'}
                    {q.skill && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px]">
                        {q.skill}
                      </span>
                    )}
                  </div>
                  {q.stimulus && <MathContent className="text-slate-700" html={q.stimulus} />}
                  <MathContent className="font-semibold text-slate-900" html={q.stem} />
                  {q.type === 'mcq' && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {(['A', 'B', 'C', 'D'] as const).map((k) => (
                        <div key={k} className="p-1.5 rounded bg-white border border-slate-200 flex gap-1">
                          <b>{k}.</b>
                          <MathContent html={q.options?.[k] || ''} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Exam List */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-3">Danh sách đề thi ({exams.length})</h2>
        <div className="space-y-2">
          {exams.map((ex) => {
            const totalQ = ex.modules.reduce((acc, m) => acc + m._count.questions, 0);
            const mins = ex.modules[0]?.timeLimitMin || 32;
            return (
              <div
                key={ex.id}
                className="p-3.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50"
              >
                <div>
                  <div className="font-bold text-slate-900">{ex.title}</div>
                  <div className="text-xs text-slate-500">
                    Section: <b>{ex.section.toUpperCase()}</b> · {totalQ} câu · {mins} phút
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleExamFlag(ex, 'enableDesmos')}
                    className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                      ex.enableDesmos
                        ? 'bg-blue-100 text-[#003366]'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    Desmos: {ex.enableDesmos ? 'Bật' : 'Tắt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleExamFlag(ex, 'trackTabSwitch')}
                    className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                      ex.trackTabSwitch
                        ? 'bg-red-100 text-red-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    Rời tab: {ex.trackTabSwitch ? 'Theo dõi' : 'Tắt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateExam(ex.id)}
                    className="px-3 py-1 rounded bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Sao chép đề
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
