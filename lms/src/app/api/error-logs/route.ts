import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const studentIdParam = req.nextUrl.searchParams.get('studentId');
  const targetStudentId =
    auth.user.role === 'student' ? auth.user.id : studentIdParam || auth.user.id;

  const skill = req.nextUrl.searchParams.get('skill') || '';
  const difficulty = req.nextUrl.searchParams.get('difficulty') || '';
  const dueOnly = req.nextUrl.searchParams.get('dueOnly') === '1';
  const starredOnly = req.nextUrl.searchParams.get('starred') === '1';

  const logs = await prisma.errorLog.findMany({
    where: {
      studentId: targetStudentId,
      ...(dueOnly ? { dueAt: { lte: new Date() }, resolved: false } : {}),
      ...(starredOnly ? { starred: true } : {}),
      question: {
        ...(skill ? { skill } : {}),
        ...(difficulty ? { difficulty } : {}),
      },
    },
    include: {
      question: {
        select: {
          id: true,
          type: true,
          skill: true,
          difficulty: true,
          stimulusHtml: true,
          stemHtml: true,
          optionsJson: true,
          correctAnswer: true,
          explPassageHtml: true,
          explAnswerHtml: true,
          module: {
            select: {
              section: true,
              exam: { select: { id: true, title: true } },
            },
          },
        },
      },
    },
    orderBy: [{ dueAt: 'asc' }, { updatedAt: 'desc' }],
  });

  const skills = Array.from(
    new Set(logs.map((l) => l.question.skill).filter(Boolean)),
  ).sort();

  return NextResponse.json({ logs, skills });
}
