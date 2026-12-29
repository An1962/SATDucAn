import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess, getTaAssignedClassIds } from '@/lib/staff-scope';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const classIdParam = req.nextUrl.searchParams.get('classId')?.trim() || '';
  const assignmentIdParam = req.nextUrl.searchParams.get('assignmentId')?.trim() || '';
  const limit = Math.max(1, Math.min(20, Number(req.nextUrl.searchParams.get('limit')) || 10));

  if (classIdParam) {
    const denied = await assertClassAccess(auth.user, classIdParam);
    if (denied) return denied;
  }

  const allowedClassIds =
    auth.user.role === 'ta' ? await getTaAssignedClassIds(auth.user.id) : null;

  const [classes, assignments] = await Promise.all([
    prisma.class.findMany({
      where: {
        status: 'active',
        ...(allowedClassIds ? { id: { in: allowedClassIds } } : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.assignment.findMany({
      where: {
        taskType: 'webtest',
        ...(classIdParam
          ? { classId: classIdParam }
          : allowedClassIds
            ? { classId: { in: allowedClassIds } }
            : {}),
      },
      select: { id: true, title: true, classId: true },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
  ]);

  // Filter student IDs if classId is selected (or TA scoped)
  let scopedStudentIds: string[] | null = null;
  if (classIdParam || allowedClassIds) {
    const memberRows = await prisma.classMember.findMany({
      where: {
        memberRole: 'student',
        classId: classIdParam ? classIdParam : { in: allowedClassIds || [] },
      },
      select: { userId: true },
    });
    scopedStudentIds = [...new Set(memberRows.map((m) => m.userId))];
  }

  const [answers, issues] = await Promise.all([
    prisma.attemptAnswer.findMany({
      where: {
        userAnswer: { not: '' },
        attempt: {
          status: { in: ['submitted', 'graded'] },
          ...(assignmentIdParam ? { assignmentId: assignmentIdParam } : {}),
          ...(scopedStudentIds ? { studentId: { in: scopedStudentIds } } : {}),
        },
      },
      select: { questionId: true, isCorrect: true },
    }),
    prisma.questionIssue.findMany({
      where: scopedStudentIds ? { studentId: { in: scopedStudentIds } } : {},
      select: { questionId: true, description: true, category: true, status: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
  ]);

  const statsMap = new Map<
    string,
    {
      wrongCount: number;
      totalAttempts: number;
      askCount: number;
      studentNotes: string[];
    }
  >();

  for (const a of answers) {
    const cur = statsMap.get(a.questionId) || {
      wrongCount: 0,
      totalAttempts: 0,
      askCount: 0,
      studentNotes: [],
    };
    cur.totalAttempts += 1;
    if (!a.isCorrect) cur.wrongCount += 1;
    statsMap.set(a.questionId, cur);
  }

  for (const iss of issues) {
    // If filtering by specific assignment, only include issues on questions that have attempts or will be filtered below
    const cur = statsMap.get(iss.questionId) || {
      wrongCount: 0,
      totalAttempts: 0,
      askCount: 0,
      studentNotes: [],
    };
    cur.askCount += 1;
    if (iss.description && cur.studentNotes.length < 5) {
      cur.studentNotes.push(iss.description);
    }
    statsMap.set(iss.questionId, cur);
  }

  const rankedIds = [...statsMap.entries()]
    .filter(([, s]) => s.wrongCount > 0 || s.askCount > 0)
    .sort(([, a], [, b]) => {
      const scoreA = a.wrongCount * 2 + a.askCount * 3;
      const scoreB = b.wrongCount * 2 + b.askCount * 3;
      return scoreB - scoreA || b.wrongCount - a.wrongCount;
    })
    .slice(0, limit)
    .map(([id]) => id);

  const questions = rankedIds.length
    ? await prisma.question.findMany({
        where: { id: { in: rankedIds }, isArchived: false },
        include: {
          module: {
            select: {
              moduleIndex: true,
              section: true,
              exam: { select: { id: true, title: true } },
            },
          },
        },
      })
    : [];

  const qMap = new Map(questions.map((q) => [q.id, q]));

  const slides = rankedIds
    .map((id) => {
      const q = qMap.get(id);
      const st = statsMap.get(id);
      if (!q || !st) return null;
      return {
        id: q.id,
        examId: q.module.exam.id,
        examTitle: q.module.exam.title,
        moduleIndex: q.module.moduleIndex,
        section: q.module.section,
        orderIndex: q.orderIndex,
        type: q.type,
        skill: q.skill,
        difficulty: q.difficulty,
        stimulusHtml: q.stimulusHtml,
        stemHtml: q.stemHtml,
        options: parseJsonSafe<Record<string, string>>(q.optionsJson, {}),
        correctAnswer: q.correctAnswer,
        explPassageHtml: q.explPassageHtml,
        explAnswerHtml: q.explAnswerHtml,
        wrongCount: st.wrongCount,
        totalAttempts: st.totalAttempts,
        wrongRate: st.totalAttempts > 0 ? Math.round((st.wrongCount / st.totalAttempts) * 100) : 0,
        askCount: st.askCount,
        studentNotes: st.studentNotes,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return NextResponse.json({ slides, classes, assignments });
}
