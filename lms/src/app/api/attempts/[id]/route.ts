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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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
    return NextResponse.json({ error: 'Không có quyền xem bài làm này.' }, { status: 403 });
  }

  const reveal = canRevealAnswers(
    auth.user.role,
    attempt.assignment.answerPolicy,
    attempt.assignment.dueAt,
    attempt.status,
  );

  const firstModule = attempt.assignment.exam?.modules[0];
  const questions = (firstModule?.questions || []).map((q) => ({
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

  return NextResponse.json({
    attempt,
    allowReview: reveal,
    runnerPayload: {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      answerPolicy: attempt.assignment.answerPolicy,
      mode: attempt.status === 'in_progress' ? 'exam' : 'review',
      config: {
        title: attempt.assignment.title,
        section: firstModule?.section || 'rw',
        timeLimit: firstModule?.timeLimitMin || 32,
        logoUrl: '',
      },
      questions,
      savedAttempt: parseJsonSafe(attempt.stateJson, {}),
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({ where: { id } });
  if (!attempt) {
    return NextResponse.json({ error: 'Không tìm thấy bài làm.' }, { status: 404 });
  }
  if (auth.user.role === 'student' && attempt.studentId !== auth.user.id) {
    return NextResponse.json({ error: 'Không có quyền cập nhật bài làm.' }, { status: 403 });
  }

  const body = await req.json();

  // TA/Admin grading manual_task
  if ((auth.user.role === 'admin' || auth.user.role === 'ta') && body?.action === 'grade_manual') {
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
    where: { id },
    data: {
      elapsedSec: typeof body?.elapsedSec === 'number' ? Math.max(0, Math.floor(body.elapsedSec)) : attempt.elapsedSec,
      tabSwitchCount:
        typeof body?.tabSwitchCount === 'number'
          ? Math.max(attempt.tabSwitchCount, Math.floor(body.tabSwitchCount))
          : attempt.tabSwitchCount,
      stateJson: JSON.stringify({
        currentQIndex: body?.currentQIndex ?? 0,
        timeLeft: body?.timeLeft ?? 0,
        userAnswers: body?.userAnswers ?? {},
        userAnnotations: body?.userAnnotations ?? {},
        eliminatedOptions: body?.eliminatedOptions ?? {},
        markedQuestions: body?.markedQuestions ?? [],
      }),
    },
  });

  return NextResponse.json({ ok: true, attemptId: updated.id });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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

  const body = await req.json();
  const userAnswers = (body?.userAnswers || {}) as Record<string, string>;
  const markedSet = new Set<string>(Array.isArray(body?.markedQuestions) ? body.markedQuestions : []);
  const elapsedSec = typeof body?.elapsedSec === 'number' ? Math.max(0, Math.floor(body.elapsedSec)) : attempt.elapsedSec;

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
      timeSpentSec: 0,
      status,
    };
  });

  // Combine with Module 1 if this is Module 2 of an Adaptive exam
  let totalRawCorrect = correct;
  let totalRawGradable = gradable;
  if (attempt.currentModuleIndex === 2) {
    const m1Answers = await prisma.attemptAnswer.findMany({
      where: {
        attemptId: attempt.id,
        questionId: { notIn: questions.map((q) => q.id) },
      },
    });
    totalRawCorrect += m1Answers.filter((a) => a.isCorrect).length;
    totalRawGradable += m1Answers.length;
  }

  let scaledRw: number | null = null;
  let scaledMath: number | null = null;
  let totalScore: number | null = null;
  const isAdaptive = modules.some((m) => m.moduleIndex === 2);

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

  const percent = totalRawGradable > 0 ? Math.round((totalRawCorrect / totalRawGradable) * 100) : null;

  await prisma.$transaction(async (tx) => {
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
          timeSpentSec: 0,
        })),
      });

      const incorrectRows = answerRows.filter((r) => r.status === 'incorrect');
      if (incorrectRows.length > 0) {
        await Promise.all(
          incorrectRows.map((row) =>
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
      where: { id: attempt.id },
      data: {
        status: 'submitted',
        submittedAt: new Date(),
        elapsedSec: attempt.elapsedSec + elapsedSec,
        tabSwitchCount:
          typeof body?.tabSwitchCount === 'number'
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
  });

  const reveal = canRevealAnswers(
    auth.user.role,
    attempt.assignment.answerPolicy,
    attempt.assignment.dueAt,
    'submitted',
  );

  return NextResponse.json({
    summary: {
      correct: totalRawCorrect,
      wrong,
      skipped,
      total: questions.length,
      gradable: totalRawGradable,
      percent,
      scaledScore: totalScore,
      elapsedSec: attempt.elapsedSec + elapsedSec,
      statuses,
      rawText:
        totalScore != null
          ? `${totalRawCorrect} / ${totalRawGradable} câu đúng · Scaled: ${totalScore}/800`
          : `${totalRawCorrect} / ${totalRawGradable} câu đúng`,
    },
    allowReview: reveal,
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
