import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import {
  cloneQuestionToModule,
  normalizeModuleOrder,
  reorderQuestionInModule,
  safeRemoveQuestion,
  sanitizeQuestionFields,
} from '@/lib/sat/question-bank';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const body = await req.json();

  const existing = await prisma.question.findUnique({ where: { id } });
  if (!existing || existing.isArchived) {
    return NextResponse.json({ error: 'Không tìm thấy câu hỏi.' }, { status: 404 });
  }

  if (body?.moveDirection === 'up' || body?.moveDirection === 'down') {
    await prisma.$transaction((tx) => reorderQuestionInModule(tx, id, body.moveDirection));
    return NextResponse.json({ ok: true });
  }

  if (typeof body?.newOrderIndex === 'number') {
    await prisma.$transaction((tx) => reorderQuestionInModule(tx, id, body.newOrderIndex));
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'duplicate') {
    const cloned = await prisma.$transaction(async (tx) => {
      const siblings = await tx.question.findMany({
        where: { moduleId: existing.moduleId, isArchived: false },
        orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
        select: { id: true, orderIndex: true },
      });
      const idx = siblings.findIndex((s) => s.id === id);
      const insertAt = idx >= 0 ? idx + 1 : siblings.length;
      for (let i = insertAt; i < siblings.length; i++) {
        await tx.question.update({
          where: { id: siblings[i].id },
          data: { orderIndex: i + 1 },
        });
      }
      const copy = await cloneQuestionToModule(tx, id, existing.moduleId, insertAt);
      await normalizeModuleOrder(tx, existing.moduleId);
      return copy;
    });
    return NextResponse.json({ question: cloned }, { status: 201 });
  }

  const fields = sanitizeQuestionFields({
    type: body?.type ?? existing.type,
    skill: body?.skill ?? existing.skill,
    difficulty: body?.difficulty ?? existing.difficulty,
    stimulusHtml: body?.stimulusHtml ?? existing.stimulusHtml,
    stemHtml: body?.stemHtml ?? existing.stemHtml,
    options: body?.options,
    optionsJson: body?.optionsJson ?? existing.optionsJson,
    correctAnswer: body?.correctAnswer ?? existing.correctAnswer,
    explPassageHtml: body?.explPassageHtml ?? existing.explPassageHtml,
    explAnswerHtml: body?.explAnswerHtml ?? existing.explAnswerHtml,
  });

  const updated = await prisma.question.update({
    where: { id },
    data: fields,
  });

  return NextResponse.json({ question: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    const res = await prisma.$transaction((tx) => safeRemoveQuestion(tx, id));
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi xóa câu hỏi.';
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
