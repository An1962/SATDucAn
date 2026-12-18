'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { escapeHTML } from '@/lib/sat/sanitizer';
import { MathContent } from '@/components/MathContent';
import { SatParser } from '@/lib/sat/parser';
import { BankQuestionItem } from '@/components/admin/QuestionBankModal';
import {
  EditableQuestionData,
  QuestionFormModal,
} from '@/components/admin/QuestionFormModal';

interface ExamRow {
  id: string;
  title: string;
  section: string;
  examType: string;
  enableDesmos: boolean;
  trackTabSwitch: boolean;
  createdAt: string;
  linkedCourses?: Array<{ id: string; title: string }>;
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

function parseOptions(json: string): { A: string; B: string; C: string; D: string } {
  try {
    const p = JSON.parse(json || '{}');
    return { A: p.A || '', B: p.B || '', C: p.C || '', D: p.D || '' };
  } catch {
    return { A: '', B: '', C: '', D: '' };
  }
}

export function AdminExamsClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'exams' | 'bank'>('exams');
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [status, setStatus] = useState('');

  // Tab 1 filters & Create/Import drawer
  const [examSearch, setExamSearch] = useState('');
  const [filterExamType, setFilterExamType] = useState('all');
  const [filterSection, setFilterSection] = useState('all');
  const [showCreatePanel, setShowCreatePanel] = useState(false);

  // Import / Create form state
  const [emptyTitle, setEmptyTitle] = useState('');
  const [emptySection, setEmptySection] = useState<'rw' | 'math' | 'full'>('math');
  const [emptyType, setEmptyType] = useState<'homework' | 'topical' | 'full_sat'>('homework');
  const [textTitle, setTextTitle] = useState('');
  const [textSection, setTextSection] = useState<'rw' | 'math'>('math');
  const [textSource, setTextSource] = useState('');
  const [enableDesmos, setEnableDesmos] = useState(true);
  const [trackTabSwitch, setTrackTabSwitch] = useState(false);

  const [stagedJsonBank, setStagedJsonBank] = useState<Record<string, unknown> | null>(null);
  const [stagedJsonQuestions, setStagedJsonQuestions] = useState<PreviewQuestion[]>([]);
  const [stagedDocxFile, setStagedDocxFile] = useState<File | null>(null);
  const [docxTitle, setDocxTitle] = useState('');
  const [docxSection, setDocxSection] = useState<'rw' | 'math'>('math');
  const [docxQuestions, setDocxQuestions] = useState<PreviewQuestion[]>([]);

