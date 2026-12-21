function plain(s: string) {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}
export function hippoWords(html: string) {
  const matches = html.matchAll(/<div\s+class="wb"\s*>\s*<a\b[^>]*>([^<>]{1,40})<\/a>/gi);
  return [...new Set(Array.from(matches, (m) => plain(m[1])).filter((w) => /^[a-z '-]+$/i.test(w)))].slice(
    0,
    5,
  );
}
export function dictionaryEntry(html: string) {
  const start = html.search(/<h2\b[^>]*\bid="Tiếng_Anh"/i);
  if (start < 0) return { meaning: '', example: '' };
  const english = html.slice(start + 3).split(/<h2\b/i)[0];
  const entry = english.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/i)?.[1] || '';
  const meaning = plain(entry.split(/<(?:dl\b|\/li>)/i)[0]).slice(0, 180);
  const example = plain(entry.match(/<dd\b[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '');
  return { meaning, example: example.length <= 180 ? example : '' };
}
