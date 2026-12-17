import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const target = body?.target || 'course';

    if (target === 'section') {
      const updated = await prisma.courseSection.update({
        where: { id },
        data: { status: String(body?.status || 'archived') },
      });
      return NextResponse.json({ section: updated });
    }

    if (target === 'lesson') {
      const updated = await prisma.lesson.update({
        where: { id },
        data: { status: String(body?.status || 'archived') },
      });
      return NextResponse.json({ lesson: updated });
    }

    if (target === 'assign_instructor') {
      const instructorId = String(body?.instructorId || '').trim();
      await prisma.courseInstructor.upsert({
        where: { courseId_instructorId: { courseId: id, instructorId } },
        update: {},
        create: { courseId: id, instructorId },
      });
      return NextResponse.json({ ok: true });
    }

    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...(body?.status ? { status: String(body.status) } : {}),
        ...(body?.title ? { title: String(body.title) } : {}),
      },
    });
    return NextResponse.json({ course: updated });
  } catch {
    return NextResponse.json({ error: 'Không thể cập nhật.' }, { status: 500 });
  }
}
