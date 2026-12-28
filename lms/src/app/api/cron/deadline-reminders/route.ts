import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { runDeadlineReminders } from '@/lib/sat/deadline-reminders';

export const maxDuration = 60;

function hasValidCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = req.headers.get('authorization') || '';
  return authHeader === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!hasValidCronSecret(req)) {
    const auth = await requireRole(['admin', 'ta']);
    if (auth.error) return auth.error;
  }

  const sendEmail = req.nextUrl.searchParams.get('email') === '1'
    ? true
    : req.nextUrl.searchParams.get('email') === '0'
      ? false
      : undefined;

  const summary = await runDeadlineReminders({ sendEmail });
  return NextResponse.json({ ok: true, ...summary });
}

export async function POST(req: NextRequest) {
  if (!hasValidCronSecret(req)) {
    const auth = await requireRole(['admin', 'ta']);
    if (auth.error) return auth.error;
  }

  const body = await req.json().catch(() => ({}));
  const sendEmail = typeof body?.sendEmail === 'boolean' ? body.sendEmail : undefined;
  const summary = await runDeadlineReminders({ sendEmail });
  return NextResponse.json({ ok: true, ...summary });
}
