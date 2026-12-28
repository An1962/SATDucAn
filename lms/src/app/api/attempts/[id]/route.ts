import { applySpacedReview } from '@/lib/sat/spaced-repetition';
import { effectiveDeadline } from '@/lib/access';
import { checkTask } from '@/lib/access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { SatParser } from '@/lib/sat/parser';
import { computeScaledScore, type Module2Tier, type SectionType } from '@/lib/sat/adaptive-scorer';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function canRevealAnswers(
  role: string,
  answerPolicy: string,
  dueAt: Date | null,
  attemptStatus: string,
): boolean {
  if (role === 'admin' || role === 'ta') return true;
  if (attemptStatus === 'in_progress') return false;
  if (answerPolicy === 'immediate') return true;
  if (answerPolicy === 'after_deadline' && dueAt && new Date() >= dueAt) return true;
  return false;
}

function buildReviewModules(
  modules: Array<{
    id: string;
    section: string;
    moduleIndex: number;
    difficultyTier: string;
    timeLimitMin: number;
    questions: Array<{
      id: string;
      type: string;
      skill: string;
      difficulty: string;
      stimulusHtml: string;
      stemHtml: string;
      optionsJson: string;
      correctAnswer: string;
      explPassageHtml: string;
      explAnswerHtml: string;
    }>;
  }>,
  currentModuleIndex: number,
  module2Tier: string | null,
  answerMap: Map<string, { userAnswer: string; isCorrect: boolean }>,
  reveal: boolean,
) {
  const m1 = modules.find((m) => m.moduleIndex === 1) || modules[0];
  const m2 =
    currentModuleIndex >= 2
      ? modules.find((m) => m.moduleIndex === 2 && m.difficultyTier === module2Tier) ||
        modules.find((m) => m.moduleIndex === 2)
      : null;

  const picked = [m1, m2].filter((m): m is NonNullable<typeof m> => Boolean(m));

  return picked.map((mod) => {
    const userAnswers: Record<string, string> = {};
    const statuses: string[] = [];
    let correctCount = 0;

    const questions = mod.questions.map((q) => {
      const saved = answerMap.get(q.id);
      const ans = saved?.userAnswer ?? '';
      if (ans) userAnswers[q.id] = ans;
      const st = !ans ? 'skipped' : saved?.isCorrect ? 'correct' : 'incorrect';
      if (st === 'correct') correctCount++;
      statuses.push(st);
      return {
        id: q.id,
        type: q.type,
        skill: q.skill,
        difficulty: q.difficulty,
        stimulus: q.stimulusHtml,
        stem: q.stemHtml,
        options: parseJsonSafe(q.optionsJson, { A: '', B: '', C: '', D: '' }),
        correct: reveal ? q.correctAnswer : '',
        explPassage: reveal ? q.explPassageHtml : '',
        explAnswer: reveal ? q.explAnswerHtml : '',
      };
    });

    const secLabel = mod.section === 'math' ? 'Toán học' : 'Đọc & Viết';
    const tierLabel = mod.difficultyTier && mod.difficultyTier !== 'base' ? ` (${mod.difficultyTier})` : '';
    return {
      moduleIndex: mod.moduleIndex,
      section: mod.section,
      difficultyTier: mod.difficultyTier,
      label: `Module ${mod.moduleIndex} · ${secLabel}${tierLabel}`,
      questions,
      statuses,
      userAnswers,
      correctCount,
      totalCount: questions.length,
    };
  });
}

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      answers: true,
      assignment: {
        include: {
          exam: {
            include: {
              modules: {
                include: { questions: { where: { isArchived: false }, orderBy: { orderIndex: 'asc' } } },
                orderBy: { moduleIndex: 'asc' },
              },
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: 'Không tìm thấy bài làm.' }, { status: 404 });
  }
  if (auth.user.role === 'student' && attempt.studentId !== auth.user.id) {
    return NextResponse.json({ error: 'Không có quyền xem bài làm này.' }, { status: 403 });
  }

  const reveal = canRevealAnswers(
    auth.user.role,
    attempt.assignment.answerPolicy,
    await effectiveDeadline(attempt.studentId, attempt.assignmentId, attempt.assignment.dueAt),
    attempt.status,
  );

  const modules = attempt.assignment.exam?.modules || [];
  const answerMap = new Map(
    attempt.answers.map((a) => [a.questionId, { userAnswer: a.userAnswer, isCorrect: a.isCorrect }]),
  );
  const reviewModules =
    attempt.status !== 'in_progress'
      ? buildReviewModules(modules, attempt.currentModuleIndex, attempt.module2Tier, answerMap, reveal)
      : [];

  const firstModule = modules[0];
  const initialReview = reviewModules[0];
  const questions = initialReview
    ? initialReview.questions
    : (firstModule?.questions || []).map((q) => ({
        id: q.id,
        type: q.type,
        skill: q.skill,
        difficulty: q.difficulty,
        stimulus: q.stimulusHtml,
        stem: q.stemHtml,
        options: parseJsonSafe(q.optionsJson, { A: '', B: '', C: '', D: '' }),
        correct: reveal ? q.correctAnswer : '',
        explPassage: reveal ? q.explPassageHtml : '',
        explAnswer: reveal ? q.explAnswerHtml : '',
      }));

  const savedState = parseJsonSafe<Record<string, unknown>>(attempt.stateJson, {});
  if (initialReview) {
    savedState.userAnswers = initialReview.userAnswers;
  }

  return NextResponse.json({
    attempt:
      auth.user.role === 'student' ? { ...attempt, assignment: undefined, answers: undefined } : attempt,
    allowReview: reveal,
    runnerPayload: {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      answerPolicy: attempt.assignment.answerPolicy,
      mode: attempt.status === 'in_progress' ? 'exam' : 'review',
      allowReview: reveal,
      reviewModules,
      config: {
        title: attempt.assignment.title,
        section: firstModule?.section || 'rw',
        timeLimit: firstModule?.timeLimitMin || 32,
        logoUrl: '',
      },
      questions,
      savedAttempt: savedState,
    },
  });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: { assignment: { select: { trackTabSwitch: true, exam: { select: { trackTabSwitch: true } } } } },
  });
  if (!attempt) {
    return NextResponse.json({ error: 'Không tìm thấy bài làm.' }, { status: 404 });
  }
  if (auth.user.role === 'student' && attempt.studentId !== auth.user.id) {
    return NextResponse.json({ error: 'Không có quyền cập nhật bài làm.' }, { status: 403 });
  }

  if (auth.user.role === 'student') {
    const denied = await checkTask(auth.user.id, attempt.assignmentId);
    if (denied) return denied;
  }
  const body = await req.json();

  // TA/Admin grading manual_task
  if ((auth.user.role === 'admin' || auth.user.role === 'ta') && body?.action === 'grade_manual') {
    if (
      attempt.taskType !== 'manual_task' ||
      (body.manualScore != null &&
        (!Number.isFinite(body.manualScore) || body.manualScore < 0 || body.manualScore > 10))
    )
      return NextResponse.json({ error: 'Chỉ chấm bài thủ công theo thang 10.' }, { status: 400 });
    const updated = await prisma.attempt.update({
      where: { id },
      data: {
        status: 'graded',
        manualScore: body.manualScore != null ? Number(body.manualScore) : null,
        taFeedback: body.taFeedback != null ? String(body.taFeedback) : null,
      },
    });
    return NextResponse.json({ attempt: updated });
  }

  if (attempt.status !== 'in_progress') {
    return NextResponse.json({ error: 'Bài làm đã nộp, không thể chỉnh sửa.' }, { status: 400 });
  }

  const updated = await prisma.attempt.update({
    where: { id, status: 'in_progress', currentModuleIndex: attempt.currentModuleIndex },
    data: {
      elapsedSec:
        attempt.currentModuleIndex === 1 && typeof body?.elapsedSec === 'number'
          ? Math.max(0, Math.floor(body.elapsedSec))
          : attempt.elapsedSec,
      tabSwitchCount:
        (attempt.assignment.trackTabSwitch || attempt.assignment.exam?.trackTabSwitch) &&
        Number.isSafeInteger(body?.tabSwitchCount)
          ? Math.max(attempt.tabSwitchCount, Math.floor(body.tabSwitchCount))
          : attempt.tabSwitchCount,
      stateJson: JSON.stringify({
        currentQIndex: body?.currentQIndex ?? 0,
        timeLeft: body?.timeLeft ?? 0,
        userAnswers: body?.userAnswers ?? {},
        timeByQuestion: body?.timeByQuestion || {},
        userAnnotations: body?.userAnnotations ?? {},
        eliminatedOptions: body?.eliminatedOptions ?? {},
        markedQuestions: body?.markedQuestions ?? [],
      }),
    },
  });

  return NextResponse.json({ ok: true, attemptId: updated.id });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      assignment: {
        include: {
          exam: {
            include: {
              modules: {
                include: { questions: { where: { isArchived: false }, orderBy: { orderIndex: 'asc' } } },
                orderBy: { moduleIndex: 'asc' },
              },
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: 'Không tìm thấy bài làm.' }, { status: 404 });
  }
  if (auth.user.role === 'student' && attempt.studentId !== auth.user.id) {
    return NextResponse.json({ error: 'Không có quyền nộp bài.' }, { status: 403 });
  }

  if (auth.user.role === 'student') {
    const denied = await checkTask(auth.user.id, attempt.assignmentId);
    if (denied) return denied;
  }
  const body = await req.json();
  if (attempt.status !== 'in_progress' || attempt.taskType !== 'webtest') {
    return NextResponse.json({ error: 'Bài làm đã kết thúc hoặc không phải webtest.' }, { status: 409 });
  }
  const userAnswers = (body?.userAnswers || {}) as Record<string, string>;
  const markedSet = new Set<string>(Array.isArray(body?.markedQuestions) ? body.markedQuestions : []);
  const elapsedSec =
    typeof body?.elapsedSec === 'number' ? Math.max(0, Math.floor(body.elapsedSec)) : attempt.elapsedSec;

  const modules = attempt.assignment.exam?.modules || [];
  const activeModule =
    attempt.currentModuleIndex === 2
      ? modules.find((m) => m.moduleIndex === 2 && m.difficultyTier === attempt.module2Tier) ||
        modules.find((m) => m.moduleIndex === 2) ||
        modules[0]
      : modules[0];

  const questions = activeModule?.questions || [];
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  let gradable = 0;
  const statuses: string[] = [];

  const answerRows = questions.map((q) => {
    const ans = String(userAnswers[q.id] ?? '').trim();
    const status = SatParser.grade({ type: q.type, correct: q.correctAnswer }, ans);
    statuses.push(status);
    if (status !== 'ungraded') gradable++;
    if (status === 'correct') correct++;
    else if (status === 'incorrect') wrong++;
    else if (status === 'unanswered') skipped++;

    return {
      attemptId: attempt.id,
      questionId: q.id,
      userAnswer: ans,
      isCorrect: status === 'correct',
      isMarked: markedSet.has(q.id),
      timeSpentSec: Math.max(0, Math.min(86400, Math.round(Number(body?.timeByQuestion?.[q.id]) || 0))),
      status,
    };
  });

  // Combine with Module 1 if this is Module 2 of an Adaptive exam
  let totalRawCorrect = correct;
  let totalRawGradable = gradable;
  const incorrectRows = answerRows
    .filter((row) => row.status === 'incorrect')
    .map(({ questionId, userAnswer }) => ({ questionId, userAnswer }));
  if (attempt.currentModuleIndex === 2) {
    const m1Answers = await prisma.attemptAnswer.findMany({
      where: {
        attemptId: attempt.id,
        questionId: { notIn: questions.map((q) => q.id) },
      },
      include: { question: { select: { type: true, correctAnswer: true } } },
    });
    for (const answer of m1Answers) {
      const { type, correctAnswer } = answer.question;
      const status = SatParser.grade({ type, correct: correctAnswer }, answer.userAnswer);
      if (status !== 'ungraded') totalRawGradable++;
      if (answer.isCorrect) totalRawCorrect++;
      else if (status === 'incorrect') {
        wrong++;
        incorrectRows.push({ questionId: answer.questionId, userAnswer: answer.userAnswer });
      } else if (status === 'unanswered') skipped++;
    }
  }

  let scaledRw: number | null = null;
  let scaledMath: number | null = null;
  let totalScore: number | null = null;
  const isAdaptive = modules.some((m) => m.moduleIndex === 2);

  if (isAdaptive && attempt.currentModuleIndex !== 2) {
    return NextResponse.json({ error: 'Hãy hoàn thành Module 2 trước khi nộp.' }, { status: 409 });
  }
  if (isAdaptive && totalRawGradable > 0) {
    const sec = (activeModule?.section === 'math' ? 'math' : 'rw') as SectionType;
    const tier = (attempt.module2Tier === 'hard' ? 'hard' : 'easy') as Module2Tier;
    const customRows = await prisma.scoringTable.findMany({
      where: { section: sec, module2Tier: tier },
    });
    const lookup = new Map<number, number>(customRows.map((r) => [r.rawCorrect, r.scaledScore]));
    const scaled = computeScaledScore(sec, tier, totalRawCorrect, totalRawGradable, lookup);
    if (sec === 'math') scaledMath = scaled;
    else scaledRw = scaled;
    totalScore = scaled;
  }

  const totalElapsed =
    attempt.currentModuleIndex === 2
      ? attempt.elapsedSec + elapsedSec
      : Math.max(attempt.elapsedSec, elapsedSec);
  const percent = totalRawGradable > 0 ? Math.round((totalRawCorrect / totalRawGradable) * 100) : null;

  await prisma.$transaction(
    async (tx) => {
      if (answerRows.length > 0) {
        await tx.attemptAnswer.deleteMany({
          where: {
            attemptId: attempt.id,
            questionId: { in: answerRows.map((r) => r.questionId) },
          },
        });
        await tx.attemptAnswer.createMany({
          data: answerRows.map((row) => ({
            attemptId: row.attemptId,
            questionId: row.questionId,
            userAnswer: row.userAnswer,
            isCorrect: row.isCorrect,
            isMarked: row.isMarked,
            timeSpentSec: row.timeSpentSec,
          })),
        });

        const original = new Map(questions.filter((q) => q.reviewLogId).map((q) => [q.id, q.reviewLogId!]));
        if (original.size) {
          const logs = await tx.errorLog.findMany({
            where: { id: { in: [...original.values()] }, studentId: attempt.studentId },
          });
          for (const row of answerRows) {
            const log = logs.find((l) => l.id === original.get(row.questionId));
            if (!log || !['correct', 'incorrect'].includes(row.status)) continue;
            await tx.errorLog.update({
              where: { id: log.id },
              data: {
                ...applySpacedReview(log, row.isCorrect ? 'easy' : 'again'),
                lastAttemptId: attempt.id,
                userAnswer: row.userAnswer,
              },
            });
          }
        }
        if (incorrectRows.length > 0) {
          await Promise.all(
            incorrectRows
              .filter((row) => !original.has(row.questionId))
              .map((row) =>
                tx.errorLog.upsert({
                  where: {
                    studentId_questionId: { studentId: attempt.studentId, questionId: row.questionId },
                  },
                  update: {
                    lastAttemptId: attempt.id,
                    userAnswer: row.userAnswer,
                    dueAt: new Date(),
                    resolved: false,
                  },
                  create: {
                    studentId: attempt.studentId,
                    questionId: row.questionId,
                    lastAttemptId: attempt.id,
                    userAnswer: row.userAnswer,
                    dueAt: new Date(),
                    resolved: false,
                  },
                }),
              ),
          );
        }
      }

      await tx.attempt.update({
        where: { id: attempt.id, status: 'in_progress', currentModuleIndex: attempt.currentModuleIndex },
        data: {
          status: 'submitted',
          submittedAt: new Date(),
          elapsedSec: totalElapsed,
          tabSwitchCount:
            (attempt.assignment.trackTabSwitch || attempt.assignment.exam?.trackTabSwitch) &&
            Number.isSafeInteger(body?.tabSwitchCount)
              ? Math.max(attempt.tabSwitchCount, Math.floor(body.tabSwitchCount))
              : attempt.tabSwitchCount,
          rawCorrect: totalRawCorrect,
          rawTotal: totalRawGradable,
          scaledRw,
          scaledMath,
          totalScore,
          stateJson: JSON.stringify({
            currentQIndex: body?.currentQIndex ?? 0,
            timeLeft: body?.timeLeft ?? 0,
            userAnswers,
            userAnnotations: body?.userAnnotations ?? {},
            eliminatedOptions: body?.eliminatedOptions ?? {},
            markedQuestions: Array.from(markedSet),
          }),
        },
      });
    },
    { timeout: 30000 },
  );

  const reveal = canRevealAnswers(
    auth.user.role,
    attempt.assignment.answerPolicy,
    await effectiveDeadline(attempt.studentId, attempt.assignmentId, attempt.assignment.dueAt),
    'submitted',
  );

  const allSavedAnswers = await prisma.attemptAnswer.findMany({
    where: { attemptId: attempt.id },
    select: { questionId: true, userAnswer: true, isCorrect: true },
  });
  const allAnswerMap = new Map(
    allSavedAnswers.map((a) => [a.questionId, { userAnswer: a.userAnswer, isCorrect: a.isCorrect }]),
  );
  const reviewModules = buildReviewModules(
    modules,
    attempt.currentModuleIndex,
    attempt.module2Tier,
    allAnswerMap,
    reveal,
  );

  return NextResponse.json({
    summary: {
      correct: totalRawCorrect,
      wrong,
      skipped,
      total: totalRawGradable,
      gradable: totalRawGradable,
      percent,
      scaledScore: totalScore,
      elapsedSec: totalElapsed,
      statuses,
      rawText:
        totalScore != null
          ? `${totalRawCorrect} / ${totalRawGradable} câu đúng · Scaled: ${totalScore}/800`
          : `${totalRawCorrect} / ${totalRawGradable} câu đúng`,
    },
    allowReview: reveal,
    reviewModules,
    questions: reveal
      ? questions.map((q) => ({
          id: q.id,
          type: q.type,
          skill: q.skill,
          difficulty: q.difficulty,
          stimulus: q.stimulusHtml,
          stem: q.stemHtml,
          options: parseJsonSafe(q.optionsJson, { A: '', B: '', C: '', D: '' }),
          correct: q.correctAnswer,
          explPassage: q.explPassageHtml,
          explAnswer: q.explAnswerHtml,
        }))
      : [],
  });
}
