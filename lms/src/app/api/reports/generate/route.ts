import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { calculateAttendanceRate, extractTopWeakSkills } from '@/lib/sat/analytics';

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const classId = req.nextUrl.searchParams.get('classId');
  const reports = await prisma.parentReport.findMany({
    where: classId ? { classId } : {},
    include: {
      student: {
        select: { id: true, fullName: true, email: true, parentPhone: true, parentEmail: true },
      },
      class: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ reports });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const classId = String(body?.classId || '').trim();
    const studentId = String(body?.studentId || '').trim();
    const periodLabel = String(body?.periodLabel || '').trim() || `Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
    const taComment = String(body?.taComment || '').trim();

    if (!classId || !studentId) {
      return NextResponse.json({ error: 'Thiếu lớp học hoặc học sinh.' }, { status: 400 });
    }

    // 1. Attendance summary
    const attendanceRecords = await prisma.attendanceRecord.findMany({
      where: {
        studentId,
        session: { classId },
      },
    });
    const attendance = calculateAttendanceRate(attendanceRecords.map((r) => r.status));

    // 2. Assignments & Attempts summary
    const assignments = await prisma.assignment.findMany({
      where: { classId },
      include: {
        attempts: {
          where: { studentId, status: { in: ['submitted', 'graded'] } },
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    const completedAssignments = assignments.filter((a) => a.attempts.length > 0).length;
    const homeworkRatePercent =
      assignments.length > 0 ? Math.round((completedAssignments / assignments.length) * 100) : 100;

    const testResults = assignments
      .filter((a) => a.attempts.length > 0)
      .map((a) => {
        const latest = a.attempts[0];
        return {
          title: a.title,
          taskType: a.taskType,
          rawCorrect: latest.rawCorrect,
          rawTotal: latest.rawTotal,
          totalScore: latest.totalScore,
          manualScore: latest.manualScore,
          submittedAt: latest.submittedAt,
        };
      });

    // 3. Weak skills from ErrorLog
    const errorLogs = await prisma.errorLog.findMany({
      where: { studentId, resolved: false },
      include: { question: { select: { skill: true } } },
    });
    const weakSkills = extractTopWeakSkills(errorLogs.map((e) => e.question.skill));

    const summary = {
      attendance,
      homework: {
        assignedCount: assignments.length,
        completedCount: completedAssignments,
        completionRatePercent: homeworkRatePercent,
      },
      testResults,
      weakSkills,
      unresolvedErrorCount: errorLogs.length,
    };

    const shareToken = crypto.randomBytes(12).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const report = await prisma.parentReport.create({
      data: {
        studentId,
        classId,
        periodLabel,
        summaryJson: JSON.stringify(summary),
        taComment,
        shareToken,
        expiresAt,
      },
      include: {
        student: {
          select: { id: true, fullName: true, email: true, parentPhone: true, parentEmail: true },
        },
        class: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error('Generate parent report error:', err);
    return NextResponse.json({ error: 'Không thể tạo báo cáo phụ huynh.' }, { status: 500 });
  }
}
