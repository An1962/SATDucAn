'use client';
import { useState } from 'react';
import { MathContent } from '@/components/MathContent';
import { SatParser } from '@/lib/sat/parser';
import { textToHTML, escapeHTML } from '@/lib/sat/sanitizer';
import type { DocxParsedQuestion } from '@/lib/sat/docx-parser';

type Question = Partial<DocxParsedQuestion> & { stem: string };
type Props = {
  title?: string;
  moduleId?: string;
  examId?: string;
  desmos?: boolean;
  track?: boolean;
  onBusy?: (busy: boolean) => void;
  onSaved: (exam: { id: string; title: string; section: string }) => Promise<void> | void;
};
export function ExamImport({
  title = '',
  moduleId,
  examId,
  desmos = true,
  track = false,
  onBusy,
  onSaved,
}: Props) {
  const [name, setName] = useState(title);
  const [section, setSection] = useState('math');
  const [duration, setDuration] = useState(32);
  const [config, setConfig] = useState<Record<string, unknown>>({});
  const [enable, setEnable] = useState(desmos);
  const [monitor, setMonitor] = useState(track);
  const [raw, setRaw] = useState('');
  const [items, setItems] = useState<Question[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  function pending(value: boolean) {
    setBusy(value);
    onBusy?.(value);
  }
  function reset() {
    setItems([]);
    setMessage('');
    setConfig({});
    setMissingOnly(false);
  }
  function accept(list: Question[]) {
    if (!Array.isArray(list) || !list.length || list.some((q) => !q || typeof q.stem !== 'string'))
      throw Error('Không tìm thấy danh sách câu hỏi hợp lệ.');
    setItems(
      list.map((q) => ({
        ...q,
        correct: String(q.correct ?? '').trim(),
        type: q.type === 'spr' ? 'spr' : 'mcq',
      })),
    );
  }
  function parse(value: string, fileTitle = '') {
    reset();
    setRaw(value);
    if (!value.trim()) return;
    try {
      if (/^\s*[\[{]/.test(value)) {
        const data = JSON.parse(value);
        const settings = data.config || {};
        accept(Array.isArray(data) ? data : data.questions);
        setConfig(settings);
        setName(title || settings.title || data.title || fileTitle);
        if (['math', 'rw'].includes(settings.section)) setSection(settings.section);
        if (Number(settings.timeLimit) > 0) setDuration(Number(settings.timeLimit));
      } else {
        const result = SatParser.parse(value);
        accept(
          result.questions.map((q) => ({
            ...q,
            stem: textToHTML(q.stem),
            stimulus: textToHTML(q.stimulus),
            explAnswer: textToHTML(q.explAnswer),
            options: {
              A: textToHTML(q.options.A),
              B: textToHTML(q.options.B),
              C: textToHTML(q.options.C),
              D: textToHTML(q.options.D),
            },
          })),
        );
        setMessage(
          result.issues
            .map((i) => i.message)
            .slice(0, 3)
            .join(' · '),
        );
      }
    } catch {
      setItems([]);
      setMessage('Kiểm tra định dạng JSON v5 hoặc bắt đầu bằng “Câu 1:”.');
    }
  }
  async function read(file: File) {
    if (busy) return;
    pending(true);
    reset();
    setRaw('');
    try {
      const label = file.name.replace(/\.[^.]+$/, '');
      if (/\.json$/i.test(file.name)) {
        parse(await file.text(), label);
        return;
      }
      if (!/\.docx$/i.test(file.name)) throw Error('Chọn tệp .docx hoặc .json');
      const form = new FormData();
      form.set('previewOnly', '1');
      form.set('file', file);
      const res = await fetch('/api/exams/import', { method: 'POST', body: form });
      if (res.status === 413) throw Error('Tệp vượt giới hạn máy chủ. Hãy tách theo module.');
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      accept(data.questions);
      setName(title || label);
      setMessage(data.warnings?.join(' ') || '');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không đọc được tệp.');
    } finally {
      pending(false);
    }
  }
  const missing = (q: Question) => !q.correct || (q.type === 'mcq' && !/^[A-D]$/i.test(q.correct));
  const gaps = items.flatMap((q, i) => (missing(q) ? [i + 1] : []));
  const mcq = items.filter((q) => q.type === 'mcq').length;
  const media = items
    .map((q) => [q.stimulus, q.stem, ...Object.values(q.options || {}), q.explAnswer, q.explPassage].join(''))
    .join('');
  async function save() {
    if (gaps.length && !confirm('Có câu thiếu đáp án. Lưu để chỉnh sửa tiếp?')) return;
    pending(true);
    setMessage('');
    try {
      const bank = { questions: items, config: { ...config, title: name, section, timeLimit: duration } };
      const body = moduleId
        ? { mode: 'import_append', moduleId, bank }
        : {
            mode: 'json',
            bank,
            title: name,
            section,
            timeLimit: duration,
            enableDesmos: enable,
            trackTabSwitch: monitor,
          };
      const res = await fetch(moduleId ? '/api/admin/exams/' + examId + '/questions' : '/api/exams/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 413) throw Error('Dữ liệu ảnh quá lớn. Hãy chia tệp theo module.');
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Không lưu được đề.');
      await onSaved(data.exam);
      reset();
      setRaw('');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Lỗi lưu đề.');
    } finally {
      pending(false);
    }
  }
  return (
    <fieldset
      className="panel space-y-4 min-w-0"
      disabled={busy}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <h2>{moduleId ? 'Nối câu vào module hiện tại' : 'Nhập và kiểm tra đề'}</h2>
      <label
        className="block rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 p-5 text-center cursor-pointer"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]);
        }}
      >
        <b>Kéo thả hoặc chọn Word (.docx), JSON v5</b>
        <input
          type="file"
          accept=".docx,.json"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) read(file);
            e.target.value = '';
          }}
        />
      </label>
      <textarea
        className="w-full"
        rows={3}
        value={raw}
        onChange={(e) => parse(e.target.value)}
        placeholder="Dán JSON v5 hoặc văn bản bắt đầu bằng Câu 1: …"
      />
      {!moduleId && (
        <div className="bar">
          <input
            className="flex-1 basis-48"
            placeholder="Tên đề"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="math">Math</option>
            <option value="rw">Reading & Writing</option>
          </select>
          <label>
            <input
              className="w-20"
              type="number"
              min={1}
              max={180}
              value={duration}
              onChange={(e) => setDuration(+e.target.value)}
            />{' '}
            phút
          </label>
          {!onBusy && (
            <>
              <label>
                <input type="checkbox" checked={enable} onChange={(e) => setEnable(e.target.checked)} />{' '}
                Desmos
              </label>
              <label>
                <input type="checkbox" checked={monitor} onChange={(e) => setMonitor(e.target.checked)} />{' '}
                Theo dõi rời tab
              </label>
            </>
          )}
        </div>
      )}
      <p role="status" className="text-amber-800">
        {busy ? 'Đang xử lý…' : message}
      </p>
      {!!items.length && (
        <>
          <p className="font-semibold text-blue-900">
            {items.length} câu · {mcq} MCQ · {items.length - mcq} SPR · {items.length - gaps.length} có đáp án
            · {items.filter((q) => q.explAnswer || q.explPassage).length} có lời giải ·{' '}
            {media.match(/<(?:img|svg)\b/gi)?.length || 0} hình · {media.match(/<table\b/gi)?.length || 0}{' '}
            bảng
          </p>
          {!!gaps.length && (
            <label className="block text-amber-800">
              <input
                type="checkbox"
                checked={missingOnly}
                onChange={(e) => setMissingOnly(e.target.checked)}
              />{' '}
              Lọc câu thiếu đáp án hoặc sai định dạng — {gaps.join(', ')}
            </label>
          )}
          <div className="divide-y max-h-[55vh] overflow-auto">
            {items.map((q, i) =>
              missingOnly && !missing(q) ? null : (
                <details key={i} open={i === 0 || missingOnly} className="py-3 pr-2">
                  <summary className="font-bold text-blue-950">
                    Câu {i + 1} · {q.type?.toUpperCase()} · {q.skill}{' '}
                    <span className={missing(q) ? 'text-red-700' : 'text-emerald-800'}>
                      {q.correct || 'Thiếu đáp án'}
                    </span>
                  </summary>
                  <MathContent html={(q.stimulus || '') + q.stem} />
                  {q.type === 'mcq' &&
                    Object.entries(q.options || {}).map(([k, v]) => (
                      <MathContent
                        key={k}
                        className={q.correct === k ? 'bg-emerald-50 p-2' : 'p-2'}
                        html={'<b>' + escapeHTML(k) + '. </b>' + v}
                      />
                    ))}
                  <label>
                    Đáp án{' '}
                    <input
                      value={q.correct}
                      onChange={(e) => {
                        setItems(
                          items.map((item, j) => (i === j ? { ...item, correct: e.target.value } : item)),
                        );
                        setMissingOnly(false);
                      }}
                    />
                  </label>
                  <MathContent
                    className="bg-slate-50 mt-3"
                    html={(q.explPassage || '') + (q.explAnswer || '')}
                  />
                </details>
              ),
            )}
          </div>
          <button
            type="button"
            className="action"
            disabled={
              !moduleId && (!name.trim() || duration < 1 || duration > 180 || !Number.isInteger(duration))
            }
            onClick={save}
          >
            {moduleId ? 'Nối vào module' : onBusy ? 'Lưu và gắn vào bài học' : 'Lưu và mở trình chỉnh sửa'}
          </button>
        </>
      )}
    </fieldset>
  );
}
