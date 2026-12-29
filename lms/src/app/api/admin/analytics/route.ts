import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { calculateAttendanceRate } from '@/lib/sat/analytics';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const now = new Date();
  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    courses,
    students,
    examCount,
    submittedAttempts,
    attendanceRecords,
    unresolvedErrors,
    tuitionPayments,
    activeClasses,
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
      select: { studentId: true, rawCorrect: true, rawTotal: true, totalScore: true },
    }),
    prisma.attendanceRecord.findMany({ select: { studentId: true, status: true } }),
    prisma.errorLog.count({ where: { resolved: false } }),
    prisma.tuitionPayment.findMany({
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.class.findMany({
      where: { status: 'active' },
      select: {
        id: true,
        name: true,
        courseLevel: true,
        members: {
          where: { memberRole: 'student' },
          select: { userId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const studentById = new Map(students.map((s) => [s.id, s]));
  const classNameById = new Map(activeClasses.map((c) => [c.id, c.name]));
  const studentPrimaryClass = new Map<string, string>();
  for (const c of activeClasses) {
    for (const m of c.members) {
      if (!studentPrimaryClass.has(m.userId)) {
        studentPrimaryClass.set(m.userId, c.name);
      }
    }
  }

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

  // Tuition Revenue & Pending Payments
  let totalCollectedVnd = 0;
  let totalPendingVnd = 0;
  let paidPaymentCount = 0;
  let pendingPaymentCount = 0;
  let overdueCount = 0;

  const pendingPayments: Array<{
    id: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    studentPhone: string | null;
    className: string;
    periodLabel: string;
    amountVnd: number;
    status: string;
    dueAt: string | null;
    isOverdue: boolean;
    note: string;
  }> = [];

  for (const p of tuitionPayments) {
    if (p.status === 'paid') {
      totalCollectedVnd += p.amountVnd;
      paidPaymentCount++;
    } else {
      totalPendingVnd += p.amountVnd;
      pendingPaymentCount++;
      const isOverdue = Boolean(p.dueAt && p.dueAt.getTime() < now.getTime());
      if (isOverdue) overdueCount++;
      const st = studentById.get(p.studentId);
      pendingPayments.push({
        id: p.id,
        studentId: p.studentId,
        studentName: st?.fullName || 'Học viên',
        studentEmail: st?.email || '',
        studentPhone: st?.phone || null,
        className:
          (p.classId ? classNameById.get(p.classId) : undefined) ||
          studentPrimaryClass.get(p.studentId) ||
          '—',
        periodLabel: p.periodLabel,
        amountVnd: p.amountVnd,
        status: p.status,
        dueAt: p.dueAt ? p.dueAt.toISOString() : null,
        isOverdue,
        note: p.note,
      });
    }
  }

  // Class Score & Attendance Comparison
  const attemptsByStudent = new Map<string, typeof submittedAttempts>();
  for (const a of submittedAttempts) {
    const arr = attemptsByStudent.get(a.studentId) || [];
    arr.push(a);
    attemptsByStudent.set(a.studentId, arr);
  }
  const attByStudent = new Map<string, string[]>();
  for (const r of attendanceRecords) {
    const arr = attByStudent.get(r.studentId) || [];
    arr.push(r.status);
    attByStudent.set(r.studentId, arr);
  }
  const tuitionByStudent = new Map<string, { paid: number; pending: number }>();
  for (const p of tuitionPayments) {
    const cur = tuitionByStudent.get(p.studentId) || { paid: 0, pending: 0 };
    if (p.status === 'paid') cur.paid++;
    else cur.pending++;
    tuitionByStudent.set(p.studentId, cur);
  }

  const classComparisons = activeClasses.map((cls) => {
    const memberIds = cls.members.map((m) => m.userId);
    const clsAttempts = memberIds.flatMap((id) => attemptsByStudent.get(id) || []);
    const clsWebtests = clsAttempts.filter((a) => a.rawTotal > 0);
    const clsScaled = clsAttempts.filter((a) => a.totalScore != null);
    const clsAttStatuses = memberIds.flatMap((id) => attByStudent.get(id) || []);
    const clsAttRate = clsAttStatuses.length
      ? calculateAttendanceRate(clsAttStatuses).attendanceRatePercent
      : 0;

    let tuitionPaidStudents = 0;
    let tuitionPendingStudents = 0;
    for (const id of memberIds) {
      const t = tuitionByStudent.get(id);
      if (t && t.pending > 0) tuitionPendingStudents++;
      else if (t && t.paid > 0) tuitionPaidStudents++;
    }

    return {
      id: cls.id,
      name: cls.name,
      courseLevel: cls.courseLevel,
      studentCount: memberIds.length,
      attemptCount: clsAttempts.length,
      avgPercent:
        clsWebtests.length > 0
          ? Math.round(
              clsWebtests.reduce((acc, a) => acc + (a.rawCorrect / a.rawTotal) * 100, 0) /
                clsWebtests.length,
            )
          : 0,
      avgScaled:
        clsScaled.length > 0
          ? Math.round(
              clsScaled.reduce((acc, a) => acc + (a.totalScore || 0), 0) / clsScaled.length,
            )
          : null,
      attendanceRatePercent: clsAttRate,
      tuitionPaidStudents,
      tuitionPendingStudents,
    };
  });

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
    tuitionStats: {
      totalCollectedVnd,
      totalPendingVnd,
      paidPaymentCount,
      pendingPaymentCount,
      overdueCount,
      pendingPayments: pendingPayments.slice(0, 50),
    },
    classComparisons,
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
