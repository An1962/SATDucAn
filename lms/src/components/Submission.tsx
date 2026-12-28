import { useEffect, useRef, useState } from 'react';
export function Submission({
  id,
  name,
  score,
  comment,
  close,
  save,
}: {
  id?: string | null;
  name: string;
  score: number | null;
  comment: string;
  close: () => void;
  save: (n: number | null, c: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [item, set] = useState<{ note?: string; fileName?: string }>(),
    [msg, say] = useState(id ? 'Đang tải bài…' : 'Chưa nhận được bài.');
  useEffect(() => {
    dialog.current?.showModal();
    if (!id) return;
    fetch('/api/admin/submission?id=' + encodeURIComponent(id))
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        set(v);
        say(v.note || v.fileName ? '' : 'Không có nội dung đính kèm.');
      })
      .catch(() => say('Không tải được bài nộp.'));
  }, [id]);
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      className="ml-auto h-dvh max-h-none w-full max-w-lg p-6 backdrop:bg-slate-900/50 text-slate-800"
    >
      <div className="bar justify-between">
        <h2 className="font-bold">{name}</h2>
        <button className="quiet" onClick={close}>
          Đóng
        </button>
      </div>
      <p role="status">{msg}</p>
      <div className="whitespace-pre-wrap break-words my-4">
        {item?.note?.split(/(https?:\/\/[^\s]+)/g).map((v, i) =>
          i % 2 ? (
            <a key={i} className="underline text-blue-800" href={v} target="_blank" rel="noopener noreferrer">
              {v}
            </a>
          ) : (
            v
          ),
        )}
      </div>
      {item?.fileName && (
        <a className="quiet" href={'/api/attempts/' + id + '/file'}>
          Tải xuống · {item.fileName}
        </a>
      )}
      <form
        className="panel mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          save(data.get('score') ? Number(data.get('score')) : null, String(data.get('comment')));
          close();
        }}
      >
        <label className="block">
          Điểm (0–10){' '}
          <input type="number" min={0} max={10} step="any" name="score" defaultValue={score ?? ''} />
        </label>
        <label className="block">
          Nhận xét
          <textarea className="w-full" name="comment" defaultValue={comment} />
        </label>
        <button className="action">Áp dụng vào bảng điểm</button>
        <p className="text-sm">Bấm Lưu toàn bộ bảng điểm để ghi nhận thay đổi.</p>
      </form>
    </dialog>
  );
}
