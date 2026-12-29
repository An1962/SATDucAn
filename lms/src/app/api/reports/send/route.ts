import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';
import {
  buildParentReportEmailHtml,
  parseMailboxList,
  sendParentReportEmail,
  verifyMail,
} from '@/lib/email/mailer';
import { createParentReportRecord, ReportConflict } from '@/lib/sat/report-builder';
export const maxDuration = 120;
const invalid = (error: string, status = 400) => NextResponse.json({ error }, { status });
export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  try {
    const body = await req.json().catch(() => null);
    const mode = body?.mode;
    if (mode === 'verify') return NextResponse.json(await verifyMail());
    if (!['test', 'batch', 'preview'].includes(mode)) return invalid('Chế độ gửi không hợp lệ.');
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, '');
    const cls = String(body.classId || '');
    if (cls) {
      const denied = await assertClassAccess(auth.user, cls);
      if (denied) return denied;
    }
    const sessionId = body.sessionId ? String(body.sessionId) : undefined;
    const periodLabel =
      String(body.periodLabel || '').trim() ||
      'Báo cáo ' + new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const testEmail = String(body.testEmail || '').trim();
    if (mode === 'test' && parseMailboxList(testEmail).length === 0)
      return invalid('Nhập ít nhất một địa chỉ email nhận thử hợp lệ.');
    async function prepare(studentId: string, preview: boolean) {
      const taComment = mode === 'batch' ? '' : String(body.taComment || '');
      return (
        await createParentReportRecord({
          classId: cls,
          studentId,
          sessionId,
          version: body.version,
          periodLabel,
          taComment,
          preview,
        })
      ).report;
    }
    function render(report: {
      student: { fullName: string };
      class: { name: string };
      periodLabel: string;
      summaryJson: string;
      taComment: string;
      shareToken: string;
    }) {
      const summary = JSON.parse(report.summaryJson);
      const subject =
        (mode === 'test' ? '[Gửi thử] ' : '') +
        '[SAT Đức An] Báo cáo học tập — ' +
        report.student.fullName +
        ' (' +
        report.periodLabel +
        ')';
      const html = buildParentReportEmailHtml({
        studentName: report.student.fullName,
        className: report.class.name,
        periodLabel: report.periodLabel,
        attendanceRatePercent: summary.attendance?.totalSessions
          ? summary.attendance.attendanceRatePercent
          : null,
        homeworkRatePercent: summary.homework?.assignedCount ? summary.homework.completionRatePercent : null,
        testResults: summary.testResults || [],
        taComment: report.taComment,
        reportUrl:
          mode === 'preview' && !body.reportId ? '#' : baseUrl + '/parent-report/' + report.shareToken,
      });
      return { subject, html };
    }
    if (mode !== 'batch') {
      let report;
      if (body.reportId) {
        report = await prisma.parentReport.findUnique({
          where: { id: String(body.reportId) },
          include: { student: { select: { fullName: true } }, class: { select: { name: true } } },
        });
        if (!report || (report.expiresAt && report.expiresAt <= new Date()))
          return invalid('Báo cáo không tồn tại hoặc đã hết hạn.', 404);
      } else {
        const member =
          cls &&
          (await prisma.classMember.findFirst({
            where: {
              classId: cls,
              userId: body.studentId ? String(body.studentId) : undefined,
              memberRole: 'student',
            },
          }));
        if (!member) return invalid('Chưa chọn học sinh thuộc lớp.');
        report = await prepare(member.userId, mode === 'preview');
      }
      const content = render(report);
      if (mode === 'preview') return NextResponse.json({ ...content, reportId: report.id || null });
      return NextResponse.json(
        await sendParentReportEmail({ reportId: report.id, recipientEmail: testEmail, ...content }),
      );
    }
    if (!cls || !Array.isArray(body.studentIds) || !body.studentIds.length || body.studentIds.length > 5)
      return invalid('Chọn từ 1 đến 5 học sinh mỗi lượt xử lý.');
    const ids: string[] = body.studentIds.map(String);
    const members = await prisma.classMember.findMany({
      where: { classId: cls, memberRole: 'student', userId: { in: ids } },
      select: { user: { select: { id: true, fullName: true, parentEmail: true } } },
    });
    if (members.length !== ids.length) return invalid('Danh sách lớp đã thay đổi. Tải lại để kiểm tra.', 409);
    const results = [];
    for (const { user } of members) {
      const parentEmail = user.parentEmail?.trim() || '';
      const row = { studentId: user.id, studentName: user.fullName, parentEmail };
      if (!parentEmail || parseMailboxList(parentEmail).length === 0) {
        results.push({ ...row, status: parentEmail ? 'skipped_invalid_email' : 'skipped_no_email' });
        continue;
      }
      if (body.recipients?.[user.id]?.trim() !== parentEmail) {
        results.push({
          ...row,
          status: 'changed',
          errorMessage: 'Địa chỉ nhận đã thay đổi. Hãy kiểm tra lại.',
        });
        continue;
      }
      try {
        const report = await prepare(user.id, false);
        if (report.student.parentEmail?.trim() !== parentEmail) {
          results.push({ ...row, status: 'changed' });
          continue;
        }
        const deliveryKey =
          'batch-' +
          createHash('sha256')
            .update(
              JSON.stringify([
                cls,
                sessionId,
                user.id,
                parentEmail.toLowerCase(),
                report.periodLabel,
                report.taComment,
                JSON.parse(report.summaryJson).attendance,
                JSON.parse(report.summaryJson).testResults,
              ]),
            )
            .digest('hex');
        const result = await sendParentReportEmail({
          reportId: report.id,
          recipientEmail: parentEmail,
          deliveryKey,
          ...render(report),
        });
        if (result.status === 'sent')
          await prisma.notification
            .create({
              data: {
                userId: user.id,
                type: 'grade_report',
                title: 'Đã gửi báo cáo phụ huynh',
                body: 'Bạn có thể xem lại kết quả học tập.',
                link: '/student?results=1',
              },
            })
            .catch(() => console.error('Notification failed'));
        results.push({ ...row, ...result });
      } catch (err) {
        results.push({
          ...row,
          status: err instanceof ReportConflict ? 'changed' : 'unknown',
          errorMessage: err instanceof ReportConflict ? err.message : 'Kiểm tra nhật ký trước khi gửi lại.',
        });
      }
    }
    return NextResponse.json({ results });
  } catch (err) {
    if (err instanceof ReportConflict) return invalid(err.message, 409);
    return invalid('Chưa xác nhận được kết quả. Kiểm tra nhật ký gửi.', 500);
  }
}
