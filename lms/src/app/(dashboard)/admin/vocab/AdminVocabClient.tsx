'use client';

import { useEffect, useMemo, useState } from 'react';
import { parseBulkVocabLines, type VocabSetWord } from '@/lib/sat/vocab-sets';

interface AdminVocabSet {
  id: string;
  title: string;
  description: string;
  classId: string | null;
  className: string;
  words: VocabSetWord[];
  wordCount: number;
  activeLearners: number;
  completedStudents: number;
  createdAt: string;
}

const SAMPLE_BULK = `ephemeral | phù du, ngắn ngủi | /ɪˈfem.ər.əl/ | Social media fame is often ephemeral.
ubiquitous | có mặt ở khắp nơi | /juːˈbɪk.wɪ.təs/ | Smartphones have become ubiquitous in modern classrooms.
pragmatic | thực tế, thực dụng | /præɡˈmæt.ɪk/ | We need a pragmatic approach to raise our SAT score.
ambivalent | mâu thuẫn, lưỡng lự | /æmˈbɪv.ə.lənt/ | The author seems ambivalent about the new policy.`;

export function AdminVocabClient() {
  const [sets, setSets] = useState<AdminVocabSet[]>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const previewWords = useMemo(() => parseBulkVocabLines(bulkText), [bulkText]);

  async function load() {
    const res = await fetch('/api/admin/vocab-sets');
    if (!res.ok) return;
    const data = await res.json();
    setSets(data.sets || []);
    setClasses(data.classes || []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    if (!title.trim() || previewWords.length === 0) {
      setMsg('Nhập tên bộ từ và ít nhất 1 từ vựng.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/vocab-sets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          classId: classId || null,
          words: previewWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Không tạo được bộ từ.');
        return;
      }
      setTitle('');
      setDescription('');
      setBulkText('');
      setMsg(`Đã giao bộ từ "${data.set.title}" (${previewWords.length} từ)!`);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`Xóa bộ từ "${name}"?`)) return;
    const res = await fetch(`/api/admin/vocab-sets?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setMsg(`Đã xóa bộ từ "${name}".`);
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#003366]">Giao Bộ Từ Vựng SAT Theo Buổi Học</h1>
        <p className="text-sm text-slate-500 mt-1">
          Tạo danh sách từ vựng theo buổi/lớp; học sinh học Flashcard, nghe phát âm và làm Quiz trực tiếp tại mục Từ vựng.
        </p>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-sm font-semibold text-[#003366]">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold text-[#003366]">+ Tạo bộ từ vựng mới</h2>
          <button
            type="button"
            onClick={() => setBulkText(SAMPLE_BULK)}
            className="text-xs font-bold text-[#004488] underline cursor-pointer"
          >
            Điền dữ liệu mẫu
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tên bộ từ (VD: Vocab Buổi 4 — Craft & Structure)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">Giao cho tất cả học sinh</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp: {c.name}
              </option>
            ))}
          </select>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ghi chú ngắn (tùy chọn)"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">
            Danh sách từ (mỗi dòng 1 từ, định dạng: <code>từ | nghĩa | phiên âm | ví dụ</code> hoặc <code>từ - nghĩa</code>)
          </label>
          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="ephemeral | phù du, ngắn ngủi | /ɪˈfem.ər.əl/ | Fame is ephemeral."
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono"
          />
        </div>

        {previewWords.length > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-xs font-bold text-[#004488] mb-2">
              Xem trước nhận diện: {previewWords.length} từ
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {previewWords.map((w) => (
                <span
                  key={w.word}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs"
                >
                  <strong className="text-[#003366]">{w.word}</strong> — {w.meaning}
                </span>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-[#004488] hover:bg-[#003366] text-white font-bold text-sm cursor-pointer"
        >
          {saving ? 'Đang lưu...' : `Giao bộ từ (${previewWords.length} từ)`}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="font-extrabold text-[#003366]">
          Danh sách bộ từ đã giao ({sets.length})
        </h2>
        {sets.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 text-sm text-slate-500">
            Chưa có bộ từ vựng nào được giao.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sets.map((s) => (
              <article
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-[#003366]">{s.title}</h3>
                    <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#004488] border border-blue-200 text-xs font-bold">
                      {s.wordCount} từ
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Phạm vi: <strong>{s.className}</strong>
                    {s.description ? ` · ${s.description}` : ''}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {s.words.slice(0, 8).map((w) => (
                      <span
                        key={w.word}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                      >
                        {w.word}
                      </span>
                    ))}
                    {s.words.length > 8 && (
                      <span className="text-[11px] text-slate-400">+{s.words.length - 8} từ</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                  <span className="text-slate-600">
                    Đang học: <strong>{s.activeLearners}</strong> · Hoàn thành 100%:{' '}
                    <strong className="text-emerald-700">{s.completedStudents}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id, s.title)}
                    className="text-red-600 font-bold hover:underline cursor-pointer"
                  >
                    Xóa
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
