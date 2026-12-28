import { isIP } from 'node:net';
import { randomUUID } from 'node:crypto';
import { scoreText } from '@/lib/sat/marks';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/db';

export interface ParentReportEmailInput {
  studentName: string;
  className: string;
  periodLabel: string;
  attendanceRatePercent: number | null;
  homeworkRatePercent: number | null;
  testResults: Array<{
    title: string;
    status?: string;
    taFeedback?: string;
    taskType: string;
    rawCorrect: number;
    rawTotal: number;
    totalScore: number | null;
    manualScore: number | null;
  }>;
  taComment: string;
  reportUrl: string;
}

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildParentReportEmailHtml(input: ParentReportEmailInput): string {
  const rowsHtml = input.testResults.length
    ? input.testResults
        .map((t) => {
          const scoreLabel = scoreText(t);
          return `
            <tr>
              <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#1e293b;font-size:14px;">${esc(t.title)}${t.taFeedback ? `<br><small>${esc(t.taFeedback)}</small>` : ''}</td>
              <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0F5286;font-weight:700;font-size:14px;text-align:right;white-space:nowrap;">${esc(scoreLabel)}</td>
            </tr>`;
        })
        .join('')
    : `<tr><td colspan="2" style="padding:12px;color:#64748b;font-size:13px;text-align:center;">Chưa có bài kiểm tra trong kỳ.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #cbd5e1;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0F5286,#004488);background-color:#0F5286;padding:24px;border-bottom:4px solid #FFD700;">
              <div style="color:#FFD700;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">
                SAT THỦ KHOA ĐỨC AN · BÁO CÁO HỌC TẬP
              </div>
              <h1 style="margin:6px 0 4px;color:#ffffff;font-size:22px;font-weight:900;">${esc(input.studentName)}</h1>
              <div style="color:#dbeafe;font-size:13px;">Lớp: <strong>${esc(input.className)}</strong> · ${esc(input.periodLabel)}</div>
            </td>
          </tr>

          <!-- KPI Strip -->
          <tr>
            <td style="padding:20px 24px 8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="48%" style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:14px;">
                    <div style="font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;">Chuyên cần</div>
                    <div style="font-size:26px;font-weight:900;color:#065f46;margin-top:4px;">${input.attendanceRatePercent == null ? '—' : input.attendanceRatePercent + '%'}</div>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" style="background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px;">
                    <div style="font-size:11px;font-weight:700;color:#0F5286;text-transform:uppercase;">Hoàn thành BTVN</div>
                    <div style="font-size:26px;font-weight:900;color:#004488;margin-top:4px;">${input.homeworkRatePercent == null ? '—' : input.homeworkRatePercent + '%'}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Homework & Test Scores -->
          <tr>
            <td style="padding:16px 24px;">
              <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:8px;">Bảng điểm bài tập &amp; thi thử</div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:collapse;">
                ${rowsHtml}
              </table>
            </td>
          </tr>

          <!-- TA Comment -->
          <tr>
            <td style="padding:4px 24px 20px;">
              <div style="background-color:#f8fafc;border-left:4px solid #FFD700;border-radius:6px;padding:12px 14px;">
                <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px;">Nhận xét của Trợ giảng / Giáo viên</div>
                <div style="font-size:14px;color:#1e293b;line-height:1.5;">${esc(input.taComment || 'Chưa có nhận xét.')}</div>
              </div>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td align="center" style="padding:4px 24px 28px;">
              <a href="${esc(input.reportUrl)}" target="_blank" style="display:inline-block;background-color:#0F5286;color:#FFD700;font-weight:800;font-size:14px;text-decoration:none;padding:12px 26px;border-radius:999px;border:2px solid #FFD700;">
                Xem Báo Cáo Chi Tiết Online →
              </a>
            </td>
          </tr>

          <tr>
            <td style="background-color:#f8fafc;padding:14px 24px;text-align:center;color:#64748b;font-size:12px;border-top:1px solid #e2e8f0;">
              Email tự động từ Hệ thống LMS SAT Thủ Khoa Đức An.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function validMailbox(value: string) {
  return value.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(value);
}
function transport() {
  const host = process.env.SMTP_HOST?.trim(),
    port = Number(process.env.SMTP_PORT || 587),
    user = process.env.SMTP_USER?.trim(),
    pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass || process.env.E2E_DRY_RUN === '1') return null;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
}
function describe(err: unknown) {
  const e = err as { code?: string; responseCode?: number; response?: string };
  if (/unauthori[sz]ed ip|ip address.*(not|block)|ip.*whitelist/i.test(e.response || ''))
    return 'Brevo từ chối IP gửi. Kiểm tra Authorized IPs cho SMTP.';
  if (e.code === 'EAUTH' || e.responseCode === 535)
    return 'SMTP từ chối xác thực. Kiểm tra SMTP Login, SMTP key và IP được cấp quyền.';
  if (e.responseCode)
    return (
      'Máy chủ SMTP từ chối thư (' +
      Number(e.responseCode) +
      '). Kiểm tra địa chỉ gửi, người nhận và hạn mức.'
    );
  return 'Không xác nhận được kết quả từ SMTP. Kiểm tra nhật ký Brevo trước khi gửi lại.';
}
function apiKey() {
  return process.env.E2E_DRY_RUN === '1' ? '' : process.env.BREVO_API_KEY?.trim() || '';
}
function sender(raw = process.env.BREVO_FROM?.trim() || process.env.SMTP_FROM?.trim() || '') {
  const address = raw.match(/^([^<>]*)<([^<>]+)>$/);
  const email = address?.[2]?.trim() || raw;
  if (!validMailbox(email)) return null;
  return { email, name: address?.[1]?.trim().replace(/^"|"$/g, '') || 'SAT Thủ Khoa Đức An' };
}
export function parseMailboxList(value: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(value || '').split(/[,;\r\n]+/)) {
    const email = part.trim().toLowerCase();
    if (validMailbox(email) && !seen.has(email)) {
      seen.add(email);
      out.push(email);
    }
  }
  return out;
}

async function brevo(key: string, letter?: { subject: string; recipientEmail: string; html: string }) {
  const from = sender();
  if (!from) return { status: 'failed', message: 'Kiểm tra địa chỉ gửi BREVO_FROM hoặc SMTP_FROM.' };
  const recipients = letter ? parseMailboxList(letter.recipientEmail) : [];
  if (letter && recipients.length === 0) return { status: 'failed', message: 'Email không hợp lệ.' };
  try {
    const response = await fetch('https://api.brevo.com/v3/' + (letter ? 'smtp/email' : 'account'), {
      method: letter ? 'POST' : 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: letter
        ? JSON.stringify({
            sender: from,
            to: recipients.map((email) => ({ email })),
            subject: letter.subject,
            htmlContent: letter.html,
          })
        : undefined,
    });
    if (response.ok) {
      if (!letter) return { status: 'ready', message: 'Đã xác thực Brevo API. Chưa gửi thư.' };
      const receipt = await response.json();
      if (receipt?.messageId)
        return { status: 'sent', message: 'Brevo HTTP ' + response.status + ' · Máy chủ đã chấp nhận thư.' };
      return { status: 'unknown', message: 'Chưa có mã thư. Kiểm tra nhật ký Brevo.' };
    }
    const code = response.status;
    const detail = await response.json().catch(() => null);
    const reason = [
      'unauthorized',
      'permission_denied',
      'invalid_parameter',
      'missing_parameter',
      'not_enough_credits',
      'invalid_sender',
      'too_many_requests',
      'invalid_request',
      'account_under_validation',
      'document_not_found',
    ].includes(detail?.code)
      ? ' · ' + detail.code
      : '';
    const prefix = 'Brevo HTTP ' + code + reason + ' · ';
    return {
      status: letter && (code >= 500 || code === 408) ? 'unknown' : 'failed',
      message:
        prefix +
        (code === 429
          ? 'Brevo đã giới hạn số lượt gửi. Thử lại sau.'
          : code === 401 || code === 403
            ? 'Brevo từ chối API. Kiểm tra khóa và quyền IP.'
            : 'Kiểm tra nhật ký và địa chỉ gửi.'),
    };
  } catch {
    return {
      status: letter ? 'unknown' : 'failed',
      message: 'Không nhận được xác nhận từ Brevo. Hãy kiểm tra nhật ký trước khi gửi lại.',
    };
  }
}
// Only surface the SMTP status and a validated IP, never the raw server reply.
function verificationError(err: unknown) {
  const e = err as { responseCode?: number; response?: string };
  const message = describe(err);
  const code =
    e.responseCode && /^[45]\d\d$/.test(String(e.responseCode)) ? 'SMTP ' + e.responseCode + ' · ' : '';
  const ip = message.startsWith('Brevo từ chối IP')
    ? e.response?.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)?.find((value) => isIP(value) === 4)
    : undefined;
  return code + (ip ? 'IP ' + ip + ' · ' : '') + message;
}

export async function verifyMail() {
  const key = apiKey();
  if (key) return brevo(key);
  const smtp = transport();
  if (!smtp)
    return { status: 'dry_run', message: 'Chưa bật gửi thật. Kiểm tra SMTP_HOST, SMTP_USER và SMTP_PASS.' };
  try {
    await smtp.verify();
    return { status: 'ready', message: 'Đã kết nối và xác thực SMTP. Chưa gửi thư.' };
  } catch (err) {
    return { status: 'failed', message: verificationError(err) };
  } finally {
    smtp?.close();
  }
}
export async function sendParentReportEmail(params: {
  reportId: string;
  recipientEmail: string;
  subject: string;
  html: string;
  deliveryKey?: string;
}) {
  const { reportId, subject, html, deliveryKey } = params;
  const mailboxes = parseMailboxList(params.recipientEmail);
  if (!mailboxes.length) return { status: 'failed', errorMessage: 'Email không hợp lệ.' };
  const recipientEmail = mailboxes.join(', ');
  const key = apiKey();
  const smtp = key ? null : transport();
  if (!key && !smtp) {
    await prisma.emailLog.create({ data: { reportId, recipientEmail, subject, status: 'dry_run' } });
    return { status: 'dry_run' };
  }
  const id = deliveryKey || randomUUID();
  try {
    await prisma.emailLog.create({ data: { id, reportId, recipientEmail, subject, status: 'sending' } });
  } catch (err) {
    if ((err as { code?: string }).code !== 'P2002' || !deliveryKey) throw err;
    const retry = await prisma.emailLog.updateMany({
      where: { id, status: 'failed' },
      data: { reportId, status: 'sending', sentAt: new Date(), errorMessage: null },
    });
    if (!retry.count)
      return {
        status: 'skipped_duplicate',
        errorMessage: 'Nội dung đã gửi hoặc đang xử lý. Kiểm tra lịch sử gửi.',
      };
  }
  let status = 'sent',
    errorMessage: string | undefined;
  try {
    if (key) {
      const receipt = await brevo(key, { recipientEmail, subject, html });
      status = receipt.status;
      errorMessage = receipt.status === 'sent' ? undefined : receipt.message || undefined;
    } else if (smtp) {
      const result = await smtp.sendMail({
        from: smtpFrom(),
        to: recipientEmail,
        subject,
        html,
      });
      if (!result.accepted.length) {
        status = 'failed';
        errorMessage = 'SMTP không chấp nhận người nhận.';
      }
    }
  } catch (err) {
    const e = err as { responseCode?: number; code?: string; command?: string };
    status = e.responseCode || e.command === 'CONN' || e.code === 'EAUTH' ? 'failed' : 'unknown';
    errorMessage = describe(err);
  } finally {
    smtp?.close();
  }
  await prisma.emailLog.update({ where: { id }, data: { status, errorMessage, sentAt: new Date() } });
  return { status, errorMessage };
}
const smtpFrom = () => process.env.SMTP_FROM?.trim() || 'SAT Thu Khoa Duc An <noreply@satducan.vn>';
export function mailStatus() {
  const names = [
    'BREVO_API_KEY',
    'BREVO_FROM',
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_FROM',
    'ADMIN_NOTIFY_EMAIL',
    'E2E_DRY_RUN',
  ];
  const configured = names.filter((n) =>
    n === 'E2E_DRY_RUN' ? process.env.E2E_DRY_RUN === '1' : Boolean(process.env[n]?.trim()),
  );
  const missing = names.filter((n) => !configured.includes(n));
  const key = apiKey();
  const mode = key
    ? 'brevo_api'
    : process.env.E2E_DRY_RUN !== '1' &&
        ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].every((n) => configured.includes(n))
      ? 'smtp'
      : 'dry_run';
  const senderEmail = mode === 'dry_run' ? null : ((key ? sender() : sender(smtpFrom()))?.email ?? null);
  const port = Number(process.env.SMTP_PORT || 587);
  const issue =
    mode === 'smtp' && (!Number.isInteger(port) || port < 1 || port > 65535)
      ? 'SMTP_PORT không hợp lệ.'
      : mode !== 'dry_run' && !senderEmail
        ? 'Kiểm tra địa chỉ người gửi.'
        : '';
  return { mode, configured, missing, senderEmail, issue };
}
export function leadMailbox() {
  const raw = process.env.ADMIN_NOTIFY_EMAIL?.trim() || process.env.SMTP_FROM?.trim() || '';
  return sender(raw)?.email;
}
export async function sendNotice(recipientEmail: string, subject: string, lines: string[]) {
  const { mode, issue } = mailStatus();
  if (mode === 'dry_run') return { status: 'dry_run', message: 'Không gửi thư thật trong chế độ mô phỏng.' };
  if (issue || !validMailbox(recipientEmail))
    return { status: 'failed', message: issue || 'Địa chỉ nhận không hợp lệ.' };
  const html = lines.map((line) => '<p>' + esc(line) + '</p>').join('');
  if (mode === 'brevo_api') return brevo(apiKey(), { recipientEmail, subject, html });
  const smtp = transport();
  if (!smtp) return { status: 'dry_run', message: 'Chưa bật SMTP.' };
  try {
    const receipt = await smtp.sendMail({ from: smtpFrom(), to: recipientEmail, subject, html });
    const code = /^[245]\d\d\b/.exec(receipt.response || '')?.[0];
    return {
      status: receipt.accepted.length ? 'sent' : 'failed',
      message:
        (code ? 'SMTP ' + code + ' · ' : '') +
        (receipt.accepted.length ? 'Máy chủ đã chấp nhận thư.' : 'SMTP từ chối người nhận.'),
    };
  } catch (err) {
    return { status: 'failed', message: verificationError(err) };
  } finally {
    smtp.close();
  }
}
