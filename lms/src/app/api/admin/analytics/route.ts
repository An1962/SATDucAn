import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { calculateAttendanceRate } from '@/lib/sat/analytics';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    courses,
    students,
    examCount,
    submittedAttempts,
    attendanceRecords,
    unresolvedErrors,
  ] = await Promise.all([
    prisma.course.findMany({
      select: { id: true, status: true, isFree: true },
    }),
    prisma.user.findMany({
      where: { role: 'student' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        source: true,
        isLocked: true,
        createdAt: true,
        _count: { select: { attempts: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.exam.count(),
    prisma.attempt.findMany({
      where: { status: { in: ['submitted', 'graded'] } },
      select: { rawCorrect: true, rawTotal: true, totalScore: true },
    }),
    prisma.attendanceRecord.findMany({ select: { status: true } }),
    prisma.errorLog.count({ where: { resolved: false } }),
  ]);

  const courseStats = {
    total: courses.length,
    published: courses.filter((c) => c.status === 'published').length,
    free: courses.filter((c) => c.isFree).length,
    paid: courses.filter((c) => !c.isFree).length,
    examCount,
  };

  const studentStats = {
    total: students.length,
    selfRegistered: students.filter((s) => s.source === 'self_registered').length,
    adminCreated: students.filter((s) => s.source !== 'self_registered').length,
    activeWithAttempts: students.filter((s) => !s.isLocked && s._count.attempts > 0).length,
    locked: students.filter((s) => s.isLocked).length,
  };

  // 7-day registration buckets
  const weeklyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    weeklyMap.set(key, 0);
  }
  for (const s of students) {
    const key = new Date(s.createdAt).toISOString().slice(0, 10);
    if (weeklyMap.has(key)) {
      weeklyMap.set(key, (weeklyMap.get(key) || 0) + 1);
    }
  }
  const weeklyGrowth = Array.from(weeklyMap.entries()).map(([date, count]) => ({
    label: date.slice(5),
    count,
  }));

  const webtestAttempts = submittedAttempts.filter((a) => a.rawTotal > 0);
  const avgPercent =
    webtestAttempts.length > 0
      ? Math.round(
          webtestAttempts.reduce((acc, a) => acc + (a.rawCorrect / a.rawTotal) * 100, 0) /
            webtestAttempts.length,
        )
      : 0;

  const scaledAttempts = submittedAttempts.filter((a) => a.totalScore != null);
  const avgScaled =
    scaledAttempts.length > 0
      ? Math.round(
          scaledAttempts.reduce((acc, a) => acc + (a.totalScore || 0), 0) / scaledAttempts.length,
        )
      : null;

  const attendance = calculateAttendanceRate(attendanceRecords.map((r) => r.status));

  return NextResponse.json({
    courseStats,
    studentStats,
    weeklyGrowth,
    performanceStats: {
      avgPercent,
      avgScaled,
      attendanceRatePercent: attendance.attendanceRatePercent,
      unresolvedErrors,
      submittedCount: submittedAttempts.length,
    },
    recentStudents: students.slice(0, 8).map((s) => ({
      id: s.id,
      fullName: s.fullName,
      email: s.email,
      phone: s.phone,
      source: s.source,
      createdAt: s.createdAt,
    })),
  });
}
