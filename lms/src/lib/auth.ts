import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export type UserRole = 'admin' | 'ta' | 'student';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  jti?: string;
}

export const SESSION_COOKIE_NAME = 'sat_lms_session';

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'sat-ducan-lms-dev-secret-change-in-production-2026';
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<{ token: string; jti: string }> {
  const jti = user.jti || crypto.randomUUID();
  const token = await new SignJWT({
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    jti,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
  return { token, jti };
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || !payload.email || !payload.role) return null;
    const role = String(payload.role) as UserRole;
    if (!['admin', 'ta', 'student'].includes(role)) return null;
    return {
      id: String(payload.sub),
      email: String(payload.email),
      fullName: String(payload.fullName || ''),
      role,
      jti: payload.jti ? String(payload.jti) : undefined,
    };
  } catch {
    return null;
  }
}

export async function createDeviceSession(params: {
  userId: string;
  tokenId: string;
  deviceInfo: string;
  ipAddress?: string | null;
}): Promise<{ revokedOldestCount: number }> {
  const [limitSetting, enforceSetting] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: 'max_devices' } }),
    prisma.systemSetting.findUnique({ where: { key: 'enforce_device_limit' } }),
  ]);

  const enforce = enforceSetting?.value !== 'false';
  const maxDevices = Math.max(1, Number(limitSetting?.value || 2));
  let revokedOldestCount = 0;

  if (enforce) {
    const activeSessions = await prisma.userSession.findMany({
      where: { userId: params.userId, revokedAt: null },
      orderBy: { lastActiveAt: 'asc' },
    });

    if (activeSessions.length >= maxDevices) {
      const toRevoke = activeSessions.slice(0, activeSessions.length - maxDevices + 1);
      await prisma.userSession.updateMany({
        where: { id: { in: toRevoke.map((s) => s.id) } },
        data: { revokedAt: new Date() },
      });
      revokedOldestCount = toRevoke.length;
    }
  }

  await prisma.userSession.create({
    data: {
      userId: params.userId,
      tokenId: params.tokenId,
      deviceInfo: params.deviceInfo.slice(0, 250),
      ipAddress: params.ipAddress || null,
    },
  });

  return { revokedOldestCount };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const user = await verifySessionToken(token);
  if (!user) return null;

  if (user.jti) {
    const dbSession = await prisma.userSession.findUnique({
      where: { tokenId: user.jti },
      select: { revokedAt: true, user: { select: { isLocked: true, role: true } } },
    });
    if (!dbSession || dbSession.revokedAt || dbSession.user.isLocked || dbSession.user.role !== user.role) {
      return null;
    }
  } else {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { isLocked: true, role: true },
    });
    if (!dbUser || dbUser.isLocked || dbUser.role !== user.role) return null;
  }

  return user;
}

export async function requireAuth(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi do đăng nhập trên thiết bị khác.' },
        { status: 401 },
      ),
    };
  }
  return { user };
}

export async function requireRole(
  allowedRoles: UserRole[],
): Promise<{ user: SessionUser; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  if (!allowedRoles.includes(auth.user.role)) {
    return {
      error: NextResponse.json({ error: 'Bạn không có quyền thực hiện thao tác này.' }, { status: 403 }),
    };
  }
  return { user: auth.user };
}
