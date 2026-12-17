import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const exams = await prisma.exam.findMany({
    include: {
      modules: {
        include: {
          _count: { select: { questions: true } },
        },
        orderBy: { moduleIndex: 'asc' },
      },
      _count: { select: { assignments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ exams });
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
  if (body?.action !== 'duplicate') {
    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  }

  const examId = String(body?.examId || '');
  const src = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      modules: { include: { questions: { orderBy: { orderIndex: 'asc' } } }, orderBy: { moduleIndex: 'asc' } },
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
