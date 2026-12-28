import { catalog, standalone } from '@/lib/access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth, requireRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { user } = auth;
  const classIdFilter = req.nextUrl.searchParams.get('classId');

  const group =
    user.role !== 'student' && classIdFilter
      ? await prisma.class.findFirst({
          where: { id: classIdFilter, status: 'active' },
          select: {
            id: true,
            name: true,
            members: { where: { memberRole: 'student' }, select: { userId: true } },
          },
        })
      : null;
  if (classIdFilter && !group && user.role !== 'student')
    return NextResponse.json({ error: 'Không tìm thấy lớp.' }, { status: 404 });
  const tasks = group ? await prisma.classTask.findMany({ where: { classId: group.id } }) : [];
  const whereClause = group
    ? { OR: [{ classId: group.id }, { id: { in: tasks.map((t) => t.assignmentId) } }] }
    : {};

  const access = user.role === 'student' ? await catalog(user.id) : null;
  const library =
    access && !classIdFilter && req.nextUrl.searchParams.has('library')
      ? await standalone(user.id, undefined, access)
      : [];
  const ids = library.map((e) => 'practice-' + e.id);
  const assignments = await prisma.assignment.findMany({
    where:
      access && ids.length
        ? { OR: [access.filter, { id: { in: ids } }] }
        : access
          ? { ...access.filter, ...(classIdFilter ? { classId: classIdFilter } : {}) }
          : whereClause,
    include: {
      class: { select: { id: true, name: true } },
      exam: {
        select: {
          id: true,
          title: true,
          section: true,
          modules: {
            select: {
              id: true,
              moduleIndex: true,
              timeLimitMin: true,
              _count: { select: { questions: { where: { isArchived: false } } } },
            },
          },
        },
      },
      attempts:
        user.role === 'student'
          ? {
              where: { studentId: user.id },
              select: {
                id: true,
                status: true,
                startedAt: true,
                submittedAt: true,
                elapsedSec: true,
                manualScore: true,
                totalScore: true,
                rawCorrect: true,
                rawTotal: true,
                taFeedback: true,
              },
              orderBy: { startedAt: 'desc' },
            }
          : {
              where: group ? { studentId: { in: group.members.map((m) => m.userId) } } : undefined,
              select: {
                id: true,
                studentId: true,
                status: true,
                startedAt: true,
                submittedAt: true,
                elapsedSec: true,
                rawCorrect: true,
                rawTotal: true,
                totalScore: true,
                module2Tier: true,
                manualScore: true,
                taFeedback: true,
                stateJson: true,
                student: { select: { id: true, fullName: true, email: true } },
              },
              orderBy: { startedAt: 'desc' },
            },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (access) {
    const rows = assignments
      .filter((a) => !a.id.startsWith('practice-'))
      .map((a) => {
        const task = access.tasks.find((t) => t.assignmentId === a.id);
        const course = access.lessons.find((l) => l.assignmentId === a.id)?.section.course.title;
        const now = new Date();
        return {
          ...a,
          dueAt: task?.deadline ?? a.dueAt,
          class: { ...a.class, name: a.createdBy === user.id ? 'Ôn lỗi sai' : course || a.class.name },
          locked:
            a.openAt > now
              ? 'Chưa đến giờ mở'
              : (a.closeAt && a.closeAt <= now) || (task?.lockAfter && task.deadline <= now)
                ? 'Đã khóa sau hạn'
                : '',
          assigned: a.createdBy !== user.id && (!!task || !course),
        };
      });
    if (req.nextUrl.searchParams.has('reminders'))
      return NextResponse.json({
        assignments: rows
          .filter((a) => a.assigned && a.dueAt && a.dueAt > new Date())
          .map(({ id, title, dueAt, locked, attempts }) => ({
            id,
            title,
            dueAt,
            locked,
            attempts: attempts.map((t) => ({ status: t.status })),
          })),
      });
    const past = new Map(assignments.map((a) => [a.id, a]));
    const practice = library.map(({ id, title, section, modules }) => {
      const key = 'practice-' + id;
      const row = past.get(key);
      return {
        id: key,
        title,
        section,
        exam: { id, title, section, modules },
        attempts: row?.attempts ?? [],
        maxAttempts: row?.maxAttempts ?? 10000,
        taskType: 'webtest',
        assigned: false,
        class: { id: 'course-library', name: 'Đề tự luyện' },
        locked: '',
        dueAt: null,
        instructions: null,
      };
    });
    return NextResponse.json({ assignments: rows, practice });
  }
  return NextResponse.json({
    assignments: assignments.map((a) => {
      const task = tasks.find((t) => t.assignmentId === a.id);
      return {
        ...a,
        class: group ? { id: group.id, name: group.name } : a.class,
        dueAt: task?.deadline ?? a.dueAt,
        lockAfter: task?.lockAfter ?? false,
        attempts: a.attempts.map((t) => ({
          ...t,
          stateJson: a.taskType === 'manual_task' && 'stateJson' in t ? t.stateJson : undefined,
        })),
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const classId = String(body?.classId || '').trim();
    const title = String(body?.title || '').trim();
    const taskType = body?.taskType === 'manual_task' ? 'manual_task' : 'webtest';
    const autoFullScoreOnSubmit =
      typeof body?.autoFullScoreOnSubmit === 'boolean' ? body.autoFullScoreOnSubmit : true;
    const examId = taskType === 'webtest' ? String(body?.examId || '').trim() : null;
    const instructions = body?.instructions ? String(body.instructions) : null;
    const dueAt = body?.dueAt ? new Date(body.dueAt) : null;
    const maxAttempts = Math.max(1, Number(body?.maxAttempts) || 3);
    const answerPolicy = ['immediate', 'after_deadline', 'never'].includes(String(body?.answerPolicy))
      ? String(body.answerPolicy)
      : 'immediate';

    if (!classId || !title) {
      return NextResponse.json({ error: 'Thiếu lớp học hoặc tiêu đề bài giao.' }, { status: 400 });
    }
    if (taskType === 'webtest' && !examId) {
      return NextResponse.json({ error: 'Bài webtest cần chọn đề thi.' }, { status: 400 });
    }

    if (dueAt && (!Number.isFinite(+dueAt) || dueAt <= new Date()))
      return NextResponse.json({ error: 'Chọn hạn nộp trong tương lai.' }, { status: 400 });
    if (!(await prisma.class.count({ where: { id: classId, status: 'active' } })))
      return NextResponse.json({ error: 'Lớp không còn hoạt động.' }, { status: 400 });
    if (
      examId &&
      !(await prisma.exam.count({
        where: {
          id: examId,
          isPublished: true,
          modules: { some: { moduleIndex: 1, questions: { some: { isArchived: false } } } },
        },
      }))
    )
      return NextResponse.json({ error: 'Cần chọn đề đã công bố và có câu hỏi.' }, { status: 400 });
    const assignment = await prisma.$transaction(async (tx) => {
      const created = await tx.assignment.create({
        data: {
          classId,
          examId,
          title,
          taskType,
          autoFullScoreOnSubmit,
          instructions,
          maxAttempts,
          answerPolicy,
          createdBy: auth.user.id,
        },
        include: {
          class: { select: { id: true, name: true } },
          exam: { select: { id: true, title: true } },
        },
      });

      if (dueAt)
        await tx.classTask.create({
          data: { classId, assignmentId: created.id, deadline: dueAt, lockAfter: body.lockAfter === true },
        });
      return { ...created, dueAt };
    });
    return NextResponse.json({ assignment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể giao bài tập.' }, { status: 500 });
  }
}
