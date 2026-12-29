import { ReportConflict, createParentReportRecord } from '@/lib/sat/report-builder';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess, getTaAssignedClassIds } from '@/lib/staff-scope';

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const classId = req.nextUrl.searchParams.get('classId');
  if (classId) {
    const denied = await assertClassAccess(auth.user, classId);
    if (denied) return denied;
  }
  let reportWhere: Record<string, unknown> = classId ? { classId } : {};
  if (!classId && auth.user.role === 'ta') {
    const allowedIds = await getTaAssignedClassIds(auth.user.id);
    reportWhere = { classId: { in: allowedIds } };
  }
  const reports = await prisma.parentReport.findMany({
    where: reportWhere,
    select: {
      id: true,
      classId: true,
      studentId: true,
      periodLabel: true,
      createdAt: true,
      taComment: true,
      shareToken: true,
      emailLogs: {
        select: { status: true, recipientEmail: true, sentAt: true, errorMessage: true, subject: true },
        orderBy: { sentAt: 'desc' },
      },
      student: {
        select: { id: true, fullName: true, email: true, parentPhone: true, parentEmail: true },
      },
      class: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ reports });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const classId = String(body?.classId || '').trim();
    const studentId = String(body?.studentId || '').trim();
    const periodLabel =
      String(body?.periodLabel || '').trim() ||
      `Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
    const taComment = String(body?.taComment || '').trim();

    if (!classId || !studentId) {
      return NextResponse.json({ error: 'Thiếu lớp học hoặc học sinh.' }, { status: 400 });
    }
    const denied = await assertClassAccess(auth.user, classId);
    if (denied) return denied;

    const member = await prisma.classMember.findFirst({
      where: { classId, userId: studentId, memberRole: 'student' },
    });
    if (!member) return NextResponse.json({ error: 'Học sinh không thuộc lớp.' }, { status: 400 });
    const { report } = await createParentReportRecord({
      classId,
      studentId,
      periodLabel,
      taComment,
      sessionId: body.sessionId,
      version: body.version,
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    if (err instanceof ReportConflict) return NextResponse.json({ error: err.message }, { status: 409 });
    return NextResponse.json({ error: 'Không thể tạo báo cáo phụ huynh.' }, { status: 500 });
  }
}
export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  const body = await req.json();
  await prisma.parentReport.update({
    where: { id: String(body.id) },
    data: { taComment: String(body.taComment || '') },
  });
  return NextResponse.json({ ok: true });
}
