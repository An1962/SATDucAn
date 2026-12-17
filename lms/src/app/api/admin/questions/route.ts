import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { isPostgresEnv } from '@/lib/sat/question-bank';

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim();
  const section = (sp.get('section') || '').trim(); // rw | math
  const type = (sp.get('type') || '').trim(); // mcq | spr
  const skill = (sp.get('skill') || '').trim();
  const difficulty = (sp.get('difficulty') || '').trim(); // easy | medium | hard
  const examId = (sp.get('examId') || '').trim();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const limit = Math.min(50, Math.max(5, Number(sp.get('limit')) || 20));

  const useInsensitive = isPostgresEnv();
  const containsFilter = (val: string) =>
    useInsensitive ? { contains: val, mode: 'insensitive' as const } : { contains: val };

  const where: Record<string, unknown> = {
    isArchived: false,
  };

  if (type === 'mcq' || type === 'spr') where.type = type;
  if (skill) where.skill = skill;
  if (difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard') {
    where.difficulty = difficulty;
  }

  const moduleFilter: Record<string, unknown> = {};
  if (section === 'rw' || section === 'math') moduleFilter.section = section;
  if (examId) moduleFilter.examId = examId;
  if (Object.keys(moduleFilter).length > 0) {
    where.module = moduleFilter;
  }

  if (q) {
    where.OR = [
      { stimulusHtml: containsFilter(q) },
      { stemHtml: containsFilter(q) },
      { optionsJson: containsFilter(q) },
      { correctAnswer: containsFilter(q) },
      { explPassageHtml: containsFilter(q) },
      { explAnswerHtml: containsFilter(q) },
      { skill: containsFilter(q) },
    ];
  }

  const [total, items, skillRows, exams] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ module: { exam: { createdAt: 'desc' } } }, { orderIndex: 'asc' }],
      include: {
        module: {
          select: {
            id: true,
            section: true,
            moduleIndex: true,
            exam: {
              select: { id: true, title: true, section: true, examType: true },
            },
          },
        },
      },
    }),
    prisma.question.findMany({
      where: { isArchived: false, skill: { not: '' } },
      distinct: ['skill'],
      select: { skill: true },
      orderBy: { skill: 'asc' },
    }),
    prisma.exam.findMany({
      select: { id: true, title: true, section: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return NextResponse.json({
    questions: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    facets: {
      skills: skillRows.map((s) => s.skill).filter(Boolean),
      exams,
    },
  });
}
