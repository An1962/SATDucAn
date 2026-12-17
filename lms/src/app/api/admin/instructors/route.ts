import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const instructors = await prisma.instructorProfile.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ instructors });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const fullName = String(body?.fullName || '').trim();
    if (!fullName) {
      return NextResponse.json({ error: 'Thiếu họ tên giảng viên.' }, { status: 400 });
    }

    const instructor = await prisma.instructorProfile.create({
      data: {
        fullName,
        roleBadge: String(body?.roleBadge || 'Giảng viên 1600 SAT').trim(),
        shortBio: String(body?.shortBio || '').trim(),
        bioHtml: String(body?.bioHtml || '').trim(),
        avatarUrl: body?.avatarUrl ? String(body.avatarUrl).trim() : null,
      },
    });
    return NextResponse.json({ instructor }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể tạo hồ sơ giảng viên.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    const updated = await prisma.instructorProfile.update({
      where: { id },
      data: {
        ...(typeof body?.isArchived === 'boolean' ? { isArchived: body.isArchived } : {}),
        ...(body?.fullName ? { fullName: String(body.fullName) } : {}),
        ...(body?.roleBadge ? { roleBadge: String(body.roleBadge) } : {}),
        ...(body?.shortBio ? { shortBio: String(body.shortBio) } : {}),
      },
    });
    return NextResponse.json({ instructor: updated });
  } catch {
    return NextResponse.json({ error: 'Không thể cập nhật giảng viên.' }, { status: 500 });
  }
}
