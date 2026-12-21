import { requireAuth, requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { NextResponse } from 'next/server';
export async function GET() {
  const a = await requireAuth();
  if (a.error) return a.error;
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
      module: { select: { moduleIndex: true, exam: { select: { title: true, id: true } } } },
    },
  });
  return NextResponse.json(
    issues.map((i) => ({ ...i, question: questions.find((q) => q.id === i.questionId) })),
  );
}
export async function POST(req: Request) {
  const a = await requireRole(['student']);
  if (a.error) return a.error;
  const body = await req.json(),
    description = String(body.description || '')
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
  await prisma.questionIssue.create({ data: { studentId: a.user.id, questionId, description } });
  return NextResponse.json({ ok: true });
}
export async function PATCH(req: Request) {
  const a = await requireRole(['admin', 'ta']);
  if (a.error) return a.error;
  const b = await req.json();
  await prisma.questionIssue.update({
    where: { id: String(b.id) },
    data: {
      response: String(b.response || '')
        .trim()
        .slice(0, 4000),
    },
  });
  return NextResponse.json({ ok: true });
}
