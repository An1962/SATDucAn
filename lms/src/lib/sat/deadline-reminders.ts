import { prisma } from '@/lib/db';
import { mailStatus, sendNotice } from '@/lib/email/mailer';

export type ReminderWindow = '6h' | '24h';

export function classifyReminderWindow(dueAt: Date, now = new Date()): ReminderWindow | null {
  const diffHours = (dueAt.getTime() - now.getTime()) / 3600000;
  if (diffHours <= 0 || diffHours > 24) return null;
  return diffHours <= 6 ? '6h' : '24h';
}

export interface DeadlineReminderSummary {
  ranAt: string;
  checkedTasks: number;
  createdNotifications: number;
  emailsSent: number;
  skippedDuplicates: number;
}

export async function runDeadlineReminders(options?: {
  now?: Date;
  sendEmail?: boolean;
  classId?: string;
  horizonHours?: number;
  manual?: boolean;
}): Promise<DeadlineReminderSummary> {
  const now = options?.now ?? new Date();
  const isManual = Boolean(options?.manual);
  const horizonHours = options?.horizonHours ?? (isManual ? 168 : 24);
  const horizon = new Date(now.getTime() + horizonHours * 3600 * 1000);
  const wantEmail = options?.sendEmail ?? process.env.CRON_SEND_EMAIL === '1';
  const canEmail = wantEmail && mailStatus().mode !== 'dry_run';
  const classFilter = options?.classId ? { classId: options.classId } : {};

  // Collect upcoming deadlines from both ClassTask (class-level scheduled deadlines) and Assignment.dueAt
  const [classTasks, directAssignments] = await Promise.all([
    prisma.classTask.findMany({
      where: { ...classFilter, deadline: { gt: now, lte: horizon } },
    }),
    prisma.assignment.findMany({
      where: { ...classFilter, dueAt: { gt: now, lte: horizon } },
      select: { id: true, classId: true, title: true, taskType: true, dueAt: true },
    }),
  ]);

  const taskAssignmentIds = [...new Set(classTasks.map((t) => t.assignmentId))];
  const taskAssignments = taskAssignmentIds.length
    ? await prisma.assignment.findMany({
        where: { id: { in: taskAssignmentIds } },
        select: { id: true, title: true, taskType: true },
      })
    : [];
  const assignmentMap = new Map(taskAssignments.map((a) => [a.id, a]));

  // Merge unique (classId, assignmentId) pairs, preferring ClassTask deadline if both exist
  const upcoming = new Map<
    string,
    { classId: string; assignmentId: string; title: string; taskType: string; deadline: Date | null }
  >();

  for (const a of directAssignments) {
    if (!a.dueAt) continue;
    upcoming.set(`${a.classId}:${a.id}`, {
      classId: a.classId,
      assignmentId: a.id,
      title: a.title,
      taskType: a.taskType,
      deadline: a.dueAt,
    });
  }
  for (const ct of classTasks) {
    const a = assignmentMap.get(ct.assignmentId);
    if (!a) continue;
    upcoming.set(`${ct.classId}:${ct.assignmentId}`, {
      classId: ct.classId,
      assignmentId: ct.assignmentId,
      title: a.title,
      taskType: a.taskType,
      deadline: ct.deadline,
    });
  }

  // For manual 1-click reminder on a class, if no assignments have explicit deadlines in window,
  // fallback to recent active assignments of that class (last 14 days) so TA can remind unsubmitted students.
  if (isManual && options?.classId && upcoming.size === 0) {
    const recentCutoff = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
    const recentAssignments = await prisma.assignment.findMany({
      where: {
        classId: options.classId,
        createdAt: { gte: recentCutoff },
      },
      select: { id: true, classId: true, title: true, taskType: true, dueAt: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    for (const a of recentAssignments) {
      upcoming.set(`${a.classId}:${a.id}`, {
        classId: a.classId,
        assignmentId: a.id,
        title: a.title,
        taskType: a.taskType,
        deadline: a.dueAt,
      });
    }
  }

  const tasks = [...upcoming.values()];
  if (!tasks.length) {
    return {
      ranAt: now.toISOString(),
      checkedTasks: 0,
      createdNotifications: 0,
      emailsSent: 0,
      skippedDuplicates: 0,
    };
  }

  const classIds = [...new Set(tasks.map((t) => t.classId))];
  const assignmentIds = [...new Set(tasks.map((t) => t.assignmentId))];

  const dedupeSince = isManual
    ? new Date(now.getTime() - 2 * 3600 * 1000)
    : new Date(now.getTime() - 48 * 3600 * 1000);

  const [members, completedAttempts, existingNotifs] = await Promise.all([
    prisma.classMember.findMany({
      where: { classId: { in: classIds }, memberRole: 'student', user: { isLocked: false } },
      select: {
        classId: true,
        userId: true,
        user: { select: { email: true, fullName: true } },
      },
    }),
    prisma.attempt.findMany({
      where: {
        assignmentId: { in: assignmentIds },
        status: { in: ['submitted', 'graded'] },
      },
      select: { studentId: true, assignmentId: true },
    }),
    prisma.notification.findMany({
      where: {
        type: 'deadline',
        createdAt: { gte: dedupeSince },
      },
      select: { userId: true, title: true, link: true },
    }),
  ]);

  const completedSet = new Set(completedAttempts.map((a) => `${a.studentId}:${a.assignmentId}`));
  const existingSet = new Set(existingNotifs.map((n) => `${n.userId}|${n.link}|${n.title}`));

  const toCreate: Array<{ userId: string; type: string; title: string; body: string; link: string }> = [];
  const emailQueue: Array<{ email: string; subject: string; lines: string[] }> = [];
  let skippedDuplicates = 0;

  for (const task of tasks) {
    const window = !isManual && task.deadline ? classifyReminderWindow(task.deadline, now) : null;
    if (!isManual && !window) continue;

    const link =
      task.taskType === 'webtest' ? `/exam/${task.assignmentId}` : `/student?task=${task.assignmentId}`;
    const title = isManual
      ? `[Nhắc BTVN trước giờ học] ${task.title}`
      : `[Nhắc hạn ${window}] ${task.title}`;
    const dueLabel = task.deadline
      ? task.deadline.toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Ho_Chi_Minh',
        })
      : null;
    const body = isManual
      ? dueLabel
        ? `Trợ giảng nhắc bạn hoàn thành bài "${task.title}" (hạn nộp ${dueLabel}) trước giờ học nhé!`
        : `Trợ giảng nhắc bạn hoàn thành bài "${task.title}" trước giờ học nhé!`
      : `Bài "${task.title}" sắp hết hạn lúc ${dueLabel} (còn dưới ${window}). Hãy hoàn thành sớm để tránh quá hạn nhé!`;

    const classStudents = members.filter((m) => m.classId === task.classId);
    for (const student of classStudents) {
      if (completedSet.has(`${student.userId}:${task.assignmentId}`)) continue;
      const dedupeKey = `${student.userId}|${link}|${title}`;
      if (existingSet.has(dedupeKey)) {
        skippedDuplicates++;
        continue;
      }
      existingSet.add(dedupeKey);
      toCreate.push({ userId: student.userId, type: 'deadline', title, body, link });

      if (canEmail && student.user.email) {
        emailQueue.push({
          email: student.user.email,
          subject: `[SAT Đức An] ${title}`,
          lines: [
            `Chào ${student.user.fullName},`,
            body,
            `Mở LMS để làm bài ngay tại: ${(process.env.NEXT_PUBLIC_APP_URL || 'https://sat-ducan-lms.vercel.app').replace(/\/$/, '')}${link}`,
          ],
        });
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.notification.createMany({ data: toCreate });
  }

  let emailsSent = 0;
  for (const item of emailQueue) {
    try {
      const res = await sendNotice(item.email, item.subject, item.lines);
      if (res.status === 'sent') emailsSent++;
    } catch {
      // Non-blocking reminder email
    }
  }

  return {
    ranAt: now.toISOString(),
    checkedTasks: tasks.length,
    createdNotifications: toCreate.length,
    emailsSent,
    skippedDuplicates,
  };
}
