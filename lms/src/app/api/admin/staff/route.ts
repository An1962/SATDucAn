import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { cleanPhone } from '@/lib/roster';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const [staff, allClasses] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ['admin', 'ta'] } },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isLocked: true,
        createdAt: true,
        classMemberships: {
          where: { memberRole: 'ta' },
          include: {
            class: { select: { id: true, name: true, courseLevel: true, status: true } },
          },
        },
        _count: {
          select: {
            sessions: { where: { revokedAt: null } },
          },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.class.findMany({
      where: { status: 'active' },
      select: { id: true, name: true, courseLevel: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return NextResponse.json({
    currentAdminId: auth.user.id,
    staff: staff.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      email: s.email,
      phone: s.phone,
      role: s.role,
      isLocked: s.isLocked,
      createdAt: s.createdAt,
      activeSessions: s._count.sessions,
      assignedClasses: s.classMemberships
        .filter((m) => m.class.status === 'active')
        .map((m) => ({
          id: m.class.id,
          name: m.class.name,
          courseLevel: m.class.courseLevel,
        })),
    })),
    allClasses,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = cleanPhone(body?.phone);
  const role = body?.role === 'admin' ? 'admin' : 'ta';
  const rawPassword = String(body?.password || '').trim();
  const tempPassword = rawPassword || crypto.randomBytes(5).toString('hex');
  const classIds: string[] = Array.isArray(body?.classIds)
    ? Array.from(
        new Set<string>(
          (body.classIds as unknown[]).map((c) => String(c || '').trim()).filter(Boolean),
        ),
      )
    : [];

  if (!fullName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: 'Vui lòng nhập đầy đủ họ tên và email hợp lệ.' }, { status: 400 });
  }
  if (tempPassword.length < 6) {
    return NextResponse.json({ error: 'Mật khẩu tối thiểu 6 ký tự.' }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: 'Email này đã tồn tại trong hệ thống.' }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(tempPassword, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName,
        email,
        phone,
        role,
        passwordHash,
        source: 'admin_created',
      },
      select: { id: true, fullName: true, email: true, phone: true, role: true, isLocked: true },
    });

    if (role === 'ta' && classIds.length > 0) {
      const validClasses = await tx.class.findMany({
        where: { id: { in: classIds }, status: 'active' },
        select: { id: true },
      });
      if (validClasses.length > 0) {
        await tx.classMember.createMany({
          data: validClasses.map((c) => ({
            classId: c.id,
            userId: user.id,
            memberRole: 'ta',
          })),
        });
      }
    }

    return user;
  });

  return NextResponse.json({ staff: created, tempPassword }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const staffId = String(body?.staffId || '').trim();
  const action = String(body?.action || '').trim();

  if (!staffId) {
    return NextResponse.json({ error: 'Thiếu mã tài khoản nhân sự.' }, { status: 400 });
  }

  const target = await prisma.user.findFirst({
    where: { id: staffId, role: { in: ['admin', 'ta'] } },
    select: { id: true, role: true, isLocked: true },
  });
  if (!target) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản nhân sự.' }, { status: 404 });
  }

  if (action === 'assign_classes') {
    const classIds: string[] = Array.isArray(body?.classIds)
      ? Array.from(
          new Set<string>(
            (body.classIds as unknown[]).map((c) => String(c || '').trim()).filter(Boolean),
          ),
        )
      : [];

    await prisma.$transaction(async (tx) => {
      await tx.classMember.deleteMany({
        where: { userId: staffId, memberRole: 'ta' },
      });
      if (classIds.length > 0) {
        const validClasses = await tx.class.findMany({
          where: { id: { in: classIds }, status: 'active' },
          select: { id: true },
        });
        if (validClasses.length > 0) {
          await tx.classMember.createMany({
            data: validClasses.map((c) => ({
              classId: c.id,
              userId: staffId,
              memberRole: 'ta',
            })),
          });
        }
      }
    });

    return NextResponse.json({ ok: true });
  }

  if (action === 'toggle_lock') {
    if (staffId === auth.user.id) {
      return NextResponse.json({ error: 'Không thể tự khóa tài khoản đang đăng nhập.' }, { status: 400 });
    }
    const nextLocked = Boolean(body?.isLocked);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: staffId }, data: { isLocked: nextLocked } });
      if (nextLocked) {
        await tx.userSession.updateMany({
          where: { userId: staffId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });
    return NextResponse.json({ ok: true, isLocked: nextLocked });
  }

  if (action === 'reset_password') {
    const newPassword = String(body?.newPassword || '').trim();
    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Mật khẩu mới tối thiểu 6 ký tự.' }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: staffId }, data: { passwordHash } }),
      prisma.userSession.updateMany({
        where: { userId: staffId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (action === 'change_role') {
    if (staffId === auth.user.id) {
      return NextResponse.json({ error: 'Không thể tự đổi vai trò của chính mình.' }, { status: 400 });
    }
    const nextRole = body?.role === 'admin' ? 'admin' : 'ta';
    await prisma.user.update({ where: { id: staffId }, data: { role: nextRole } });
    return NextResponse.json({ ok: true, role: nextRole });
  }

  return NextResponse.json({ error: 'Thao tác không hợp lệ.' }, { status: 400 });
}
