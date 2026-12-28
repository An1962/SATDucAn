'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
export function SubmitTask({ id, done }: { id: string; done?: () => void }) {
  const [msg, set] = useState(''),
    [busy, wait] = useState(false);
  return (
    <form
      className="mt-3 space-y-3 min-w-0"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        data.set('assignmentId', id);
        if (busy) return;
        if (!String(data.get('note') || '').trim() && !(data.get('file') as File)?.size)
          return set('Nhập nội dung, liên kết hoặc chọn tệp.');
        set('');
        if (((data.get('file') as File)?.size || 0) > 4194304)
          return set('Tệp quá 4 MB. Hãy sử dụng link Drive.');
        wait(true);
        try {
          const res = await fetch('/api/attempts', { method: 'POST', body: data });
          if (res.status === 401) return set('Phiên đã hết hạn. Đăng nhập ở tab khác rồi gửi lại.');
          if (!res.ok) return set((await res.json()).error);
          set('Đã nhận bài nộp.');
          form.reset();
          window.dispatchEvent(new Event('submitted-task'));
          done?.();
        } catch {
          set('Gửi chưa thành công. Vui lòng thử lại.');
        } finally {
          wait(false);
        }
      }}
    >
      <textarea
        className="w-full border rounded-lg p-2"
        aria-label="Bài làm hoặc liên kết Drive"
        name="note"
        placeholder="Nhập bài làm, ghi chú hoặc liên kết Drive"
      />
      <label className="block text-sm">
        PDF / DOCX tối đa 4 MB
        <input
          className="block w-full min-w-0 mt-1 file:rounded-lg file:bg-blue-50 file:p-2 file:mr-2"
          name="file"
          type="file"
          accept=".pdf,.docx"
        />
      </label>
      <button disabled={busy} className="action">
        {busy ? 'Đang gửi…' : 'Nộp bài ngay'}
      </button>{' '}
      <span role="status">{msg}</span>
    </form>
  );
}
export function Reminders({ user }: { user: string }) {
  const [items, set] = useState<{ id: string; title: string; key: string; minutes: number }[]>([]);
  useEffect(() => {
    let live = true;
    async function reload() {
      if (document.hidden) return;
      const res = await fetch('/api/assignments?reminders=1');
      if (!res.ok) return;
      const { assignments } = await res.json();
      if (live)
        set(
          assignments.flatMap(
            (a: {
              dueAt: string;
              id: string;
              title: string;
              locked: string;
              attempts: { status: string }[];
            }) => {
              const minutes = Math.ceil((Date.parse(a.dueAt) - Date.now()) / 60000);
              const slot = [30, 180, 1440].find((n) => minutes <= n);
              const key = [user, a.id, a.dueAt, slot].join('/');
              return slot &&
                minutes > 0 &&
                !a.locked &&
                !a.attempts.some((t) => ['submitted', 'graded'].includes(t.status)) &&
                !localStorage.getItem(key)
                ? [{ ...a, key, minutes }]
                : [];
            },
          ),
        );
    }
    const run = () => void reload().catch(() => {});
    run();
    const timer = setInterval(run, 60000);
    window.addEventListener('submitted-task', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('submitted-task', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, [user]);
  return items
    .slice()
    .sort((a, b) => a.minutes - b.minutes)
    .slice(0, 1)
    .map((i) => (
      <aside key={i.key} className="bar p-3 mb-2 bg-amber-100 rounded-xl">
        <Link className="min-w-0 break-words" href={'/student?task=' + encodeURIComponent(i.id)}>
          Sắp hết hạn · {i.title} · còn{' '}
          {i.minutes < 60
            ? i.minutes + ' phút'
            : Math.floor(i.minutes / 60) + ' giờ ' + (i.minutes % 60) + ' phút'}
          {items.length > 1 && ' · +' + (items.length - 1) + ' bài khác'}
        </Link>
        <button
          className="quiet"
          onClick={() => {
            localStorage.setItem(i.key, '1');
            set(items.filter((x) => x !== i));
          }}
        >
          Đã xem
        </button>
      </aside>
    ));
}
