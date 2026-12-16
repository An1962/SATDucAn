import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export type UserRole = 'admin' | 'ta' | 'student';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export const SESSION_COOKIE_NAME = 'sat_lms_session';

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'sat-ducan-lms-dev-secret-change-in-production-2026';
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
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
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 }),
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
