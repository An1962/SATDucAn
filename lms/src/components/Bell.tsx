'use client';
import { useState, useEffect, useRef } from 'react';
type Notice = { id: string; title: string; body: string; createdAt: string; link: string; isRead: boolean };
export function Bell() {
  const [items, set] = useState<Notice[]>([]),
    [unread, count] = useState(0),
    [error, say] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);
  async function load() {
    try {
      const r = await fetch('/api/notifications');
      if (!r.ok) throw Error();
      const d = await r.json();
      set(d.items);
      count(d.unread);
      say(false);
    } catch {
      say(true);
    }
  }
  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(t);
  }, []);
  async function read(id?: string) {
    try {
      const r = await fetch('/api/notifications', {
        method: 'PATCH',
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (!r.ok) throw Error();
      await load();
    } catch {
      say(true);
    }
  }
  return (
    <details
      ref={ref}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
      className="ml-auto shrink-0"
    >
      <summary
        className="relative cursor-pointer list-none p-2"
        aria-label={'Thông báo · ' + unread + ' chưa đọc'}
      >
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 18h18l-2-4V9a7 7 0 0 0-14 0v5zM10 20q2 4 4 0" />
        </svg>
        {unread > 0 && (
          <b className="absolute top-0 right-0 rounded-full px-1 bg-yellow-300 text-slate-900 text-xs">
            {unread}
          </b>
        )}
      </summary>
      <div className="fixed top-14 right-2 w-96 max-w-[95vw] max-h-[70vh] overflow-auto shadow-xl bg-white rounded-xl text-slate-900 p-3 text-sm">
        <div className="bar justify-between">
          <b>Thông báo</b>
          <button className="quiet" onClick={() => read()}>
            Đọc tất cả
          </button>
          <button onClick={() => ref.current?.removeAttribute('open')}>Đóng</button>
        </div>
        {error ? 'Không tải được thông báo.' : !items.length ? 'Chưa có thông báo.' : ''}
        {items.map((i) => (
          <button
            key={i.id}
            className={
              'text-left block w-full p-3 border-b border-slate-200 ' + (i.isRead ? '' : 'bg-blue-50')
            }
            onClick={async () => {
              if (!i.isRead) await read(i.id);
              location.assign(i.link);
            }}
          >
            <b>
              {!i.isRead && '● '}
              {i.title}
            </b>
            <p>{i.body}</p>
            <small>{new Date(i.createdAt).toLocaleString('vi-VN')}</small>
          </button>
        ))}
      </div>
    </details>
  );
}
