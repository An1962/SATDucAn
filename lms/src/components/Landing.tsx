'use client';
import Link from 'next/link';
import { useState } from 'react';
const defaults = [
  {
    title: 'Bắt đầu từ bài thi đầu vào',
    body: 'Làm bài thử trên giao diện SAT để xác định kỹ năng cần cải thiện.',
  },
  {
    title: 'Luyện theo từng kỹ năng',
    body: 'Ôn Reading & Writing và Math theo lộ trình của lớp hoặc tự chọn đề trong thư viện.',
  },
  { title: 'Học từ câu sai', body: 'Xem lại lời giải, đánh dấu câu khó và luyện lại theo lịch cá nhân.' },
];
export function Landing({ initial, edit = false }: { initial: typeof defaults; edit?: boolean }) {
  const [items, set] = useState(initial.length ? initial : defaults),
    [drag, pick] = useState(-1),
    [msg, say] = useState('');
  function move(i: number, j: number) {
    if (Math.min(i, j) < 0 || j >= items.length) return;
    const next = items.slice();
    next.splice(j, 0, next.splice(i, 1)[0]);
    set(next);
    pick(-1);
  }
  return (
    <div className="min-h-screen bg-[#f3f7fb] text-[#082d50]">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-6">
        <strong className="font-black tracking-wide">SAT THỦ KHOA ĐỨC AN</strong>
        <Link className="action" href="/login">
          Đăng nhập
        </Link>
      </nav>
      <section className="bg-[#032f58] text-white border-b-4 border-amber-400">
        <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24 grid md:grid-cols-3 gap-10 items-center">
          <div className="md:col-span-2">
            <p className="font-bold uppercase tracking-widest text-amber-300">
              Digital SAT · Math & Reading and Writing
            </p>
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight my-6 leading-tight">
              Lộ trình SAT của bạn bắt đầu ở đây.
            </h1>
            <Link
              className="inline-block rounded-lg bg-amber-300 text-[#042f58] font-bold px-6 py-3"
              href="/diagnostic"
            >
              Thi thử đầu vào miễn phí →
            </Link>
          </div>
          <div className="border border-white/30 rounded-3xl p-6 bg-white/10 space-y-5">
            <strong className="text-xl">Một buổi tự học</strong>
            {['Chọn đề luyện tập', 'Làm bài có tính giờ', 'Ôn lại câu sai'].map((t, i) => (
              <div key={t} className="flex gap-4 border-t border-white/25 pt-3">
                <b className="text-amber-300">0{i + 1}</b>
                {t}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-10 grid md:grid-cols-3 gap-5">
        {items.map((b, i) => (
          <article
            key={i}
            className="panel space-y-3"
            draggable={edit}
            onDragStart={() => pick(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => move(drag, i)}
          >
            <strong className="text-sky-700">0{i + 1}</strong>
            {edit ? (
              <>
                <input
                  className="w-full"
                  value={b.title}
                  onChange={(e) => set(items.map((v, j) => (i === j ? { ...v, title: e.target.value } : v)))}
                />
                <textarea
                  className="w-full"
                  rows={5}
                  value={b.body}
                  onChange={(e) => set(items.map((v, j) => (i === j ? { ...v, body: e.target.value } : v)))}
                />
                <div className="bar">
                  <button className="quiet" onClick={() => move(i, i - 1)}>
                    ←
                  </button>
                  <button className="quiet" onClick={() => move(i, i + 1)}>
                    →
                  </button>
                  <button disabled={items.length < 2} onClick={() => set(items.filter((_, j) => j !== i))}>
                    Gỡ khối
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>{b.title}</h2>
                <p>{b.body}</p>
              </>
            )}
          </article>
        ))}
      </section>
      {edit && (
        <div className="bar p-6">
          <span>Kéo thả các khối để đổi thứ tự</span>
          <button className="quiet" onClick={() => set([...items, { title: 'Mục mới', body: '' }])}>
            Thêm khối
          </button>
          <button
            className="action"
            onClick={async () => {
              const r = await fetch('/api/admin/landing', {
                method: 'POST',
                body: JSON.stringify({ items }),
              });
              say(r.ok ? 'Đã cập nhật trang chủ.' : 'Kiểm tra tiêu đề và nội dung từng khối.');
            }}
          >
            Lưu trang chủ
          </button>
          {msg}
        </div>
      )}
    </div>
  );
}
