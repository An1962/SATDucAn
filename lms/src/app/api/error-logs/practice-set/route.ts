import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const errorLogIds = Array.isArray(body?.errorLogIds)
      ? body.errorLogIds.map(String).slice(0, 40)
      : [];

    const logs = await prisma.errorLog.findMany({
      where: {
        studentId: auth.user.id,
        ...(errorLogIds.length ? { id: { in: errorLogIds } } : { resolved: false }),
      },
      include: { question: true },
      take: 30,
      orderBy: { dueAt: 'asc' },
    });

    if (!logs.length) {
      return NextResponse.json({ error: 'Không có câu lỗi sai nào để tạo đề ôn.' }, { status: 400 });
    }

    // Find student's first enrolled class (or create a personal review class)
    let membership = await prisma.classMember.findFirst({
      where: { userId: auth.user.id },
    });
    if (!membership) {
      const personalClass = await prisma.class.create({
        data: {
          name: `Lớp ôn tập cá nhân — ${auth.user.fullName}`,
          courseLevel: 'Self-Practice',
          members: { create: { userId: auth.user.id, memberRole: 'student' } },
        },
        include: { members: true },
      });
      membership = personalClass.members[0];
    }

    const title = `Đề ôn tập lỗi sai (${logs.length} câu — ${new Date().toLocaleDateString('vi-VN')})`;
    const timeLimitMin = Math.max(10, Math.min(60, logs.length * 2));

    const exam = await prisma.exam.create({
      data: {
        title,
        examType: 'topical',
        section: 'math',
        configJson: JSON.stringify({ title, section: 'math', timeLimit: timeLimitMin }),
        createdBy: auth.user.id,
        modules: {
          create: {
            section: 'math',
            moduleIndex: 1,
            difficultyTier: 'base',
            timeLimitMin,
            questions: {
              create: logs.map((l, idx) => ({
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

    const assignment = await prisma.assignment.create({
      data: {
        classId: membership.classId,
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
  } catch (err) {
    console.error('Create practice set error:', err);
    return NextResponse.json({ error: 'Không thể tạo đề ôn tập.' }, { status: 500 });
  }
}
