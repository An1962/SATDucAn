import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const courses = await prisma.course.findMany({
    include: {
      sections: {
        include: {
          lessons: { orderBy: { orderIndex: 'asc' } },
        },
        orderBy: { orderIndex: 'asc' },
      },
      instructors: {
        include: { instructor: true },
        orderBy: { orderIndex: 'asc' },
      },
      activationCodes: {
        orderBy: { createdAt: 'desc' },
      },
      _count: { select: { enrollments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ courses });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const action = body?.action || 'create_course';

    if (action === 'create_course') {
      const title = String(body?.title || '').trim();
      const slug =
        String(body?.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-') || `course-${Date.now()}`;
      const description = String(body?.description || '').trim();
      const isFree = Boolean(body?.isFree);
      const priceVnd = Number(body?.priceVnd) || 0;
      if (!title) {
        return NextResponse.json({ error: 'Thiếu tên khóa học.' }, { status: 400 });
      }
      const course = await prisma.course.create({
        data: { title, slug, description, isFree, priceVnd, status: 'published' },
      });
      return NextResponse.json({ course }, { status: 201 });
    }

    if (action === 'create_section') {
      const courseId = String(body?.courseId || '').trim();
      const title = String(body?.title || '').trim();
      const categoryTab = String(body?.categoryTab || 'roadmap_docs');
      if (!courseId || !title) {
        return NextResponse.json({ error: 'Thiếu thông tin chương.' }, { status: 400 });
      }
      const section = await prisma.courseSection.create({
        data: { courseId, title, categoryTab, status: 'active' },
      });
      return NextResponse.json({ section }, { status: 201 });
    }

    if (action === 'create_lesson') {
      const sectionId = String(body?.sectionId || '').trim();
      const title = String(body?.title || '').trim();
      const lessonType = String(body?.lessonType || 'document_pdf');
      const contentUrl = body?.contentUrl ? String(body.contentUrl).trim() : null;
      const examId = body?.examId ? String(body.examId).trim() : null;
      const assignmentId = body?.assignmentId ? String(body.assignmentId).trim() : null;
      if (!sectionId || !title) {
        return NextResponse.json({ error: 'Thiếu thông tin bài học.' }, { status: 400 });
      }
      const lesson = await prisma.lesson.create({
        data: { sectionId, title, lessonType, contentUrl, examId, assignmentId, status: 'active' },
      });
      return NextResponse.json({ lesson }, { status: 201 });
    }

    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (err) {
    console.error('Admin courses POST error:', err);
    return NextResponse.json({ error: 'Không thể tạo dữ liệu khóa học.' }, { status: 500 });
  }
}
