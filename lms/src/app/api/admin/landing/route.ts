import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
export async function POST(req: Request) {
  const a = await requireRole(['admin']);
  if (a.error) return a.error;
  const { items } = await req.json();
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 30 ||
    !items.every(
      (x) =>
        typeof x?.title === 'string' &&
        x.title.trim() &&
        x.title.length < 200 &&
        typeof x.body === 'string' &&
        x.body.trim() &&
        x.body.length < 3000,
    )
  )
    return new Response(null, { status: 400 });
  const key = 'landing',
    value = JSON.stringify(items);
  await prisma.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  return Response.json({ ok: true });
}
