import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { calculateAttendanceRate } from '@/lib/sat/analytics';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const [
    classCount,
    studentCount,
    taCount,
    examCount,
    assignmentCount,
    submittedAttempts,
    attendanceRecords,
    unresolvedErrors,
  ] = await Promise.all([
    prisma.class.count(),
    prisma.user.count({ where: { role: 'student' } }),
    prisma.user.count({ where: { role: 'ta' } }),
    prisma.exam.count(),
    prisma.assignment.count(),
    prisma.attempt.findMany({
      where: { status: { in: ['submitted', 'graded'] } },
      select: { rawCorrect: true, rawTotal: true, totalScore: true },
    }),
    prisma.attendanceRecord.findMany({ select: { status: true } }),
    prisma.errorLog.count({ where: { resolved: false } }),
  ]);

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
    metrics: {
      classCount,
      studentCount,
      taCount,
      examCount,
      assignmentCount,
      submittedCount: submittedAttempts.length,
      avgPercent,
      avgScaled,
      attendanceRatePercent: attendance.attendanceRatePercent,
      unresolvedErrors,
    },
  });
}
