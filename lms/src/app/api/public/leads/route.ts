import { parseLead } from '@/lib/workflow';
import { prisma } from '@/lib/db';
const buckets = new Map<string, number>();
let until = 0;
export async function POST(req: Request) {
  const now = Date.now();
  if (now >= until) {
    buckets.clear();
    until = now + 60000;
  }
  const key = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  const count = buckets.get(key) || 0;
  if (count >= 6 || buckets.size > 10000) return Response.json({ error: 'rate' }, { status: 429 });
  buckets.set(key, count + 1);
  if (
    !req.headers.get('content-type')?.includes('application/json') ||
    Number(req.headers.get('content-length')) > 8192
  )
    return new Response(null, { status: 400 });
  const v = parseLead(await req.json().catch(() => null));
  if (!v) return Response.json({ error: 'invalid' }, { status: 400 });
  await prisma.leadInquiry.create({ data: v });
  return Response.json({ ok: true }, { status: 201 });
}
