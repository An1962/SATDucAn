import katex from 'katex';

/**
 * Render LaTeX delimiters ($$...$$, \[...\], \(...\), and safe $...$) inside HTML
 * using KaTeX, while protecting currency amounts like "from $20 to $50" or
 * "$1,200 ... $2,500" and preserving inline <svg> / HTML tags.
 */

function renderKatex(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(
      tex
        .replace(
          /&(?:amp;)*(lt|gt|amp|nbsp|#60|#62);/gi,
          (_, key: string) =>
            (({ lt: '<', gt: '>', amp: '&', nbsp: ' ', '#60': '<', '#62': '>' }) as Record<string, string>)[
              key.toLowerCase()
            ],
        )
        .replace(/−/g, '-')
        .trim(),
      {
        displayMode,
        throwOnError: false,
        strict: false,
      },
    );
  } catch {
    return displayMode ? `$$${tex}$$` : `$${tex}$`;
  }
}

function isLikelyCurrencySpan(inner: string, afterClosingChar: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed) return true;
  // Leading or trailing space inside $...$ is not standard inline math
  if (/^\s|\s$/.test(inner)) return true;

  const hasLatexCmd = /\\/.test(trimmed);
  const hasMathOp = /[=^_+\-*/<>|{}]/.test(trimmed);

  // e.g. "$20 to $50" -> inner is "20 to ", followed by "5" (digit)
  if (!hasLatexCmd && !hasMathOp && /^\d/.test(trimmed) && /\d/.test(afterClosingChar)) {
    return true;
  }

  // Prose with multiple words and no LaTeX/math operators, e.g. "$1,200 and $2,500"
  if (!hasLatexCmd && !hasMathOp && /\s+[a-zA-ZÀ-ỹ]{2,}/.test(trimmed)) {
    return true;
  }

  return false;
}

function renderInlineDollarMath(text: string): string {
  let out = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (ch !== '$' || (i > 0 && text[i - 1] === '\\')) {
      out += ch;
      i++;
      continue;
    }

    // Look for closing unescaped $ on the same block
    let j = i + 1;
    let found = -1;
    while (j < text.length) {
      if (text[j] === '\n') break;
      if (text[j] === '$' && text[j - 1] !== '\\') {
        found = j;
        break;
      }
      j++;
    }

    if (found === -1) {
      out += '$';
      i++;
      continue;
    }

    const inner = text.slice(i + 1, found);
    const afterChar = text[found + 1] || '';

    if (isLikelyCurrencySpan(inner, afterChar)) {
      // Keep the opening '$' as literal currency and continue scanning from i + 1
      out += '$';
      i++;
      continue;
    }

    out += renderKatex(inner, false);
    i = found + 1;
  }

  return out;
}

export function renderMathInHtml(html: string): string {
  if (!html) return '';

  // Split around HTML tags & <svg>...</svg> blocks so tags/attributes are never altered
  const segments = html.split(/(<svg\b[\s\S]*?<\/svg>|<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>)/gi);

  return segments
    .map((seg) => {
      if (!seg) return '';
      if (seg.startsWith('<')) return seg;

      // 1. Display math $$...$$ and \[...\]
      let processed = seg.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => renderKatex(tex, true));
      processed = processed.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => renderKatex(tex, true));

      // 2. Inline math \(...\)
      processed = processed.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => renderKatex(tex, false));

      // 3. Inline $...$ with currency $ protection
      processed = renderInlineDollarMath(processed);

      return processed;
    })
    .join('');
}
