import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
export async function GET() {
  const auth = await requireRole(['student', 'admin']);
  if (auth.error) return auth.error;
  const userId = auth.user.id;
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
      take: 50,
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return Response.json({ items, unread });
}
export async function PATCH(req: Request) {
  const auth = await requireRole(['student', 'admin']);
  if (auth.error) return auth.error;
  const b = await req.json().catch(() => null);
  if (b?.all !== true && typeof b?.id !== 'string') return new Response(null, { status: 400 });
  const result = await prisma.notification.updateMany({
    where: { userId: auth.user.id, id: b.all === true ? undefined : b.id, isRead: false },
    data: { isRead: true },
  });
  return Response.json(result);
}
