import { requireRole } from '@/lib/auth';
import { dictionaryEntry, hippoWords } from '@/lib/vocabulary';
async function lookup(url: string) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'SATDucAnLMS/1.0 (https://sat-ducan-lms.vercel.app)' },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(7500),
    });
    return r.ok ? await r.text() : '';
  } catch {
    return '';
  }
}
export async function GET(req: Request) {
  const a = await requireRole(['admin', 'ta', 'student']);
  if (a.error) return a.error;
  const word = new URL(req.url).searchParams.get('word')?.trim().toLowerCase() || '';
  if (!/^[a-z][a-z-]{0,39}$/.test(word))
    return Response.json({ error: 'Vui lòng nhập một từ tiếng Anh.' }, { status: 400 });
  const [synonyms, entry] = await Promise.all([
    lookup('https://www.wordhippo.com/what-is/another-word-for/' + word + '.html'),
    lookup('https://vi.wiktionary.org/wiki/' + word),
  ]);
  return Response.json({ word, synonyms: hippoWords(synonyms), ...dictionaryEntry(entry) });
}
