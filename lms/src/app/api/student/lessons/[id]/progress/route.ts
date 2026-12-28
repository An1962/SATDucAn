import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { courseAccess } from '@/lib/access';
import { progressKey } from '@/lib/progress';
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const { id } = await ctx.params,
    userId = auth.user.id,
    now = new Date();
  const lesson = await prisma.lesson.findFirst({
    where: {
      id,
      status: 'active',
      lessonType: { in: ['video_embed', 'document_pdf'] },
      section: { status: 'active', course: await courseAccess(userId) },
    },
  });
  if (
    !lesson ||
    !lesson.contentUrl ||
    (lesson.openAt && lesson.openAt > now) ||
    (lesson.closeAt && lesson.closeAt <= now)
  )
    return new Response(null, { status: 403 });
  return Response.json(await prisma.lessonProgress.upsert(progressKey(userId, id)));
}
