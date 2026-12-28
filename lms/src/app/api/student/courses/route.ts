import { courseAccess } from '@/lib/access';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;

  const [courses, attempts] = await Promise.all([
    prisma.course.findMany({
      where: await courseAccess(auth.user.id),
      include: {
        sections: {
          where: { status: 'active' },
          include: {
            lessons: {
              where: { status: 'active' },
              orderBy: { orderIndex: 'asc' },
            },
          },
          orderBy: { orderIndex: 'asc' },
        },
        instructors: {
          include: { instructor: true },
          orderBy: { orderIndex: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.attempt.findMany({
      where: { studentId: auth.user.id },
      include: {
        assignment: { select: { id: true, title: true, taskType: true } },
      },
      orderBy: { startedAt: 'desc' },
    }),
  ]);

  return NextResponse.json({
    completed: (
      await prisma.lessonProgress.findMany({ where: { userId: auth.user.id }, select: { lessonId: true } })
    ).map((l) => l.lessonId),
    courses,
    attempts: attempts.map((a) => ({
      id: a.id,
      assignmentId: a.assignmentId,
      title: a.assignment.title,
      taskType: a.taskType,
      status: a.status,
      rawCorrect: a.rawCorrect,
      rawTotal: a.rawTotal,
      totalScore: a.totalScore,
      manualScore: a.manualScore,
      submittedAt: a.submittedAt,
    })),
    user: { fullName: auth.user.fullName, email: auth.user.email },
  });
}
