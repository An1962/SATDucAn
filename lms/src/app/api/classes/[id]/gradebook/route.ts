import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { emptyMark, type Book } from '@/lib/sat/marks';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  const sessionIdParam = req.nextUrl.searchParams.get('sessionId');

  if (req.nextUrl.searchParams.has('history')) {
    const sessions = await prisma.studySession.findMany({
      where: { classId },
      orderBy: { sessionDate: 'asc' },
      select: { id: true, topic: true, sessionDate: true },
    });
    const records = await prisma.systemSetting.findMany({
      where: { key: { in: sessions.map((s) => 'grading/' + s.id) } },
    });
    const byKey = new Map(records.map((r) => [r.key, r.value]));
    return NextResponse.json({
      history: sessions.flatMap((s) => {
        const raw = byKey.get('grading/' + s.id);
        return raw ? [{ topic: s.topic, date: s.sessionDate, rows: JSON.parse(raw).rows }] : [];
      }),
    });
  }
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      members: {
        where: { memberRole: 'student' },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              parentEmail: true,
              parentPhone: true,
            },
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
    sessionIdParam === 'new'
      ? null
      : (sessionIdParam && cls.studySessions.find((s) => s.id === sessionIdParam)) ||
        cls.studySessions[0] ||
        null;

  const record = activeSession
    ? await prisma.systemSetting.findUnique({ where: { key: 'grading/' + activeSession.id } })
    : null;
  const saved = record ? (JSON.parse(record.value) as Book) : null;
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
      scoresMap[m.user.id][a.id] =
        (req.nextUrl.searchParams.has('live') ? undefined : saved?.cells?.[m.user.id]?.[a.id]) ??
        (latest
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
            });
    }
  }

  return NextResponse.json({
    classInfo: {
      id: cls.id,
      name: cls.name,
      courseLevel: cls.courseLevel,
      scheduleText: cls.scheduleText,
    },
    historyCount: await prisma.systemSetting.count({
      where: { key: { in: cls.studySessions.map((s) => 'grading/' + s.id) } },
    }),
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
      dueAt: tasks.find((t) => t.assignmentId === a.id)?.deadline ?? a.dueAt,
    })),
    attendanceMap,
    version: record?.updatedAt ?? null,
    savedSession: saved
      ? JSON.stringify({ ids: saved.ids, comments: saved.comments, frozen: !!saved.cells })
      : null,
    scoresMap,
  });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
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
        const ids = Array.isArray(body.assignmentIds)
          ? Array.from(new Set<string>(body.assignmentIds.map(String)))
          : [];
        if (
          Array.isArray(body.snapshot) &&
          (!attendanceEntries.length ||
            attendanceEntries.length !== students.size ||
            new Set(attendanceEntries.map((e: { studentId: string }) => e.studentId)).size !== students.size)
        )
          return false;
        const savedBefore =
          sessionId && sessionId !== 'new'
            ? await tx.systemSetting.findUnique({ where: { key: 'grading/' + sessionId } })
            : null;
        if (body.version !== undefined && (savedBefore?.updatedAt.toISOString() ?? null) !== body.version)
          return false;
        const prior: Book | undefined =
          savedBefore && !body.refreshScores ? JSON.parse(savedBefore.value) : undefined;
        const tasks = await tx.assignment.findMany({
          where: {
            OR: [{ classId }, { id: { in: extra } }],
            id: { in: [...ids, ...manualUpdates.map((u: { assignmentId: string }) => u.assignmentId)] },
          },
          select: {
            id: true,
            title: true,
            taskType: true,
            attempts: {
              where: { studentId: { in: [...students] } },
              select: {
                id: true,
                studentId: true,
                status: true,
                rawCorrect: true,
                rawTotal: true,
                totalScore: true,
                submittedAt: true,
                manualScore: true,
                taFeedback: true,
              },
              orderBy: [{ submittedAt: { sort: 'desc', nulls: 'last' } }, { startedAt: 'desc' }],
            },
          },
        });
        const titles = Object.fromEntries(tasks.map((t) => [t.id, { title: t.title, taskType: t.taskType }]));
        if (ids.some((id) => !Object.hasOwn(titles, id))) return false;
        const latest = new Map(
          tasks.map((t) => [t.id, new Map(t.attempts.reverse().map((a) => [a.studentId, a]))]),
        );
        const cells: Book['cells'] = {};
        for (const student of students) {
          cells[student] = {};
          for (const id of ids) {
            const a = latest.get(id)?.get(student);
            const stored = prior?.cells?.[student]?.[id];
            if (!stored && body.attemptIds && (body.attemptIds[student]?.[id] ?? null) !== (a?.id ?? null))
              return false;
            cells[student][id] =
              stored ??
              (a
                ? {
                    attemptId: a.id,
                    status: a.status,
                    rawCorrect: a.rawCorrect,
                    rawTotal: a.rawTotal,
                    totalScore: a.totalScore,
                    manualScore: a.manualScore,
                    taFeedback: a.taFeedback || '',
                    submittedAt: a.submittedAt?.toISOString() ?? null,
                  }
                : { ...emptyMark });
          }
        }
        const last = prior?.cells
          ? await tx.studySession.findFirst({
              where: { classId },
              orderBy: { sessionDate: 'desc' },
              select: { id: true },
            })
          : null;
        const seen = new Set<string>();
        for (const update of manualUpdates) {
          const attempts = latest.get(update?.assignmentId);
          if (
            !attempts ||
            titles[update.assignmentId]?.taskType !== 'manual_task' ||
            !students.has(update.studentId)
          )
            return false;
          const key = JSON.stringify([update.assignmentId, update.studentId]);
          if (
            seen.has(key) ||
            (update.attemptId || null) !==
              (cells[update.studentId]?.[update.assignmentId]?.attemptId ??
                (prior?.cells?.[update.studentId]?.[update.assignmentId]
                  ? null
                  : (attempts.get(update.studentId)?.id ?? null)))
          )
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
            if (body.topic) await tx.studySession.update({ where: { id: sessionId }, data: { topic } });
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
        const toCreate: Prisma.AttemptCreateManyInput[] = [];
        const updates: {
          id: string;
          data: { status: string; manualScore: number | null; taFeedback: string };
        }[] = [];
        for (const upd of manualUpdates) {
          const { studentId, assignmentId } = upd;
          const manualScore =
            upd.manualScore == null || upd.manualScore === '' ? null : Number(upd.manualScore);
          const taFeedback = String(upd.taFeedback || '');
          const current = latest.get(assignmentId)?.get(studentId);
          const status =
            upd.missing === true || (manualScore === null && (!current || current.status === 'missing'))
              ? 'missing'
              : manualScore === null
                ? 'submitted'
                : 'graded';
          const data = { manualScore, taFeedback, status };
          const cell = cells[studentId][assignmentId];
          if (cell) Object.assign(cell, data);
          // Editing a historical mark must not overwrite a later submission.
          if (
            prior?.cells?.[studentId]?.[assignmentId] &&
            (last?.id !== sessionId || current?.id !== (upd.attemptId || undefined))
          )
            continue;
          if (current) updates.push({ id: current.id, data });
          else if (manualScore != null || taFeedback.trim()) {
            const id = randomUUID();
            const submittedAt = new Date();
            if (cell) Object.assign(cell, { attemptId: id, submittedAt: submittedAt.toISOString() });
            toCreate.push({
              id,
              assignmentId,
              studentId,
              taskType: 'manual_task',
              stateJson: JSON.stringify({ enteredByStaff: true }),
              submittedAt,
              ...data,
            });
          }
        }
        const groups = new Map<string, string[]>();
        for (const u of updates) {
          const key = JSON.stringify(u.data);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key)!.push(u.id);
        }
        for (const [key, ids] of groups)
          await tx.attempt.updateMany({ where: { id: { in: ids } }, data: JSON.parse(key) });
        if (toCreate.length > 0) {
          await tx.attempt.createMany({ data: toCreate });
        }
        if (sessionId && sessionId !== 'new' && Array.isArray(body.snapshot)) {
          const key = 'grading/' + sessionId,
            value = JSON.stringify({
              rows: body.snapshot,
              ids,
              titles,
              cells,
              comments: body.comments || {},
              personalized: body.personalized === true,
              feedback: body.feedback || {},
            });
          await tx.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
          if (savedBefore?.value !== value)
            await tx.notification.createMany({
              data: members.map(({ userId }) => ({
                userId,
                type: 'grade_report',
                title: 'Cập nhật bảng điểm',
                body:
                  String(body.topic || 'Buổi học') +
                  ' · ' +
                  String(body.feedback?.[userId] || 'Xem kết quả đã chấm.'),
                link: '/student?results=1',
              })),
            });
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
