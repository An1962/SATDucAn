'use client';
import { useState } from 'react';
type Person = { id: string; fullName: string; email: string; parentEmail: string | null };
type Result = {
  studentId: string;
  studentName: string;
  parentEmail: string;
  status: string;
  errorMessage?: string;
};
export const labels: Record<string, string> = {
  sent: 'Máy chủ đã nhận',
  sending: 'Đang gửi',
  failed: 'Gửi lỗi',
  unknown: 'Chưa xác nhận',
  changed: 'Dữ liệu đã đổi',
  skipped_no_email: 'Thiếu email',
  skipped_invalid_email: 'Sai email',
  skipped_duplicate: 'Đã xử lý',
  dry_run: 'Chưa gửi thật',
};
export function EmailReportActions({
  classId,
  studentId,
  sessionId,
  version,
  taComment,
  periodLabel,
  recipients,
  onRefresh,
}: {
  classId: string;
  studentId: string;
  sessionId?: string;
  version?: string;
  taComment?: string;
  periodLabel?: string;
  recipients: Person[];
  onRefresh?: () => void;
}) {
  const [selected, pick] = useState(recipients.filter((p) => p.parentEmail).map((p) => p.id)),
    [preview, view] = useState<{ subject: string; html: string }>(),
    [results, list] = useState<Result[]>([]),
    [msg, say] = useState(''),
    [busy, wait] = useState(false);
  const chosen = recipients.filter((p) => selected.includes(p.id));
  async function request(mode: string, extra: object = {}) {
    const res = await fetch('/api/reports/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        classId,
        studentId,
        periodLabel,
        sessionId,
        version,
        mode,
        taComment: mode === 'batch' ? undefined : taComment,
        ...extra,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error || 'Không xử lý được yêu cầu.');
    return data;
  }
  async function run(mode: string, people = chosen) {
    const testEmail = mode === 'test' ? prompt('Nhập một email nhận thử báo cáo')?.trim() : undefined;
    if (mode === 'test' && !testEmail) return;
    if (
      mode === 'batch' &&
      !confirm(
        'Gửi báo cáo ' +
          periodLabel +
          ' cho ' +
          people.length +
          ' học sinh đã chọn? Mỗi phụ huynh nhận một thư riêng.' +
          (sessionId ? '' : ' Nhận xét cá nhân chỉ áp dụng cho bản xem trước, gửi thử và xuất link riêng.'),
      )
    )
      return;
    wait(true);
    say('');
    try {
      if (mode === 'batch') {
        list([]);
        const output: Result[] = [];
        for (let i = 0; i < people.length; i += 3) {
          const part = people.slice(i, i + 3);
          const data = await request(mode, {
            studentIds: part.map((p) => p.id),
            recipients: Object.fromEntries(part.map((p) => [p.id, p.parentEmail])),
          });
          output.push(...data.results);
          list([...output]);
          say('Đã xử lý ' + output.length + '/' + people.length + ' học viên.');
        }
        say(
          'Hoàn tất ' +
            output.length +
            ' học viên · ' +
            Object.keys(labels)
              .flatMap((k) => {
                const count = output.filter((r) => r.status === k).length;
                return count ? [labels[k] + ' ' + count] : [];
              })
              .join(' · '),
        );
        onRefresh?.();
      } else {
        const data = await request(mode, { testEmail });
        if (mode === 'preview') view(data);
        else if (mode === 'verify') say(data.message);
        else {
          say(
            data.status === 'dry_run'
              ? 'Đã chạy DRY_RUN. Không có thư nào được gửi.'
              : data.status === 'sent'
                ? 'Máy chủ đã nhận thư thử tới ' + testEmail
                : data.errorMessage || 'Chưa xác nhận được thư thử.',
          );
          onRefresh?.();
        }
      }
    } catch (err) {
      say((err instanceof Error ? err.message + ' ' : '') + 'Kiểm tra nhật ký gửi trước khi thử lại.');
    } finally {
      wait(false);
    }
  }
  const failed = recipients.filter((p) => results.some((r) => r.studentId === p.id && r.status === 'failed'));
  return (
    <fieldset disabled={busy} className="space-y-3 min-w-0 w-full">
      <p className="font-semibold">Sẽ gửi email cho {chosen.length} học sinh đã chọn</p>
      <details className="border rounded-lg p-3">
        <summary className="cursor-pointer font-semibold">
          Chọn người nhận · {chosen.length}/{recipients.length} học sinh
        </summary>
        <div className="bar my-2">
          <button
            className="quiet"
            type="button"
            onClick={() => pick(recipients.filter((p) => p.parentEmail).map((p) => p.id))}
          >
            Chọn tất cả có email
          </button>
          <button className="quiet" type="button" onClick={() => pick([])}>
            Bỏ chọn
          </button>
        </div>
        <div className="max-h-64 overflow-auto">
          {recipients.map((p) => (
            <label className="block py-1 break-words" key={p.id}>
              <input
                type="checkbox"
                disabled={!p.parentEmail}
                checked={selected.includes(p.id)}
                onChange={(e) =>
                  pick(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))
                }
              />{' '}
              {p.fullName} · {p.email} → {p.parentEmail || 'Thiếu email phụ huynh'}
            </label>
          ))}
        </div>
      </details>
      <div className="bar">
        <button type="button" className="quiet" onClick={() => run('verify')}>
          Kiểm tra SMTP / Brevo
        </button>
        <button type="button" disabled={!studentId} className="quiet" onClick={() => run('preview')}>
          Xem trước Email
        </button>
        <button type="button" disabled={!studentId} className="quiet" onClick={() => run('test')}>
          Gửi thử
        </button>
        <button
          type="button"
          className="action"
          disabled={!chosen.length || !periodLabel?.trim()}
          onClick={() => run('batch')}
        >
          Gửi báo cáo hàng loạt ({chosen.length})
        </button>
        {failed.length > 0 && (
          <button type="button" className="quiet" onClick={() => run('batch', failed)}>
            Gửi lại {failed.length} thư lỗi
          </button>
        )}
      </div>
      {(msg || busy) && (
        <p role="status" className="bg-sky-50 rounded-lg p-3">
          {msg || 'Đang xử lý…'}
        </p>
      )}
      {results.length > 0 && (
        <div className="max-h-80 overflow-auto">
          {results.map((r) => (
            <div className="bar border-b py-2" key={r.studentId}>
              <b>{r.studentName}</b> {r.parentEmail}
              <strong>{labels[r.status]}</strong> {r.status === 'dry_run' && <code>dry_run</code>}{' '}
              {r.errorMessage}
            </div>
          ))}
        </div>
      )}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <div className="bg-white max-w-2xl w-full rounded-xl overflow-hidden">
            <div className="bar justify-between p-4 bg-[#003366] text-white">
              <strong>{preview.subject}</strong>
              <button className="quiet" type="button" onClick={() => view(undefined)}>
                Đóng
              </button>
            </div>
            <iframe title="Email Preview" sandbox="" className="w-full h-[70vh]" srcDoc={preview.html} />
          </div>
        </div>
      )}
    </fieldset>
  );
}
