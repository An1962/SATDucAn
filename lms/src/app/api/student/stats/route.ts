import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getStudentSkillMastery } from '@/lib/sat/skill-mastery';
import { computeScoreGrowth, computeStudyStreak } from '@/lib/sat/growth';

export async function GET() {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;

  const [scores, practiced, due, skillMastery, lessonActivities, vocabActivities, memberships] =
    await Promise.all([
      prisma.attempt.findMany({
        where: { studentId, totalScore: { not: null }, status: { in: ['submitted', 'graded'] } },
        orderBy: { submittedAt: 'desc' },
        take: 12,
        select: {
          totalScore: true,
          submittedAt: true,
          assignment: { select: { title: true, exam: { select: { section: true } } } },
        },
      }),
      prisma.attemptAnswer.count({
        where: {
          attempt: { studentId, status: { in: ['submitted', 'graded'] } },
          userAnswer: { not: '' },
        },
      }),
      prisma.errorLog.count({ where: { studentId, resolved: false, dueAt: { lte: new Date() } } }),
      getStudentSkillMastery(studentId),
      prisma.lessonProgress.findMany({
        where: { userId: studentId },
        select: { completedAt: true },
        take: 60,
      }),
      prisma.vocabSetProgress.findMany({
        where: { userId: studentId },
        select: { updatedAt: true },
        take: 60,
      }),
      prisma.classMember.findMany({
        where: { userId: studentId, memberRole: 'student' },
        select: { classId: true, class: { select: { name: true } } },
      }),
    ]);

  const orderedPoints = [...scores].reverse().map((a) => ({
    score: a.totalScore ?? 0,
    title: a.assignment.title,
    section: a.assignment.exam?.section === 'rw' ? 'RW' : 'Math',
    date: a.submittedAt?.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) || '',
  }));

  const activityDates: Date[] = [
    ...scores.map((s) => s.submittedAt).filter((d): d is Date => Boolean(d)),
    ...lessonActivities.map((l) => l.completedAt),
    ...vocabActivities.map((v) => v.updatedAt),
  ];

  const streak = computeStudyStreak(activityDates);
  const growth = computeScoreGrowth(orderedPoints);

  // Class leaderboard (top 5 classmates by completed attempts + avg score)
  let leaderboard: Array<{
    studentId: string;
    name: string;
    completedCount: number;
    avgScore: number | null;
    isMe: boolean;
  }> = [];
  let className = '';

  if (memberships.length > 0) {
    const primaryClassId = memberships[0].classId;
    className = memberships[0].class.name;
    const classmates = await prisma.classMember.findMany({
      where: { classId: primaryClassId, memberRole: 'student', user: { isLocked: false } },
      select: { userId: true, user: { select: { fullName: true } } },
    });
    const peerIds = classmates.map((c) => c.userId);
    const peerAttempts = await prisma.attempt.findMany({
      where: { studentId: { in: peerIds }, status: { in: ['submitted', 'graded'] } },
      select: { studentId: true, totalScore: true },
    });

    const statsMap = new Map<string, { count: number; scoreSum: number; scoreCnt: number }>();
    for (const att of peerAttempts) {
      const cur = statsMap.get(att.studentId) || { count: 0, scoreSum: 0, scoreCnt: 0 };
      cur.count += 1;
      if (typeof att.totalScore === 'number') {
        cur.scoreSum += att.totalScore;
        cur.scoreCnt += 1;
      }
      statsMap.set(att.studentId, cur);
    }

    leaderboard = classmates
      .map((c) => {
        const st = statsMap.get(c.userId) || { count: 0, scoreSum: 0, scoreCnt: 0 };
        return {
          studentId: c.userId,
          name: c.user.fullName,
          completedCount: st.count,
          avgScore: st.scoreCnt > 0 ? Math.round(st.scoreSum / st.scoreCnt) : null,
          isMe: c.userId === studentId,
        };
      })
      .sort(
        (a, b) =>
          b.completedCount - a.completedCount || (b.avgScore ?? 0) - (a.avgScore ?? 0),
      )
      .slice(0, 5);
  }

  return Response.json({
    points: orderedPoints,
    due,
    practiced,
    skillMastery,
    streak,
    growth,
    className,
    leaderboard,
  });
}
