import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Vui lòng nhập mã kích hoạt.' }, { status: 400 });
    }

    const found = await prisma.activationCode.findUnique({
      where: { code },
      include: { course: true },
    });
    if (!found) {
      return NextResponse.json({ error: 'Mã kích hoạt không tồn tại.' }, { status: 404 });
    }
    if (found.expiresAt && new Date() > found.expiresAt) {
      return NextResponse.json({ error: 'Mã kích hoạt đã hết hạn.' }, { status: 400 });
    }
    if (found.usedCount >= found.maxUses) {
      return NextResponse.json({ error: 'Mã kích hoạt đã hết lượt sử dụng.' }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.enrollment.upsert({
        where: { userId_courseId: { userId: auth.user.id, courseId: found.courseId } },
        update: { source: 'activation_code' },
        create: {
          userId: auth.user.id,
          courseId: found.courseId,
          source: 'activation_code',
        },
      });
      await tx.activationCode.update({
        where: { id: found.id },
        data: { usedCount: { increment: 1 } },
      });
    });

    return NextResponse.json({ ok: true, courseTitle: found.course.title, slug: found.course.slug });
  } catch {
    return NextResponse.json({ error: 'Không thể kích hoạt mã.' }, { status: 500 });
  }
}
