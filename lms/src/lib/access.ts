import { prisma } from './db';
import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
export const library = 'course-library';
export async function groups(userId: string) {
  return (
    await prisma.classMember.findMany({
      where: { userId, memberRole: 'student', class: { status: 'active' } },
      select: { classId: true },
    })
  ).map((m) => m.classId);
}
export async function courseAccess(userId: string, ids?: string[]): Promise<Prisma.CourseWhereInput> {
  const grants = await prisma.classCourse.findMany({
    where: { classId: { in: ids ?? (await groups(userId)) } },
  });
  return {
    status: 'published',
    OR: [
      { isFree: true },
      { id: { in: grants.map((g) => g.courseId) } },
      { enrollments: { some: { userId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } } },
    ],
  };
}
export async function catalog(userId: string) {
  const ids = await groups(userId);
  const [lessons, tasks] = await Promise.all([
    prisma.lesson.findMany({
      where: {
        assignmentId: { not: null },
        status: 'active',
        section: { status: 'active', course: await courseAccess(userId, ids) },
      },
      select: { assignmentId: true, section: { select: { course: { select: { title: true } } } } },
    }),
    prisma.classTask.findMany({
      where: { classId: { in: ids } },
      orderBy: [{ lockAfter: 'desc' }, { deadline: 'asc' }],
    }),
  ]);
  const linked = await prisma.lesson.findMany({
    where: { assignmentId: { not: null } },
    select: { assignmentId: true },
  });
  const filter: Prisma.AssignmentWhereInput = {
    OR: [
      { createdBy: userId, classId: library },
      { title: { contains: 'Zero-Day Diagnostic' }, attempts: { some: { studentId: userId } } },
      { id: { in: [...tasks.map((t) => t.assignmentId), ...lessons.map((l) => l.assignmentId!)] } },
      { classId: { in: ids }, id: { notIn: linked.map((l) => l.assignmentId!) } },
    ],
    AND: [
      { OR: [{ createdBy: userId }, { creator: { role: { not: 'student' } } }] },
      {
        OR: [
          { taskType: 'manual_task' },
          { exam: { isPublished: true, modules: { some: { questions: { some: { isArchived: false } } } } } },
        ],
      },
    ],
  };
  return { filter, lessons, tasks };
}
// Standalone published exams only. Lesson visibility and class deadlines remain authoritative.
export async function standalone(
  userId: string,
  examId?: string,
  knownAccess?: Awaited<ReturnType<typeof catalog>>,
) {
  const reserved = await prisma.lesson.findMany({
    where: { examId: { not: null } },
    select: { examId: true },
  });
  const own = knownAccess ?? (await catalog(userId));
  const assigned = await prisma.assignment.findMany({ where: own.filter, select: { examId: true } });
  return prisma.exam.findMany({
    where: {
      id: { equals: examId, notIn: [...reserved, ...assigned].flatMap((r) => (r.examId ? [r.examId] : [])) },
      isPublished: true,
      creator: { role: { not: 'student' } },
      modules: { some: { moduleIndex: 1, questions: { some: { isArchived: false } } } },
    },
    select: {
      id: true,
      title: true,
      section: true,
      createdBy: true,
      modules: {
        select: {
          moduleIndex: true,
          timeLimitMin: true,
          _count: { select: { questions: { where: { isArchived: false } } } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}
export async function checkTask(userId: string, id: string) {
  const deny = (error: string) => NextResponse.json({ error }, { status: 403 });
  if (id.startsWith('practice-')) {
    const exam = (await standalone(userId, id.slice(9)))[0];
    if (!exam) return deny('Đề đã ẩn hoặc chỉ mở trong bài học.');
    await prisma.class.upsert({
      where: { id: library },
      update: {},
      create: { id: library, name: 'Thư viện tự luyện', status: 'internal' },
    });
    await prisma.assignment.upsert({
      where: { id },
      update: { title: exam.title },
      create: {
        id,
        title: exam.title,
        examId: exam.id,
        createdBy: exam.createdBy,
        classId: library,
        maxAttempts: 10000,
      },
    });
    return null;
  }
  const { filter, tasks } = await catalog(userId);
  const item = await prisma.assignment.findFirst({
    where: { ...filter, id },
    select: { openAt: true, closeAt: true },
  });
  if (!item) return deny('Bài chưa công bố hoặc bạn chưa có quyền truy cập.');
  const now = new Date();
  if (item.openAt > now) return deny('Chưa đến giờ mở bài.');
  if (
    (item.closeAt && now >= item.closeAt) ||
    tasks.some((t) => t.assignmentId === id && t.lockAfter && now >= t.deadline)
  )
    return deny('Bài đã khóa sau hạn nộp.');
  return null;
}
export async function effectiveDeadline(userId: string, assignmentId: string, fallback: Date | null) {
  const task = await prisma.classTask.findFirst({
    where: { assignmentId, classId: { in: await groups(userId) } },
    orderBy: [{ lockAfter: 'desc' }, { deadline: 'asc' }],
  });
  return task?.deadline ?? fallback;
}
