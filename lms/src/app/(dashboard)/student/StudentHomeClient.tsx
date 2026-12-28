'use client';
import { useSearchParams } from 'next/navigation';
import { SubmitTask } from '@/components/Homework';
import { ProgressChart } from '@/components/ProgressChart';
import { Issues } from '@/components/Issues';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface AttemptRow {
  id: string;
  status: string;
  submittedAt: string;
  totalScore: number | null;
  elapsedSec: number;
  rawCorrect: number;
  rawTotal: number;
  manualScore: number | null;
  taFeedback: string | null;
}

interface AssignmentRow {
  id: string;
  title: string;
  taskType: string;
  instructions: string | null;
  locked: string;
  assigned: boolean;
  openAt: string;
  dueAt: string | null;
  maxAttempts: number;
  class: { id: string; name: string };
  exam: {
    id: string;
    title: string;
    section: string;
    modules: Array<{ moduleIndex: number; timeLimitMin: number; _count: { questions: number } }>;
  } | null;
  attempts: AttemptRow[];
}

function finished(a: AssignmentRow) {
  return a.attempts.filter((t) => ['graded', 'submitted'].includes(t.status));
}
function running(a: AssignmentRow) {
  return a.attempts.some((t) => t.status === 'in_progress');
}
function pending(a: AssignmentRow) {
  return a.assigned && !a.locked && !finished(a).length;
}
function priority(a: AssignmentRow) {
  return a.locked ? 5 : running(a) ? 0 : pending(a) ? 1 : finished(a).length ? 2 : a.assigned ? 3 : 4;
}
function compare(a: AssignmentRow, b: AssignmentRow) {
  const rank = priority(a);
  return (
    rank - priority(b) ||
    (rank <= 1
      ? (a.dueAt || 'z').localeCompare(b.dueAt || 'z')
      : rank === 2
        ? (finished(b)[0]?.submittedAt || '').localeCompare(finished(a)[0]?.submittedAt || '')
        : 0)
  );
}
function clean(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .trim();
}
function date(s: string) {
  return new Date(s).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}
