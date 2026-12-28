'use client';

import { useEffect, useState } from 'react';
import type { VocabSetWord } from '@/lib/sat/vocab-sets';

interface StudentVocabSet {
  id: string;
  title: string;
  description: string;
  className: string;
  words: VocabSetWord[];
  masteredWords: string[];
  masteredCount: number;
  total: number;
  percent: number;
  completed: boolean;
  quizBestScore: number;
}

export function AssignedVocabSets() {
  const [sets, setSets] = useState<StudentVocabSet[]>([]);
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch('/api/student/vocab-sets');
    if (!res.ok) return;
    const data = await res.json();
    setSets(data.sets || []);
  }

  useEffect(() => {
    void load();
  }, []);

  if (sets.length === 0) return null;

  const activeSet = sets.find((s) => s.id === activeSetId) || null;

  function speak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  async function toggleMastered(setItem: StudentVocabSet, word: string) {
    const lower = word.toLowerCase();
    const exists = setItem.masteredWords.some((w) => w.toLowerCase() === lower);
    const nextWords = exists
      ? setItem.masteredWords.filter((w) => w.toLowerCase() !== lower)
      : [...setItem.masteredWords, word];

    setSaving(true);
    try {
      const res = await fetch('/api/student/vocab-sets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setId: setItem.id, masteredWords: nextWords }),
      });
      if (res.ok) {
        const data = await res.json();
        setSets((prev) =>
          prev.map((s) => (s.id === setItem.id ? { ...s, ...data.progress } : s)),
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function finishQuiz(setItem: StudentVocabSet, correctCount: number) {
    const score = setItem.words.length > 0 ? Math.round((correctCount / setItem.words.length) * 100) : 0;
    setQuizDone(true);
    const res = await fetch('/api/student/vocab-sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setId: setItem.id,
        masteredWords: setItem.masteredWords,
        quizScore: score,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setSets((prev) =>
        prev.map((s) => (s.id === setItem.id ? { ...s, ...data.progress } : s)),
      );
    }
  }

  function buildQuizOptions(setItem: StudentVocabSet, idx: number): string[] {
    const correct = setItem.words[idx]?.meaning || '';
    const distractors = setItem.words
      .filter((_, i) => i !== idx)
      .map((w) => w.meaning)
      .filter((m) => m !== correct)
      .slice(0, 3);
    const opts = [correct, ...distractors];
    // Deterministic shuffle by index so options don't jump on re-render
    return opts.sort((a, b) => ((a.length + idx * 7) % 11) - ((b.length + idx * 7) % 11));
  }

  return (
    <section className="mb-6 rounded-2xl border-2 border-[#c9ddf4] bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded bg-[#004488] text-[#FFD700] text-[11px] font-extrabold uppercase tracking-wider">
            Từ vựng lớp học
          </span>
          <h2 className="text-lg font-black text-[#003366] mt-1">
            Bộ Từ Vựng SAT Thầy / Cô Giao ({sets.length})
          </h2>
        </div>
        {activeSet && (
          <button
            type="button"
            onClick={() => {
              setActiveSetId(null);
              setQuizMode(false);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
          >
            ← Danh sách bộ từ
          </button>
        )}
      </div>

      {!activeSet ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sets.map((s) => (
            <article
              key={s.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-extrabold text-[#003366] text-sm">{s.title}</h3>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                      s.completed
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-blue-100 text-[#004488]'
                    }`}
                  >
                    {s.percent}% ({s.masteredCount}/{s.total})
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {s.className}
                  {s.quizBestScore > 0 ? ` · Quiz cao nhất: ${s.quizBestScore}%` : ''}
                </p>
                <div className="mt-2 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.completed ? 'bg-emerald-500' : 'bg-[#004488]'}`}
                    style={{ width: `${s.percent}%` }}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSetId(s.id);
                    setCardIdx(0);
                    setFlipped(false);
                    setQuizMode(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#004488] text-white text-xs font-bold cursor-pointer"
                >
                  Học Flashcard
                </button>
                {s.words.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSetId(s.id);
                      setQuizMode(true);
                      setQuizIdx(0);
                      setQuizCorrect(0);
                      setQuizDone(false);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#FFD700] text-[#003366] text-xs font-black cursor-pointer"
                  >
                    Kiểm tra nhanh (Quiz)
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : quizMode ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 space-y-4">
          {quizDone ? (
            <div className="text-center space-y-3 py-4">
              <p className="text-2xl font-black text-[#003366]">
                Hoàn thành Quiz: {quizCorrect}/{activeSet.words.length} câu đúng (
                {Math.round((quizCorrect / Math.max(1, activeSet.words.length)) * 100)}%)
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuizIdx(0);
                  setQuizCorrect(0);
                  setQuizDone(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#004488] text-white text-xs font-bold cursor-pointer"
              >
                Làm lại Quiz
              </button>
            </div>
          ) : (
            (() => {
              const current = activeSet.words[quizIdx];
              const options = buildQuizOptions(activeSet, quizIdx);
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>
                      Câu {quizIdx + 1} / {activeSet.words.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => speak(current.word)}
                      className="text-[#004488] underline cursor-pointer"
                    >
                      Nghe phát âm 🔊
                    </button>
                  </div>
                  <div className="text-center py-3">
                    <div className="text-3xl font-black text-[#003366]">{current.word}</div>
                    {current.phonetic && (
                      <div className="text-sm text-slate-500 mt-1">{current.phonetic}</div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const nextCorrect = quizCorrect + (opt === current.meaning ? 1 : 0);
                          setQuizCorrect(nextCorrect);
                          if (quizIdx + 1 >= activeSet.words.length) {
                            void finishQuiz(activeSet, nextCorrect);
                          } else {
                            setQuizIdx(quizIdx + 1);
                          }
                        }}
                        className="p-3 rounded-xl bg-white border border-slate-300 hover:border-[#004488] hover:bg-blue-50 text-left text-sm font-semibold text-slate-800 cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      ) : (
        (() => {
          const current = activeSet.words[cardIdx];
          const isMastered = activeSet.masteredWords.some(
            (w) => w.toLowerCase() === current.word.toLowerCase(),
          );
          return (
            <div className="space-y-4">
              <div
                onClick={() => setFlipped((v) => !v)}
                className="min-h-[190px] rounded-2xl bg-gradient-to-br from-[#004488] to-[#003366] text-white p-6 flex flex-col items-center justify-center text-center cursor-pointer shadow-md border-b-4 border-[#FFD700]"
              >
                {!flipped ? (
                  <>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#FFD700]">
                      Thẻ {cardIdx + 1} / {activeSet.words.length} · Chạm để lật nghĩa
                    </span>
                    <div className="text-3xl sm:text-4xl font-black mt-3">{current.word}</div>
                    {current.phonetic && (
                      <div className="text-sm text-blue-200 mt-1">{current.phonetic}</div>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#FFD700]">
                      {current.word}
                    </span>
                    <div className="text-xl sm:text-2xl font-bold mt-2">{current.meaning}</div>
                    {current.example && (
                      <p className="text-sm text-blue-100 italic mt-3 max-w-lg">
                        &ldquo;{current.example}&rdquo;
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => speak(current.word)}
                    className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#003366] cursor-pointer"
                  >
                    Nghe phát âm 🔊
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleMastered(activeSet, current.word)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      isMastered
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    {isMastered ? '✓ Đã thuộc từ này' : 'Đánh dấu đã thuộc'}
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setCardIdx((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer"
                  >
                    ← Trước
                  </button>
                  <button
                    type="button"
                    disabled={cardIdx >= activeSet.words.length - 1}
                    onClick={() => {
                      setCardIdx((i) => Math.min(activeSet.words.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#004488] text-white text-xs font-bold cursor-pointer"
                  >
                    Tiếp →
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      )}
    </section>
  );
}
