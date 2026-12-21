import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const instructors = await prisma.instructorProfile.findMany({
    orderBy: { createdAt: 'desc' },
  });
  const staff =
    auth.user.role === 'admin'
      ? await prisma.user.findMany({
          where: {
            id: { in: instructors.flatMap((i) => (i.userId ? [i.userId] : [])) },
            role: { in: ['ta', 'admin'] },
          },
          select: { id: true, email: true, role: true, isLocked: true },
        })
      : [];
  return NextResponse.json({
    instructors: instructors.map((i) => ({ ...i, account: staff.find((u) => u.id === i.userId) })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const fullName = String(body?.fullName || '').trim();
    if (!fullName) {
      return NextResponse.json({ error: 'Thiếu họ tên giảng viên.' }, { status: 400 });
    }

    const instructor = await prisma.instructorProfile.create({
      data: {
        fullName,
        roleBadge: String(body?.roleBadge || 'Giảng viên 1600 SAT').trim(),
        shortBio: String(body?.shortBio || '').trim(),
        bioHtml: String(body?.bioHtml || '').trim(),
        avatarUrl: body?.avatarUrl ? String(body.avatarUrl).trim() : null,
      },
    });
    return NextResponse.json({ instructor }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể tạo hồ sơ giảng viên.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    if (body.action === 'access') {
      const profile = await prisma.instructorProfile.findUniqueOrThrow({ where: { id } });
      const role = body.role === 'admin' ? 'admin' : 'ta';
      if (profile.userId === auth.user.id)
        return NextResponse.json({ error: 'Không thể đổi quyền của chính mình.' }, { status: 400 });
      if (!profile.userId) {
        const email = String(body.email || '')
            .trim()
            .toLowerCase(),
          password = String(body.password || '');
        if (
          !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
          password.length < 10 ||
          (await prisma.user.count({ where: { email } }))
        )
          return NextResponse.json(
            { error: 'Cần email chưa sử dụng và mật khẩu từ 10 ký tự.' },
            { status: 400 },
          );
        const passwordHash = await bcrypt.hash(password, 10);
        await prisma.$transaction(async (tx) => {
          const u = await tx.user.create({ data: { role, email, fullName: profile.fullName, passwordHash } });
          await tx.instructorProfile.update({ where: { id, userId: null }, data: { userId: u.id } });
        });
      } else {
        const userId = profile.userId;
        await prisma.$transaction([
          prisma.user.update({
            where: { id: userId, role: { in: ['admin', 'ta'] } },
            data: { role, isLocked: body.role === 'locked' },
          }),
          prisma.userSession.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]);
      }
      return NextResponse.json({ ok: true });
    }
    const updated = await prisma.instructorProfile.update({
      where: { id },
      data: {
        ...(typeof body?.isArchived === 'boolean' ? { isArchived: body.isArchived } : {}),
        ...(body?.fullName ? { fullName: String(body.fullName) } : {}),
        ...(body?.roleBadge ? { roleBadge: String(body.roleBadge) } : {}),
        ...(body?.shortBio ? { shortBio: String(body.shortBio) } : {}),
      },
    });
    return NextResponse.json({ instructor: updated });
  } catch {
    return NextResponse.json({ error: 'Không thể cập nhật giảng viên.' }, { status: 500 });
  }
}
