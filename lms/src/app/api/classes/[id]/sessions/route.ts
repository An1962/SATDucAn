import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  if (_req.nextUrl.searchParams.has('graded')) {
    const sessions = await prisma.studySession.findMany({
      where: { classId },
      select: { id: true, topic: true, sessionDate: true },
      orderBy: { sessionDate: 'desc' },
    });
    const saved = await prisma.systemSetting.findMany({
      where: { key: { in: sessions.map((s) => 'grading/' + s.id) } },
    });
    const byKey = new Map(saved.map((r) => [r.key, r]));
    return NextResponse.json({
      sessions: sessions.flatMap((s) => {
        const h = byKey.get('grading/' + s.id);
        if (!h) return [];
        const data = JSON.parse(h.value);
        return data.cells && data.feedback
          ? [{ ...s, version: h.updatedAt, students: Object.keys(data.feedback) }]
          : [];
      }),
    });
  }
  const sessions = await prisma.studySession.findMany({
    where: { classId },
    include: {
      records: {
        include: {
          student: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
    orderBy: { sessionDate: 'desc' },
  });

  return NextResponse.json({ sessions });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  try {
    const body = await req.json();
    const topic = String(body?.topic || '').trim() || 'Buổi học SAT';
    const sessionDate = body?.sessionDate ? new Date(body.sessionDate) : new Date();
    const records = Array.isArray(body?.records) ? body.records : [];

    const created = await prisma.studySession.create({
      data: {
        classId,
        topic,
        sessionDate,
        createdBy: auth.user.id,
        records: {
          create: records.map((r: { studentId: string; status?: string; note?: string }) => ({
            studentId: String(r.studentId),
            status: ['present', 'late', 'absent_excused', 'absent_unexcused'].includes(String(r.status))
              ? String(r.status)
              : 'present',
            note: r.note ? String(r.note) : null,
          })),
        },
      },
      include: {
        records: {
          include: {
            student: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return NextResponse.json({ session: created }, { status: 201 });
  } catch (err) {
    console.error('Create attendance session error:', err);
    return NextResponse.json({ error: 'Không thể lưu điểm danh buổi học.' }, { status: 500 });
  }
}
