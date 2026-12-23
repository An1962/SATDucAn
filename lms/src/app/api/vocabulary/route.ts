import { requireRole } from '@/lib/auth';
import { dictionaryEntry, hippoWords } from '@/lib/vocabulary';

async function lookupText(url: string) {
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

interface FreeDictPhonetic {
  text?: string;
  audio?: string;
}
interface FreeDictMeaning {
  partOfSpeech?: string;
  definitions?: Array<{
    definition?: string;
    example?: string;
    synonyms?: string[];
    antonyms?: string[];
  }>;
  synonyms?: string[];
  antonyms?: string[];
}
interface FreeDictEntry {
  phonetic?: string;
  phonetics?: FreeDictPhonetic[];
  origin?: string;
  meanings?: FreeDictMeaning[];
}

async function lookupFreeDict(word: string) {
  try {
    const r = await fetch(
      'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word),
      {
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(7500),
      },
    );
    if (!r.ok) return null;
    const arr = (await r.json()) as FreeDictEntry[];
    if (!Array.isArray(arr) || !arr[0]) return null;
    const entry = arr[0];

    const phonetics = entry.phonetics || [];
    const phonetic =
      entry.phonetic ||
      phonetics.find((p) => p.text)?.text ||
      '';
    const audioUrl =
      phonetics.find((p) => p.audio && p.audio.includes('-us'))?.audio ||
      phonetics.find((p) => p.audio)?.audio ||
      '';

    const meanings = entry.meanings || [];
    const partOfSpeech = meanings[0]?.partOfSpeech || '';
    const englishDef = meanings[0]?.definitions?.[0]?.definition || '';
    const origin = entry.origin || '';

    const examples: string[] = [];
    const synSet = new Set<string>();
    const antSet = new Set<string>();

    for (const m of meanings) {
      for (const s of m.synonyms || []) synSet.add(s);
      for (const a of m.antonyms || []) antSet.add(a);
      for (const d of m.definitions || []) {
        if (d.example && examples.length < 4) examples.push(d.example);
        for (const s of d.synonyms || []) synSet.add(s);
        for (const a of d.antonyms || []) antSet.add(a);
      }
    }

    return {
      phonetic,
      audioUrl,
      partOfSpeech,
      englishDef,
      origin,
      examples,
      synonyms: Array.from(synSet).slice(0, 12),
      antonyms: Array.from(antSet).slice(0, 10),
    };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const a = await requireRole(['admin', 'ta', 'student']);
  if (a.error) return a.error;
  const word = new URL(req.url).searchParams.get('word')?.trim().toLowerCase() || '';
  if (!/^[a-z][a-z-]{0,39}$/.test(word)) {
    return Response.json({ error: 'Vui lòng nhập một từ tiếng Anh.' }, { status: 400 });
  }

  const [hippoHtml, wikiHtml, freeDict] = await Promise.all([
    lookupText('https://www.wordhippo.com/what-is/another-word-for/' + word + '.html'),
    lookupText('https://vi.wiktionary.org/wiki/' + word),
    lookupFreeDict(word),
  ]);

  const wiki = dictionaryEntry(wikiHtml);
  const mergedSynonyms = Array.from(
    new Set([...hippoWords(hippoHtml), ...(freeDict?.synonyms || [])]),
  ).slice(0, 14);
  const antonyms = freeDict?.antonyms || [];
  const examples = Array.from(
    new Set([...(freeDict?.examples || []), ...(wiki.example ? [wiki.example] : [])]),
  ).slice(0, 4);

  return Response.json({
    word,
    phonetic: freeDict?.phonetic || '',
    audioUrl: freeDict?.audioUrl || '',
    partOfSpeech: freeDict?.partOfSpeech || '',
    meaning: wiki.meaning || freeDict?.englishDef || '',
    englishDef: freeDict?.englishDef || '',
    origin: freeDict?.origin || '',
    synonyms: mergedSynonyms,
    antonyms,
    example: examples[0] || '',
    examples,
  });
}
