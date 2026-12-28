import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { mailStatus } from '@/lib/email/mailer';
import { runDeadlineReminders } from '@/lib/sat/deadline-reminders';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const [
    totalStudents,
    studentsWithParentEmail,
    activeClasses,
    publishedCourses,
    demoUsers,
    exampleUsersCount,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'student' } }),
    prisma.user.count({
      where: { role: 'student', parentEmail: { not: null }, NOT: { parentEmail: '' } },
    }),
    prisma.class.count({ where: { status: 'active' } }),
    prisma.course.count({ where: { status: 'published' } }),
    prisma.user.findMany({
      where: { email: { in: ['admin@satducan.vn', 'ta@satducan.vn', 'student@satducan.vn'] } },
      select: { id: true, email: true, role: true, isLocked: true },
    }),
    prisma.user.count({
      where: {
        OR: [
          { email: { endsWith: '@example.com' } },
          { email: { endsWith: '@example.test' } },
          { email: { endsWith: '@example.invalid' } },
        ],
      },
    }),
  ]);

  const mail = mailStatus();
  const checks = {
    brevoApiReady: mail.mode === 'brevo_api',
    mailMode: mail.mode,
    senderEmail: mail.senderEmail,
    cronSecretSet: Boolean(process.env.CRON_SECRET?.trim()),
    storageReady: Boolean(
      process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
    ),
    customDomainSet: Boolean(
      process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes('vercel.app'),
    ),
    appUrl: process.env.NEXT_PUBLIC_APP_URL || '',
  };

  return NextResponse.json({
    checks,
    stats: {
      totalStudents,
      studentsWithParentEmail,
      activeClasses,
      publishedCourses,
      exampleUsersCount,
    },
    demoUsers,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const action = String(body?.action || '');

  if (action === 'lock_demo_student') {
    const res = await prisma.user.updateMany({
      where: { email: 'student@satducan.vn', role: 'student' },
      data: { isLocked: true },
    });
    return NextResponse.json({ ok: true, affected: res.count });
  }

  if (action === 'purge_example_users') {
    const res = await prisma.user.deleteMany({
      where: {
        role: 'student',
        OR: [
          { email: { endsWith: '@example.com' } },
          { email: { endsWith: '@example.test' } },
          { email: { endsWith: '@example.invalid' } },
        ],
      },
    });
    return NextResponse.json({ ok: true, deleted: res.count });
  }

  if (action === 'run_deadline_cron') {
    const summary = await runDeadlineReminders({ sendEmail: Boolean(body?.sendEmail) });
    return NextResponse.json({ ok: true, summary });
  }

  return NextResponse.json({ error: 'Thao tác không hợp lệ.' }, { status: 400 });
}
