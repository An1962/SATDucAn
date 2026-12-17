import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const [exams, lessons] = await Promise.all([
    prisma.exam.findMany({
      include: {
        modules: {
          include: {
            _count: { select: { questions: { where: { isArchived: false } } } },
          },
          orderBy: { moduleIndex: 'asc' },
        },
        _count: { select: { assignments: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.lesson.findMany({
      where: { examId: { not: null } },
      select: {
        examId: true,
        section: {
          select: {
            course: { select: { id: true, title: true } },
          },
        },
      },
    }),
  ]);

  const courseMap = new Map<string, Array<{ id: string; title: string }>>();
  for (const l of lessons) {
    if (!l.examId) continue;
    const list = courseMap.get(l.examId) || [];
    if (!list.some((c) => c.id === l.section.course.id)) {
      list.push(l.section.course);
    }
    courseMap.set(l.examId, list);
  }

  return NextResponse.json({
    exams: exams.map((ex) => ({
      ...ex,
      linkedCourses: courseMap.get(ex.id) || [],
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const body = await req.json();
  const id = String(body?.id || '');
  if (!id) return NextResponse.json({ error: 'Thiếu exam id.' }, { status: 400 });

  const updated = await prisma.exam.update({
    where: { id },
    data: {
      ...(typeof body?.enableDesmos === 'boolean' ? { enableDesmos: body.enableDesmos } : {}),
      ...(typeof body?.trackTabSwitch === 'boolean' ? { trackTabSwitch: body.trackTabSwitch } : {}),
    },
  });
  return NextResponse.json({ exam: updated });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const body = await req.json();
  if (body?.action === 'create_empty') {
    const title = String(body?.title || '').trim() || 'Đề thi mới';
    const section: 'rw' | 'math' | 'full' =
      body?.section === 'rw' ? 'rw' : body?.section === 'full' ? 'full' : 'math';
    const examType =
      body?.examType === 'topical' || body?.examType === 'full_sat' ? body.examType : 'homework';
    const timeLimitMin = Math.min(180, Math.max(1, Number(body?.timeLimitMin) || 35));
    const enableDesmos = body?.enableDesmos !== false;
    const trackTabSwitch = body?.trackTabSwitch === true;

    const created = await prisma.exam.create({
      data: {
        title,
        examType,
        section,
        enableDesmos,
        trackTabSwitch,
        configJson: JSON.stringify({ title, section, timeLimit: timeLimitMin }),
        createdBy: auth.user.id,
        modules: {
          create: [
            {
              section: section === 'rw' ? 'rw' : 'math',
              moduleIndex: 1,
              difficultyTier: 'base',
              timeLimitMin,
            },
          ],
        },
      },
      include: {
        modules: { include: { _count: { select: { questions: true } } } },
      },
    });
    return NextResponse.json({ exam: created }, { status: 201 });
  }

  if (body?.action !== 'duplicate') {
    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  }

  const examId = String(body?.examId || '');
  const src = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      modules: {
        include: {
          questions: { where: { isArchived: false }, orderBy: { orderIndex: 'asc' } },
        },
        orderBy: { moduleIndex: 'asc' },
      },
    },
  });
  if (!src) return NextResponse.json({ error: 'Không tìm thấy đề thi.' }, { status: 404 });

  const copy = await prisma.exam.create({
    data: {
      title: `${src.title} (Bản sao)`,
      examType: src.examType,
      section: src.section,
      configJson: src.configJson,
      enableDesmos: src.enableDesmos,
      trackTabSwitch: src.trackTabSwitch,
      isPublished: src.isPublished,
      createdBy: auth.user.id,
      modules: {
        create: src.modules.map((m) => ({
          section: m.section,
          moduleIndex: m.moduleIndex,
          difficultyTier: m.difficultyTier,
          timeLimitMin: m.timeLimitMin,
          routingThreshold: m.routingThreshold,
          questions: {
            create: m.questions.map((q) => ({
              orderIndex: q.orderIndex,
              externalId: q.externalId,
              type: q.type,
              skill: q.skill,
              difficulty: q.difficulty,
              stimulusHtml: q.stimulusHtml,
              stemHtml: q.stemHtml,
              optionsJson: q.optionsJson,
              correctAnswer: q.correctAnswer,
              explPassageHtml: q.explPassageHtml,
              explAnswerHtml: q.explAnswerHtml,
            })),
          },
        })),
      },
    },
  });

  return NextResponse.json({ exam: copy }, { status: 201 });
}
