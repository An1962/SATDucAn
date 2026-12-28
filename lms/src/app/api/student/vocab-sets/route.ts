import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { computeVocabProgress, type VocabSetWord } from '@/lib/sat/vocab-sets';

function safeParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;

  const userId = auth.user.id;
  const memberships = await prisma.classMember.findMany({
    where: { userId, memberRole: 'student' },
    select: { classId: true, class: { select: { name: true } } },
  });
  const classIds = memberships.map((m) => m.classId);
  const classNameMap = new Map(memberships.map((m) => [m.classId, m.class.name]));

  const [sets, progressRows] = await Promise.all([
    prisma.vocabSet.findMany({
      where: {
        OR: [{ classId: null }, ...(classIds.length ? [{ classId: { in: classIds } }] : [])],
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.vocabSetProgress.findMany({ where: { userId } }),
  ]);

  const progressMap = new Map(progressRows.map((p) => [p.setId, p]));

  const items = sets.map((s) => {
    const words = safeParse<VocabSetWord[]>(s.wordsJson, []);
    const prog = progressMap.get(s.id);
    const masteredWords = prog ? safeParse<string[]>(prog.masteredWordsJson, []) : [];
    const stats = computeVocabProgress(words, masteredWords);
    return {
      id: s.id,
      title: s.title,
      description: s.description,
      className: s.classId ? classNameMap.get(s.classId) || 'Lớp học' : 'Chung toàn trung tâm',
      words,
      masteredWords,
      quizBestScore: prog?.quizBestScore ?? 0,
      completedAt: prog?.completedAt ?? null,
      ...stats,
      createdAt: s.createdAt,
    };
  });

  return NextResponse.json({ sets: items });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  const setId = String(body?.setId || '').trim();
  if (!setId) {
    return NextResponse.json({ error: 'Thiếu mã bộ từ vựng.' }, { status: 400 });
  }

  const vocabSet = await prisma.vocabSet.findUnique({ where: { id: setId } });
  if (!vocabSet) {
    return NextResponse.json({ error: 'Không tìm thấy bộ từ vựng.' }, { status: 404 });
  }

  const words = safeParse<VocabSetWord[]>(vocabSet.wordsJson, []);
  const existing = await prisma.vocabSetProgress.findUnique({
    where: { setId_userId: { setId, userId: auth.user.id } },
  });

  const masteredWords: string[] = Array.isArray(body?.masteredWords)
    ? body.masteredWords.map((w: unknown) => String(w || '').trim()).filter(Boolean)
    : existing
      ? safeParse<string[]>(existing.masteredWordsJson, [])
      : [];

  const quizScore = Number.isFinite(Number(body?.quizScore)) ? Math.max(0, Math.min(100, Math.round(Number(body.quizScore)))) : 0;
  const quizBestScore = Math.max(existing?.quizBestScore ?? 0, quizScore);
  const stats = computeVocabProgress(words, masteredWords);

  const saved = await prisma.vocabSetProgress.upsert({
    where: { setId_userId: { setId, userId: auth.user.id } },
    create: {
      setId,
      userId: auth.user.id,
      masteredWordsJson: JSON.stringify(masteredWords),
      quizBestScore,
      completedAt: stats.completed ? new Date() : null,
    },
    update: {
      masteredWordsJson: JSON.stringify(masteredWords),
      quizBestScore,
      completedAt: stats.completed ? existing?.completedAt ?? new Date() : null,
    },
  });

  return NextResponse.json({
    ok: true,
    progress: {
      masteredWords,
      quizBestScore: saved.quizBestScore,
      completedAt: saved.completedAt,
      ...stats,
    },
  });
}
