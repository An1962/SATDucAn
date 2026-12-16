import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { applySpacedReview, type ReviewGrade } from '@/lib/sat/spaced-repetition';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await prisma.errorLog.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Không tìm thấy mục lỗi sai.' }, { status: 404 });
  }
  if (auth.user.role === 'student' && existing.studentId !== auth.user.id) {
    return NextResponse.json({ error: 'Không có quyền.' }, { status: 403 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (typeof body?.userNote === 'string') {
    data.userNote = body.userNote.slice(0, 1800);
  }
  if (typeof body?.starred === 'boolean') {
    data.starred = body.starred;
  }
  if (typeof body?.resolved === 'boolean') {
    data.resolved = body.resolved;
  }

  if (body?.grade && ['again', 'hard', 'good', 'easy'].includes(String(body.grade))) {
    const next = applySpacedReview(
      { stage: existing.stage, times: existing.times, lapses: existing.lapses },
      String(body.grade) as ReviewGrade,
    );
    data.stage = next.stage;
    data.times = next.times;
    data.lapses = next.lapses;
    data.dueAt = next.dueAt;
    data.reviewedAt = next.reviewedAt;
    data.resolved = next.resolved;
  }

  const updated = await prisma.errorLog.update({
    where: { id },
    data,
  });

  return NextResponse.json({ log: updated });
}
