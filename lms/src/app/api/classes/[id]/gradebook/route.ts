import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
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

      studySessions: {
        include: { records: true },
        orderBy: { sessionDate: 'desc' },
      },
    },
  });

  if (!cls) {
    return NextResponse.json({ error: 'Không tìm thấy lớp học.' }, { status: 404 });
  }

  const choices = await prisma.lesson.findMany({
    where: {
      assignmentId: { not: null },
      status: 'active',
      section: { status: 'active', course: { status: 'published' } },
    },
    select: { assignmentId: true, section: { select: { course: { select: { title: true } } } } },
  });
  const tasks = await prisma.classTask.findMany({ where: { classId } });
  const assignments = await prisma.assignment.findMany({
    where: {
      OR: [
        { classId },
        { id: { in: [...tasks.map((t) => t.assignmentId), ...choices.map((l) => l.assignmentId!)] } },
      ],
    },
    include: {
      attempts: {
        where: { studentId: { in: cls.members.map((m) => m.user.id) } },
        orderBy: [{ submittedAt: { sort: 'desc', nulls: 'last' } }, { startedAt: 'desc' }],
        select: {
          id: true,
          studentId: true,
          status: true,
          rawCorrect: true,
          rawTotal: true,
          totalScore: true,
          manualScore: true,
          taFeedback: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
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

  for (const m of cls.members) scoresMap[m.user.id] = {};
  for (const a of assignments) {
    const latestByStudent = new Map<string, (typeof a.attempts)[number]>();
    for (const attempt of a.attempts) {
      if (!latestByStudent.has(attempt.studentId)) latestByStudent.set(attempt.studentId, attempt);
    }
    for (const m of cls.members) {
      const latest = latestByStudent.get(m.user.id);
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
    history: (
      await prisma.systemSetting.findMany({
        where: { key: { in: cls.studySessions.map((s) => 'grading/' + s.id) } },
      })
    ).map((h) => ({
      topic: cls.studySessions.find((s) => 'grading/' + s.id === h.key)?.topic,
      rows: JSON.parse(h.value).rows,
      date: h.updatedAt,
    })),
    sessions: cls.studySessions.map((s) => ({
      id: s.id,
      topic: s.topic,
      sessionDate: s.sessionDate,
    })),
    activeSessionId: activeSession?.id || null,
    students: cls.members.map((m) => m.user),
    assignments: assignments.map((a) => ({
      id: a.id,
      course: choices.find((l) => l.assignmentId === a.id)?.section.course.title || 'Bài của lớp',
      assigned: a.classId === classId || tasks.some((t) => t.assignmentId === a.id),
      title: a.title,
      taskType: a.taskType,
      autoFullScoreOnSubmit: a.autoFullScoreOnSubmit,
      dueAt: a.dueAt,
    })),
    attendanceMap,
    savedSession: activeSession
      ? (await prisma.systemSetting.findUnique({ where: { key: 'grading/' + activeSession.id } }))?.value
      : null,
    scoresMap,
  });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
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

    const saved = await prisma.$transaction(
      async (tx) => {
        const members = await tx.classMember.findMany({
          where: { classId, memberRole: 'student' },
          select: { userId: true },
        });
        const students = new Set(members.map((m) => m.userId));
        if (attendanceEntries.some((entry: { studentId: string }) => !students.has(entry?.studentId)))
          return false;
        if (
          sessionId &&
          sessionId !== 'new' &&
          !(await tx.studySession.findFirst({ where: { id: sessionId, classId } }))
        )
          return false;
        const extra = [
          ...(await tx.classTask.findMany({ where: { classId } })).map((t) => t.assignmentId),
          ...(
            await tx.lesson.findMany({
              where: {
                assignmentId: { not: null },
                status: 'active',
                section: { status: 'active', course: { status: 'published' } },
              },
              select: { assignmentId: true },
            })
          ).map((l) => l.assignmentId!),
        ];
        const tasks = await tx.assignment.findMany({
          where: { OR: [{ classId }, { id: { in: extra } }], taskType: 'manual_task' },
          select: {
            id: true,
            attempts: {
              where: { studentId: { in: members.map((m) => m.userId) } },
              select: { id: true, studentId: true },
              orderBy: [{ submittedAt: { sort: 'desc', nulls: 'last' } }, { startedAt: 'desc' }],
            },
          },
        });
        const latest = new Map(
          tasks.map((task) => [task.id, new Map(task.attempts.reverse().map((a) => [a.studentId, a.id]))]),
        );
        const seen = new Set<string>();
        for (const update of manualUpdates) {
          const attempts = latest.get(update?.assignmentId);
          if (!attempts || !students.has(update.studentId)) return false;
          const key = JSON.stringify([update.assignmentId, update.studentId]);
          if (seen.has(key) || (update.attemptId || undefined) !== attempts.get(update.studentId))
            return false;
          seen.add(key);
          const score = update.manualScore;
          if (score != null && score !== '' && (!Number.isFinite(Number(score)) || score < 0 || score > 10))
            return false;
        }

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
              status: ['present', 'late', 'absent_excused', 'absent_unexcused'].includes(String(entry.status))
                ? String(entry.status)
                : 'present',
              note: entry.note ? String(entry.note) : null,
            })),
          });
        }

        // 2. Batch manual_task grades & feedback (parallel updates + single createMany)
        const toUpdate: Array<{ attemptId: string; manualScore: number | null; taFeedback: string | null }> =
          [];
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
            upd.manualScore == null || upd.manualScore === ''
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
              status: manualScore != null ? 'graded' : 'submitted',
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
        if (sessionId && Array.isArray(body.snapshot)) {
          const key = 'grading/' + sessionId,
            value = JSON.stringify({ rows: body.snapshot, ids: body.assignmentIds, comments: body.comments });
          await tx.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
        }
        return true;
      },
      { isolationLevel: 'Serializable', timeout: 30000 },
    );

    if (!saved)
      return NextResponse.json(
        { error: 'Dữ liệu không hợp lệ hoặc đã thay đổi. Hãy tải lại bảng điểm.' },
        { status: 409 },
      );
    return NextResponse.json({ ok: true, sessionId });
  } catch (err) {
    console.error('Save gradebook error:', err);
    return NextResponse.json({ error: 'Không thể lưu bảng điểm ma trận.' }, { status: 500 });
  }
}
