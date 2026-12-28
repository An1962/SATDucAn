'use client';

import { MathContent } from '@/components/MathContent';
import { useEffect, useRef, useState } from 'react';

interface AttemptItem {
  id: string;
  status: string;
  submittedAt: string | null;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  elapsedSec: number;
  module2Tier: string | null;
  manualScore: number | null;
  taFeedback: string | null;
  stateJson: string;
  student: { id: string; fullName: string; email: string };
}

interface AssignmentItem {
  id: string;
  title: string;
  taskType: string;
  dueAt: string | null;
  lockAfter: boolean;
  answerPolicy: string;
  class: { id: string; name: string };
  attempts: AttemptItem[];
}

type Student = { id: string; fullName: string; email: string };
type Group = { id: string; name: string; members: { memberRole: string; user: Student }[] };
const done = (a: AttemptItem) => ['submitted', 'graded'].includes(a.status);
function Grade({ attempt: a, refresh }: { attempt: AttemptItem; refresh: () => void }) {
  const [score, set] = useState(a.manualScore?.toString() ?? ''),
    [text, edit] = useState(a.taFeedback || ''),
    [busy, wait] = useState(false),
    [msg, say] = useState('');
  return (
    <form
      className="bar"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          const r = await fetch('/api/attempts/' + a.id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'grade_manual', manualScore: Number(score), taFeedback: text }),
          });
          if (!r.ok) throw Error();
          say('Đã lưu');
          refresh();
        } catch {
          say('Chưa lưu được điểm.');
        } finally {
          wait(false);
        }
      }}
    >
      <input
        aria-label="Điểm bài nộp"
        className="w-20"
        type="number"
        required
        min="0"
        max="10"
        step="any"
        placeholder="/10"
        value={score}
        onChange={(e) => {
          set(e.target.value);
          say('');
        }}
      />
      <input
        placeholder="Nhận xét"
        value={text}
        onChange={(e) => {
          edit(e.target.value);
          say('');
        }}
      />
      <button disabled={busy} className="quiet">
        Lưu
      </button>
      <small role="status">{msg}</small>
    </form>
  );
}
export function TaAssignmentsClient() {
  const [classes, setClasses] = useState<Group[]>([]),
    [id, choose] = useState(''),
    [items, show] = useState<AssignmentItem[]>([]),
    [mode, filter] = useState('all'),
    [term, search] = useState(''),
    [all, expand] = useState(false),
    [version, refresh] = useState(0),
    [msg, say] = useState('Đang tải lớp…');
  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then(({ classes: list }: { classes: Group[] }) => {
        const requested = new URLSearchParams(location.search).get('classId');
        setClasses(list);
        choose(list.find((c) => c.id === requested)?.id || list[0]?.id || '');
        say(list.length ? '' : 'Chưa có lớp hoạt động.');
      })
      .catch(() => say('Không tải được lớp.'));
  }, []);
  useEffect(() => {
    if (!id) return;
    let active = true;
    fetch('/api/assignments?classId=' + encodeURIComponent(id))
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (active) {
          show(d.assignments);
          say(d.assignments.length ? '' : 'Chưa có bài giao.');
        }
      })
      .catch(() => {
        if (active) say('Không tải được bài giao.');
      });
    return () => {
      active = false;
    };
  }, [id, version]);
  const roster =
    classes
      .find((c) => c.id === id)
      ?.members.filter((m) => m.memberRole === 'student')
      .map((m) => m.user) || [];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-[#003366]">Theo dõi nộp bài và chấm điểm</h1>
      <section className="panel space-y-3">
        <div className="bar">
          <select
            aria-label="Lớp theo dõi"
            value={id}
            onChange={(e) => {
              show([]);
              choose(e.target.value);
              say('Đang tải…');
            }}
          >
            {classes.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name} · {c.members.filter((m) => m.memberRole === 'student').length} học viên
              </option>
            ))}
          </select>
          <a className="quiet" href="/admin/classes">
            Quản lý và giao bài
          </a>
          {id && (
            <a href={'/ta/gradebook/' + id} className="action">
              Điểm danh, chấm cả lớp và gửi báo cáo →
            </a>
          )}
        </div>
        <div className="bar">
          <input
            value={term}
            onChange={(e) => search(e.target.value)}
            placeholder="Tìm bài, tên hoặc email"
          />
          <select aria-label="Tiến độ nộp bài" value={mode} onChange={(e) => filter(e.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            <option value="missing">Chưa nộp</option>
            <option value="pending">Chờ chấm</option>
            <option value="late">Nộp trễ</option>
            <option value="done">Đã nộp</option>
          </select>
          <label>
            <input type="checkbox" checked={all} onChange={(e) => expand(e.target.checked)} /> Xem tất cả lượt
            làm
          </label>
          <button className="quiet" onClick={() => refresh((v) => v + 1)}>
            Cập nhật
          </button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
      {items.map((a) => {
        const byStudent = new Map<string, AttemptItem[]>();
        for (const t of a.attempts) {
          const bucket = byStudent.get(t.student.id) || [];
          bucket.push(t);
          byStudent.set(t.student.id, bucket);
        }
        let complete = 0;
        const rows = roster.flatMap((s) => {
          const attempts = byStudent.get(s.id) || [];
          const latest = attempts.find((t) => t.status !== 'in_progress') ?? attempts[0];
          if (latest && done(latest)) complete++;
          if (!(a.title + ' ' + s.fullName + ' ' + s.email).toLowerCase().includes(term.toLowerCase().trim()))
            return [];
          return (all && attempts.length ? attempts : [latest || attempts[0]])
            .map((t) => {
              const entered =
                !!t && a.taskType === 'manual_task' && t.stateJson === '{"enteredByStaff":true}';
              const submitted = !!t && done(t),
                late = !!(
                  submitted &&
                  !entered &&
                  a.dueAt &&
                  t?.submittedAt &&
                  Date.parse(t.submittedAt) > Date.parse(a.dueAt)
                ),
                pending = a.taskType === 'manual_task' && submitted && t.manualScore === null;
              return { s, t, entered, late, submitted, pending, count: attempts.length };
            })
            .filter(
              (r) =>
                mode === 'all' ||
                (mode === 'missing' && !r.submitted) ||
                (mode === 'done' && r.submitted) ||
                (mode === 'late' && r.late) ||
                (mode === 'pending' && r.pending),
            );
        });
        if (!rows.length && (term || mode !== 'all')) return null;
        return (
          <section className="panel space-y-2" key={a.id}>
            <div className="bar justify-between">
              <h2>{a.title}</h2>
              <strong className="text-[#075595]">
                {complete}/{roster.length} đã nộp
              </strong>
            </div>
            <p className="text-sm text-slate-600">
              {a.taskType === 'manual_task' ? 'Dịch / Vocabulary' : 'Webtest'} ·{' '}
              {a.dueAt
                ? 'Hạn ' +
                  new Date(a.dueAt).toLocaleString('vi-VN') +
                  (a.lockAfter ? ' · Khóa sau hạn' : ' · Cho nộp trễ')
                : 'Không giới hạn thời gian nộp'}
            </p>
            <div className="overflow-auto max-h-96">
              <table className="data">
                <thead className="sticky top-0 bg-slate-50">
                  <tr>
                    <th>Học sinh</th>
                    <th>Tiến độ</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ s, t, entered, submitted, late, pending, count }) => (
                    <tr key={t?.id || s.id}>
                      <td>
                        <b>{s.fullName}</b>
                        <div>{s.email}</div>
                        {count > 0 && <small>{count} lượt</small>}
                      </td>
                      <td>
                        <b className={late || !submitted ? 'text-amber-800' : 'text-emerald-800'}>
                          {!submitted
                            ? t?.status === 'in_progress'
                              ? 'Đang làm'
                              : 'Chưa nộp'
                            : entered
                              ? 'Trợ giảng ghi nhận'
                              : late
                                ? 'Nộp trễ'
                                : pending
                                  ? 'Chờ chấm'
                                  : a.dueAt
                                    ? 'Đúng hạn'
                                    : 'Đã nộp'}
                        </b>
                        {submitted && !entered && t.submittedAt && (
                          <div>{new Date(t.submittedAt).toLocaleString('vi-VN')}</div>
                        )}
                      </td>
                      <td>
                        {!submitted ? (
                          '—'
                        ) : a.taskType === 'manual_task' ? (
                          <>
                            <Submission id={t.id} raw={t.stateJson} />
                            <Grade attempt={t} refresh={() => refresh((v) => v + 1)} />
                          </>
                        ) : (
                          <>
                            {t.rawCorrect}/{t.rawTotal} đúng ·{' '}
                            {t.totalScore != null ? t.totalScore + '/800 · ' : ''}
                            {Math.floor(t.elapsedSec / 60)} phút {t.elapsedSec % 60} giây{' '}
                            <Inspect key={t.id} attempt={t} />
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Submission({ id, raw }: { id: string; raw: string }) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  return (
    <div className="whitespace-pre-wrap break-all">
      {/^https:\/\/\S+$/.test(data?.note) ? (
        <a className="underline" target="_blank" rel="noreferrer" href={data.note}>
          Mở liên kết
        </a>
      ) : (
        data?.note
      )}
      {data?.fileName && (
        <a className="block underline" href={'/api/attempts/' + id + '/file'}>
          Tải {data.fileName}
        </a>
      )}
    </div>
  );
}
type Review = {
  attempt: { tabSwitchCount: number; answers: { questionId: string; timeSpentSec: number }[] };
  runnerPayload: {
    config: { title: string };
    reviewModules: {
      label: string;
      moduleIndex: number;
      statuses: string[];
      userAnswers: Record<string, string>;
      correctCount: number;
      totalCount: number;
      questions: {
        id: string;
        skill: string;
        stimulus: string;
        stem: string;
        options: Record<string, string>;
        correct: string;
        explPassage: string;
        explAnswer: string;
      }[];
    }[];
  };
};
function Inspect({ attempt }: { attempt: AttemptItem }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [review, show] = useState<Review>(),
    [error, say] = useState(''),
    [onlyErrors, filter] = useState(false);
  const times = new Map(review?.attempt.answers.map((a) => [a.questionId, a.timeSpentSec]));
  async function open() {
    ref.current?.showModal();
    say('');
    try {
      const response = await fetch('/api/attempts/' + attempt.id, { cache: 'no-store' });
      if (!response.ok) throw Error();
      const data: Review = await response.json();
      if (!data.runnerPayload.reviewModules.length) throw Error();
      show(data);
    } catch {
      say('Không tải được bài làm. Đóng và mở lại để thử lại.');
    }
  }
  return (
    <div className="mt-2">
      <button className="quiet" onClick={open}>
        Xem bài làm
      </button>
      <dialog
        ref={ref}
        className="m-auto rounded-2xl w-[min(94vw,820px)] max-h-[88dvh] backdrop:bg-slate-900/60"
        onClose={() => {
          show(undefined);
          filter(false);
        }}
      >
        <div className="sticky z-10 top-0 p-4 bg-[#003366] text-white bar justify-between">
          <b>
            {attempt.student.fullName} · {attempt.rawCorrect}/{attempt.rawTotal} đúng
          </b>
          <button className="quiet" onClick={() => ref.current?.close()}>
            Đóng
          </button>
        </div>
        <div className="p-5 space-y-4">
          {review ? (
            <>
              <strong>{review.runnerPayload.config.title}</strong>
              <div className="bar justify-between">
                <span>
                  {attempt.elapsedSec} giây · {review.attempt.tabSwitchCount} lần chuyển tab
                </span>
                <label>
                  <input type="checkbox" checked={onlyErrors} onChange={(e) => filter(e.target.checked)} />{' '}
                  Chỉ câu sai và bỏ qua
                </label>
              </div>
              {review.runnerPayload.reviewModules.map((m) => (
                <section key={m.moduleIndex}>
                  <h3 className="bg-blue-50 p-3 rounded-lg">
                    {m.label} · {m.correctCount}/{m.totalCount}
                  </h3>
                  {onlyErrors && m.correctCount === m.totalCount && (
                    <p className="p-3">Đúng toàn bộ câu hỏi.</p>
                  )}
                  {m.questions.map((q, i) => {
                    const correct = m.statuses[i] === 'correct';
                    if (onlyErrors && correct) return null;
                    const answer = m.userAnswers[q.id] || '';
                    return (
                      <article key={q.id} className="py-5 border-b space-y-3 text-base">
                        <b className={correct ? 'text-emerald-800' : 'text-red-800'}>
                          Câu {i + 1} · {correct ? 'Đúng' : answer ? 'Sai' : 'Bỏ qua'} ·{' '}
                          {times.get(q.id) ? times.get(q.id) + ' giây' : 'Chưa ghi thời gian'}
                        </b>
                        <MathContent html={q.stimulus} />
                        <MathContent html={q.stem} />
                        {Object.entries(q.options || {}).map(
                          ([k, v]) =>
                            v && (
                              <div className="bar" key={k}>
                                <b>{k}.</b>
                                <MathContent html={v} />
                              </div>
                            ),
                        )}
                        <div className="bar bg-slate-50 rounded-lg p-3">
                          <b>Đã chọn</b>
                          <MathContent
                            html={answer.replace(/&/g, '&amp;').replace(/</g, '&lt;') || 'Bỏ qua'}
                          />
                          <b>Đáp án</b>
                          <MathContent html={q.correct} />
                        </div>
                        {(q.explAnswer || q.explPassage) && (
                          <details>
                            <summary>Lời giải</summary>
                            <MathContent html={q.explPassage} />
                            <MathContent html={q.explAnswer} />
                          </details>
                        )}
                      </article>
                    );
                  })}
                </section>
              ))}
            </>
          ) : (
            <p role="status">{error || 'Đang tải bài làm…'}</p>
          )}
        </div>
      </dialog>
    </div>
  );
}
