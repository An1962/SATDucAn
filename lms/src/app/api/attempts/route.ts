import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const assignmentId = String(body?.assignmentId || '').trim();
    if (!assignmentId) {
      return NextResponse.json({ error: 'Thiếu assignmentId.' }, { status: 400 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        exam: {
          include: {
            modules: {
              include: {
                questions: { where: { isArchived: false }, orderBy: { orderIndex: 'asc' } },
              },
              orderBy: { moduleIndex: 'asc' },
            },
          },
        },
      },
    });

    if (!assignment) {
      return NextResponse.json({ error: 'Không tìm thấy bài giao.' }, { status: 404 });
    }

    // Verify membership for students
    if (auth.user.role === 'student') {
      const member = await prisma.classMember.findUnique({
        where: { classId_userId: { classId: assignment.classId, userId: auth.user.id } },
      });
      if (!member) {
        return NextResponse.json({ error: 'Bạn không thuộc lớp học này.' }, { status: 403 });
      }
    }

    // Handle manual_task submission directly (auto 10/10 if autoFullScoreOnSubmit is enabled)
    if (assignment.taskType === 'manual_task') {
      const note = String(body?.note || '').trim();
      const autoFull = assignment.autoFullScoreOnSubmit;
      const attempt = await prisma.attempt.create({
        data: {
          assignmentId,
          studentId: auth.user.id,
          taskType: 'manual_task',
          status: autoFull ? 'graded' : 'submitted',
          manualScore: autoFull ? 10 : null,
          taFeedback: autoFull ? 'Tự động ghi nhận 10/10 khi nộp bài' : null,
          submittedAt: new Date(),
          stateJson: JSON.stringify({ note }),
        },
      });
      return NextResponse.json({ attempt }, { status: 201 });
    }

    // Webtest: resume existing in_progress attempt or create new
    let attempt = await prisma.attempt.findFirst({
      where: {
        assignmentId,
        studentId: auth.user.id,
        status: 'in_progress',
      },
      orderBy: { startedAt: 'desc' },
    });

    if (!attempt) {
      const existingCount = await prisma.attempt.count({
        where: { assignmentId, studentId: auth.user.id },
      });
      if (auth.user.role === 'student' && existingCount >= assignment.maxAttempts) {
        return NextResponse.json({ error: 'Bạn đã hết số lượt làm bài cho phép.' }, { status: 403 });
      }
      const firstModule = assignment.exam?.modules[0];
      const timeLimitSec = (firstModule?.timeLimitMin || 32) * 60;
      attempt = await prisma.attempt.create({
        data: {
          assignmentId,
          studentId: auth.user.id,
          taskType: 'webtest',
          status: 'in_progress',
          rawTotal: firstModule?.questions.length || 0,
          stateJson: JSON.stringify({
            currentQIndex: 0,
            timeLeft: timeLimitSec,
            userAnswers: {},
            userAnnotations: {},
            eliminatedOptions: {},
            markedQuestions: [],
          }),
        },
      });
    }

    const modules = assignment.exam?.modules || [];
    const activeModule =
      attempt.currentModuleIndex === 2
        ? modules.find((m) => m.moduleIndex === 2 && m.difficultyTier === attempt.module2Tier) ||
          modules.find((m) => m.moduleIndex === 2) ||
          modules[0]
        : modules[0];
    const hasNextModule = attempt.currentModuleIndex === 1 && modules.some((m) => m.moduleIndex === 2);
    const examConfig = parseJsonSafe<Record<string, unknown>>(assignment.exam?.configJson || '{}', {});

    // Strip answer keys & explanations while in_progress for students
    const stripAnswers = auth.user.role === 'student' && attempt.status === 'in_progress';
    const runnerQuestions = (activeModule?.questions || []).map((q) => ({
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
    }));

    return NextResponse.json({
      attempt,
      assignment: {
        id: assignment.id,
        title: assignment.title,
        answerPolicy: assignment.answerPolicy,
        dueAt: assignment.dueAt,
      },
      runnerPayload: {
        attemptId: attempt.id,
        assignmentId: assignment.id,
        answerPolicy: assignment.answerPolicy,
        enableDesmos: assignment.enableDesmos && (assignment.exam?.enableDesmos ?? true),
        trackTabSwitch: assignment.trackTabSwitch || (assignment.exam?.trackTabSwitch ?? false),
        tabSwitchCount: attempt.tabSwitchCount,
        mode: attempt.status === 'in_progress' ? 'exam' : 'review',
        moduleIndex: attempt.currentModuleIndex,
        hasNextModule,
        config: {
          title:
            attempt.currentModuleIndex === 2
              ? `${assignment.title} (Module 2)`
              : assignment.title,
          section: activeModule?.section || examConfig.section || 'rw',
          timeLimit: activeModule?.timeLimitMin || Number(examConfig.timeLimit) || 32,
          logoUrl: '',
        },
        questions: runnerQuestions,
        savedAttempt: parseJsonSafe(attempt.stateJson, {}),
      },
    });
  } catch (err) {
    console.error('Start attempt error:', err);
    return NextResponse.json({ error: 'Không thể khởi tạo phiên làm bài.' }, { status: 500 });
  }
}
