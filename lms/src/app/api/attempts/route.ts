import { checkTask } from '@/lib/access';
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
    const form = req.headers.get('content-type')?.includes('multipart/form-data')
      ? await req.formData()
      : null;
    const body = form ? Object.fromEntries(form) : await req.json();
    const assignmentId = String(body?.assignmentId || '').trim();
    if (!assignmentId) {
      return NextResponse.json({ error: 'Thiếu assignmentId.' }, { status: 400 });
    }

    if (auth.user.role === 'student') {
      const denied = await checkTask(auth.user.id, assignmentId);
      if (denied) return denied;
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

    // Handle manual_task submission directly (auto 10/10 if autoFullScoreOnSubmit is enabled)
    if (assignment.taskType === 'manual_task') {
      const note = String(body?.note || '').trim();
      const file = form?.get('file');
      let attachment: { name: string; content: Buffer<ArrayBuffer> } | undefined;
      if (file instanceof File && file.size) {
        const bytes = Buffer.from(await file.arrayBuffer());
        if (
          file.size > 4 * 1024 * 1024 ||
          !(
            (/\.pdf$/i.test(file.name) && bytes.subarray(0, 5).toString() === '%PDF-') ||
            (/\.docx$/i.test(file.name) && bytes.subarray(0, 2).toString() === 'PK')
          )
        )
          return NextResponse.json({ error: 'Chỉ nhận PDF hoặc DOCX tối đa 4 MB.' }, { status: 400 });
        attachment = { name: file.name.slice(-200), content: bytes };
      }
      if (!note && !attachment)
        return NextResponse.json({ error: 'Nhập nội dung, liên kết hoặc chọn tệp.' }, { status: 400 });
      const autoFull = assignment.autoFullScoreOnSubmit;
      const attempt = await prisma.$transaction(async (tx) => {
        const result = await tx.attempt.create({
          data: {
            assignmentId,
            studentId: auth.user.id,
            taskType: 'manual_task',
            status: autoFull ? 'graded' : 'submitted',
            manualScore: autoFull ? 10 : null,
            taFeedback: autoFull ? 'Tự động ghi nhận 10/10 khi nộp bài' : null,
            submittedAt: new Date(),
            stateJson: JSON.stringify({ note, fileName: attachment?.name }),
          },
        });
        if (attachment) await tx.submissionFile.create({ data: { ...attachment, attemptId: result.id } });
        return result;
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
          title: attempt.currentModuleIndex === 2 ? `${assignment.title} (Module 2)` : assignment.title,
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
