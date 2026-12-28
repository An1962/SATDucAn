import { requireRole } from '@/lib/auth';
import { mailStatus, sendNotice } from '@/lib/email/mailer';
import { prisma } from '@/lib/db';
export const maxDuration = 45;
export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  return Response.json(mailStatus(), { headers: { 'Cache-Control': 'private, no-store' } });
}
export async function POST(req: Request) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return new Response(null, { status: 415 });
  const account = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { email: true } });
  if (!account) return new Response(null, { status: 403 });
  const result = await sendNotice(account.email, '[SAT Đức An] Xác nhận cấu hình gửi thư', [
    'Đây là thư kiểm tra do bạn yêu cầu từ trang Báo cáo phụ huynh.',
    'Thời điểm kiểm tra: ' +
      new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
      ' (giờ Việt Nam).',
  ]);
  return Response.json(result, { status: ['sent', 'dry_run'].includes(result.status) ? 200 : 502 });
}
