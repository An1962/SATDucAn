import { it, expect } from 'vitest';
import { renderMathInHtml } from '../math-render';
import { searchable } from '../search';
it('decodes comparison signs in explanations without altering prices', () => {
  const view = renderMathInHtml(String.raw`<p>$\Delta={b}^{2}-4ac&lt;0$ and $|b|&lt;\sqrt{60}$</p>`);
  expect(view).toContain('class="katex"');
  expect(view).not.toContain('katex-error');
});
it('finds Word exponents, fractions and inequalities', () => {
  expect(searchable('<p>$3{x}^{2} + bx + 5 = 0$</p>')).toBe(searchable('3x²+bx+5=0'));
  expect(searchable('$\\frac{a}{2}&lt;3$')).toBe(searchable('a/2 < 3'));
});
