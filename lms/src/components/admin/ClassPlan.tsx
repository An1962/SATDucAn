'use client';
import { useEffect, useState } from 'react';
type Person = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
};
const checks = { tuitionPaid: 'Học phí', messengerJoined: 'Messenger', zaloJoined: 'PH vào Zalo' };
type Flag = keyof typeof checks;
type Plan = {
  students: Person[];
  members: ({ userId: string } & Record<Flag, boolean>)[];
  options: { title: string; id: string; course: string }[];
  courses: { id: string; title: string; isFree: boolean }[];
  grants: string[];
  tasks: { assignmentId: string; deadline: string; lockAfter: boolean }[];
};
function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
export function ClassPlan({ id, refresh }: { id: string; refresh: () => void }) {
  const [plan, load] = useState<Plan>(),
    [filter, findTask] = useState(''),
    [flag, choose] = useState(''),
    [incomplete, onlyMissing] = useState(false),
    [query, search] = useState(''),
    [ids, pick] = useState<string[]>([]),
    [grants, grant] = useState<string[]>([]),
    [chosen, select] = useState<string[]>([]),
    [time, date] = useState(''),
    [lock, set] = useState(true),
    [msg, say] = useState(''),
    [busy, wait] = useState(false);
  const path = '/api/classes/' + id + '/plan';
  useEffect(() => {
    fetch(path)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((p) => {
        load(p);
        grant(p.grants);
      })
      .catch(() => say('Không tải được lớp. Vui lòng tải lại.'));
  }, [path]);
  async function save(op: string, data: object) {
    wait(true);
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, ...data }),
      });
      if (!res.ok) return say((await res.json()).error);
      load(await (await fetch(path)).json());
      say('Đã lưu thay đổi.');
      if (op === 'add') {
        pick([]);
        refresh();
      }
      if (op === 'assign' || op === 'unassign') {
        select([]);
        refresh();
        say(op === 'assign' ? 'Đã cập nhật hạn cho ' + chosen.length + ' bài.' : 'Đã gỡ hạn của lớp.');
      }
    } catch {
      say('Kiểm tra kết nối rồi tải lại.');
    } finally {
      wait(false);
    }
  }
  if (!plan) return <p>{msg || 'Đang tải danh sách…'}</p>;
  const members = new Map(plan.members.map((m) => [m.userId, m]));
  const roster = plan.students.filter((s) => members.has(s.id));
  const missing = (s: Person) => !s.parentEmail || !s.parentName || !s.parentPhone;
  const options = plan.options.filter((a) =>
    (a.course + ' ' + a.title).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const people = plan.students.filter((s) => {
    const qCompact = query.replace(/[\s.\-()]/g, '').toLowerCase();
    const qLower = query.toLowerCase();
    return (
      (s.fullName + ' ' + s.email).toLowerCase().includes(qLower) ||
      (s.phone || '')
        .replace(/[\s.\-()]/g, '')
        .toLowerCase()
        .includes(qCompact) ||
      (s.parentPhone || '')
        .replace(/[\s.\-()]/g, '')
        .toLowerCase()
        .includes(qCompact)
    );
  });
  return (
    <fieldset disabled={busy} className="panel space-y-4 min-w-0">
      <div className="bar">
        <strong>{members.size} học viên</strong>
        <input
          className="border p-2 rounded-lg"
          placeholder="Tìm theo tên, SĐT hoặc email"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <a className="quiet" href={'/ta/gradebook/' + id}>
          Chấm điểm và điểm danh →
        </a>
        <span role="status">{msg}</span>
      </div>
      <div className="bar text-sm text-slate-700">
        {(Object.keys(checks) as Flag[]).map((f) => (
          <span key={f} className="bg-sky-50 px-3 py-2 rounded-lg">
            {checks[f]}{' '}
            <b>
              {roster.filter((s) => members.get(s.id)?.[f]).length}/{members.size}
            </b>
          </span>
        ))}
        <label>
          <select aria-label="Lọc checklist" value={flag} onChange={(e) => choose(e.target.value)}>
            <option value="">Tất cả học viên</option>
            <option value="any">Thiếu ít nhất một mục</option>
            <option value="email">Thiếu email PH</option>
            {Object.entries(checks).map(([f, v]) => (
              <option key={f} value={f}>
                Thiếu · {v}
              </option>
            ))}
          </select>{' '}
          <input type="checkbox" checked={incomplete} onChange={(e) => onlyMissing(e.target.checked)} /> Thiếu
          thông tin PH ({roster.filter(missing).length})
        </label>
        <a className="quiet" href={'/ta/assignments?classId=' + id}>
          Theo dõi nộp bài
        </a>
      </div>
      <div className="overflow-auto max-h-80">
        <table className="data">
          <thead>
            <tr>
              <th>Học viên</th>
              <th>Thông tin PH</th>
              {Object.values(checks).map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((s) => {
              const m = members.get(s.id);
              return (
                m &&
                (!flag ||
                  (flag === 'any'
                    ? !s.parentEmail || Object.keys(checks).some((k) => !m[k as Flag])
                    : flag === 'email'
                      ? !s.parentEmail
                      : !m[flag as Flag])) &&
                (!incomplete || missing(s)) && (
                  <tr key={s.id}>
                    <td>
                      <a href={'/admin/students/' + s.id}>{s.fullName}</a>
                      <div>{s.email}</div>
                    </td>
                    <td>
                      <b className={s.parentEmail ? 'text-emerald-700' : 'text-amber-800'}>
                        {s.parentEmail ? 'Đủ email PH' : 'Thiếu email PH'}
                      </b>{' '}
                      · {s.parentName} {s.parentEmail} {s.parentPhone}
                    </td>
                    {(Object.keys(checks) as Flag[]).map((f) => (
                      <td key={f}>
                        <input
                          aria-label={checks[f] + ' ' + s.email}
                          type="checkbox"
                          checked={m[f]}
                          onChange={(e) => save('check', { userId: s.id, field: f, value: e.target.checked })}
                        />
                      </td>
                    ))}
                  </tr>
                )
              );
            })}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Thêm từ học sinh có sẵn ({ids.length})</summary>
        <div className="max-h-56 overflow-auto my-2">
          {people
            .filter((s) => !members.has(s.id))
            .map((s) => (
              <label key={s.id} className="block p-1">
                <input
                  type="checkbox"
                  checked={ids.includes(s.id)}
                  onChange={() => pick(toggle(ids, s.id))}
                />{' '}
                {s.fullName} · {s.email}
              </label>
            ))}
        </div>
        <button className="action" disabled={!ids.length} onClick={() => save('add', { ids })}>
          Thêm vào lớp
        </button>
      </details>
      <details open>
        <summary className="font-bold cursor-pointer">
          Phân quyền khóa học cho lớp ({grants.length} khóa có phí được cấp)
        </summary>
        <div className="grid sm:grid-cols-2 gap-1.5 my-2">
          {plan.courses.map((c) => (
            <label
              className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm cursor-pointer"
              key={c.id}
            >
              <input
                type="checkbox"
                checked={c.isFree || grants.includes(c.id)}
                disabled={c.isFree}
                onChange={() => grant(toggle(grants, c.id))}
              />
              <span className="font-medium">{c.title}</span>
              {c.isFree && <span className="text-xs text-emerald-700 font-bold">· Miễn phí</span>}
            </label>
          ))}
        </div>
        <button className="action" onClick={() => save('grant', { ids: grants })}>
          Lưu phân quyền khóa học của lớp
        </button>
      </details>
      <details>
        <summary>
          Giao bài từ nhiều khóa học · {plan.tasks.length} bài có hạn · {chosen.length} bài đã chọn
        </summary>
        <p className="text-sm my-2">
          Giao bài sẽ mở riêng các bài đã chọn cho lớp. Lịch mở và đóng của bài học vẫn áp dụng.
        </p>
        <div className="bar mb-2">
          <input
            placeholder="Tìm khóa học hoặc bài tập"
            value={filter}
            onChange={(e) => findTask(e.target.value)}
          />
          <button
            className="quiet"
            onClick={() => select([...new Set([...chosen, ...options.map((a) => a.id)])])}
          >
            Chọn {options.length} bài đang lọc
          </button>
          <button className="quiet" onClick={() => select([])}>
            Bỏ chọn
          </button>
        </div>
        <div className="max-h-72 overflow-auto">
          {options.map((a) => {
            const t = plan.tasks.find((t) => t.assignmentId === a.id);
            return (
              <label className="block py-1" key={a.id}>
                <input
                  type="checkbox"
                  checked={chosen.includes(a.id)}
                  onChange={() => select(toggle(chosen, a.id))}
                />{' '}
                {a.course} · <b>{a.title}</b>{' '}
                {t &&
                  ' · ' +
                    new Date(t.deadline).toLocaleString('vi-VN') +
                    (t.lockAfter ? ' · Khóa sau hạn' : ' · Cho nộp trễ')}
              </label>
            );
          })}
        </div>
        <div className="bar mt-3">
          <label>
            Hạn nộp{' '}
            <input
              aria-label="Hạn giao nhiều bài"
              type="datetime-local"
              value={time}
              onChange={(e) => date(e.target.value)}
            />
          </label>
          <label>
            <input type="checkbox" checked={lock} onChange={(e) => set(e.target.checked)} /> Khóa khi hết hạn
          </label>
          <button
            className="action"
            disabled={!time || !chosen.length}
            onClick={() =>
              save('assign', { ids: chosen, deadline: new Date(time).toISOString(), lockAfter: lock })
            }
          >
            Giao / cập nhật hạn
          </button>
          <button
            className="quiet"
            disabled={!chosen.length}
            onClick={() => save('unassign', { ids: chosen })}
          >
            Gỡ hạn và quyền giao thêm
          </button>
        </div>
      </details>
    </fieldset>
  );
}
