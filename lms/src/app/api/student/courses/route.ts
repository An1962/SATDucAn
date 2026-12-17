import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const courses = await prisma.course.findMany({
    where: {
      status: 'published',
      OR: [
        { isFree: true },
        { enrollments: { some: { userId: auth.user.id } } },
      ],
    },
    include: {
      sections: {
        where: { status: 'active' },
        include: {
          lessons: {
            where: { status: 'active' },
            orderBy: { orderIndex: 'asc' },
          },
        },
        orderBy: { orderIndex: 'asc' },
      },
      instructors: {
        include: { instructor: true },
        orderBy: { orderIndex: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({
    courses,
    user: { fullName: auth.user.fullName, email: auth.user.email },
  });
}
