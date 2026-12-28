import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
export async function GET(req: Request) {
  const a = await requireRole(['admin', 'ta']);
  if (a.error) return a.error;
  const id = new URL(req.url).searchParams.get('id') || '';
  const attempt = await prisma.attempt.findFirst({
    where: { id, taskType: 'manual_task' },
    select: { stateJson: true },
  });
  if (!attempt) return new Response(null, { status: 404 });
  const file = await prisma.submissionFile.findUnique({ where: { attemptId: id }, select: { name: true } });
  let note = '';
  try {
    note = String(JSON.parse(attempt.stateJson || '{}').note || '');
  } catch {}
  return Response.json({ note, fileName: file?.name });
}
