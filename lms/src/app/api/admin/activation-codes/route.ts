import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const courseId = String(body?.courseId || '').trim();
    const maxUses = Math.max(1, Number(body?.maxUses) || 50);
    const code =
      String(body?.code || '')
        .trim()
        .toUpperCase() || `SAT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    if (!courseId) {
      return NextResponse.json({ error: 'Thiếu courseId.' }, { status: 400 });
    }

    const created = await prisma.activationCode.create({
      data: {
        courseId,
        code,
        maxUses,
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      },
    });

    return NextResponse.json({ activationCode: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể tạo mã kích hoạt (có thể mã đã tồn tại).' }, { status: 400 });
  }
}
