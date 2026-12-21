import { checkTask } from '@/lib/access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { SatParser } from '@/lib/sat/parser';
import { routeModule2 } from '@/lib/sat/adaptive-scorer';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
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
    return NextResponse.json({ error: 'Không có quyền.' }, { status: 403 });
  }

  if (attempt.status !== 'in_progress' || attempt.currentModuleIndex !== 1) {
    return NextResponse.json({ error: 'Module 1 đã kết thúc.' }, { status: 409 });
  }
  const modules = attempt.assignment.exam?.modules || [];
  const m1 = modules.find((m) => m.moduleIndex === 1);
  if (!m1) {
    return NextResponse.json({ error: 'Không tìm thấy Module 1.' }, { status: 400 });
  }

  if (auth.user.role === 'student') {
    const denied = await checkTask(auth.user.id, attempt.assignmentId);
    if (denied) return denied;
  }
  const body = await req.json();
  const userAnswers = (body?.userAnswers || {}) as Record<string, string>;
  const markedSet = new Set<string>(Array.isArray(body?.markedQuestions) ? body.markedQuestions : []);

  let m1Correct = 0;
  let m1Gradable = 0;
  const answerRows = m1.questions.map((q) => {
    const ans = String(userAnswers[q.id] ?? '').trim();
    const status = SatParser.grade({ type: q.type, correct: q.correctAnswer }, ans);
    if (status !== 'ungraded') m1Gradable++;
    if (status === 'correct') m1Correct++;
    return {
      attemptId: attempt.id,
      questionId: q.id,
      userAnswer: ans,
      isCorrect: status === 'correct',
      isMarked: markedSet.has(q.id),
      timeSpentSec: Math.max(0, Math.min(86400, Math.round(Number(body?.timeByQuestion?.[q.id]) || 0))),
    };
  });

  const tier = routeModule2(m1Correct, m1Gradable || m1.questions.length, m1.routingThreshold);
  const m2 =
    modules.find((m) => m.moduleIndex === 2 && m.difficultyTier === tier) ||
    modules.find((m) => m.moduleIndex === 2);

  if (!m2) {
    return NextResponse.json({ error: 'Đề này không có Module 2.' }, { status: 400 });
  }

  const trackTabSwitch = attempt.assignment.trackTabSwitch || !!attempt.assignment.exam?.trackTabSwitch;
  const tabSwitchCount =
    trackTabSwitch && Number.isSafeInteger(body.tabSwitchCount)
      ? Math.max(attempt.tabSwitchCount, body.tabSwitchCount)
      : attempt.tabSwitchCount;
  const timeLimitSec = (m2.timeLimitMin || 32) * 60;
  const nextState = {
    currentQIndex: 0,
    timeLeft: timeLimitSec,
    userAnswers: {},
    userAnnotations: {},
    eliminatedOptions: {},
    markedQuestions: [],
  };

  await prisma.$transaction(async (tx) => {
    if (answerRows.length > 0) {
      await tx.attemptAnswer.deleteMany({
        where: {
          attemptId: attempt.id,
          questionId: { in: answerRows.map((r) => r.questionId) },
        },
      });
      await tx.attemptAnswer.createMany({ data: answerRows });
    }
    await tx.attempt.update({
      where: { id: attempt.id, status: 'in_progress', currentModuleIndex: 1 },
      data: {
        currentModuleIndex: 2,
        module2Tier: tier,
        tabSwitchCount,
        elapsedSec: Math.max(attempt.elapsedSec, Math.floor(Number(body?.elapsedSec) || 0)),
        stateJson: JSON.stringify(nextState),
      },
    });
  });

  const stripAnswers = auth.user.role === 'student';
  return NextResponse.json({
    module2Tier: tier,
    m1Summary: { correct: m1Correct, total: m1Gradable },
    runnerPayload: {
      attemptId: attempt.id,
      assignmentId: attempt.assignmentId,
      answerPolicy: attempt.assignment.answerPolicy,
      mode: 'exam',
      trackTabSwitch,
      tabSwitchCount,
      enableDesmos: attempt.assignment.enableDesmos && (attempt.assignment.exam?.enableDesmos ?? true),
      moduleIndex: 2,
      hasNextModule: false,
      config: {
        title: `${attempt.assignment.title} (Module 2 — ${tier.toUpperCase()})`,
        section: m2.section,
        timeLimit: m2.timeLimitMin || 32,
        logoUrl: '',
      },
      questions: m2.questions.map((q) => ({
        id: q.id,
        type: q.type,
        skill: q.skill,
        difficulty: q.difficulty,
        stimulus: q.stimulusHtml,
        stem: q.stemHtml,
        options: parseJsonSafe(q.optionsJson, { A: '', B: '', C: '', D: '' }),
        correct: stripAnswers ? '' : q.correctAnswer,
        explPassage: stripAnswers ? '' : q.explPassageHtml,
        explAnswer: stripAnswers ? '' : q.explAnswerHtml,
      })),
      savedAttempt: nextState,
    },
  });
}
