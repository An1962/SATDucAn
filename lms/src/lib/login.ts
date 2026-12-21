import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import {
  createDeviceSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
  UserRole,
} from '@/lib/auth';

export async function login(req: NextRequest, portal: 'student' | 'staff') {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Vui lòng nhập email và mật khẩu.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    // The route selects the portal. Never accept a role supplied by the browser.
    const allowed = portal === 'student'
      ? user?.role === 'student'
      : user?.role === 'admin' || user?.role === 'ta';
    if (!user || !allowed || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json({ error: 'Email hoặc mật khẩu không đúng.' }, { status: 401 });
    }
    if (user.isLocked) {
      return NextResponse.json(
        { error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.' },
        { status: 403 },
      );
    }

    const sessionUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
    };

    const { token, jti } = await signSessionToken(sessionUser);
    const deviceInfo = req.headers.get('user-agent') || 'Unknown Device';
    const ipAddress = req.headers.get('x-forwarded-for') || null;
    const { revokedOldestCount } = await createDeviceSession({
      userId: user.id,
      tokenId: jti,
      deviceInfo,
      ipAddress,
    });

    const res = NextResponse.json({
      user: sessionUser,
      revokedOldestCount,
      notice:
        revokedOldestCount > 0
          ? `Tài khoản đã vượt quá giới hạn thiết bị đồng thời; đã tự động đăng xuất ${revokedOldestCount} phiên cũ nhất.`
          : null,
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.VERCEL === '1',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Lỗi đăng nhập.' }, { status: 500 });
  }
}
