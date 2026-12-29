import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';
import { runDeadlineReminders } from '@/lib/sat/deadline-reminders';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const scopeError = await assertClassAccess(auth.user, classId);
  if (scopeError) return scopeError;

  const body = await request.json().catch(() => ({}));
  const sendEmail = typeof body.sendEmail === 'boolean' ? body.sendEmail : true;
  const horizonHours =
    typeof body.horizonHours === 'number' && body.horizonHours > 0 ? Math.min(body.horizonHours, 336) : 168;

  const summary = await runDeadlineReminders({
    classId,
    manual: true,
    sendEmail,
    horizonHours,
  });

  return NextResponse.json({
    ok: true,
    summary,
    message:
      summary.createdNotifications > 0
        ? `Đã gửi ${summary.createdNotifications} thông báo nhắc bài` +
          (summary.emailsSent > 0 ? ` và ${summary.emailsSent} email` : '') +
          ` cho học sinh chưa nộp (${summary.checkedTasks} bài).`
        : summary.checkedTasks === 0
          ? 'Lớp hiện chưa có bài tập nào sắp đến hạn hoặc giao gần đây.'
          : summary.skippedDuplicates > 0
            ? 'Tất cả học sinh chưa nộp đã được nhắc trong 2 giờ gần đây.'
            : 'Tuyệt vời! Tất cả học sinh trong lớp đã hoàn thành các bài sắp đến hạn.',
  });
}
