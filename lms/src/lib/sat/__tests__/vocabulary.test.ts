import { expect, it } from 'vitest';
import { dictionaryEntry, hippoWords } from '../../vocabulary';
it('isolates the English dictionary section, returns plain text and tolerates missing sources', () => {
  const fixture =
    '<h2 id="Khác">Khác</h2><ol><li>Wrong</li></ol><h2 id="Tiếng_Anh">Tiếng Anh</h2><ol id="ex"><li><a>mẫu</a><dl><dd><i>sample</i> — mẫu</dd></dl></li></ol>';
  expect(dictionaryEntry(fixture)).toEqual({ meaning: 'mẫu', example: 'sample — mẫu' });
  expect(dictionaryEntry('')).toEqual({ meaning: '', example: '' });
  expect(hippoWords('<div class="wb" ><a href="test.html">example</a></div>')).toEqual(['example']);
  expect(hippoWords('')).toEqual([]);
});
