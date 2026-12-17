import nodemailer from 'nodemailer';
import { prisma } from '@/lib/db';

export interface ParentReportEmailInput {
  studentName: string;
  className: string;
  periodLabel: string;
  attendanceRatePercent: number;
  homeworkRatePercent: number;
  testResults: Array<{
    title: string;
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
          const scoreLabel =
            t.taskType === 'webtest'
              ? t.totalScore != null
                ? `${t.totalScore}/800 (${t.rawCorrect}/${t.rawTotal})`
                : `${t.rawCorrect}/${t.rawTotal} đúng`
              : t.manualScore != null
              ? `${t.manualScore}/10`
              : 'Đã nộp';
          return `
            <tr>
              <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#1e293b;font-size:14px;">${esc(t.title)}</td>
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
                    <div style="font-size:26px;font-weight:900;color:#065f46;margin-top:4px;">${input.attendanceRatePercent}%</div>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" style="background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px;">
                    <div style="font-size:11px;font-weight:700;color:#0F5286;text-transform:uppercase;">Hoàn thành BTVN</div>
                    <div style="font-size:26px;font-weight:900;color:#004488;margin-top:4px;">${input.homeworkRatePercent}%</div>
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
                <div style="font-size:14px;color:#1e293b;line-height:1.5;">${esc(input.taComment || 'Học viên tham gia lớp đầy đủ và hoàn thành tốt các nhiệm vụ được giao.')}</div>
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

export async function sendParentReportEmail(params: {
  reportId: string;
  recipientEmail: string;
  subject: string;
  html: string;
}): Promise<{ status: 'sent' | 'failed' | 'dry_run'; errorMessage?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || 'SAT Thu Khoa Duc An <noreply@satducan.vn>';

  // Safe dry_run fallback when SMTP is not configured
  if (!host || !pass) {
    await prisma.emailLog.create({
      data: {
        reportId: params.reportId,
        recipientEmail: params.recipientEmail,
        subject: params.subject,
        status: 'dry_run',
        errorMessage: 'SMTP_HOST hoặc SMTP_PASS chưa được cấu hình (chế độ dry_run).',
      },
    });
    return { status: 'dry_run' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass } : undefined,
    });

    await transporter.sendMail({
      from,
      to: params.recipientEmail,
      subject: params.subject,
      html: params.html,
    });

    await prisma.emailLog.create({
      data: {
        reportId: params.reportId,
        recipientEmail: params.recipientEmail,
        subject: params.subject,
        status: 'sent',
      },
    });

    return { status: 'sent' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP error';
    await prisma.emailLog.create({
      data: {
        reportId: params.reportId,
        recipientEmail: params.recipientEmail,
        subject: params.subject,
        status: 'failed',
        errorMessage: msg,
      },
    });
    return { status: 'failed', errorMessage: msg };
  }
}
