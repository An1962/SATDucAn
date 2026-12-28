import { replies } from '@/lib/workflow';
import { requireAuth, requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NextResponse } from 'next/server';
export async function GET(req: Request) {
  const a = await requireAuth();
  if (a.error) return a.error;
  const staff = a.user.role !== 'student';
  if (staff && new URL(req.url).searchParams.has('count'))
    return NextResponse.json({
      count: await prisma.questionIssue.count({ where: { status: 'open', response: '' } }),
    });
  const issues = await prisma.questionIssue.findMany({
    where: a.user.role === 'student' ? { studentId: a.user.id } : {},
    orderBy: { createdAt: 'desc' },
  });
  const questions = await prisma.question.findMany({
    where: { id: { in: issues.map((i) => i.questionId) } },
    select: {
      id: true,
      orderIndex: true,
      stemHtml: true,
      stimulusHtml: true,
      correctAnswer: staff,
      optionsJson: staff,
      module: { select: { moduleIndex: true, exam: { select: { title: true, id: true } } } },
    },
  });
  const students = staff
    ? await prisma.user.findMany({
        where: { id: { in: issues.map((i) => i.studentId) } },
        select: {
          id: true,
          fullName: true,
          email: true,
          classMemberships: { select: { class: { select: { name: true } } } },
        },
      })
    : [];
  const lessons = staff
    ? await prisma.lesson.findMany({
        where: { examId: { in: questions.map((q) => q.module.exam.id) } },
        select: { examId: true, section: { select: { course: { select: { title: true } } } } },
      })
    : [];
  const byId = new Map(questions.map((q) => [q.id, q]));
  return NextResponse.json(
    issues.map((i) => {
      const question = byId.get(i.questionId);
      const u = students.find((u) => u.id === i.studentId);
      return {
        ...i,
        status: i.status === 'open' && i.response ? 'answered' : i.status,
        question,
        student: u?.fullName,
        email: u?.email,
        classes: u?.classMemberships.map((c) => c.class.name) ?? [],
        courses: lessons
          .filter((l) => l.examId === question?.module.exam.id)
          .map((l) => l.section.course.title),
      };
    }),
  );
}
export async function POST(req: Request) {
  const a = await requireRole(['student']);
  if (a.error) return a.error;
  const body = await req.json().catch(() => null);
  if (
    !body ||
    typeof body.description !== 'string' ||
    (body.category !== undefined && !['ask_teacher', 'report_error'].includes(body.category))
  )
    return new Response(null, { status: 400 });
  const description = String(body.description || '')
      .trim()
      .slice(0, 1500),
    questionId = String(body.questionId);
  if (
    !description ||
    !(await prisma.attempt.count({
      where: {
        id: String(body.attemptId),
        studentId: a.user.id,
        assignment: { exam: { modules: { some: { questions: { some: { id: questionId } } } } } },
      },
    }))
  )
    return new Response(null, { status: 400 });
  await prisma.questionIssue.create({
    data: { studentId: a.user.id, questionId, description, category: body.category ?? 'ask_teacher' },
  });
  return NextResponse.json({ ok: true });
}
export async function PATCH(req: Request) {
  const a = await requireRole(['admin', 'ta']);
  if (a.error) return a.error;
  const b = await req.json().catch(() => null);
  const response = typeof b?.response === 'string' ? b.response.trim() : '';
  if (typeof b?.id !== 'string' || (!response && b.resolve !== true) || response.length > 4000)
    return new Response(null, { status: 400 });
  const target = await prisma.questionIssue.findUnique({ where: { id: b.id } });
  if (!target) return new Response(null, { status: 404 });
  const rows =
    b.batch === true
      ? await prisma.questionIssue.findMany({ where: { questionId: target.questionId } })
      : [target];
  const { ids, update, notices } = replies(rows, response, a.user.id);
  await prisma.$transaction(async (tx) => {
    await tx.questionIssue.updateMany({
      where: { id: { in: ids } },
      data: b.resolve === true ? { status: 'resolved' } : update,
    });
    if (b.resolve !== true) await tx.notification.createMany({ data: notices });
  });
  return NextResponse.json({ ok: true });
}
