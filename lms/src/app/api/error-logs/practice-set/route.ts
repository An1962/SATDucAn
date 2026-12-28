import { library } from '@/lib/access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  if (auth.user.role !== 'student')
    return NextResponse.json({ error: 'Chỉ dành cho học sinh.' }, { status: 403 });
  try {
    const body = await req.json();
    const errorLogIds = Array.isArray(body?.errorLogIds) ? body.errorLogIds.map(String).slice(0, 40) : [];

    const logs = await prisma.errorLog.findMany({
      where: {
        studentId: auth.user.id,
        ...(errorLogIds.length ? { id: { in: errorLogIds } } : { resolved: false }),
      },
      include: { question: { include: { module: { select: { section: true } } } } },
      take: 30,
      orderBy: { dueAt: 'asc' },
    });

    if (!logs.length) {
      return NextResponse.json({ error: 'Không có câu lỗi sai nào để tạo đề ôn.' }, { status: 400 });
    }

    const section = logs[0].question.module.section;
    if (logs.some((l) => l.question.module.section !== section))
      return NextResponse.json(
        { error: 'Chọn một phần thi Math hoặc Reading & Writing trước khi tạo đề ôn.' },
        { status: 400 },
      );
    return await prisma.$transaction(async (tx) => {
      await tx.class.upsert({
        where: { id: library },
        update: {},
        create: { id: library, name: 'Thư viện tự luyện', status: 'internal' },
      });
      const title = `Đề ôn tập lỗi sai (${logs.length} câu — ${new Date().toLocaleDateString('vi-VN')})`;
      const timeLimitMin = Math.max(10, Math.min(60, logs.length * 2));

      const exam = await tx.exam.create({
        data: {
          title,
          examType: 'topical',
          section,
          configJson: JSON.stringify({ title, section, timeLimit: timeLimitMin }),
          createdBy: auth.user.id,
          modules: {
            create: {
              section,
              moduleIndex: 1,
              difficultyTier: 'base',
              timeLimitMin,
              questions: {
                create: logs.map((l, idx) => ({
                  reviewLogId: l.id,
                  orderIndex: idx,
                  externalId: l.question.externalId,
                  type: l.question.type,
                  skill: l.question.skill,
                  difficulty: l.question.difficulty,
                  stimulusHtml: l.question.stimulusHtml,
                  stemHtml: l.question.stemHtml,
                  optionsJson: l.question.optionsJson,
                  correctAnswer: l.question.correctAnswer,
                  explPassageHtml: l.question.explPassageHtml,
                  explAnswerHtml: l.question.explAnswerHtml,
                })),
              },
            },
          },
        },
      });

      const assignment = await tx.assignment.create({
        data: {
          classId: library,
          examId: exam.id,
          title,
          taskType: 'webtest',
          instructions: 'Đề luyện tập tự động tổng hợp từ Kho lỗi sai cá nhân.',
          maxAttempts: 5,
          answerPolicy: 'immediate',
          createdBy: auth.user.id,
        },
      });

      return NextResponse.json({ assignmentId: assignment.id }, { status: 201 });
    });
  } catch (err) {
    console.error('Create practice set error:', err);
    return NextResponse.json({ error: 'Không thể tạo đề ôn tập.' }, { status: 500 });
  }
}
