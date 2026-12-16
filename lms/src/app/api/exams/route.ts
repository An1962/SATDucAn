import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const exams = await prisma.exam.findMany({
    include: {
      modules: {
        include: {
          _count: { select: { questions: true } },
        },
        orderBy: { moduleIndex: 'asc' },
      },
      _count: { select: { assignments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ exams });
}
