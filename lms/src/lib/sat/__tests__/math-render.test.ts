import { describe, expect, it } from 'vitest';
import { renderMathInHtml } from '../math-render';

describe('renderMathInHtml (KaTeX + Currency $ Protection)', () => {
  it('preserves currency amounts without turning prose between two $ into LaTeX', () => {
    const input = '<p>The price increased from $20 to $50 in one week.</p>';
    const out = renderMathInHtml(input);
    expect(out).toContain('from $20 to $50');
    expect(out).not.toContain('katex');
  });

  it('handles mixed currency ($1,200 ... $2,500) AND real LaTeX ($x^2 + y^2 = 25$) in the same paragraph', () => {
    const input =
      '<p>A budget between $1,200 and $2,500 satisfies $x^2 + y^2 = 25$ and $$\\frac{a}{b} = 3$$.</p>';
    const out = renderMathInHtml(input);
    expect(out).toContain('$1,200 and $2,500');
    expect(out).toContain('class="katex"');
    expect(out).toContain('class="katex-display"');
  });

  it('renders \\(...\\) and \\[...\\] while preserving inline <svg>', () => {
    const input =
      '<p>Find \\(3x + 5\\)</p><svg width="10" height="10"><circle cx="5" cy="5" r="4" /></svg>';
    const out = renderMathInHtml(input);
    expect(out).toContain('class="katex"');
    expect(out).toContain('<svg width="10" height="10"><circle cx="5" cy="5" r="4" /></svg>');
  });
});
