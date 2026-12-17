import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const sessionIdParam = req.nextUrl.searchParams.get('sessionId');

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      members: {
        where: { memberRole: 'student' },
        include: {
          user: {
            select: { id: true, fullName: true, email: true, parentEmail: true, parentPhone: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      },
      assignments: {
        include: {
          attempts: {
            orderBy: { submittedAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      studySessions: {
        include: { records: true },
        orderBy: { sessionDate: 'desc' },
      },
    },
  });

  if (!cls) {
    return NextResponse.json({ error: 'Không tìm thấy lớp học.' }, { status: 404 });
  }

  const activeSession =
    (sessionIdParam && cls.studySessions.find((s) => s.id === sessionIdParam)) ||
    cls.studySessions[0] ||
    null;

  const attendanceMap: Record<string, { status: string; note: string }> = {};
  if (activeSession) {
    for (const r of activeSession.records) {
      attendanceMap[r.studentId] = { status: r.status, note: r.note || '' };
    }
  }

  const scoresMap: Record<
    string,
    Record<
      string,
      {
        attemptId: string | null;
        status: string;
        rawCorrect: number;
        rawTotal: number;
        totalScore: number | null;
        manualScore: number | null;
        taFeedback: string;
      }
    >
  > = {};

  for (const m of cls.members) {
    scoresMap[m.user.id] = {};
    for (const a of cls.assignments) {
      const latest = a.attempts.find((att) => att.studentId === m.user.id);
      scoresMap[m.user.id][a.id] = latest
        ? {
            attemptId: latest.id,
            status: latest.status,
            rawCorrect: latest.rawCorrect,
            rawTotal: latest.rawTotal,
            totalScore: latest.totalScore,
            manualScore: latest.manualScore,
            taFeedback: latest.taFeedback || '',
          }
        : {
            attemptId: null,
            status: 'not_started',
            rawCorrect: 0,
            rawTotal: 0,
            totalScore: null,
            manualScore: null,
            taFeedback: '',
          };
    }
  }

  return NextResponse.json({
    classInfo: {
      id: cls.id,
      name: cls.name,
      courseLevel: cls.courseLevel,
      scheduleText: cls.scheduleText,
    },
    sessions: cls.studySessions.map((s) => ({
      id: s.id,
      topic: s.topic,
      sessionDate: s.sessionDate,
    })),
    activeSessionId: activeSession?.id || null,
    students: cls.members.map((m) => m.user),
    assignments: cls.assignments.map((a) => ({
      id: a.id,
      title: a.title,
      taskType: a.taskType,
      autoFullScoreOnSubmit: a.autoFullScoreOnSubmit,
      dueAt: a.dueAt,
    })),
    attendanceMap,
    scoresMap,
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  try {
    const body = await req.json();
    let sessionId = body?.sessionId ? String(body.sessionId) : null;
    const topic = String(body?.topic || '').trim() || `Buổi học ${new Date().toLocaleDateString('vi-VN')}`;
    const sessionDate = body?.sessionDate ? new Date(body.sessionDate) : new Date();
    const attendanceEntries = Array.isArray(body?.attendance) ? body.attendance : [];
    const manualUpdates = Array.isArray(body?.manualUpdates) ? body.manualUpdates : [];

    await prisma.$transaction(async (tx) => {
      // 1. Save or create study session & batch attendance records (2 queries instead of N)
      if (attendanceEntries.length > 0) {
        if (!sessionId || sessionId === 'new') {
          const createdSession = await tx.studySession.create({
            data: {
              classId,
              topic,
              sessionDate,
              createdBy: auth.user.id,
            },
          });
          sessionId = createdSession.id;
        } else {
          await tx.attendanceRecord.deleteMany({
            where: {
              sessionId,
              studentId: { in: attendanceEntries.map((e: { studentId: string }) => String(e.studentId)) },
            },
          });
        }

        await tx.attendanceRecord.createMany({
          data: attendanceEntries.map((entry: { studentId: string; status?: string; note?: string }) => ({
            sessionId: sessionId!,
            studentId: String(entry.studentId),
            status: ['present', 'late', 'absent_excused', 'absent_unexcused'].includes(
              String(entry.status),
            )
              ? String(entry.status)
              : 'present',
            note: entry.note ? String(entry.note) : null,
          })),
        });
      }

      // 2. Batch manual_task grades & feedback (parallel updates + single createMany)
      const toUpdate: Array<{ attemptId: string; manualScore: number | null; taFeedback: string | null }> = [];
      const toCreate: Array<{
        assignmentId: string;
        studentId: string;
        taskType: string;
        status: string;
        submittedAt: Date;
        manualScore: number | null;
        taFeedback: string | null;
      }> = [];

      for (const upd of manualUpdates) {
        const studentId = String(upd.studentId);
        const assignmentId = String(upd.assignmentId);
        const manualScore =
          upd.manualScore === null || upd.manualScore === ''
            ? null
            : Math.max(0, Math.min(10, Number(upd.manualScore)));
        const taFeedback = upd.taFeedback != null ? String(upd.taFeedback) : null;
        const attemptId = upd.attemptId ? String(upd.attemptId) : null;

        if (attemptId) {
          toUpdate.push({ attemptId, manualScore, taFeedback });
        } else if (manualScore != null || (taFeedback && taFeedback.trim())) {
          toCreate.push({
            assignmentId,
            studentId,
            taskType: 'manual_task',
            status: 'graded',
            submittedAt: new Date(),
            manualScore,
            taFeedback,
          });
        }
      }

      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((u) =>
            tx.attempt.update({
              where: { id: u.attemptId },
              data: {
                status: u.manualScore != null ? 'graded' : 'submitted',
                manualScore: u.manualScore,
                taFeedback: u.taFeedback,
              },
            }),
          ),
        );
      }
      if (toCreate.length > 0) {
        await tx.attempt.createMany({ data: toCreate });
      }
    });

    return NextResponse.json({ ok: true, sessionId });
  } catch (err) {
    console.error('Save gradebook error:', err);
    return NextResponse.json({ error: 'Không thể lưu bảng điểm ma trận.' }, { status: 500 });
  }
}
