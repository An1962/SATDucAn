export interface VocabSetWord {
  word: string;
  meaning: string;
  phonetic?: string;
  example?: string;
}

/**
 * Parses bulk lines pasted by teacher/TA into structured SAT VocabSetWord items.
 * Supports:
 *   "ephemeral | phù du, ngắn ngủi | /ɪˈfem.ər.əl/ | Fame is ephemeral."
 *   "ubiquitous - có mặt khắp nơi"
 *   "pragmatic: thực tế, thực dụng"
 */
export function parseBulkVocabLines(raw: string): VocabSetWord[] {
  const seen = new Set<string>();
  const out: VocabSetWord[] = [];

  for (const rawLine of String(raw || '').split(/\r?\n/)) {
    const line = rawLine.replace(/^\s*(?:\d+[.):\-\s]+|[-•*+]\s*)/, '').trim();
    if (!line) continue;

    let word = '';
    let meaning = '';
    let phonetic = '';
    let example = '';

    if (line.includes('|') || line.includes('\t')) {
      const sep = line.includes('|') ? '|' : '\t';
      const parts = line.split(sep).map((p) => p.trim());
      word = parts[0] || '';
      meaning = parts[1] || '';
      phonetic = parts[2] || '';
      example = parts[3] || '';
    } else {
      const m = /^([^:\-–—]+?)\s*[:\-–—]\s*(.+)$/.exec(line);
      if (m) {
        word = m[1].trim();
        meaning = m[2].trim();
      } else {
        word = line;
      }
    }

    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key);
    out.push({
      word,
      meaning: meaning || '(Chưa nhập nghĩa)',
      ...(phonetic ? { phonetic } : {}),
      ...(example ? { example } : {}),
    });
  }

  return out;
}

export function computeVocabProgress(words: VocabSetWord[], masteredWords: string[]) {
  const validSet = new Set(words.map((w) => w.word.toLowerCase()));
  const masteredCount = [...new Set(masteredWords.map((w) => w.toLowerCase()))].filter((w) =>
    validSet.has(w),
  ).length;
  const total = words.length;
  const percent = total > 0 ? Math.round((masteredCount / total) * 100) : 0;
  return {
    masteredCount,
    total,
    percent,
    completed: total > 0 && masteredCount >= total,
  };
}
