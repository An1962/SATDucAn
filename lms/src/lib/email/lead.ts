import { leadMailbox, sendNotice } from './mailer';
import type { parseLead } from '@/lib/workflow';
type Lead = NonNullable<ReturnType<typeof parseLead>>;
function title(lead: Lead) {
  return (lead.lang === 'vi' ? '[Lead VI]' : '[Lead EN 1-on-1]') + ' Đăng ký tư vấn mới';
}
export function leadAlerts(lead: Lead, admins: { id: string }[]) {
  return admins.map(({ id }) => ({
    userId: id,
    type: 'system',
    title: title(lead),
    body: lead.fullName + ' · ' + lead.contact,
    link: '/admin/leads',
  }));
}
export async function notifyLead(lead: Lead) {
  const recipient = leadMailbox();
  if (!recipient) {
    console.warn('Lead email: no valid ADMIN_NOTIFY_EMAIL or SMTP_FROM');
    return;
  }
  const r = await sendNotice(recipient, title(lead), [
    'Họ tên: ' + lead.fullName,
    'SĐT / WhatsApp / Email: ' + lead.contact,
    'Ngôn ngữ: ' + lead.lang.toUpperCase(),
    'Trường / Điểm hiện tại: ' + (lead.schoolOrScore || '—'),
    'Mục tiêu: ' + (lead.targetDateOrScore || '—'),
    'Múi giờ: ' + (lead.timeZone || '—'),
  ]);
  if (r.status !== 'sent' && r.status !== 'dry_run') console.warn('Lead email:', r.status, r.message);
}
