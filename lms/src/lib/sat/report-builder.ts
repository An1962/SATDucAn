import crypto from 'node:crypto';
import { prisma } from '@/lib/db';
import { calculateAttendanceRate, extractTopWeakSkills } from './analytics';
import { isComplete, type Book } from './marks';
export class ReportConflict extends Error {}
export async function createParentReportRecord(params: {
  classId: string;
  studentId: string;
  periodLabel: string;
  taComment: string;
  sessionId?: string;
  version?: string;
  preview?: boolean;
}) {
  const { classId, studentId, sessionId } = params;
  const selected = sessionId
    ? await prisma.studySession.findFirst({ where: { id: sessionId, classId } })
    : null;
  const saved = selected
    ? await prisma.systemSetting.findUnique({ where: { key: 'grading/' + selected.id } })
    : null;
  const book: Book | undefined = saved ? JSON.parse(saved.value) : undefined;
  if (
    sessionId &&
    (!selected ||
      !saved ||
      saved.updatedAt.toISOString() !== params.version ||
      !book?.cells?.[studentId] ||
      !Object.hasOwn(book.feedback, studentId))
  )
    throw new ReportConflict('Buổi học đã thay đổi hoặc chưa có điểm của học viên. Hãy tải lại bảng điểm.');
  const records = await prisma.attendanceRecord.findMany({
    where: { studentId, sessionId: sessionId || undefined, session: { classId } },
    select: { status: true },
  });
  const attendance = calculateAttendanceRate(records.map((r) => r.status));
  async function liveResults() {
    const tasks = await prisma.classTask.findMany({ where: { classId } });
    const assignments = await prisma.assignment.findMany({
      where: { OR: [{ classId }, { id: { in: tasks.map((t) => t.assignmentId) } }] },
      select: {
        title: true,
        taskType: true,
        attempts: {
          where: { studentId },
          take: 1,
          orderBy: [{ submittedAt: { sort: 'desc', nulls: 'last' } }, { startedAt: 'desc' }],
          select: {
            status: true,
            rawCorrect: true,
            rawTotal: true,
            totalScore: true,
            manualScore: true,
            submittedAt: true,
            taFeedback: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return assignments.map((a) => ({
      title: a.title,
      taskType: a.taskType,
      status: a.attempts[0]?.status ?? 'not_started',
      rawCorrect: a.attempts[0]?.rawCorrect ?? 0,
      rawTotal: a.attempts[0]?.rawTotal ?? 0,
      totalScore: a.attempts[0]?.totalScore ?? null,
      manualScore: a.attempts[0]?.manualScore ?? null,
      submittedAt: a.attempts[0]?.submittedAt ?? null,
      taFeedback: a.attempts[0]?.taFeedback || '',
    }));
  }
  const testResults = book
    ? book.ids.map((id) => {
        const { status, rawCorrect, rawTotal, totalScore, manualScore, submittedAt, taFeedback } =
          book.cells[studentId][id];
        return {
          ...book.titles[id],
          status,
          rawCorrect,
          rawTotal,
          totalScore,
          manualScore,
          submittedAt,
          taFeedback,
        };
      })
    : await liveResults();
  const completedCount = testResults.filter((t) => isComplete(t.status)).length;
  const assignedCount = testResults.length;
  const errors = await prisma.errorLog.findMany({
    where: {
      studentId,
      resolved: false,
      ...(book
        ? {
            lastAttemptId: {
              in: Object.values(book.cells[studentId]).flatMap((m) => (m.attemptId ? [m.attemptId] : [])),
            },
          }
        : {}),
    },
    select: { question: { select: { skill: true } } },
  });
  const summary = {
    attendance,
    homework: {
      assignedCount,
      completedCount,
      completionRatePercent: assignedCount ? Math.round((completedCount * 100) / assignedCount) : 0,
    },
    testResults,
    weakSkills: extractTopWeakSkills(errors.map((e) => e.question.skill)),
    unresolvedErrorCount: errors.length,
  };
  const data = {
    studentId,
    classId,
    periodLabel: selected?.topic || params.periodLabel,
    summaryJson: JSON.stringify(summary),
    taComment: book ? book.feedback[studentId] : params.taComment,
    shareToken: crypto.randomBytes(16).toString('hex'),
    expiresAt: new Date(Date.now() + 30 * 86400000),
  };
  const select = { id: true, fullName: true, email: true, parentPhone: true, parentEmail: true } as const;
  if (params.preview) {
    const [student, group] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: studentId }, select }),
      prisma.class.findUniqueOrThrow({ where: { id: classId }, select: { id: true, name: true } }),
    ]);
    return { report: { ...data, id: '', student, class: group }, summary };
  }
  const report = await prisma.parentReport.create({
    data,
    include: { student: { select }, class: { select: { id: true, name: true } } },
  });
  return { report, summary };
}
