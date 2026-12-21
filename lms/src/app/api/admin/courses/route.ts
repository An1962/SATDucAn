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

    if (action === 'duplicate_course') {
      const courseId = String(body?.courseId || '').trim();
      const source = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          sections: {
            include: { lessons: { orderBy: { orderIndex: 'asc' } } },
            orderBy: { orderIndex: 'asc' },
          },
          instructors: true,
        },
      });
      if (!source) {
        return NextResponse.json({ error: 'Không tìm thấy khóa học nguồn.' }, { status: 404 });
      }
      const copy = await prisma.course.create({
        data: {
          title: `${source.title} (Bản sao)`,
          slug: `${source.slug}-copy-${Date.now().toString(36)}`,
          description: source.description,
          categoriesJson: source.categoriesJson,
          isFree: source.isFree,
          priceVnd: source.priceVnd,
          showInstructors: source.showInstructors,
          status: 'draft',
          instructors: {
            create: source.instructors.map((i) => ({
              instructorId: i.instructorId,
              orderIndex: i.orderIndex,
            })),
          },
          sections: {
            create: source.sections.map((s) => ({
              title: s.title,
              categoryTab: s.categoryTab,
              status: s.status,
              orderIndex: s.orderIndex,
              lessons: {
                create: s.lessons.map((l) => ({
                  title: l.title,
                  lessonType: l.lessonType,
                  contentUrl: l.contentUrl,
                  examId: l.examId,
                  assignmentId: l.assignmentId,
                  openAt: l.openAt,
                  closeAt: l.closeAt,
                  resultReleaseAt: l.resultReleaseAt,
                  enableDesmos: l.enableDesmos,
                  trackTabSwitch: l.trackTabSwitch,
                  maxAttempts: l.maxAttempts,
                  answerPolicy: l.answerPolicy,
                  orderIndex: l.orderIndex,
                  status: l.status,
                })),
              },
            })),
          },
        },
      });
      return NextResponse.json({ course: copy }, { status: 201 });
    }

    if (action === 'create_section') {
      const courseId = String(body?.courseId || '').trim();
      const title = String(body?.title || '').trim();
      const categoryTab = String(body?.categoryTab || 'roadmap_docs');
      if (!courseId || !title) {
        return NextResponse.json({ error: 'Thiếu thông tin chương.' }, { status: 400 });
      }
      const count = await prisma.courseSection.count({ where: { courseId } });
      const section = await prisma.courseSection.create({
        data: { courseId, title, categoryTab, status: 'active', orderIndex: count },
      });
      return NextResponse.json({ section }, { status: 201 });
    }

    if (action === 'create_lesson') {
      const sectionId = String(body?.sectionId || '').trim();
      const title = String(body?.title || '').trim();
      const lessonType = String(body?.lessonType || 'document_pdf');
      if (!sectionId || !title) {
        return NextResponse.json({ error: 'Thiếu thông tin bài học.' }, { status: 400 });
      }
      const count = await prisma.lesson.count({ where: { sectionId } });
      const lesson = await prisma.lesson.create({
        data: {
          sectionId,
          title,
          lessonType,
          contentUrl: body?.contentUrl ? String(body.contentUrl).trim() : null,
          examId: body?.examId ? String(body.examId).trim() : null,
          assignmentId: body?.assignmentId ? String(body.assignmentId).trim() : null,
          orderIndex: count,
          status: 'active',
        },
      });
      return NextResponse.json({ lesson }, { status: 201 });
    }

    if (action === 'duplicate_lesson') {
      const lessonId = String(body?.lessonId || '').trim();
      const src = await prisma.lesson.findUnique({ where: { id: lessonId } });
      if (!src) return NextResponse.json({ error: 'Không tìm thấy bài học.' }, { status: 404 });
      const copy = await prisma.lesson.create({
        data: {
          sectionId: src.sectionId,
          title: `${src.title} (Bản sao)`,
          lessonType: src.lessonType,
          contentUrl: src.contentUrl,
          examId: src.examId,
          assignmentId: src.assignmentId,
          openAt: src.openAt,
          closeAt: src.closeAt,
          resultReleaseAt: src.resultReleaseAt,
          enableDesmos: src.enableDesmos,
          trackTabSwitch: src.trackTabSwitch,
          maxAttempts: src.maxAttempts,
          answerPolicy: src.answerPolicy,
          orderIndex: src.orderIndex + 1,
          status: 'hidden',
        },
      });
      return NextResponse.json({ lesson: copy }, { status: 201 });
    }

    if (action === 'update_lesson') {
      const lessonId = String(body?.lessonId || '').trim();
      const existing = await prisma.lesson.findUnique({ where: { id: lessonId } });
      if (!existing) return NextResponse.json({ error: 'Không tìm thấy bài học.' }, { status: 404 });

      const title = String(body?.title || existing.title).trim();
      const lessonType = String(body?.lessonType || existing.lessonType);
      const examId = body?.examId ? String(body.examId).trim() : null;

      const enableDesmos =
        typeof body?.enableDesmos === 'boolean' ? body.enableDesmos : existing.enableDesmos;
      const trackTabSwitch =
        typeof body?.trackTabSwitch === 'boolean' ? body.trackTabSwitch : existing.trackTabSwitch;
      const maxAttempts = Math.max(1, Number(body?.maxAttempts) || existing.maxAttempts);
      const answerPolicy = String(body?.answerPolicy || existing.answerPolicy);
      const openAt = body?.openAt ? new Date(body.openAt) : null;
      const closeAt = body?.closeAt ? new Date(body.closeAt) : null;
      const resultReleaseAt = body?.resultReleaseAt ? new Date(body.resultReleaseAt) : null;

      const updated = await prisma.$transaction(
        async (tx) => {
          const current = await tx.lesson.findUniqueOrThrow({ where: { id: lessonId } });
          let assignmentId = current.assignmentId;
          // Ensure an Assignment exists if linking an exam or manual_submission
          if ((lessonType === 'webtest_exam' && examId) || lessonType === 'manual_submission') {
            const previous = assignmentId
              ? await tx.assignment.findUnique({
                  where: { id: assignmentId },
                  include: { _count: { select: { attempts: true } } },
                })
              : null;
            const taskType = lessonType === 'manual_submission' ? 'manual_task' : 'webtest';
            const shared =
              assignmentId &&
              (await tx.lesson.findFirst({
                where: { assignmentId, id: { not: lessonId } },
                select: { id: true },
              }));
            if (
              !assignmentId ||
              !previous ||
              shared ||
              previous.taskType !== taskType ||
              (previous.examId !== examId && previous._count.attempts > 0)
            ) {
              const defaultClass = await tx.class.upsert({
                where: { id: 'course-library' },
                update: {},
                create: { id: 'course-library', name: 'Thư viện tự luyện', status: 'internal' },
              });
              const createdAssign = await tx.assignment.create({
                data: {
                  classId: defaultClass.id,
                  examId: lessonType === 'webtest_exam' ? examId : null,
                  title,
                  taskType,
                  openAt: openAt || new Date(),
                  closeAt,
                  dueAt: closeAt,
                  resultReleaseAt,
                  enableDesmos,
                  trackTabSwitch,
                  maxAttempts,
                  answerPolicy,
                  createdBy: auth.user.id,
                },
              });
              assignmentId = createdAssign.id;
            } else {
              await tx.assignment.update({
                where: { id: assignmentId },
                data: {
                  title,
                  examId: lessonType === 'webtest_exam' ? examId : null,
                  openAt: openAt || new Date(),
                  closeAt,
                  dueAt: closeAt,
                  resultReleaseAt,
                  enableDesmos,
                  trackTabSwitch,
                  maxAttempts,
                  answerPolicy,
                },
              });
            }
          } else {
            assignmentId = null;
          }

          return tx.lesson.update({
            where: { id: lessonId },
            data: {
              title,
              lessonType,
              contentUrl:
                body?.contentUrl != null ? String(body.contentUrl).trim() || null : existing.contentUrl,
              examId,
              assignmentId,
              status: String(body?.status || existing.status),
              openAt,
              closeAt,
              resultReleaseAt,
              enableDesmos,
              trackTabSwitch,
              maxAttempts,
              answerPolicy,
            },
          });
        },
        { isolationLevel: 'Serializable', timeout: 20000 },
      );
      return NextResponse.json({ lesson: updated });
    }

    if (action === 'reorder_section' || action === 'reorder_lesson') {
      const id = String(body?.id || '');
      const dir = body?.direction === 'up' ? -1 : 1;
      if (action === 'reorder_section') {
        const cur = await prisma.courseSection.findUnique({ where: { id } });
        if (cur) {
          await prisma.courseSection.update({
            where: { id },
            data: { orderIndex: Math.max(0, cur.orderIndex + dir) },
          });
        }
      } else {
        const cur = await prisma.lesson.findUnique({ where: { id } });
        if (cur) {
          await prisma.lesson.update({
            where: { id },
            data: { orderIndex: Math.max(0, cur.orderIndex + dir) },
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (err) {
    console.error('Admin courses POST error:', err);
    return NextResponse.json({ error: 'Không thể xử lý thao tác khóa học.' }, { status: 500 });
  }
}
