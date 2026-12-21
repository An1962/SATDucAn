import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const attempt = await prisma.attempt.findUnique({ where: { id }, select: { studentId: true } });
  if (!attempt || (auth.user.role === 'student' && attempt.studentId !== auth.user.id))
    return new Response(null, { status: 403 });
  const file = await prisma.submissionFile.findUnique({ where: { attemptId: id } });
  return file
    ? new Response(new Uint8Array(file.content), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
          'Cache-Control': 'private,no-store',
        },
      })
    : new Response(null, { status: 404 });
}
