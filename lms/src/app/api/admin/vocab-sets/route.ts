import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { parseBulkVocabLines, type VocabSetWord } from '@/lib/sat/vocab-sets';

function safeParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const [sets, progressRows, classes] = await Promise.all([
    prisma.vocabSet.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.vocabSetProgress.findMany(),
    prisma.class.findMany({
      where: { status: 'active' },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const formatted = sets.map((s) => {
    const words = safeParse<VocabSetWord[]>(s.wordsJson, []);
    const prog = progressRows.filter((p) => p.setId === s.id);
    const completedStudents = prog.filter((p) => Boolean(p.completedAt)).length;
    return {
      id: s.id,
      title: s.title,
      description: s.description,
      classId: s.classId,
      className: s.classId ? classMap.get(s.classId) || 'Lớp đã lưu trữ' : 'Tất cả học sinh',
      words,
      wordCount: words.length,
      activeLearners: prog.length,
      completedStudents,
      createdAt: s.createdAt,
    };
  });

  return NextResponse.json({ sets: formatted, classes });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const title = String(body?.title || '').trim();
  const description = String(body?.description || '').trim();
  const classId = body?.classId ? String(body.classId).trim() : null;
  const words: VocabSetWord[] = Array.isArray(body?.words)
    ? body.words
        .map((w: Record<string, unknown>) => ({
          word: String(w?.word || '').trim(),
          meaning: String(w?.meaning || '').trim() || '(Chưa nhập nghĩa)',
          phonetic: String(w?.phonetic || '').trim() || undefined,
          example: String(w?.example || '').trim() || undefined,
        }))
        .filter((w: VocabSetWord) => w.word.length > 0)
    : parseBulkVocabLines(String(body?.bulkText || ''));

  if (!title) {
    return NextResponse.json({ error: 'Vui lòng nhập tên bộ từ vựng.' }, { status: 400 });
  }
  if (words.length === 0) {
    return NextResponse.json({ error: 'Cần ít nhất 1 từ vựng hợp lệ.' }, { status: 400 });
  }

  const created = await prisma.vocabSet.create({
    data: {
      title,
      description,
      classId,
      wordsJson: JSON.stringify(words),
      createdBy: auth.user.id,
    },
  });

  return NextResponse.json({ set: { ...created, words } }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Thiếu mã bộ từ vựng.' }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.vocabSetProgress.deleteMany({ where: { setId: id } }),
    prisma.vocabSet.delete({ where: { id } }),
  ]);

  return NextResponse.json({ ok: true });
}
