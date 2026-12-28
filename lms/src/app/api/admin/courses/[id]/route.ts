import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const [course, allInstructors, allExams, allClasses] = await Promise.all([
    prisma.course.findUnique({
      where: { id },
      include: {
        sections: {
          include: { lessons: { orderBy: { orderIndex: 'asc' } } },
          orderBy: { orderIndex: 'asc' },
        },
        instructors: {
          include: { instructor: true },
          orderBy: { orderIndex: 'asc' },
        },
        activationCodes: { orderBy: { createdAt: 'desc' } },
        enrollments: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.instructorProfile.findMany({
      where: { isArchived: false },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.exam.findMany({
      select: { id: true, title: true, section: true, enableDesmos: true, trackTabSwitch: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.class.findMany({
      where: { status: 'active' },
      select: { id: true, name: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!course) {
    return NextResponse.json({ error: 'Không tìm thấy khóa học.' }, { status: 404 });
  }

  // Gather assignment results & progress for lessons in this course
  const assignmentIds = Array.from(
    new Set(
      course.sections
        .flatMap((s) => s.lessons)
        .map((l) => l.assignmentId)
        .filter((x): x is string => Boolean(x)),
    ),
  );

  const attempts = assignmentIds.length
    ? await prisma.attempt.findMany({
        where: { assignmentId: { in: assignmentIds } },
        include: {
          student: { select: { id: true, fullName: true, email: true } },
          answers: {
            include: {
              question: {
                select: {
                  id: true,
                  orderIndex: true,
                  stemHtml: true,
                  correctAnswer: true,
                  stimulusHtml: true,
                  optionsJson: true,
                  module: { select: { moduleIndex: true } },
                },
              },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      })
    : [];

  const progress = await prisma.lessonProgress.findMany({
    where: { lessonId: { in: course.sections.flatMap((s) => s.lessons.map((l) => l.id)) } },
    select: { lessonId: true, userId: true },
  });
  const grants = await prisma.classCourse.findMany({ where: { courseId: id } });
  const learners = await prisma.user.findMany({
    where: {
      role: 'student',
      OR: [
        {
          id: {
            in: [
              ...progress.map((p) => p.userId),
              ...attempts.map((a) => a.studentId),
              ...course.enrollments.map((e) => e.user.id),
            ],
          },
        },
        {
          classMemberships: {
            some: {
              classId: { in: grants.map((g) => g.classId) },
              memberRole: 'student',
              class: { status: 'active' },
            },
          },
        },
      ],
    },
    select: { id: true, fullName: true, email: true, phone: true },
  });
  return NextResponse.json({ progress, learners, course, allInstructors, allExams, allClasses, attempts });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const body = await req.json();
    const target = body?.target || 'course';

    if (target === 'section') {
      const updated = await prisma.courseSection.update({
        where: { id },
        data: body.title
          ? { title: String(body.title).trim() }
          : { status: String(body?.status || 'archived') },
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

    if (target === 'sync_instructors' && Array.isArray(body?.instructorIds)) {
      const ids = body.instructorIds.map(String);
      await prisma.$transaction([
        prisma.courseInstructor.deleteMany({ where: { courseId: id } }),
        prisma.courseInstructor.createMany({
          data: ids.map((instId: string, idx: number) => ({
            courseId: id,
            instructorId: instId,
            orderIndex: idx,
          })),
        }),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (
      Array.isArray(body.categories) &&
      body.categories.length <= 50 &&
      body.categories.every(
        (t: { key: string; label: string }) => /^[a-z0-9_-]+$/.test(t.key) && t.label?.trim(),
      )
    ) {
      await prisma.course.update({
        where: { id },
        data: { categoriesJson: JSON.stringify(body.categories) },
      });
      return NextResponse.json({ ok: true });
    }
    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...(body?.status ? { status: String(body.status) } : {}),
        ...(body?.title ? { title: String(body.title).trim() } : {}),
        ...(body?.description != null ? { description: String(body.description) } : {}),
        ...(typeof body?.isFree === 'boolean' ? { isFree: body.isFree } : {}),
        ...(body?.priceVnd != null ? { priceVnd: Math.max(0, Number(body.priceVnd) || 0) } : {}),
        ...(typeof body?.showInstructors === 'boolean' ? { showInstructors: body.showInstructors } : {}),
      },
    });
    return NextResponse.json({ course: updated });
  } catch {
    return NextResponse.json({ error: 'Không thể cập nhật.' }, { status: 500 });
  }
}
