import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth, requireRole } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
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
            status: ['present', 'late', 'absent_excused', 'absent_unexcused'].includes(
              String(r.status),
            )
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
