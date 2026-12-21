import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { calculateAttendanceRate, extractTopWeakSkills } from '@/lib/sat/analytics';

export async function createParentReportRecord(params: {
  classId: string;
  studentId: string;
  periodLabel: string;
  taComment: string;
  assignmentIds?: string[];
}) {
  const attendanceRecords = await prisma.attendanceRecord.findMany({
    where: {
      studentId: params.studentId,
      session: { classId: params.classId },
    },
  });
  const attendance = calculateAttendanceRate(attendanceRecords.map((r) => r.status));

  const tasks = await prisma.classTask.findMany({ where: { classId: params.classId } });
  const assignments = await prisma.assignment.findMany({
    where: Array.isArray(params.assignmentIds)
      ? { id: { in: params.assignmentIds.map(String) } }
      : { OR: [{ classId: params.classId }, { id: { in: tasks.map((t) => t.assignmentId) } }] },
    include: {
      attempts: {
        where: { studentId: params.studentId, status: { in: ['submitted', 'graded'] } },
        orderBy: { submittedAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const completedAssignments = assignments.filter((a) => {
    const latest = a.attempts[0];
    return latest && (a.taskType !== 'manual_task' || latest.manualScore !== 0);
  }).length;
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

  const errorLogs = await prisma.errorLog.findMany({
    where: { studentId: params.studentId, resolved: false },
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
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const report = await prisma.parentReport.create({
    data: {
      studentId: params.studentId,
      classId: params.classId,
      periodLabel: params.periodLabel,
      summaryJson: JSON.stringify(summary),
      taComment: params.taComment,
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

  return { report, summary };
}
