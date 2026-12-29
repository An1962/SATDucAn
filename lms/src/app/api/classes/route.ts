import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth, requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { user } = auth;
  const whereClause =
    user.role === 'admin'
      ? {}
      : user.role === 'ta'
        ? {
            members: {
              some: { userId: user.id, memberRole: 'ta' },
            },
          }
        : {
            members: {
              some: { userId: user.id },
            },
          };

  const classes = await prisma.class.findMany({
    where: { ...whereClause, status: 'active' },
    include: {
      members:
        user.role === 'student'
          ? false
          : {
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    fullName: true,
                    role: true,
                    parentPhone: true,
                    parentEmail: true,
                  },
                },
              },
            },
      _count: {
        select: { assignments: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ classes });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const courseLevel = String(body?.courseLevel || 'Foundation').trim();
    const scheduleText = String(body?.scheduleText || '').trim();

    if (!name) {
      return NextResponse.json({ error: 'Tên lớp học không được để trống.' }, { status: 400 });
    }

    const created = await prisma.class.create({
      data: {
        name,
        courseLevel,
        scheduleText: scheduleText || null,
        members:
          auth.user.role === 'ta'
            ? {
                create: {
                  userId: auth.user.id,
                  memberRole: 'ta',
                },
              }
            : undefined,
      },
    });

    return NextResponse.json({ class: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Không thể tạo lớp học.' }, { status: 500 });
  }
}