  // Exam Preview modal (Tab 1)
  const [previewExamTitle, setPreviewExamTitle] = useState('');
  const [previewExamQuestions, setPreviewExamQuestions] = useState<
    Array<{ id: string; type: string; skill: string; stimulusHtml: string; stemHtml: string; optionsJson: string; correctAnswer: string }>
  >([]);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Tab 2 Question Bank Search state
  const [q, setQ] = useState('');
  const [bankSection, setBankSection] = useState('');
  const [bankType, setBankType] = useState('');
  const [bankSkill, setBankSkill] = useState('');
  const [bankDifficulty, setBankDifficulty] = useState('');
  const [bankExamId, setBankExamId] = useState('');
  const [bankPage, setBankPage] = useState(1);
  const [bankItems, setBankItems] = useState<BankQuestionItem[]>([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [bankTotalPages, setBankTotalPages] = useState(1);
  const [bankSkills, setBankSkills] = useState<string[]>([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [targetExamByQuestion, setTargetExamByQuestion] = useState<Record<string, string>>({});

  // Tab 2 Modals (Teach/Present + Edit)
  const [presentItem, setPresentItem] = useState<BankQuestionItem | null>(null);
  const [presentReveal, setPresentReveal] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<EditableQuestionData | null>(null);

  async function loadExams() {
    const res = await fetch('/api/exams');
    const data = await res.json();
    if (res.ok) setExams(data.exams || []);
  }

  const loadBank = useCallback(async () => {
    setBankLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (bankSection) sp.set('section', bankSection);
      if (bankType) sp.set('type', bankType);
      if (bankSkill) sp.set('skill', bankSkill);
      if (bankDifficulty) sp.set('difficulty', bankDifficulty);
      if (bankExamId) sp.set('examId', bankExamId);
      sp.set('page', String(bankPage));
      sp.set('limit', '15');

      const res = await fetch(`/api/admin/questions?${sp.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setBankItems(data.questions || []);
        setBankTotal(data.pagination?.total || 0);
        setBankTotalPages(data.pagination?.totalPages || 1);
        if (data.facets?.skills) setBankSkills(data.facets.skills);
      }
    } finally {
      setBankLoading(false);
    }
  }, [q, bankSection, bankType, bankSkill, bankDifficulty, bankExamId, bankPage]);

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (activeTab === 'bank') {
      loadBank();
    }
  }, [activeTab, loadBank]);

  const parsedTextPreview = useMemo<PreviewQuestion[]>(() => {
    if (!textSource.trim()) return [];
    return SatParser.parse(textSource).questions.slice(0, 15).map((item) => ({
      type: item.type,
      stimulus: item.stimulus,
      stem: item.stem,
      options: item.options,
      correct: item.correct,
    }));
  }, [textSource]);

  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      if (filterExamType !== 'all' && ex.examType !== filterExamType) return false;
      if (filterSection !== 'all' && ex.section !== filterSection) return false;
      if (examSearch.trim()) {
        const needle = examSearch.trim().toLowerCase();
        if (!ex.title.toLowerCase().includes(needle) && !ex.id.toLowerCase().includes(needle)) {
          return false;
        }
      }
      return true;
    });
  }, [exams, examSearch, filterExamType, filterSection]);

  async function handleCreateEmpty(e: React.FormEvent) {
    e.preventDefault();
    if (!emptyTitle.trim()) return;
    setStatus('Đang tạo mã đề trống...');
    const res = await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_empty',
        title: emptyTitle.trim(),
        section: emptySection,
        examType: emptyType,
        enableDesmos,
        trackTabSwitch,
      }),
    });
    const d = await res.json();
    if (res.ok && d.exam) {
      router.push(`/admin/exams/${d.exam.id}/edit`);
    } else {
      setStatus(d.error || 'Lỗi tạo mã đề.');
    }
  }

  async function handleJsonSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    try {
      const parsed = JSON.parse(content);
      const list = Array.isArray(parsed) ? parsed : parsed?.questions || [];
      setStagedDocxFile(null);
      setDocxQuestions([]);
      setStagedJsonBank(parsed);
      setStagedJsonQuestions(list);
      setStatus(`Đã tải xem trước ${list.length} câu từ JSON (${file.name}). Bấm "Lưu đề JSON" để lưu.`);
    } catch {
      setStatus('File JSON không hợp lệ.');
    }
  }

  async function handleCommitJson() {
    if (!stagedJsonBank) return;
    setStatus('Đang lưu đề JSON v5 vào database...');
    const res = await fetch('/api/exams/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'json', bank: stagedJsonBank, enableDesmos, trackTabSwitch }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã nhập thành công "${data.exam.title}"!`);
      setStagedJsonBank(null);
      setStagedJsonQuestions([]);
      setShowCreatePanel(false);
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi nhập JSON.');
    }
  }

  async function handleTextImport(e: React.FormEvent) {
    e.preventDefault();
    if (!textSource.trim()) return;
    setStatus('Đang phân tích & lưu đề từ SatParser...');
    const res = await fetch('/api/exams/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'text',
        title: textTitle || 'Đề SAT mới',
        section: textSection,
        text: textSource,
        enableDesmos,
        trackTabSwitch,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã lưu đề "${data.exam.title}"!`);
      setTextTitle('');
      setTextSource('');
      setShowCreatePanel(false);
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi parse văn bản.');
    }
  }

  async function handleDocxSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Đang phân tích file Word (.docx)...');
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
          `Đã đọc ${data.stats.total} câu từ .docx (${data.stats.mcq} MCQ, ${data.stats.spr} SPR, ${data.stats.imagesExtracted} ảnh).`,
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
    setStatus('Đang lưu đề Word (.docx)...');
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
      setShowCreatePanel(false);
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi lưu đề .docx.');
    }
  }

  async function handleDuplicate(examId: string) {
    setStatus('Đang sao chép đề...');
    const res = await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate', examId }),
    });
    if (res.ok) {
      setStatus('Đã nhân bản mã đề thành công!');
      loadExams();
    }
  }

  async function handleDeleteExam(examId: string, examTitle: string) {
    if (!confirm(`Xóa mã đề "${examTitle}"? Các bài học đang gắn sẽ được gỡ liên kết.`)) return;
    const res = await fetch(`/api/admin/exams/${examId}`, { method: 'DELETE' });
    if (res.ok) {
      setStatus(`Đã xóa mã đề "${examTitle}".`);
      loadExams();
    } else {
      const d = await res.json().catch(() => ({}));
      setStatus(d.error || 'Không thể xóa mã đề.');
    }
  }

  async function handlePreviewExam(examId: string) {
    const res = await fetch(`/api/admin/exams/${examId}`);
    const d = await res.json();
    if (res.ok && d.exam) {
      setPreviewExamTitle(d.exam.title);
      const allQs = (d.exam.modules || []).flatMap((m: { questions: unknown[] }) => m.questions || []);
      setPreviewExamQuestions(allQs);
      setPreviewModalOpen(true);
    }
  }

  async function handleCloneBankQuestionToExam(questionId: string) {
    const targetExamId = targetExamByQuestion[questionId] || exams[0]?.id;
    if (!targetExamId) return;
    const res = await fetch(`/api/admin/exams/${targetExamId}/questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'clone_from_bank', questionIds: [questionId] }),
    });
    if (res.ok) {
      const exTitle = exams.find((x) => x.id === targetExamId)?.title || targetExamId;
      setStatus(`Đã thêm bản sao câu hỏi vào mã đề "${exTitle}".`);
    }
  }

  async function handleSaveBankQuestion(data: EditableQuestionData) {
    if (!data.id) return;
    const res = await fetch(`/api/admin/questions/${data.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      setStatus('Đã cập nhật câu hỏi trong Ngân hàng.');
      loadBank();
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
      {/* Header + Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Ngân hàng Đề thi &amp; Câu hỏi</h1>
          <p className="text-sm text-slate-500">
            Quản lý mã đề thi Bluebook (Word .docx / JSON v5 / Text) và tra cứu toàn bộ kho câu hỏi LaTeX/SVG.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status && (
            <div className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
              {status}
            </div>
          )}
          <button
            onClick={() => {
              setActiveTab('exams');
              setShowCreatePanel((v) => !v);
            }}
            className="px-4 py-2.5 rounded-lg bg-[#004488] text-white text-xs font-bold hover:bg-[#003366]"
          >
            {showCreatePanel ? 'Đóng khung tạo/import' : '+ Tạo / Import mã đề mới'}
          </button>
        </div>
      </div>

      {/* 2 Big Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('exams')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition ${
            activeTab === 'exams'
              ? 'border-[#004488] text-[#004488]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          1. Quản lý theo Mã đề ({exams.length})
        </button>
        <button
          onClick={() => setActiveTab('bank')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition ${
            activeTab === 'bank'
              ? 'border-[#004488] text-[#004488]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          2. Tra cứu Ngân hàng Câu hỏi (Question Bank)
        </button>
      </div>

      {/* TAB 1: EXAM SETS */}
      {activeTab === 'exams' && (
        <div className="space-y-5">
          {showCreatePanel && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="font-bold text-sm text-[#003366]">Tạo mã đề trống (thêm lẻ từng câu)</div>
                  <form onSubmit={handleCreateEmpty} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input
                      value={emptyTitle}
                      onChange={(e) => setEmptyTitle(e.target.value)}
                      placeholder="Tên mã đề mới..."
                      required
                      className="sm:col-span-3 px-3 py-2 border border-slate-300 rounded-lg"
                    />
                    <select
                      value={emptyType}
                      onChange={(e) => setEmptyType(e.target.value as 'homework' | 'topical' | 'full_sat')}
                      className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="homework">BTVN</option>
                      <option value="topical">Chuyên đề</option>
                      <option value="full_sat">Full SAT</option>
                    </select>
                    <select
                      value={emptySection}
                      onChange={(e) => setEmptySection(e.target.value as 'rw' | 'math' | 'full')}
                      className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="math">Math</option>
                      <option value="rw">RW</option>
                      <option value="full">Full SAT</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                    >
                      Tạo &amp; Mở Editor
                    </button>
                  </form>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="font-bold text-sm text-[#003366]">Cách 1: Nhập file Word (.docx)</div>
                  <input
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleDocxSelect}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700"
                  />
                  {stagedDocxFile && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <input
                          value={docxTitle}
                          onChange={(e) => setDocxTitle(e.target.value)}
                          placeholder="Tên đề..."
                          className="col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                        />
                        <select
                          value={docxSection}
                          onChange={(e) => setDocxSection(e.target.value as 'rw' | 'math')}
                          className="px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="math">Math</option>
                          <option value="rw">RW</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={handleCommitDocx}
                        className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                      >
                        Lưu {docxQuestions.length} câu từ .docx
                      </button>
                    </div>
                  )}
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="font-bold text-sm text-[#003366]">Cách 2: Nhập file JSON v5</div>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleJsonSelect}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700"
                  />
                  {stagedJsonBank && (
                    <button
                      type="button"
                      onClick={handleCommitJson}
                      className="w-full py-2 rounded-lg bg-[#004488] text-white text-xs font-bold"
                    >
                      Lưu {stagedJsonQuestions.length} câu từ JSON
                    </button>
                  )}
                </div>

                <form onSubmit={handleTextImport} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="font-bold text-sm text-[#003366]">Cách 3: Paste text SatParser</div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={textTitle}
                      onChange={(e) => setTextTitle(e.target.value)}
                      placeholder="Tên đề..."
                      required
                      className="col-span-2 px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                    <select
                      value={textSection}
                      onChange={(e) => setTextSection(e.target.value as 'rw' | 'math')}
                      className="px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="math">Math</option>
                      <option value="rw">RW</option>
                    </select>
                  </div>
                  <textarea
                    rows={5}
                    value={textSource}
                    onChange={(e) => setTextSource(e.target.value)}
                    placeholder="Câu 1: ..."
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={enableDesmos} onChange={(e) => setEnableDesmos(e.target.checked)} />
                      Bật Desmos
                    </label>
                    <label className="flex items-center gap-1.5 font-semibold">
                      <input type="checkbox" checked={trackTabSwitch} onChange={(e) => setTrackTabSwitch(e.target.checked)} />
                      Theo dõi rời tab
                    </label>
                  </div>
                  <button type="submit" className="w-full py-2 rounded-lg bg-[#004488] text-white font-bold">
                    Lưu đề từ văn bản
                  </button>
                </form>
              </div>

              {/* Live Preview */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 max-h-[680px] overflow-y-auto space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="font-bold text-sm text-[#003366]">Live Preview (KaTeX + SVG)</h2>
                  <span className="text-xs text-slate-400">{previewList.length} câu</span>
                </div>
                {previewList.length === 0 ? (
                  <p className="text-xs text-slate-400">Chọn file .docx / .json hoặc paste text để xem trước.</p>
                ) : (
                  previewList.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                      <div className="font-bold text-[#003366]">
                        Câu {idx + 1} ({item.type.toUpperCase()}) — Đáp án: {item.correct || '—'}
                      </div>
                      {item.stimulus && <MathContent html={item.stimulus} />}
                      <MathContent className="font-semibold" html={item.stem} />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Filter bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
            <input
              value={examSearch}
              onChange={(e) => setExamSearch(e.target.value)}
              placeholder="Tìm theo tên hoặc mã đề..."
              className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-lg"
            />
            <select
              value={filterExamType}
              onChange={(e) => setFilterExamType(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Tất cả loại đề</option>
              <option value="full_sat">Full SAT</option>
              <option value="topical">Chuyên đề</option>
              <option value="homework">BTVN</option>
            </select>
            <select
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Tất cả phần thi</option>
              <option value="rw">Reading &amp; Writing</option>
              <option value="math">Math</option>
              <option value="full">Full SAT</option>
            </select>
          </div>

          {/* Exam list */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExams.map((ex) => {
              const totalQ = ex.modules.reduce((acc, m) => acc + m._count.questions, 0);
              return (
                <div
                  key={ex.id}
                  className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-base text-slate-900">{ex.title}</h3>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono">
                        {ex.section.toUpperCase()} · {ex.examType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                      <span>{ex.modules.length} module</span>
                      <span>·</span>
                      <span className="font-bold text-slate-800">{totalQ} câu hỏi</span>
                      <span>·</span>
                      <span>Desmos: {ex.enableDesmos ? 'Bật' : 'Tắt'}</span>
                      <span>·</span>
                      <span>Anti-cheat: {ex.trackTabSwitch ? 'Bật' : 'Tắt'}</span>
                    </div>
                    {ex.linkedCourses && ex.linkedCourses.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {ex.linkedCourses.map((c) => (
                          <span
                            key={c.id}
                            className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-[11px] font-semibold"
                          >
                            Khóa: {c.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 text-xs">
                    <Link
                      href={`/admin/exams/${ex.id}/edit`}
                      className="px-3.5 py-2 rounded-lg bg-[#004488] text-white font-bold hover:bg-[#003366]"
                    >
                      Chỉnh sửa đề
                    </Link>
                    <button
                      onClick={() => handlePreviewExam(ex.id)}
                      className="px-3 py-2 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Xem thử
                    </button>
                    <button
                      onClick={() => handleDuplicate(ex.id)}
                      className="px-3 py-2 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Sao chép
                    </button>
                    <button
                      onClick={() => handleDeleteExam(ex.id, ex.title)}
                      className="ml-auto px-3 py-2 rounded-lg bg-red-50 text-red-700 font-bold hover:bg-red-100"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: QUESTION BANK SEARCH */}
      {activeTab === 'bank' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-2 md:grid-cols-6 gap-2.5 text-xs">
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setBankPage(1);
              }}
              placeholder="Tìm từ khóa, câu hỏi, đáp án, lời giải..."
              className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg"
            />
            <select
              value={bankSection}
              onChange={(e) => {
                setBankSection(e.target.value);
                setBankPage(1);
              }}
              className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">RW &amp; Math</option>
              <option value="rw">Reading &amp; Writing</option>
              <option value="math">Math</option>
            </select>
            <select
              value={bankType}
              onChange={(e) => {
                setBankType(e.target.value);
                setBankPage(1);
              }}
              className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">MCQ &amp; SPR</option>
              <option value="mcq">MCQ</option>
              <option value="spr">SPR</option>
            </select>
            <select
              value={bankSkill}
              onChange={(e) => {
                setBankSkill(e.target.value);
                setBankPage(1);
              }}
              className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Tất cả kỹ năng (Skill)</option>
              {bankSkills.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={bankDifficulty}
              onChange={(e) => {
                setBankDifficulty(e.target.value);
                setBankPage(1);
              }}
              className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Mọi độ khó</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              value={bankExamId}
              onChange={(e) => {
                setBankExamId(e.target.value);
                setBankPage(1);
              }}
              className="col-span-2 md:col-span-3 px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Tất cả mã đề trong hệ thống</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
            <div className="col-span-2 md:col-span-3 flex items-center justify-end text-slate-500">
              Tìm thấy <b className="mx-1 text-slate-900">{bankTotal}</b> câu hỏi
            </div>
          </div>

          {bankLoading ? (
            <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
              Đang tìm kiếm trong Ngân hàng câu hỏi...
            </div>
          ) : bankItems.length === 0 ? (
            <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-400">
              Không tìm thấy câu hỏi nào phù hợp.
            </div>
          ) : (
            <div className="space-y-3">
              {bankItems.map((item) => {
                const opts = parseOptions(item.optionsJson);
                return (
                  <div
                    key={item.id}
                    className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">
                        {item.module.exam.title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold uppercase">
                        {item.module.section}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold uppercase">
                        {item.type}
                      </span>
                      {item.skill && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                          {item.skill}
                        </span>
                      )}
                      {item.difficulty && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                          {item.difficulty}
                        </span>
                      )}
                      <span className="ml-auto font-bold text-emerald-700">
                        Đáp án: <MathContent className="inline" html={escapeHTML(item.correctAnswer || '—')} />
                      </span>
                    </div>

                    {item.stimulusHtml && (
                      <MathContent className="text-slate-700" html={item.stimulusHtml} />
                    )}
                    <MathContent className="font-semibold text-slate-900" html={item.stemHtml} />
                    {item.type === 'mcq' && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                        {(['A', 'B', 'C', 'D'] as const).map((k) => (
                          <div key={k} className="p-1.5 rounded bg-slate-50 border border-slate-200 flex gap-1">
                            <b>{k}.</b>
                            <MathContent html={opts[k] || ''} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setPresentItem(item);
                          setPresentReveal(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#004488] text-white font-bold"
                      >
                        Xem đầy đủ &amp; Lời giải
                      </button>
                      <button
                        onClick={() => {
                          setEditingQ({
                            id: item.id,
                            type: item.type === 'spr' ? 'spr' : 'mcq',
                            skill: item.skill || '',
                            difficulty:
                              item.difficulty === 'easy' || item.difficulty === 'medium' || item.difficulty === 'hard'
                                ? item.difficulty
                                : '',
                            stimulusHtml: item.stimulusHtml || '',
                            stemHtml: item.stemHtml || '',
                            options: opts,
                            correctAnswer: item.correctAnswer || '',
                            explPassageHtml: item.explPassageHtml || '',
                            explAnswerHtml: item.explAnswerHtml || '',
                          });
                          setEditModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-bold"
                      >
                        Chỉnh sửa câu này
                      </button>
                      <div className="ml-auto flex items-center gap-1.5">
                        <select
                          value={targetExamByQuestion[item.id] || exams[0]?.id || ''}
                          onChange={(e) =>
                            setTargetExamByQuestion((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="px-2 py-1.5 border border-slate-300 rounded-lg bg-white max-w-[200px]"
                        >
                          {exams.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.title}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleCloneBankQuestionToExam(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          + Thêm vào mã đề
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  disabled={bankPage <= 1}
                  onClick={() => setBankPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  ← Trang trước
                </button>
                <span className="text-slate-600">
                  Trang {bankPage} / {bankTotalPages}
                </span>
                <button
                  disabled={bankPage >= bankTotalPages}
                  onClick={() => setBankPage((p) => Math.min(bankTotalPages, p + 1))}
                  className="px-3 py-1.5 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  Trang sau →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Presentation Modal (Tab 2) */}
      {presentItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-black text-[#003366] text-sm">{presentItem.module.exam.title}</span>
                {presentItem.skill && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                    {presentItem.skill}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPresentReveal((v) => !v)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#004488] text-white text-xs font-bold"
                >
                  {presentReveal ? 'Ẩn Đáp án & Lời giải' : 'Hiện Đáp án & Lời giải'}
                </button>
                <button
                  onClick={() => setPresentItem(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                >
                  Đóng
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              {presentItem.stimulusHtml && (
                <MathContent className="text-slate-700 border-b border-slate-100 pb-3" html={presentItem.stimulusHtml} />
              )}
              <MathContent className="font-semibold text-slate-900 text-base" html={presentItem.stemHtml} />
              {presentItem.type === 'mcq' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((k) => {
                    const opts = parseOptions(presentItem.optionsJson);
                    const isCorrect = presentReveal && presentItem.correctAnswer.toUpperCase() === k;
                    return (
                      <div
                        key={k}
                        className={`p-3 rounded-xl border flex gap-2 ${
                          isCorrect ? 'bg-emerald-50 border-emerald-500 font-semibold' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <b>{k}.</b>
                        <MathContent html={opts[k] || ''} />
                      </div>
                    );
                  })}
                </div>
              )}
              {presentReveal && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2 text-xs">
                  <div className="font-black text-[#003366] text-sm">
                    Đáp án đúng: <MathContent className="inline" html={escapeHTML(presentItem.correctAnswer || '—')} />
                  </div>
                  {presentItem.explPassageHtml && <MathContent html={presentItem.explPassageHtml} />}
                  {presentItem.explAnswerHtml ? (
                    <MathContent html={presentItem.explAnswerHtml} />
                  ) : (
                    <p className="text-slate-500 italic">Câu hỏi này chưa có lời giải chi tiết.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preview Exam Modal (Tab 1) */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-base text-[#003366]">
                Xem thử đề: {previewExamTitle} ({previewExamQuestions.length} câu)
              </h3>
              <button
                onClick={() => setPreviewModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
              >
                Đóng
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              {previewExamQuestions.map((pq, idx) => (
                <div key={pq.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-[#003366]">
                    Câu {idx + 1} ({pq.type.toUpperCase()}) — Đáp án: <MathContent className="inline" html={escapeHTML(pq.correctAnswer || '—')} />
                  </div>
                  {pq.stimulusHtml && <MathContent html={pq.stimulusHtml} />}
                  <MathContent className="font-semibold" html={pq.stemHtml} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <QuestionFormModal
        open={editModalOpen}
        initial={editingQ}
        onClose={() => setEditModalOpen(false)}
        onSave={handleSaveBankQuestion}
      />
    </div>
  );
}
