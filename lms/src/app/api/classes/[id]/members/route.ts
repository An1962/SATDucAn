import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertClassAccess } from '@/lib/staff-scope';
import { cleanPhone } from '@/lib/roster';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id: classId } = await context.params;
  const denied = await assertClassAccess(auth.user, classId);
  if (denied) return denied;
  try {
    const body = await req.json();
    const email = String(body?.email || '')
      .trim()
      .toLowerCase();
    const fullName = String(body?.fullName || '').trim();
    const memberRole = body?.memberRole === 'ta' ? 'ta' : 'student';
    const parentEmail = body?.parentEmail ? String(body.parentEmail).trim() : null;
    const parentPhone = cleanPhone(body?.parentPhone);

    if (memberRole === 'ta' && auth.user.role !== 'admin')
      return NextResponse.json({ error: 'Chỉ quản trị viên được gán trợ giảng.' }, { status: 403 });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return NextResponse.json({ error: 'Vui lòng nhập email học viên/trợ giảng.' }, { status: 400 });
    }

    let targetUser = await prisma.user.findUnique({ where: { email } });
    if (targetUser && targetUser.role !== memberRole)
      return NextResponse.json({ error: 'Sai vai trò tài khoản.' }, { status: 400 });
    if (!targetUser) {
      if (memberRole === 'ta')
        return NextResponse.json({ error: 'Vui lòng tạo tài khoản ở mục Giảng viên.' }, { status: 400 });
      if (!fullName) {
        return NextResponse.json(
          { error: 'Tài khoản chưa tồn tại. Vui lòng nhập thêm họ tên để tạo mới.' },
          { status: 400 },
        );
      }
      if (String(body.password || '').length < 8)
        return NextResponse.json({ error: 'Tạo mới cần mật khẩu từ 8 ký tự.' }, { status: 400 });
      const passwordHash = await bcrypt.hash(String(body.password), 10);
      targetUser = await prisma.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          role: memberRole,
          parentEmail,
          parentPhone,
        },
      });
    }

    const membership = await prisma.classMember.upsert({
      where: {
        classId_userId: { classId, userId: targetUser.id },
      },
      update: { memberRole },
      create: {
        classId,
        userId: targetUser.id,
        memberRole,
      },
      include: {
        user: {
          select: { id: true, email: true, fullName: true, role: true, parentEmail: true, parentPhone: true },
        },
      },
    });

    return NextResponse.json({ member: membership }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể thêm thành viên vào lớp.' }, { status: 500 });
  }
}
