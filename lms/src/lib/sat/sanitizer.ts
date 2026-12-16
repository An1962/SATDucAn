/**
 * Server/Client HTML sanitizer ported from SATDucAn `sat-utilities`,
 * extended to preserve inline <svg> diagrams/charts in Digital SAT v5 questions.
 */

const DISCARD_BLOCKS = /<(script|style|iframe|object|embed|form|input|button|textarea|select)\b[^>]*>[\s\S]*?<\/\1>/gi;
const DISCARD_SELF = /<(script|iframe|object|embed|input|meta|link|base)\b[^>]*\/?>/gi;
const EVENT_HANDLERS = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const JS_URI = /(href|src|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript):[^"']*\2/gi;

export function escapeHTML(value: unknown): string {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHTML(html: unknown): string {
  const raw = String(html == null ? '' : html);
  if (!raw.trim()) return '';
  return raw
    .replace(DISCARD_BLOCKS, '')
    .replace(DISCARD_SELF, '')
    .replace(EVENT_HANDLERS, '')
    .replace(JS_URI, '$1="#"');
}

export function textToHTML(text: unknown): string {
  const raw = String(text == null ? '' : text).trim();
  if (!raw) return '';
  return escapeHTML(raw).replace(/\r\n?|\n/g, '<br>');
}
