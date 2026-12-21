import { catalog, standalone } from '@/lib/access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth, requireRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { user } = auth;
  const classIdFilter = req.nextUrl.searchParams.get('classId');

  const whereClause = classIdFilter ? { classId: classIdFilter } : {};

  const access = user.role === 'student' ? await catalog(user.id) : null;
  const assignments = await prisma.assignment.findMany({
    where: access ? { ...access.filter, ...(classIdFilter ? { classId: classIdFilter } : {}) } : whereClause,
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
                manualScore: true,
                totalScore: true,
                rawCorrect: true,
                rawTotal: true,
                taFeedback: true,
              },
              orderBy: { startedAt: 'desc' },
            }
          : {
              include: {
                student: { select: { id: true, fullName: true, email: true } },
              },
              orderBy: { startedAt: 'desc' },
            },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (access) {
    const rows = assignments.map((a) => {
      const task = access.tasks.find((t) => t.assignmentId === a.id);
      const course = access.lessons.find((l) => l.assignmentId === a.id)?.section.course.title;
      const now = new Date();
      return {
        ...a,
        dueAt: task?.deadline ?? a.dueAt,
        class: { ...a.class, name: course || a.class.name },
        locked:
          a.openAt > now
            ? 'Chưa đến giờ mở'
            : (a.closeAt && a.closeAt <= now) || (task?.lockAfter && task.deadline <= now)
              ? 'Đã khóa sau hạn'
              : '',
        assigned: !!task || !course,
      };
    });
    if (req.nextUrl.searchParams.has('reminders'))
      return NextResponse.json({
        assignments: rows
          .filter((a) => a.dueAt && a.dueAt > new Date())
          .map(({ id, title, dueAt, locked, attempts }) => ({
            id,
            title,
            dueAt,
            locked,
            attempts: attempts.map((t) => ({ status: t.status })),
          })),
      });
    const practice = req.nextUrl.searchParams.has('library')
      ? (await standalone(user.id)).map(({ id, title, section }) => ({
          id: 'practice-' + id,
          title,
          section,
        }))
      : [];
    return NextResponse.json({ assignments: rows, practice });
  }
  return NextResponse.json({ assignments });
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

    const assignment = await prisma.assignment.create({
      data: {
        classId,
        examId,
        title,
        taskType,
        autoFullScoreOnSubmit,
        instructions,
        dueAt,
        maxAttempts,
        answerPolicy,
        createdBy: auth.user.id,
      },
      include: {
        class: { select: { id: true, name: true } },
        exam: { select: { id: true, title: true } },
      },
    });

    return NextResponse.json({ assignment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể giao bài tập.' }, { status: 500 });
  }
}
