import { Prisma, PrismaClient } from '@prisma/client';
import { sanitizeHTML } from './sanitizer';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface QuestionInputPayload {
  type?: string;
  skill?: string;
  difficulty?: string;
  stimulusHtml?: string;
  stemHtml?: string;
  options?: { A?: string; B?: string; C?: string; D?: string };
  optionsJson?: string;
  correctAnswer?: string;
  explPassageHtml?: string;
  explAnswerHtml?: string;
}

export function normalizeOptionsJson(payload: QuestionInputPayload): string {
  if (payload.options) {
    return JSON.stringify({
      A: sanitizeHTML(payload.options.A || ''),
      B: sanitizeHTML(payload.options.B || ''),
      C: sanitizeHTML(payload.options.C || ''),
      D: sanitizeHTML(payload.options.D || ''),
    });
  }
  if (payload.optionsJson) {
    try {
      const parsed = JSON.parse(payload.optionsJson);
      return JSON.stringify({
        A: sanitizeHTML(parsed?.A || ''),
        B: sanitizeHTML(parsed?.B || ''),
        C: sanitizeHTML(parsed?.C || ''),
        D: sanitizeHTML(parsed?.D || ''),
      });
    } catch {
      return JSON.stringify({ A: '', B: '', C: '', D: '' });
    }
  }
  return JSON.stringify({ A: '', B: '', C: '', D: '' });
}

export function sanitizeQuestionFields(payload: QuestionInputPayload) {
  const type = payload.type === 'spr' ? 'spr' : 'mcq';
  const difficulty =
    payload.difficulty === 'easy' || payload.difficulty === 'medium' || payload.difficulty === 'hard'
      ? payload.difficulty
      : '';
  return {
    type,
    skill: String(payload.skill || '')
      .trim()
      .slice(0, 120),
    difficulty,
    stimulusHtml: sanitizeHTML(payload.stimulusHtml || ''),
    stemHtml: sanitizeHTML(payload.stemHtml || ''),
    optionsJson: normalizeOptionsJson(payload),
    correctAnswer: String(payload.correctAnswer || '').trim(),
    explPassageHtml: sanitizeHTML(payload.explPassageHtml || ''),
    explAnswerHtml: sanitizeHTML(payload.explAnswerHtml || ''),
  };
}

export async function normalizeModuleOrder(db: DbClient, moduleId: string) {
  const active = await db.question.findMany({
    where: { moduleId, isArchived: false },
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
    select: { id: true, orderIndex: true },
  });

  for (let i = 0; i < active.length; i++) {
    if (active[i].orderIndex !== i) {
      await db.question.update({
        where: { id: active[i].id },
        data: { orderIndex: i },
      });
    }
  }
}

/**
 * Safely deletes a question if it has no student attempt/error history,
 * or soft-archives it (isArchived = true, orderIndex = -1) to preserve foreign keys.
 */
export async function safeRemoveQuestion(
  db: DbClient,
  questionId: string,
  normalize = true,
): Promise<{ action: 'deleted' | 'archived'; moduleId: string }> {
  const q = await db.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      moduleId: true,
      _count: { select: { attemptAnswers: true, errorLogs: true } },
    },
  });
  if (!q) {
    throw new Error('Không tìm thấy câu hỏi.');
  }

  let action: 'deleted' | 'archived';
  if (
    q._count.attemptAnswers > 0 ||
    q._count.errorLogs > 0 ||
    (await db.questionIssue.findFirst({ where: { questionId } }))
  ) {
    await db.question.update({
      where: { id: questionId },
      data: { isArchived: true, orderIndex: -1 },
    });
    action = 'archived';
  } else {
    await db.question.delete({ where: { id: questionId } });
    action = 'deleted';
  }

  if (normalize) await normalizeModuleOrder(db, q.moduleId);
  return { action, moduleId: q.moduleId };
}

/**
 * Clones a source question into target module at a given orderIndex,
 * setting sourceQuestionId so edits in the new exam never mutate the original.
 */
export async function cloneQuestionToModule(
  db: DbClient,
  sourceQuestionId: string,
  targetModuleId: string,
  orderIndex: number,
) {
  const src = await db.question.findUnique({ where: { id: sourceQuestionId } });
  if (!src) throw new Error('Không tìm thấy câu hỏi nguồn trong Ngân hàng.');

  return db.question.create({
    data: {
      moduleId: targetModuleId,
      orderIndex,
      externalId: src.externalId,
      sourceQuestionId: src.id,
      isArchived: false,
      type: src.type,
      skill: src.skill,
      difficulty: src.difficulty,
      stimulusHtml: src.stimulusHtml,
      stemHtml: src.stemHtml,
      optionsJson: src.optionsJson,
      correctAnswer: src.correctAnswer,
      explPassageHtml: src.explPassageHtml,
      explAnswerHtml: src.explAnswerHtml,
    },
  });
}

/**
 * Moves a question up/down or to an explicit index within its module.
 */
export async function reorderQuestionInModule(
  db: DbClient,
  questionId: string,
  directionOrIndex: 'up' | 'down' | number,
) {
  const q = await db.question.findUnique({
    where: { id: questionId },
    select: { id: true, moduleId: true, isArchived: true },
  });
  if (!q || q.isArchived) throw new Error('Không tìm thấy câu hỏi.');

  const list = await db.question.findMany({
    where: { moduleId: q.moduleId, isArchived: false },
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });

  const currentIdx = list.findIndex((item) => item.id === questionId);
  if (currentIdx === -1) return;

  let targetIdx = currentIdx;
  if (directionOrIndex === 'up') targetIdx = Math.max(0, currentIdx - 1);
  else if (directionOrIndex === 'down') targetIdx = Math.min(list.length - 1, currentIdx + 1);
  else targetIdx = Math.max(0, Math.min(list.length - 1, directionOrIndex));

  if (targetIdx === currentIdx) return;

  const [moved] = list.splice(currentIdx, 1);
  list.splice(targetIdx, 0, moved);

  for (let i = 0; i < list.length; i++) {
    await db.question.update({
      where: { id: list[i].id },
      data: { orderIndex: i },
    });
  }
}

export function isPostgresEnv(): boolean {
  const url = process.env.DATABASE_URL || '';
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}
