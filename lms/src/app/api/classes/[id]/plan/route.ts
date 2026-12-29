import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';
import { NextResponse } from 'next/server';
type Context = { params: Promise<{ id: string }> };
const invalid = (error: string) => NextResponse.json({ error }, { status: 400 });
export async function GET(req: Request, ctx: Context) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  const { id: classId } = await ctx.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  const [students, members, courses, grants, tasks, assignments, links] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'student' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        parentName: true,
        parentPhone: true,
        parentEmail: true,
      },
      orderBy: { fullName: 'asc' },
    }),
    prisma.classMember.findMany({ where: { classId, memberRole: 'student' } }),
    prisma.course.findMany({
      where: { status: 'published' },
      select: { id: true, title: true, isFree: true },
    }),
    prisma.classCourse.findMany({ where: { classId } }),
    prisma.classTask.findMany({ where: { classId } }),
    prisma.assignment.findMany({
      where: { NOT: { id: { startsWith: 'practice-' } } },
      select: {
        id: true,
        classId: true,
        title: true,
        exam: {
          select: {
            isPublished: true,
            modules: {
              where: { moduleIndex: 1, questions: { some: { isArchived: false } } },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { title: 'asc' },
    }),
    prisma.lesson.findMany({
      where: {
        assignmentId: { not: null },
        status: 'active',
        section: { status: 'active', course: { status: 'published' } },
      },
      select: { assignmentId: true, section: { select: { course: { select: { title: true } } } } },
    }),
  ]);
  const options = assignments.flatMap((a) => {
    const course = links.find((l) => l.assignmentId === a.id)?.section.course.title;
    return (course || a.classId === classId) && (!a.exam || (a.exam.isPublished && a.exam.modules.length > 0))
      ? [{ id: a.id, title: a.title, course: course || 'Bài của lớp' }]
      : [];
  });
  return NextResponse.json({
    students,
    members,
    courses,
    grants: grants.map((g) => g.courseId),
    tasks,
    options,
  });
}
export async function POST(req: Request, ctx: Context) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  const { id: classId } = await ctx.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  if (!(await prisma.class.count({ where: { id: classId, status: 'active' } })))
    return invalid('Lớp không khả dụng.');
  const b = await req.json(),
    ids = Array.from(new Set<string>(Array.isArray(b.ids) ? b.ids.map(String) : []));
  if (b.op === 'add') {
    const students = await prisma.user.findMany({
      where: { id: { in: ids }, role: 'student', classMemberships: { none: { classId } } },
      select: { id: true },
    });
    if (students.length)
      await prisma.classMember.createMany({
        data: students.map((s) => ({ userId: s.id, classId, memberRole: 'student' })),
      });
  } else if (b.op === 'check' && ['tuitionPaid', 'messengerJoined', 'zaloJoined'].includes(b.field)) {
    await prisma.classMember.update({
      where: { classId_userId: { classId, userId: String(b.userId) } },
      data: { [b.field]: b.value === true },
    });
  } else if (b.op === 'grant') {
    if ((await prisma.course.count({ where: { id: { in: ids }, status: 'published' } })) !== ids.length)
      return invalid('Kiểm tra lại khóa học.');
    await prisma.$transaction([
      prisma.classCourse.deleteMany({ where: { classId } }),
      ...(ids.length
        ? [prisma.classCourse.createMany({ data: ids.map((courseId) => ({ classId, courseId })) })]
        : []),
    ]);
  } else if (b.op === 'assign' && ids.length) {
    const deadline = new Date(b.deadline),
      lockAfter = b.lockAfter === true;
    if (!Number.isFinite(+deadline) || deadline <= new Date())
      return invalid('Chọn hạn nộp trong tương lai.');
    const lessons = await prisma.lesson.findMany({
      where: {
        assignmentId: { in: ids },
        status: 'active',
        section: { status: 'active', course: { status: 'published' } },
      },
    });
    if (
      (await prisma.assignment.count({
        where: {
          id: { in: ids },
          AND: [
            { OR: [{ classId }, { id: { in: lessons.map((l) => l.assignmentId!) } }] },
            {
              OR: [
                { taskType: 'manual_task' },
                {
                  exam: {
                    isPublished: true,
                    modules: { some: { moduleIndex: 1, questions: { some: { isArchived: false } } } },
                  },
                },
              ],
            },
            { openAt: { lt: deadline } },
            { OR: [{ closeAt: null }, { closeAt: { gte: deadline } }] },
          ],
        },
      })) !== ids.length
    )
      return invalid('Kiểm tra lại trạng thái công bố và thời gian mở, đóng bài so với hạn nộp.');
    await prisma.$transaction([
      prisma.classTask.deleteMany({ where: { classId, assignmentId: { in: ids } } }),
      prisma.classTask.createMany({
        data: ids.map((assignmentId) => ({ classId, assignmentId, deadline, lockAfter })),
      }),
    ]);
  } else if (b.op === 'unassign' && ids.length) {
    await prisma.classTask.deleteMany({ where: { classId, assignmentId: { in: ids } } });
  } else return invalid('Hãy chọn ít nhất một mục.');
  return NextResponse.json({ ok: true });
}
