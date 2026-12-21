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

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const current = await tx.question.findFirstOrThrow({
          where: { id: questionId, isArchived: false, module: { examId } },
        });
        const replacement = await cloneQuestionToModule(
          tx,
          sourceQuestionId,
          current.moduleId,
          current.orderIndex,
        );
        const removed = await safeRemoveQuestion(tx, questionId, false);
        return { replacement, removedAction: removed.action };
      },
      { isolationLevel: 'Serializable', timeout: 20000 },
    );
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Câu hỏi đã thay đổi hoặc kết nối bị gián đoạn. Hãy tải lại đề và chọn lại câu.' },
      { status: 409 },
    );
  }
}
