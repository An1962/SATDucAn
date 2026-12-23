import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      modules: {
        orderBy: { moduleIndex: 'asc' },
        include: {
          questions: {
            where: { isArchived: false },
            orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
          },
        },
      },
      _count: { select: { assignments: true } },
    },
  });

  if (!exam) {
    return NextResponse.json({ error: 'Không tìm thấy mã đề.' }, { status: 404 });
  }

  const linkedLessons = await prisma.lesson.findMany({
    where: { examId: id },
    select: {
      id: true,
      title: true,
      section: {
        select: {
          course: { select: { id: true, title: true, slug: true } },
        },
      },
    },
  });

  return NextResponse.json({
    exam,
    linkedCourses: linkedLessons.map((l) => ({
      lessonId: l.id,
      lessonTitle: l.title,
      courseId: l.section.course.id,
      courseTitle: l.section.course.title,
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await req.json();

  const existing = await prisma.exam.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Không tìm thấy mã đề.' }, { status: 404 });
  }

  const examData: Record<string, unknown> = {};
  if (typeof body?.title === 'string' && body.title.trim()) {
    examData.title = body.title.trim();
  }
  if (body?.examType === 'homework' || body?.examType === 'topical' || body?.examType === 'full_sat') {
    examData.examType = body.examType;
  }
  if (body?.section === 'rw' || body?.section === 'math' || body?.section === 'full') {
    examData.section = body.section;
  }
  if (typeof body?.enableDesmos === 'boolean') examData.enableDesmos = body.enableDesmos;
  if (typeof body?.trackTabSwitch === 'boolean') examData.trackTabSwitch = body.trackTabSwitch;
  if (typeof body?.isPublished === 'boolean') examData.isPublished = body.isPublished;

  await prisma.$transaction(async (tx) => {
    if (Object.keys(examData).length > 0) {
      await tx.exam.update({ where: { id }, data: examData });
    }

    if (Array.isArray(body?.modules)) {
      for (const m of body.modules) {
        if (!m?.id) continue;
        const modUpdate: Record<string, unknown> = {};
        if (typeof m.timeLimitMin === 'number' && m.timeLimitMin >= 1 && m.timeLimitMin <= 180) {
          modUpdate.timeLimitMin = Math.round(m.timeLimitMin);
        }
        if (m.routingThreshold === null || typeof m.routingThreshold === 'number') {
          modUpdate.routingThreshold = m.routingThreshold;
        }
        if (m.difficultyTier === 'base' || m.difficultyTier === 'easy' || m.difficultyTier === 'hard') {
          modUpdate.difficultyTier = m.difficultyTier;
        }
        if (m.section === 'rw' || m.section === 'math') {
          modUpdate.section = m.section;
        }
        if (Object.keys(modUpdate).length > 0) {
          await tx.examModule.update({
            where: { id: String(m.id) },
            data: modUpdate,
          });
        }
      }
    }

    if (body?.deleteModuleId) {
      const delId = String(body.deleteModuleId);
      const currentMods = await tx.examModule.findMany({
        where: { examId: id },
        orderBy: { moduleIndex: 'asc' },
        select: { id: true },
      });
      if (currentMods.length <= 1) {
        throw new Error('Đề thi phải có ít nhất 1 module.');
      }
      if (currentMods.some((m) => m.id === delId)) {
        await tx.examModule.delete({ where: { id: delId } });
        const remaining = currentMods.filter((m) => m.id !== delId);
        for (let i = 0; i < remaining.length; i++) {
          await tx.examModule.update({
            where: { id: remaining[i].id },
            data: { moduleIndex: i + 1 },
          });
        }
      }
    }

    if (body?.addModule) {
      const modCount = await tx.examModule.count({ where: { examId: id } });
      await tx.examModule.create({
        data: {
          examId: id,
          section: body.addModule.section === 'rw' ? 'rw' : 'math',
          moduleIndex: Number(body.addModule.moduleIndex) || modCount + 1,
          difficultyTier:
            body.addModule.difficultyTier === 'easy' || body.addModule.difficultyTier === 'hard'
              ? body.addModule.difficultyTier
              : 'base',
          timeLimitMin: Math.min(180, Math.max(1, Number(body.addModule.timeLimitMin) || 32)),
          routingThreshold:
            typeof body.addModule.routingThreshold === 'number'
              ? body.addModule.routingThreshold
              : null,
        },
      });
    }
  });

  const updated = await prisma.exam.findUnique({
    where: { id },
    include: {
      modules: {
        orderBy: { moduleIndex: 'asc' },
        include: {
          questions: {
            where: { isArchived: false },
            orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
          },
        },
      },
    },
  });

  return NextResponse.json({ exam: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const exam = await prisma.exam.findUnique({
    where: { id },
    include: { _count: { select: { assignments: true } } },
  });
  if (!exam) {
    return NextResponse.json({ error: 'Không tìm thấy mã đề.' }, { status: 404 });
  }

  // Detach any lessons referencing this exam before deleting
  await prisma.lesson.updateMany({
    where: { examId: id },
    data: { examId: null },
  });

  await prisma.exam.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
