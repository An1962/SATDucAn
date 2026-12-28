'use client';
import { useState, useEffect } from 'react';
const endpoint = '/api/reports/mail-status';
type Config = {
  mode: 'brevo_api' | 'smtp' | 'dry_run';
  senderEmail: string | null;
  configured: string[];
  missing: string[];
  issue: string;
};
export function MailStatus() {
  const [config, set] = useState<Config>(),
    [busy, wait] = useState(false),
    [result, show] = useState({ ok: false, text: '' });
  async function check() {
    try {
      const r = await fetch(endpoint, { cache: 'no-store' });
      if (!r.ok) throw Error();
      set(await r.json());
      show({ ok: true, text: '' });
    } catch {
      show({ ok: false, text: 'Không tải được cấu hình gửi thư.' });
    }
  }
  useEffect(() => {
    void check();
  }, []);
  async function test() {
    if (busy) return;
    wait(true);
    show({ ok: true, text: '' });
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = await r.json();
      const ok = data.status === 'sent';
      show({
        ok,
        text: ok
          ? data.message + ' Kiểm tra hộp thư và thư rác của tài khoản đang đăng nhập.'
          : data.message || 'Không thể gửi thử (HTTP ' + r.status + ').',
      });
    } catch {
      show({ ok: false, text: 'Chưa nhận được xác nhận. Kiểm tra hộp thư và nhật ký trước khi gửi lại.' });
    } finally {
      wait(false);
    }
  }
  const dry = config?.mode === 'dry_run';
  return (
    <section className="panel space-y-2">
      <div className="bar justify-between">
        <strong
          className={
            'rounded-full px-3 py-1 text-sm ' +
            (!config || dry || config.issue ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900')
          }
        >
          {!config
            ? 'Cấu hình gửi thư'
            : config.issue ||
              (dry
                ? 'Đang ở chế độ mô phỏng dry_run'
                : config.mode === 'smtp'
                  ? 'SMTP sẵn sàng'
                  : 'Brevo API sẵn sàng')}
        </strong>
        {config?.senderEmail && <span className="text-sm break-all">Từ {config.senderEmail}</span>}
        <button
          type="button"
          className="action disabled:opacity-60"
          disabled={!config || busy || dry || !!config.issue}
          onClick={test}
        >
          {busy ? 'Đang gửi…' : 'Gửi thử email xác nhận tới hộp thư của tôi'}
        </button>
      </div>
      {result.text && (
        <p role="status" className={result.ok ? 'text-emerald-800' : 'text-red-800'}>
          {result.text}
        </p>
      )}
      <details className="text-sm break-words">
        <summary className="cursor-pointer">Kiểm tra cấu hình</summary>
        {config && (
          <div className="my-2 space-y-1">
            <p>Đã bật · {config.configured.join(', ') || 'Chưa có'}</p>
            <p>Chưa bật · {config.missing.join(', ') || 'Không có'}</p>
            <p>
              Brevo API dùng BREVO_API_KEY và BREVO_FROM hoặc SMTP_FROM. SMTP dùng SMTP_HOST, SMTP_USER,
              SMTP_PASS và mặc định cổng 587. E2E_DRY_RUN=1 tắt gửi thật.
            </p>
            <p>
              Thông báo lead dùng ADMIN_NOTIFY_EMAIL hoặc SMTP_FROM. Trạng thái sẵn sàng chỉ xác nhận đã có
              cấu hình.
            </p>
          </div>
        )}
        <button type="button" className="quiet" disabled={busy} onClick={check}>
          Kiểm tra lại
        </button>
      </details>
    </section>
  );
}
