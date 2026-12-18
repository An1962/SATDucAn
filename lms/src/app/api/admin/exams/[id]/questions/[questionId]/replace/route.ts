import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { cloneQuestionToModule, safeRemoveQuestion } from '@/lib/sat/question-bank';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; questionId: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: examId, questionId } = await context.params;
  const body = await req.json();
  const sourceQuestionId = String(body?.sourceQuestionId || '');
  if (!sourceQuestionId) {
    return NextResponse.json({ error: 'Thiếu sourceQuestionId để thay thế.' }, { status: 400 });
  }

  if (sourceQuestionId === questionId) {
    return NextResponse.json({ error: 'Hãy chọn một câu hỏi khác.' }, { status: 400 });
  }
  const source = await prisma.question.findFirst({ where: { id: sourceQuestionId, isArchived: false } });
  if (!source) return NextResponse.json({ error: 'Câu hỏi nguồn không còn khả dụng.' }, { status: 404 });

  const targetQ = await prisma.question.findUnique({
    where: { id: questionId },
    include: { module: { select: { id: true, examId: true } } },
  });
  if (!targetQ || targetQ.isArchived || targetQ.module.examId !== examId) {
    return NextResponse.json({ error: 'Không tìm thấy câu hỏi cần thay thế trong đề.' }, { status: 404 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const savedOrder = targetQ.orderIndex;
    const targetModuleId = targetQ.moduleId;
    const removeRes = await safeRemoveQuestion(tx, questionId);
    // Shift questions at >= savedOrder down by 1 so the replacement lands at exact savedOrder
    const remaining = await tx.question.findMany({
      where: { moduleId: targetModuleId, isArchived: false },
      orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
      select: { id: true, orderIndex: true },
    });
    const insertIdx = Math.max(0, Math.min(savedOrder, remaining.length));
    await tx.question.updateMany({
      where: { moduleId: targetModuleId, isArchived: false, orderIndex: { gte: insertIdx } },
      data: { orderIndex: { increment: 1 } },
    });
    const replacement = await cloneQuestionToModule(tx, sourceQuestionId, targetModuleId, insertIdx);
    return { replacement, removedAction: removeRes.action };
  });

  return NextResponse.json(result, { status: 201 });
}