function duration(a: AssignmentRow) {
  const modules = a.exam?.modules.filter((m) => m._count.questions) ?? [];
  if (!modules.length) return '';
  const groups = Array.from(new Set(modules.map((m) => m.moduleIndex)), (i) =>
    modules.filter((m) => m.moduleIndex === i),
  );
  function range(read: (m: (typeof modules)[number]) => number) {
    const sum = (fn: typeof Math.min) => groups.reduce((n, g) => n + fn(...g.map(read)), 0);
    const min = sum(Math.min),
      max = sum(Math.max);
    return min === max ? String(min) : min + '–' + max;
  }
  return range((m) => m._count.questions) + ' câu · ' + range((m) => m.timeLimitMin) + ' phút · ';
}
function Task({ a, refresh }: { a: AssignmentRow; refresh: () => void }) {
  const history = finished(a),
    recent = history[0],
    web = a.taskType === 'webtest',
    resume = running(a);
  const late = a.dueAt && Date.parse(a.dueAt) < Date.now();
  const start = '/exam/' + a.id;
  const exhausted = web && !resume && a.attempts.length >= a.maxAttempts;
  const state =
    a.locked ||
    (resume
      ? 'Đang làm'
      : recent
        ? recent.status === 'graded'
          ? 'Đã chấm'
          : 'Đã nộp'
        : a.assigned
          ? 'Cần làm'
          : 'Tự luyện');
  return (
    <article className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm [overflow-wrap:anywhere]">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap gap-2 items-center text-sm text-slate-600">
            <span
              className={
                'rounded-md px-2 py-1 font-bold text-xs ' +
                (a.locked
                  ? 'bg-slate-100'
                  : resume
                    ? 'bg-blue-100 text-blue-900'
                    : recent
                      ? 'bg-emerald-50 text-emerald-800'
                      : a.assigned
                        ? 'bg-amber-50 text-amber-900'
                        : 'bg-sky-50 text-sky-800')
              }
            >
              {state}
            </span>
            {web ? (a.exam?.section === 'math' ? 'Math' : 'Reading & Writing') : 'Bài nộp'} · {a.class.name}
          </div>
          <h3 className="font-bold text-lg text-slate-900">{a.title}</h3>
          {a.instructions && <p className="text-sm whitespace-pre-line">{a.instructions}</p>}
          {web && (
            <p className="text-sm text-slate-600">
              {duration(a)}
              {a.attempts.length}
              {a.maxAttempts < 10000 ? '/' + a.maxAttempts : ''} lượt làm{exhausted && ' · Đã hết lượt'}
            </p>
          )}
          {a.locked === 'Chưa đến giờ mở' ? (
            <p>Mở lúc {date(a.openAt)}</p>
          ) : (
            a.dueAt && (
              <p className="text-sm text-amber-900">
                Hạn nộp {date(a.dueAt)}
                {late && !a.locked && !recent ? ' · Vẫn nhận bài muộn' : ''}
              </p>
            )
          )}
          {recent && (
            <p className="font-bold text-emerald-800">
              {web
                ? (recent.totalScore != null ? recent.totalScore + '/800 · ' : '') +
                  recent.rawCorrect +
                  '/' +
                  recent.rawTotal +
                  ' câu đúng'
                : recent.manualScore != null
                  ? recent.manualScore + '/10 điểm'
                  : 'Chờ chấm'}
              {recent.submittedAt && ' · ' + date(recent.submittedAt)}
            </p>
          )}
          {a.attempts[0]?.taFeedback && (
            <p className="whitespace-pre-line">Nhận xét · {a.attempts[0].taFeedback}</p>
          )}
        </div>
        {web && (
          <div className="flex gap-2 sm:flex-col shrink-0 flex-wrap">
            {recent && (
              <Link className="quiet" href={start + '?reviewAttemptId=' + recent.id}>
                Xem lại bài
              </Link>
            )}
            {!a.locked && !exhausted && (
              <Link
                aria-label={(resume ? 'Làm tiếp' : recent ? 'Làm lại' : 'Bắt đầu') + ' · ' + a.title}
                className={recent && !resume ? 'quiet' : 'action'}
                href={start}
              >
                {resume ? 'Làm tiếp' : recent ? 'Làm lại' : 'Bắt đầu'} →
              </Link>
            )}
          </div>
        )}
      </div>
      {!web && !a.locked && (
        <details className="mt-3">
          <summary className="cursor-pointer font-bold text-[#064778] py-2">
            {recent ? 'Nộp lại bài' : 'Nộp bài'}
          </summary>
          <SubmitTask id={a.id} done={refresh} />
        </details>
      )}
      {history.length > 0 && (
        <details className="mt-3 border-t border-slate-100 pt-2">
          <summary className="text-sm font-semibold cursor-pointer py-1 text-[#124d7e]">
            Lịch sử nộp bài ({history.length})
          </summary>
          {history.map((t, i) => (
            <div key={t.id} className="flex flex-wrap gap-2 items-center justify-between text-sm py-2">
              <span>
                Lần {history.length - i} · {t.submittedAt && date(t.submittedAt)} ·{' '}
                {web
                  ? (t.totalScore != null ? t.totalScore + '/800 · ' : '') +
                    t.rawCorrect +
                    '/' +
                    t.rawTotal +
                    ' đúng · ' +
                    Math.floor(t.elapsedSec / 60) +
                    ' phút ' +
                    (t.elapsedSec % 60) +
                    ' giây'
                  : t.manualScore != null
                    ? t.manualScore + '/10'
                    : 'Chờ chấm'}
              </span>
              {web && (
                <Link className="quiet" href={start + '?reviewAttemptId=' + t.id}>
                  Xem lượt này
                </Link>
              )}
              {t.taFeedback && <p className="w-full">{t.taFeedback}</p>}
            </div>
          ))}
        </details>
      )}
    </article>
  );
}
const filters = ['Tất cả', 'Cần làm', 'Đang làm', 'Đã nộp', 'Tự luyện', 'Đã khóa'];
export function StudentHomeClient({ name, schedule }: { name: string; schedule?: string }) {
  const [rows, setRows] = useState<AssignmentRow[]>([]),
    [query, search] = useState(''),
    [tab, select] = useState(0),
    [loading, wait] = useState(true),
    [error, setError] = useState(''),
    [version, reload] = useState(0);
  const params = useSearchParams();
  const task = params.get('task');
  const qa = params.get('qa');
  const results = params.get('results');
  useEffect(() => {
    if (results) select(3);
  }, [results]);
  const [focus, setFocus] = useState(task);
  function clearFocus() {
    if (focus) window.history.replaceState(null, '', '/student');
    setFocus(null);
  }
  function reset(i = 0) {
    clearFocus();
    search('');
    select(i);
  }
  useEffect(() => {
    setFocus(task);
    if (!task) return;
    search('');
    select(0);
  }, [task]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setError('');
        const res = await fetch('/api/assignments?library=1', { signal: controller.signal });
        if (res.status === 401) {
          if (version) {
            setError('Phiên hết hạn. Mở trang đăng nhập trong tab khác rồi thử lại để giữ bài đang viết.');
            return;
          }
          location.assign('/login');
          return;
        }
        if (!res.ok) throw Error();
        const data = await res.json();
        setRows([...data.assignments, ...data.practice].sort(compare));
      } catch {
        if (!controller.signal.aborted)
          setError('Không tải được danh sách bài. Kiểm tra kết nối rồi thử lại.');
      } finally {
        if (!controller.signal.aborted) wait(false);
      }
    }
    void load();
    const refresh = () => {
      if (!document.hidden) reload((v) => v + 1);
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [version]);
  const assigned = rows.filter((a) => a.assigned),
    done = assigned.filter((a) => finished(a).length).length;
  const next = rows.find(pending) ?? rows.find((a) => !a.locked && running(a));
  const groups = [
    rows,
    rows.filter(pending),
    rows.filter((a) => running(a) && !a.locked),
    rows.filter((a) => finished(a).length),
    rows.filter((a) => !a.assigned),
    rows.filter((a) => a.locked),
  ];
  const visible = groups[tab].filter((a) =>
    focus
      ? a.id === focus
      : clean(
          [
            a.title,
            a.class.name,
            a.exam?.section,
            a.exam?.section === 'rw' ? 'Reading Writing' : '',
            a.exam?.title,
          ].join(' '),
        ).includes(clean(query)),
  );
  const shown = new Set(visible.map((a) => a.id));
  return (
    <div className="max-w-5xl mx-auto space-y-5 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-black text-[#003366] break-words">Xin chào, {name}!</h1>
        {schedule && (
          <a
            href={'https://docs.google.com/spreadsheets/d/' + schedule + '/edit#gid=0'}
            target="_blank"
            rel="noopener noreferrer"
            className="quiet"
          >
            Lịch bài tập tuần ↗
          </a>
        )}
      </div>
      {error && (
        <div role="alert">
          {error}{' '}
          <button className="quiet" onClick={() => reload((v) => v + 1)}>
            Thử lại
          </button>
        </div>
      )}
      {qa && <Issues />}
      {loading ? (
        <p role="status">Đang tải bài học…</p>
      ) : (
        <>
          {!focus && !error && (
            <section className="bg-gradient-to-br from-[#002a55] to-[#065d97] text-white rounded-2xl p-5 sm:p-7 flex flex-col sm:flex-row gap-5 sm:items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-widest text-[#ffe171] uppercase">
                  {next
                    ? running(next)
                      ? 'Tiếp tục bài đang làm'
                      : 'Bài cần làm tiếp'
                    : assigned.length && done === assigned.length
                      ? 'Đã hoàn thành bài được giao'
                      : 'Học theo lộ trình'}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold mt-2 [overflow-wrap:anywhere]">
                  {next?.title || 'Khám phá khóa học'}
                </h2>
                {next?.dueAt && <p className="mt-1 text-sm">Hạn nộp {date(next.dueAt)}</p>}
                <Link
                  className="inline-flex mt-4 bg-[#ffda33] text-[#002a55] hover:bg-yellow-200 font-bold rounded-xl py-2.5 px-5"
                  href={
                    !next
                      ? '/student/courses'
                      : next.taskType === 'webtest'
                        ? '/exam/' + next.id
                        : '/student?task=' + next.id
                  }
                >
                  {!next
                    ? 'Vào khóa học'
                    : running(next)
                      ? 'Làm tiếp'
                      : next.taskType === 'webtest'
                        ? 'Bắt đầu làm bài'
                        : 'Xem yêu cầu'}{' '}
                  →
                </Link>
              </div>
              {assigned.length > 0 && (
                <div className="sm:w-56 shrink-0 text-sm">
                  <div className="flex justify-between gap-3 mb-2">
                    Bài được giao{' '}
                    <strong>
                      {done}/{assigned.length}
                    </strong>
                  </div>
                  <div className="bg-white/20 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-[#ffda33] h-full"
                      style={{ width: (100 * done) / assigned.length + '%' }}
                    />
                  </div>
                  <button
                    onClick={() => reset(3)}
                    className="mt-3 font-semibold underline underline-offset-4"
                  >
                    Xem kết quả
                  </button>
                </div>
              )}
            </section>
          )}
          {!focus && <ProgressChart />}
          <section className="space-y-3">
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <h2 className="text-xl font-bold">Bài tập & thi thử</h2>
              <input
                type="search"
                aria-label="Tìm bài"
                placeholder="Tìm bài, môn hoặc lớp…"
                value={query}
                onChange={(e) => {
                  clearFocus();
                  search(e.target.value);
                }}
                className="w-full sm:w-80 bg-white border border-slate-300 py-2 px-3 rounded-xl"
              />
            </div>
            {focus ? (
              <button onClick={() => reset()} className="quiet">
                ← Tất cả bài
              </button>
            ) : (
              <div className="flex gap-1.5 flex-wrap">
                {filters.map((f, i) => (
                  <button
                    key={f}
                    aria-pressed={tab === i}
                    onClick={() => select(i)}
                    className={
                      'rounded-xl px-3 py-2 font-semibold text-sm ' +
                      (tab === i ? 'bg-[#003366] text-white' : 'bg-slate-200/70 hover:bg-blue-100')
                    }
                  >
                    {f} · {groups[i].length}
                  </button>
                ))}
              </div>
            )}
            {!visible.length && !error && (
              <div className="text-center py-8">
                <p className="mb-3">
                  {focus
                    ? 'Bài này không còn trong danh sách.'
                    : query
                      ? 'Không tìm thấy bài phù hợp.'
                      : tab
                        ? 'Chưa có bài trong mục này.'
                        : 'Chưa có bài tập.'}
                </p>
                {rows.length ? (
                  <button className="quiet" onClick={() => reset()}>
                    Hiện tất cả bài
                  </button>
                ) : (
                  <Link className="action" href="/student/courses">
                    Xem khóa học
                  </Link>
                )}
              </div>
            )}
            {rows.map(
              (a) =>
                (shown.has(a.id) || a.taskType === 'manual_task') && (
                  <div key={a.id} hidden={!shown.has(a.id)}>
                    <Task a={a} refresh={() => reload((v) => v + 1)} />
                  </div>
                ),
            )}
          </section>
        </>
      )}
      {!qa && <Issues />}
    </div>
  );
}
