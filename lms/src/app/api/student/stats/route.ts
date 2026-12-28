import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getStudentSkillMastery } from '@/lib/sat/skill-mastery';
export async function GET() {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;
  const [scores, practiced, due, skillMastery] = await Promise.all([
    prisma.attempt.findMany({
      where: { studentId, totalScore: { not: null }, status: { in: ['submitted', 'graded'] } },
      orderBy: { submittedAt: 'desc' },
      take: 10,
      select: {
        totalScore: true,
        submittedAt: true,
        assignment: { select: { exam: { select: { section: true } } } },
      },
    }),
    prisma.attemptAnswer.count({
      where: { attempt: { studentId, status: { in: ['submitted', 'graded'] } }, userAnswer: { not: '' } },
    }),
    prisma.errorLog.count({ where: { studentId, resolved: false, dueAt: { lte: new Date() } } }),
    getStudentSkillMastery(studentId),
  ]);
  return Response.json({
    points: scores.reverse().map((a) => ({
      score: a.totalScore,
      section: a.assignment.exam?.section === 'rw' ? 'RW' : 'Math',
      date: a.submittedAt?.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
    })),
    due,
    practiced,
    skillMastery,
  });
}
