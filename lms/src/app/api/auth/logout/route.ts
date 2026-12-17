import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST() {
  const user = await getSessionUser();
  if (user?.jti) {
    await prisma.userSession
      .updateMany({
        where: { tokenId: user.jti },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
