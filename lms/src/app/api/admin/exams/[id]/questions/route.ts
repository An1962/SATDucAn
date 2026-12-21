import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { SatParser } from '@/lib/sat/parser';
import { sanitizeHTML, textToHTML } from '@/lib/sat/sanitizer';
import { extractBase64Images } from '@/lib/sat/media';
import { cloneQuestionToModule, normalizeModuleOrder, sanitizeQuestionFields } from '@/lib/sat/question-bank';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: examId } = await context.params;
  const body = await req.json();

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { modules: { orderBy: { moduleIndex: 'asc' } } },
  });
  if (!exam) {
    return NextResponse.json({ error: 'Không tìm thấy mã đề.' }, { status: 404 });
  }

  const targetModuleId = String(body?.moduleId || exam.modules[0]?.id || '');
  const mod = exam.modules.find((m) => m.id === targetModuleId);
  if (!mod) {
    return NextResponse.json({ error: 'Không tìm thấy module đích.' }, { status: 400 });
  }

  const mode = String(body?.mode || 'single');

  if (mode === 'bulk') {
    const changes: {
      id: string;
      correctAnswer: string;
      skill: string;
      difficulty: string;
      stemHtml: string;
      explAnswerHtml: string;
    }[] = body.changes;
    if (!Array.isArray(changes) || !changes.length || changes.length > 1000)
      return NextResponse.json({ error: 'Chọn từ 1 tới 1000 câu.' }, { status: 400 });
    const targets = await prisma.question.findMany({
      where: { id: { in: changes.map((c) => c.id) }, moduleId: mod.id, isArchived: false },
      select: { id: true, type: true },
    });
    if (
      targets.length !== changes.length ||
      changes.some(
        (c) =>
          !c.stemHtml.trim() ||
          !c.correctAnswer.trim() ||
          (targets.find((t) => t.id === c.id)?.type === 'mcq' && !/^[A-D]$/.test(c.correctAnswer.trim())),
      )
    )
      return NextResponse.json({ error: 'Kiểm tra nội dung, đáp án và module đã chọn.' }, { status: 400 });
    await prisma.$transaction(
      changes.map((c) =>
        prisma.question.update({
          where: { id: c.id, moduleId: mod.id, isArchived: false },
          data: {
            skill: c.skill.trim(),
            difficulty: c.difficulty,
            correctAnswer: c.correctAnswer.trim(),
            stemHtml: sanitizeHTML(c.stemHtml),
            explAnswerHtml: sanitizeHTML(c.explAnswerHtml),
          },
        }),
      ),
    );
    return NextResponse.json({ count: changes.length });
  }
  if (mode === 'clone_from_bank') {
    const questionIds = Array.isArray(body?.questionIds)
      ? body.questionIds.map((x: unknown) => String(x)).filter(Boolean)
      : [];
    if (!questionIds.length) {
      return NextResponse.json({ error: 'Chưa chọn câu hỏi từ Ngân hàng.' }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const activeCount = await tx.question.count({
        where: { moduleId: mod.id, isArchived: false },
      });
      const out = [];
      for (let i = 0; i < questionIds.length; i++) {
        const q = await cloneQuestionToModule(tx, questionIds[i], mod.id, activeCount + i);
        out.push(q);
      }
      return out;
    });

    return NextResponse.json({ created, count: created.length }, { status: 201 });
  }

  if (mode === 'import_append') {
    let rawQuestions: Array<{
      id?: string | number;
      type?: string;
      skill?: string;
      difficulty?: string;
      stimulus?: string;
      stem?: string;
      options?: { A?: string; B?: string; C?: string; D?: string };
      correct?: string;
      explPassage?: string;
      explAnswer?: string;
    }> = [];

    if (typeof body?.text === 'string' && body.text.trim()) {
      const parsed = SatParser.parse(body.text);
      rawQuestions = parsed.questions.map((q) => ({
        type: q.type,
        stimulus: q.stimulus ? textToHTML(q.stimulus) : '',
        stem: textToHTML(q.stem),
        options: {
          A: textToHTML(q.options.A),
          B: textToHTML(q.options.B),
          C: textToHTML(q.options.C),
          D: textToHTML(q.options.D),
        },
        correct: q.correct,
      }));
    } else if (Array.isArray(body?.questions)) {
      rawQuestions = body.questions;
    } else if (body?.bank && Array.isArray(body.bank.questions)) {
      rawQuestions = body.bank.questions;
    }

    if (!rawQuestions.length) {
      return NextResponse.json({ error: 'Không có câu hỏi hợp lệ để thêm.' }, { status: 400 });
    }

    const processed = await Promise.all(
      rawQuestions.map(async (q) => ({
        externalId: q.id != null ? String(q.id).slice(0, 100) : null,
        type: q.type === 'spr' ? 'spr' : 'mcq',
        skill: String(q.skill || '')
          .trim()
          .slice(0, 120),
        difficulty:
          q.difficulty === 'easy' || q.difficulty === 'medium' || q.difficulty === 'hard' ? q.difficulty : '',
        stimulusHtml: sanitizeHTML(await extractBase64Images(q.stimulus || '')),
        stemHtml: sanitizeHTML(await extractBase64Images(q.stem || '')),
        optionsJson: JSON.stringify({
          A: sanitizeHTML(await extractBase64Images(q.options?.A || '')),
          B: sanitizeHTML(await extractBase64Images(q.options?.B || '')),
          C: sanitizeHTML(await extractBase64Images(q.options?.C || '')),
          D: sanitizeHTML(await extractBase64Images(q.options?.D || '')),
        }),
        correctAnswer: String(q.correct || '').trim(),
        explPassageHtml: sanitizeHTML(await extractBase64Images(q.explPassage || '')),
        explAnswerHtml: sanitizeHTML(await extractBase64Images(q.explAnswer || '')),
      })),
    );

    const created = await prisma.$transaction(
      async (tx) => {
        const activeCount = await tx.question.count({
          where: { moduleId: mod.id, isArchived: false },
        });
        return tx.question.createMany({
          data: processed.map((item, i) => ({ ...item, moduleId: mod.id, orderIndex: activeCount + i })),
        });
      },
      { isolationLevel: 'Serializable', timeout: 30000 },
    );
    return NextResponse.json({ count: created.count }, { status: 201 });
  }

  // Default: mode === 'single'
  const fields = sanitizeQuestionFields(body);
  if (!fields.stemHtml && !fields.stimulusHtml) {
    return NextResponse.json({ error: 'Nội dung câu hỏi không được để trống.' }, { status: 400 });
  }

  const created = await prisma.$transaction(async (tx) => {
    const existingActive = await tx.question.findMany({
      where: { moduleId: mod.id, isArchived: false },
      orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });

    const insertAt =
      typeof body?.insertAtIndex === 'number' && body.insertAtIndex >= 0
        ? Math.min(body.insertAtIndex, existingActive.length)
        : existingActive.length;

    const q = await tx.question.create({
      data: {
        moduleId: mod.id,
        orderIndex: insertAt,
        ...fields,
      },
    });

    if (insertAt < existingActive.length) {
      for (let i = insertAt; i < existingActive.length; i++) {
        await tx.question.update({
          where: { id: existingActive[i].id },
          data: { orderIndex: i + 1 },
        });
      }
    } else {
      await normalizeModuleOrder(tx, mod.id);
    }

    return q;
  });

  return NextResponse.json({ question: created }, { status: 201 });
}
