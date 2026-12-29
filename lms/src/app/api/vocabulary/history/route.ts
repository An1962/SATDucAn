import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
const bad = () => new Response(null, { status: 400 });
function normalize(v: unknown) {
  return typeof v === 'string' ? v.trim().toLowerCase() : '';
}
export async function GET() {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const rows = await prisma.vocabEntry.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: 'desc' },
  });
  return Response.json(rows.map((r) => ({ ...JSON.parse(r.dataJson), mastered: r.mastered })));
}
export async function POST(req: Request) {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const userId = auth.user.id,
    b = await req.json().catch(() => null);
  const list = Array.isArray(b?.entries) ? b.entries : [b];
  if (!list.length || list.length > 60) return bad();
  const jobs = [];
  for (const v of list) {
    const word = normalize(v?.word);
    if (!word || word.length > 128 || typeof v.vietnamese !== 'string') return bad();
    const dataJson = JSON.stringify({
      word: v.word.trim(),
      phonetic: v.phonetic || '',
      audioUrl: v.audioUrl,
      type: v.type || '',
      meaning_en: v.meaning_en || '',
      connotation: v.connotation || 'neutral',
      connotationNote: v.connotationNote || '',
      vietnamese: v.vietnamese,
      origin: v.origin || '',
      blurb: v.blurb || '',
      confusables: Array.isArray(v.confusables) ? v.confusables : [],
      synonyms: v.synonyms || [],
      antonyms: v.antonyms || [],
      examples: v.examples || [],
      quizzes: v.quizzes || [],
      quizVersion: v.quizVersion || 4,
      suggestions: v.suggestions || [],
      sourceMode: v.sourceMode || 'free',
    });
    if (
      dataJson.length > 50000 ||
      [v.synonyms, v.antonyms, v.examples, v.quizzes, v.suggestions].some(
        (field) => field != null && !Array.isArray(field),
      )
    )
      return bad();
    const mastered = typeof v.mastered === 'boolean' ? v.mastered : undefined;
    jobs.push(
      prisma.vocabEntry.upsert({
        where: { userId_word: { userId, word } },
        create: { userId, word, dataJson, mastered },
        update: b.migrate === true ? {} : { dataJson, mastered, createdAt: new Date() },
      }),
    );
  }
  await prisma.$transaction(jobs);
  return Response.json({ ok: true });
}
export async function DELETE(req: Request) {
  const auth = await requireRole(['student']);
  if (auth.error) return auth.error;
  const word = normalize(new URL(req.url).searchParams.get('word'));
  if (!word) return bad();
  await prisma.vocabEntry.deleteMany({ where: { userId: auth.user.id, word } });
  return Response.json({ ok: true });
}
