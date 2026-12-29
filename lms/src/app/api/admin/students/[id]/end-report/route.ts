import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertStudentAccess } from '@/lib/staff-scope';
import { getStudentSkillMastery } from '@/lib/sat/skill-mastery';
import { computeScoreGrowth } from '@/lib/sat/growth';
import { calculateAttendanceRate } from '@/lib/sat/analytics';

const SETTING_PREFIX = 'end-report-comment/';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: studentId } = await context.params;
  const scopeError = await assertStudentAccess(auth.user, studentId);
  if (scopeError) return scopeError;

  const [student, skillMastery, vocabEntries, vocabProgress, savedSetting] = await Promise.all([
    prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        parentName: true,
        parentEmail: true,
        parentPhone: true,
        targetScore: true,
        createdAt: true,
        classMemberships: {
          select: {
            class: { select: { id: true, name: true, courseLevel: true } },
          },
        },
        attempts: {
          where: { status: { in: ['submitted', 'graded'] } },
          orderBy: [{ submittedAt: 'asc' }, { startedAt: 'asc' }],
          select: {
            id: true,
            taskType: true,
            status: true,
            rawCorrect: true,
            rawTotal: true,
            totalScore: true,
            manualScore: true,
            submittedAt: true,
            startedAt: true,
            assignment: {
              select: {
                id: true,
                title: true,
                exam: { select: { title: true, section: true, examType: true } },
              },
            },
          },
        },
        attendanceRecords: {
          select: {
            status: true,
            session: { select: { sessionDate: true, topic: true } },
          },
        },
      },
    }),
    getStudentSkillMastery(studentId),
    prisma.vocabEntry.findMany({
      where: { userId: studentId },
      select: { mastered: true },
    }),
    prisma.vocabSetProgress.findMany({
      where: { userId: studentId },
      select: { masteredWordsJson: true, completedAt: true },
    }),
    prisma.systemSetting.findUnique({
      where: { key: `${SETTING_PREFIX}${studentId}` },
    }),
  ]);

  if (!student) {
    return NextResponse.json({ error: 'Không tìm thấy học viên.' }, { status: 404 });
  }

  const webtestAttempts = student.attempts.filter((a) => a.taskType === 'webtest');
  const manualAttempts = student.attempts.filter((a) => a.taskType !== 'webtest');

  const scoreJourney = webtestAttempts.map((a) => ({
    id: a.id,
    title: a.assignment.title,
    examTitle: a.assignment.exam?.title || a.assignment.title,
    section: a.assignment.exam?.section || 'full',
    examType: a.assignment.exam?.examType || 'homework',
    rawCorrect: a.rawCorrect,
    rawTotal: a.rawTotal,
    accuracyPercent: a.rawTotal > 0 ? Math.round((a.rawCorrect / a.rawTotal) * 100) : 0,
    totalScore: a.totalScore,
    submittedAt: (a.submittedAt || a.startedAt).toISOString(),
  }));

  const scoreGrowth = computeScoreGrowth(scoreJourney.map((j) => ({ score: j.totalScore })));
  const attendance = calculateAttendanceRate(student.attendanceRecords.map((r) => r.status));

  let setMasteredWords = 0;
  let completedVocabSets = 0;
  for (const vp of vocabProgress) {
    if (vp.completedAt) completedVocabSets++;
    try {
      const parsed = JSON.parse(vp.masteredWordsJson || '[]');
      if (Array.isArray(parsed)) setMasteredWords += parsed.length;
    } catch {
      // ignore malformed JSON
    }
  }

  const personalMastered = vocabEntries.filter((v) => v.mastered).length;
  const vocabSummary = {
    personalTotal: vocabEntries.length,
    personalMastered,
    setMasteredWords,
    completedVocabSets,
    totalMastered: personalMastered + setMasteredWords,
  };

  let finalComment = '';
  let teacherName = 'Thầy Nghiêm Đức An';
  if (savedSetting?.value) {
    try {
      const parsed = JSON.parse(savedSetting.value);
      finalComment = typeof parsed.finalComment === 'string' ? parsed.finalComment : '';
      teacherName = typeof parsed.teacherName === 'string' && parsed.teacherName.trim()
        ? parsed.teacherName
        : 'Thầy Nghiêm Đức An';
    } catch {
      finalComment = savedSetting.value;
    }
  }

  return NextResponse.json({
    student: {
      id: student.id,
      fullName: student.fullName,
      email: student.email,
      phone: student.phone,
      parentName: student.parentName,
      parentEmail: student.parentEmail,
      parentPhone: student.parentPhone,
      targetScore: student.targetScore,
      createdAt: student.createdAt.toISOString(),
      classes: student.classMemberships.map((m) => m.class),
    },
    scoreJourney,
    scoreGrowth,
    manualCount: manualAttempts.length,
    skillMastery,
    attendance: {
      totalSessions: student.attendanceRecords.length,
      presentOrLate: student.attendanceRecords.filter((r) => r.status === 'present' || r.status === 'late').length,
      absent: student.attendanceRecords.filter((r) => r.status === 'absent_excused' || r.status === 'absent_unexcused').length,
      ratePercent: attendance.attendanceRatePercent,
    },
    vocabSummary,
    finalComment,
    teacherName,
    commentUpdatedAt: savedSetting?.updatedAt ? savedSetting.updatedAt.toISOString() : null,
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: studentId } = await context.params;
  const scopeError = await assertStudentAccess(auth.user, studentId);
  if (scopeError) return scopeError;

  const body = await request.json().catch(() => ({}));
  const finalComment = typeof body.finalComment === 'string' ? body.finalComment.trim() : '';
  const teacherName =
    typeof body.teacherName === 'string' && body.teacherName.trim()
      ? body.teacherName.trim()
      : 'Thầy Nghiêm Đức An';

  const saved = await prisma.systemSetting.upsert({
    where: { key: `${SETTING_PREFIX}${studentId}` },
    update: { value: JSON.stringify({ finalComment, teacherName }) },
    create: {
      key: `${SETTING_PREFIX}${studentId}`,
      value: JSON.stringify({ finalComment, teacherName }),
    },
  });

  return NextResponse.json({
    ok: true,
    finalComment,
    teacherName,
    updatedAt: saved.updatedAt.toISOString(),
  });
}
