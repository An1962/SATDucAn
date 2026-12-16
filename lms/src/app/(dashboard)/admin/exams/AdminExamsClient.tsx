'use client';

import { useEffect, useState } from 'react';

interface ExamRow {
  id: string;
  title: string;
  section: string;
  examType: string;
  createdAt: string;
  modules: Array<{
    id: string;
    timeLimitMin: number;
    _count: { questions: number };
  }>;
}

export function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [status, setStatus] = useState('');
  const [textTitle, setTextTitle] = useState('');
  const [textSection, setTextSection] = useState<'rw' | 'math'>('rw');
  const [textSource, setTextSource] = useState('');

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

  async function handleJsonUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Đang nhập đề JSON v5...');
    try {
      const content = await file.text();
      const parsed = JSON.parse(content);
      const res = await fetch('/api/exams/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'json', bank: parsed }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus(`Đã nhập thành công đề "${data.exam.title}".`);
        loadExams();
      } else {
        setStatus(data.error || 'Lỗi nhập JSON.');
      }
    } catch {
      setStatus('File JSON không hợp lệ.');
    }
    e.target.value = '';
  }

  async function handleTextImport(e: React.FormEvent) {
    e.preventDefault();
    setStatus('Đang phân tích văn bản...');
    const res = await fetch('/api/exams/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'text',
        title: textTitle,
        section: textSection,
        source: textSource,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`Đã nhập đề "${data.exam.title}".`);
      setTextTitle('');
      setTextSource('');
      loadExams();
    } else {
      setStatus(data.error || 'Lỗi nhập đề.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Ngân hàng đề (Chuẩn SATDucAn v5)</h1>
          <p className="text-sm text-slate-500">
            Hỗ trợ file JSON xuất từ SATDucAn (bảo toàn SVG inline & tự tách ảnh base64 lớn) hoặc paste text.
          </p>
        </div>
        {status && (
          <div className="px-4 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
            {status}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-800">Nhập file JSON (sat-bluebook-ducan v5)</h2>
          <p className="text-xs text-slate-500">
            Chọn file <code>.json</code> export từ webtest gốc. Thẻ <code>&lt;svg&gt;</code> được giữ nguyên, ảnh base64 ≥ 16 KB sẽ tự động lưu vào <code>uploads/</code>.
          </p>
          <input
            type="file"
            accept=".json"
            onChange={handleJsonUpload}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-bold file:bg-[#003366] file:text-white hover:file:bg-[#004488] cursor-pointer"
          />
        </div>

        <form onSubmit={handleTextImport} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-800">Nhập nhanh từ văn bản (SatParser)</h2>
          <div className="grid grid-cols-3 gap-2">
            <input
              value={textTitle}
              onChange={(e) => setTextTitle(e.target.value)}
              placeholder="Tên đề thi"
              className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <select
              value={textSection}
              onChange={(e) => setTextSection(e.target.value as 'rw' | 'math')}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="rw">Đọc & Viết</option>
              <option value="math">Toán học</option>
            </select>
          </div>
          <textarea
            required
            rows={4}
            value={textSource}
            onChange={(e) => setTextSource(e.target.value)}
            placeholder={'Câu 1:\nBài đọc: ...\nCâu hỏi: ...\nA. ...\nB. ...\nC. ...\nD. ...\nĐáp án: A'}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
          />
          <button className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-sm hover:bg-[#004488] cursor-pointer">
            Phân tích & Lưu đề
          </button>
        </form>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-3">Danh sách đề thi ({exams.length})</h2>
        <div className="space-y-2">
          {exams.map((ex) => {
            const totalQ = ex.modules.reduce((acc, m) => acc + m._count.questions, 0);
            const mins = ex.modules[0]?.timeLimitMin || 32;
            return (
              <div key={ex.id} className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between bg-slate-50">
                <div>
                  <div className="font-bold text-slate-900">{ex.title}</div>
                  <div className="text-xs text-slate-500">
                    Section: <b>{ex.section.toUpperCase()}</b> · {totalQ} câu · {mins} phút
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-400">{ex.id}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
