import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { buildParentReportEmailHtml, sendParentReportEmail } from '@/lib/email/mailer';
import { createParentReportRecord } from '@/lib/sat/report-builder';

export const maxDuration = 120;
export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const mode = body?.mode as 'preview' | 'test' | 'batch';
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || req.nextUrl.origin;

    if (mode === 'preview' || mode === 'test') {
      let reportId = body?.reportId ? String(body.reportId) : '';
      let reportRecord = reportId
        ? await prisma.parentReport.findUnique({
            where: { id: reportId },
            include: {
              student: { select: { fullName: true, parentEmail: true } },
              class: { select: { name: true } },
            },
          })
        : null;

      if (reportId && !reportRecord) {
        return NextResponse.json({ error: 'Báo cáo không tồn tại.' }, { status: 404 });
      }
      if (!reportRecord) {
        const classId = String(body?.classId || '').trim();
        let studentId = String(body?.studentId || '').trim();
        if (!classId) {
          return NextResponse.json({ error: 'Thiếu classId để tạo xem trước.' }, { status: 400 });
        }
        if (!studentId) {
          const firstStu = await prisma.classMember.findFirst({
            where: { classId, memberRole: 'student' },
          });
          if (!firstStu) {
            return NextResponse.json({ error: 'Lớp chưa có học sinh.' }, { status: 400 });
          }
          studentId = firstStu.userId;
        }
        const member = await prisma.classMember.findFirst({
          where: { classId, userId: studentId, memberRole: 'student' },
        });
        if (!member) return NextResponse.json({ error: 'Học sinh không thuộc lớp.' }, { status: 400 });
        const created = await createParentReportRecord({
          classId,
          studentId,
          periodLabel: String(body?.periodLabel || `Báo cáo ${new Date().toLocaleDateString('vi-VN')}`),
          taComment: String(body?.comments?.[studentId] ?? body?.taComment ?? ''),
          assignmentIds: body?.assignmentIds,
        });
        reportRecord = {
          ...created.report,
          student: {
            fullName: created.report.student.fullName,
            parentEmail: created.report.student.parentEmail,
          },
          class: { name: created.report.class.name },
        };
        reportId = reportRecord.id;
      }

      const summary = JSON.parse(reportRecord.summaryJson || '{}');
      const subject = `[SAT Đức An] Báo cáo học tập — ${reportRecord.student.fullName} (${reportRecord.periodLabel})`;
      const html = buildParentReportEmailHtml({
        studentName: reportRecord.student.fullName,
        className: reportRecord.class.name,
        periodLabel: reportRecord.periodLabel,
        attendanceRatePercent: summary.attendance?.attendanceRatePercent ?? 100,
        homeworkRatePercent: summary.homework?.completionRatePercent ?? 100,
        testResults: summary.testResults || [],
        taComment: reportRecord.taComment,
        reportUrl: `${baseUrl}/parent-report/${reportRecord.shareToken}`,
      });

      if (mode === 'preview') {
        return NextResponse.json({ subject, html, reportId });
      }

      const testEmail = String(body?.testEmail || '').trim();
      if (!testEmail) {
        return NextResponse.json({ error: 'Vui lòng nhập email nhận thử.' }, { status: 400 });
      }
      const result = await sendParentReportEmail({
        reportId,
        recipientEmail: testEmail,
        subject,
        html,
      });
      return NextResponse.json({ ...result, recipientEmail: testEmail, subject, html });
    }

    if (mode === 'batch') {
      const classId = String(body?.classId || '').trim();
      const periodLabel =
        String(body?.periodLabel || '').trim() || `Báo cáo ${new Date().toLocaleDateString('vi-VN')}`;
      const taComment = String(body?.taComment || '').trim();

      if (!classId) {
        return NextResponse.json({ error: 'Thiếu classId.' }, { status: 400 });
      }

      const members = await prisma.classMember.findMany({
        where: {
          classId,
          memberRole: 'student',
          ...(Array.isArray(body.studentIds) ? { userId: { in: body.studentIds.map(String) } } : {}),
        },
        include: {
          user: { select: { id: true, fullName: true, parentEmail: true } },
        },
      });

      const results: Array<{
        studentName: string;
        parentEmail: string | null;
        status: string;
        errorMessage?: string;
      }> = [];

      for (const m of members) {
        if (!m.user.parentEmail) {
          results.push({
            studentName: m.user.fullName,
            parentEmail: null,
            status: 'skipped_no_email',
          });
          continue;
        }

        const { report, summary } = await createParentReportRecord({
          classId,
          studentId: m.user.id,
          periodLabel,
          taComment: String(body?.comments?.[m.userId] ?? taComment),
          assignmentIds: body?.assignmentIds,
        });

        const subject = `[SAT Đức An] Báo cáo học tập — ${report.student.fullName} (${report.periodLabel})`;
        const html = buildParentReportEmailHtml({
          studentName: report.student.fullName,
          className: report.class.name,
          periodLabel: report.periodLabel,
          attendanceRatePercent: summary.attendance.attendanceRatePercent,
          homeworkRatePercent: summary.homework.completionRatePercent,
          testResults: summary.testResults,
          taComment: report.taComment,
          reportUrl: `${baseUrl}/parent-report/${report.shareToken}`,
        });

        const sent = await sendParentReportEmail({
          reportId: report.id,
          recipientEmail: m.user.parentEmail,
          subject,
          html,
        });

        results.push({
          studentName: m.user.fullName,
          parentEmail: m.user.parentEmail,
          status: sent.status,
          errorMessage: sent.errorMessage,
        });
      }

      return NextResponse.json({ results });
    }

    return NextResponse.json({ error: 'Mode không hợp lệ.' }, { status: 400 });
  } catch (err) {
    console.error('Send parent report error:', err);
    return NextResponse.json({ error: 'Lỗi khi xử lý gửi email báo cáo.' }, { status: 500 });
  }
}
