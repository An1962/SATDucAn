'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MathContent } from '@/components/MathContent';
import { SatParser } from '@/lib/sat/parser';

interface ErrorLogItem {
  id: string;
  userAnswer: string;
  userNote: string;
  starred: boolean;
  stage: number;
  dueAt: string;
  times: number;
  lapses: number;
  resolved: boolean;
  question: {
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
    module?: {
      section: string;
      exam: { id: string; title: string };
    };
  };
}

function parseOptions(raw: string): Record<'A' | 'B' | 'C' | 'D', string> {
  try {
    const p = JSON.parse(raw || '{}');
    return { A: p.A || '', B: p.B || '', C: p.C || '', D: p.D || '' };
  } catch {
    return { A: '', B: '', C: '', D: '' };
  }
}

export function ErrorLogsClient() {
  const router = useRouter();
  const [logs, setLogs] = useState<ErrorLogItem[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | 'math' | 'rw'>('all');
  const [skillFilter, setSkillFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unresolved' | 'due' | 'starred' | 'resolved'>(
    'all',
  );

  // Interactive per-card state
  const [retryDrafts, setRetryDrafts] = useState<Record<string, string>>({});
  const [retryResults, setRetryResults] = useState<Record<string, 'correct' | 'incorrect' | null>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Flashcard modal
  const [flashIndex, setFlashIndex] = useState<number | null>(null);
  const [flashRevealed, setFlashRevealed] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [creating, setCreating] = useState(false);
  async function updateReview(url: string, options: RequestInit) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return true;
    } catch {}
    setStatusMsg('Chưa lưu được. Kiểm tra kết nối và thử lại.');
    return false;
  }
  async function loadLogs() {
    setLoading(true);
    try {
      const res = await fetch('/api/error-logs');
      if (res.status === 401) {
        location.assign('/login');
        return;
      }
      if (!res.ok) throw Error();
      {
        const data = await res.json();
        const items: ErrorLogItem[] = data.logs || [];
        setLogs(items);
        setSkills(data.skills || []);
        setNoteDrafts((prev) => {
          const next = { ...prev };
          for (const it of items) {
            if (next[it.id] === undefined) next[it.id] = it.userNote || '';
          }
          return next;
        });
      }
    } catch {
      setStatusMsg('Không tải được kho lỗi sai. Hãy tải lại trang.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  const nowMs = Date.now();

  const stats = useMemo(() => {
    const due = logs.filter((l) => !l.resolved && new Date(l.dueAt).getTime() <= nowMs).length;
    const starred = logs.filter((l) => l.starred).length;
    const resolved = logs.filter((l) => l.resolved).length;
    return { total: logs.length, due, starred, resolved };
  }, [logs, nowMs]);

  const filteredLogs = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return logs.filter((item) => {
      if (sectionFilter !== 'all' && item.question.module?.section !== sectionFilter) return false;
      if (skillFilter && item.question.skill !== skillFilter) return false;
      if (statusFilter === 'unresolved' && item.resolved) return false;
      if (statusFilter === 'resolved' && !item.resolved) return false;
      if (statusFilter === 'starred' && !item.starred) return false;
      if (statusFilter === 'due' && (item.resolved || new Date(item.dueAt).getTime() > nowMs)) return false;
      if (needle) {
        const blob = [
          item.question.stimulusHtml,
          item.question.stemHtml,
          item.question.optionsJson,
          item.question.skill,
          item.question.module?.exam?.title || '',
          item.userNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!blob.includes(needle)) return false;
      }
      return true;
    });
  }, [logs, search, sectionFilter, skillFilter, statusFilter, nowMs]);

  async function handleReviewGrade(id: string, grade: 'again' | 'hard' | 'good' | 'easy') {
    const res = await updateReview(`/api/error-logs/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade }),
    });
    if (res) {
      setStatusMsg(
        grade === 'easy' ? 'Đã đánh dấu nắm vững câu này!' : 'Đã cập nhật lịch ôn tập SM-2 cho câu hỏi.',
      );
      if (flashIndex != null) {
        setFlashRevealed(false);
        if (flashIndex + 1 < filteredLogs.length) setFlashIndex(flashIndex + 1);
        else setFlashIndex(null);
      }
      loadLogs();
    }
  }

  async function handleSaveNote(id: string) {
    const userNote = noteDrafts[id] ?? '';
    const res = await updateReview(`/api/error-logs/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userNote }),
    });
    if (res) {
      setStatusMsg('Đã lưu ghi chú lỗi sai.');
      loadLogs();
    }
  }

  async function handleToggleStar(item: ErrorLogItem) {
    if (
      await updateReview(`/api/error-logs/${item.id}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ starred: !item.starred }),
      })
    )
      loadLogs();
  }

  function handleCheckRetry(item: ErrorLogItem) {
    const ans = (retryDrafts[item.id] || '').trim();
    if (!ans) return;
    const verdict = SatParser.grade(
      { type: item.question.type === 'spr' ? 'spr' : 'mcq', correct: item.question.correctAnswer },
      ans,
    );
    setRetryResults((prev) => ({
      ...prev,
      [item.id]: verdict === 'correct' ? 'correct' : 'incorrect',
    }));
    setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
  }

  async function handleCreatePracticeSet(dueOnly = false) {
    const due = logs
      .filter(
        (l) =>
          !l.resolved &&
          Date.parse(l.dueAt) <= Date.now() &&
          (sectionFilter === 'all' || l.question.module?.section === sectionFilter),
      )
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
    const batch = dueOnly
      ? due.filter((l) => l.question.module?.section === due[0]?.question.module?.section).slice(0, 30)
      : filteredLogs;
    if (!batch.length) {
      setStatusMsg('Không còn câu đến hạn trong phần thi đã chọn.');
      return;
    }
    if (!batch.length || creating) return;
    if (new Set(batch.map((l) => l.question.module?.section)).size > 1) {
      setStatusMsg('Chọn một phần thi Math hoặc Reading & Writing trước khi tạo đề ôn.');
      return;
    }
    setCreating(true);
    try {
      setStatusMsg('Đang tạo đề luyện lại từ các câu sai đang lọc...');
      const res = await fetch('/api/error-logs/practice-set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ errorLogIds: batch.map((l) => l.id) }),
      });
      const data = await res.json();
      if (res.ok && data.assignmentId) {
        router.push(`/exam/${data.assignmentId}`);
      } else {
        setStatusMsg(data.error || 'Không thể tạo đề ôn.');
      }
    } catch {
      setStatusMsg('Không tạo được đề ôn. Hãy thử lại.');
    } finally {
      setCreating(false);
    }
  }

  const activeFlash = flashIndex != null ? filteredLogs[flashIndex] : null;
  const activeFlashOpts = activeFlash ? parseOptions(activeFlash.question.optionsJson) : null;

  return (
    <div className="space-y-6">
      <button
        className="action"
        disabled={!stats.due || creating}
        onClick={() => handleCreatePracticeSet(true)}
      >
        Luyện lại các câu đến hạn hôm nay ({stats.due})
      </button>
      {stats.due > 0 && (
        <p className="text-sm">Mỗi lượt tối đa 30 câu cùng phần thi, ưu tiên câu đến hạn sớm nhất.</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Kho Lỗi Sai &amp; Ôn Tập Thông Minh</h1>
          <p className="text-sm text-slate-500">
            Xem đầy đủ đề bài + đáp án, làm lại trực tiếp từng câu sai, xem lời giải chi tiết và tạo đề luyện
            tập.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredLogs.length > 0 && (
            <>
              <button
                onClick={() => {
                  setFlashIndex(0);
                  setFlashRevealed(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#003366] font-black text-sm cursor-pointer"
              >
                Ôn Flashcard ({filteredLogs.length})
              </button>
              <button
                disabled={creating}
                onClick={() => handleCreatePracticeSet()}
                className="px-4 py-2 rounded-lg bg-[#003366] hover:bg-[#004488] text-white font-bold text-sm cursor-pointer"
              >
                {creating
                  ? 'Đang tạo đề…'
                  : 'Tạo đề luyện lại (' + Math.min(filteredLogs.length, 30) + ' câu)'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500 uppercase">Tổng câu lỗi sai</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/40">
          <div className="text-xs font-bold text-amber-800 uppercase">Đến hạn ôn hôm nay</div>
          <div className="text-2xl font-black text-amber-700 mt-1">{stats.due}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs font-bold text-slate-500 uppercase">Đánh dấu sao</div>
          <div className="text-2xl font-black text-amber-500 mt-1">{stats.starred}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/40">
          <div className="text-xs font-bold text-emerald-800 uppercase">Đã nắm vững</div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{stats.resolved}</div>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-sm font-semibold">
          {statusMsg}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo đề bài, kỹ năng, ghi chú..."
          className="lg:col-span-2 px-3 py-2 border border-slate-300 rounded-lg"
        />
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value as 'all' | 'math' | 'rw')}
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Tất cả phần thi</option>
          <option value="math">Toán học (Math)</option>
          <option value="rw">Đọc &amp; Viết (R&amp;W)</option>
        </select>
        <select
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
        >
          <option value="">Tất cả kỹ năng (Skills)</option>
          {skills.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'unresolved' | 'due' | 'starred' | 'resolved')
          }
          className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="unresolved">Chưa nắm vững</option>
          <option value="due">Đến hạn ôn hôm nay</option>
          <option value="starred">Có gắn sao ★</option>
          <option value="resolved">Đã nắm vững</option>
        </select>
      </div>

      {/* Flashcard SM-2 Modal */}
      {activeFlash && activeFlashOpts && (
        <div className="bg-white p-6 rounded-2xl border-2 border-[#003366] shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase px-2.5 py-1 rounded bg-blue-50 text-[#003366]">
                Flashcard {(flashIndex ?? 0) + 1} / {filteredLogs.length} · Stage {activeFlash.stage}
              </span>
              {activeFlash.question.skill && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                  {activeFlash.question.skill}
                </span>
              )}
            </div>
            <button
              onClick={() => setFlashIndex(null)}
              className="px-3 py-1 rounded border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Đóng
            </button>
          </div>

          <div
            className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            style={{
              fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif',
              fontSize: '1.1rem',
              lineHeight: 1.6,
            }}
          >
            {activeFlash.question.stimulusHtml && (
              <MathContent
                className="text-slate-800 border-b border-slate-200 pb-3"
                html={activeFlash.question.stimulusHtml}
              />
            )}
            <MathContent className="font-semibold text-slate-900" html={activeFlash.question.stemHtml} />
            {activeFlash.question.type === 'mcq' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                {(['A', 'B', 'C', 'D'] as const).map((k) => {
                  const isCorrect = flashRevealed && activeFlash.question.correctAnswer.toUpperCase() === k;
                  return (
                    <div
                      key={k}
                      className={`p-2.5 rounded-lg border flex gap-2 text-sm ${
                        isCorrect
                          ? 'bg-emerald-50 border-emerald-500 font-semibold'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <b className="font-sans">{k}.</b>
                      <MathContent html={activeFlashOpts[k]} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!flashRevealed ? (
            <button
              onClick={() => setFlashRevealed(true)}
              className="w-full py-2.5 rounded-lg bg-[#003366] text-white font-bold text-sm cursor-pointer"
            >
              Hiện đáp án &amp; Lời giải chi tiết
            </button>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm space-y-2">
                <div className="font-bold text-emerald-900">
                  Đáp án đúng: {activeFlash.question.correctAnswer} · Trước đây bạn chọn:{' '}
                  <span className="text-red-700">{activeFlash.userAnswer || 'Bỏ trống'}</span>
                </div>
                {activeFlash.question.explPassageHtml && (
                  <MathContent className="text-slate-800" html={activeFlash.question.explPassageHtml} />
                )}
                {activeFlash.question.explAnswerHtml ? (
                  <MathContent className="text-slate-800" html={activeFlash.question.explAnswerHtml} />
                ) : (
                  <p className="text-xs text-slate-500 italic">Chưa có lời giải chi tiết cho câu này.</p>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'again')}
                  className="py-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-bold text-xs cursor-pointer"
                >
                  Quên (Ôn lại ngay)
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'hard')}
                  className="py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold text-xs cursor-pointer"
                >
                  Khó
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'good')}
                  className="py-2 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold text-xs cursor-pointer"
                >
                  Nhớ tốt
                </button>
                <button
                  onClick={() => handleReviewGrade(activeFlash.id, 'easy')}
                  className="py-2 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-xs cursor-pointer"
                >
                  Đã nắm vững
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Question Cards */}
      {loading ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Đang tải Kho lỗi sai...
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Không có câu lỗi sai nào khớp bộ lọc. Khi bạn làm sai câu nào trong bài thi, hệ thống sẽ tự động lưu
          đầy đủ đề và lời giải tại đây!
        </div>
      ) : (
        <div className="space-y-5">
          {filteredLogs.map((item, idx) => {
            const opts = parseOptions(item.question.optionsJson);
            const isRevealed = Boolean(revealedIds[item.id]);
            const retryAns = retryDrafts[item.id] || '';
            const retryVerdict = retryResults[item.id] || null;
            const isDue = !item.resolved && new Date(item.dueAt).getTime() <= nowMs;

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                {/* Card Header */}
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded bg-[#003366] text-white font-black">
                      #{idx + 1}
                    </span>
                    {item.question.module?.section && (
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-bold uppercase">
                        {item.question.module.section === 'math' ? 'Math' : 'R&W'}
                      </span>
                    )}
                    {item.question.module?.exam?.title && (
                      <span className="font-semibold text-slate-700">{item.question.module.exam.title}</span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                      {item.question.skill || 'General'}
                    </span>
                    {item.question.difficulty && (
                      <span className="uppercase font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        {item.question.difficulty}
                      </span>
                    )}
                    {item.resolved ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                        ✓ Đã nắm vững
                      </span>
                    ) : isDue ? (
                      <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                        Đến hạn ôn
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-500">
                      Sai cũ: <b className="text-red-600">{item.userAnswer || 'Bỏ trống'}</b> · Stage{' '}
                      {item.stage}
                    </span>
                    <button
                      onClick={() => handleToggleStar(item)}
                      title="Đánh dấu câu quan trọng"
                      className={`text-lg leading-none cursor-pointer ${
                        item.starred ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'
                      }`}
                    >
                      ★
                    </button>
                  </div>
                </div>

                {/* Full Question Body */}
                <div className="p-5 space-y-4">
                  <div
                    className="space-y-3 text-slate-900"
                    style={{
                      fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif',
                      fontSize: '1.12rem',
                      lineHeight: 1.62,
                    }}
                  >
                    {item.question.stimulusHtml && (
                      <MathContent
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                        html={item.question.stimulusHtml}
                      />
                    )}
                    <MathContent className="font-semibold text-slate-900" html={item.question.stemHtml} />
                  </div>

                  {/* Interactive Retry Area */}
                  {item.question.type === 'mcq' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {(['A', 'B', 'C', 'D'] as const).map((k) => {
                        const isPicked = retryAns === k;
                        const isCorrectKey = item.question.correctAnswer.toUpperCase() === k;
                        const isOldWrong = item.userAnswer.toUpperCase() === k && !isCorrectKey;

                        let boxCls = 'bg-white border-slate-200 hover:border-slate-400';
                        if (isRevealed && isCorrectKey) {
                          boxCls = 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400';
                        } else if (isRevealed && ((isPicked && !isCorrectKey) || isOldWrong)) {
                          boxCls = 'bg-red-50 border-red-400';
                        } else if (isPicked) {
                          boxCls = 'bg-blue-50 border-[#004488] ring-1 ring-[#004488]';
                        }

                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              setRetryDrafts((prev) => ({ ...prev, [item.id]: k }));
                              setRetryResults((prev) => ({ ...prev, [item.id]: null }));
                            }}
                            className={`text-left p-3 rounded-xl border transition flex items-start gap-2.5 cursor-pointer ${boxCls}`}
                            style={{
                              fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif',
                              fontSize: '1.05rem',
                            }}
                          >
                            <span className="font-sans font-bold text-xs w-6 h-6 rounded-full border border-slate-400 flex items-center justify-center shrink-0 mt-0.5 bg-white">
                              {k}
                            </span>
                            <MathContent className="flex-1" html={opts[k]} />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={retryAns}
                        onChange={(e) => {
                          setRetryDrafts((prev) => ({ ...prev, [item.id]: e.target.value }));
                          setRetryResults((prev) => ({ ...prev, [item.id]: null }));
                        }}
                        placeholder="Nhập đáp án điền số (SPR) để làm lại..."
                        className="px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono w-64"
                      />
                    </div>
                  )}

                  {/* Retry & Reveal Controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!retryAns.trim()}
                      onClick={() => handleCheckRetry(item)}
                      className="px-4 py-2 rounded-lg bg-[#004488] hover:bg-[#003366] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Kiểm tra làm lại
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      {isRevealed ? 'Ẩn đáp án & Lời giải' : 'Xem đáp án & Lời giải chi tiết'}
                    </button>
                    {retryVerdict === 'correct' && (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        ✓ Chính xác! Bạn đã sửa được câu này.
                      </span>
                    )}
                    {retryVerdict === 'incorrect' && (
                      <span className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-xs font-bold">
                        ✗ Chưa đúng — hãy xem kỹ lời giải bên dưới.
                      </span>
                    )}
                  </div>

                  {/* Detailed Explanation + SM-2 Buttons */}
                  {isRevealed && (
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                        <span className="text-emerald-800">
                          Đáp án đúng:{' '}
                          <code className="px-2 py-0.5 rounded bg-emerald-100">
                            {item.question.correctAnswer}
                          </code>
                        </span>
                        <span className="text-red-700">
                          Lần thi trước chọn:{' '}
                          <code className="px-2 py-0.5 rounded bg-red-100">
                            {item.userAnswer || 'Bỏ trống'}
                          </code>
                        </span>
                      </div>

                      {item.question.explPassageHtml && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm">
                          <div className="text-[11px] font-bold uppercase text-amber-800 mb-1">
                            Phân tích dữ kiện
                          </div>
                          <MathContent html={item.question.explPassageHtml} />
                        </div>
                      )}

                      <div
                        className="text-slate-800"
                        style={{
                          fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif',
                          fontSize: '1.05rem',
                          lineHeight: 1.6,
                        }}
                      >
                        <div className="font-sans text-[11px] font-bold uppercase text-emerald-800 mb-1">
                          Lời giải chi tiết
                        </div>
                        {item.question.explAnswerHtml ? (
                          <MathContent html={item.question.explAnswerHtml} />
                        ) : (
                          <p className="font-sans text-xs text-slate-500 italic">
                            Câu hỏi này chưa có lời giải chi tiết.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200 text-xs">
                        <span className="font-bold text-slate-600 mr-1">Đánh giá mức độ nhớ (SM-2):</span>
                        <button
                          onClick={() => handleReviewGrade(item.id, 'again')}
                          className="px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-bold cursor-pointer"
                        >
                          Quên
                        </button>
                        <button
                          onClick={() => handleReviewGrade(item.id, 'hard')}
                          className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold cursor-pointer"
                        >
                          Khó
                        </button>
                        <button
                          onClick={() => handleReviewGrade(item.id, 'good')}
                          className="px-3 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold cursor-pointer"
                        >
                          Nhớ
                        </button>
                        <button
                          onClick={() => handleReviewGrade(item.id, 'easy')}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          Đã nắm vững
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Personal Note */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      value={noteDrafts[item.id] ?? ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="Ghi chú lý do sai / công thức cần nhớ (nhấn Enter để lưu)..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveNote(item.id);
                      }}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <button
                      onClick={() => handleSaveNote(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Lưu ghi chú
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
