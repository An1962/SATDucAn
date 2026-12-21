'use client';
import { useEffect, useState } from 'react';
const cards = [
  ['abundant', 'dồi dào', 'plentiful, ample', 'Evidence is abundant in the earlier records.'],
  [
    'ambiguous',
    'mơ hồ, có nhiều cách hiểu',
    'unclear, vague',
    'The ambiguous wording led to two interpretations.',
  ],
  ['mitigate', 'giảm nhẹ', 'ease, alleviate', 'Trees help mitigate the effects of extreme heat.'],
  ['corroborate', 'củng cố bằng chứng', 'confirm, support', 'Two witnesses corroborate the account.'],
  ['inherent', 'vốn có', 'intrinsic, innate', 'The method has an inherent limitation.'],
  ['scrutinize', 'xem xét kỹ', 'inspect, examine', 'Readers should scrutinize the sources.'],
  ['plausible', 'có vẻ hợp lý', 'credible, convincing', 'The study offers a plausible explanation.'],
  ['elusive', 'khó nắm bắt', 'evasive, hard to find', 'A definitive answer remains elusive.'],
  ['concede', 'thừa nhận', 'admit, acknowledge', 'The authors concede that the sample was small.'],
  ['novel', 'mới lạ', 'original, innovative', 'The team proposed a novel solution.'],
  ['refute', 'bác bỏ', 'disprove, rebut', 'The measurements refute the earlier theory.'],
  ['sparse', 'thưa thớt', 'scant, limited', 'Rainfall is sparse on the plateau.'],
];
export default function Vocab({ user }: { user: string }) {
  const key = 'sat-vocab/' + user;
  const [known, save] = useState<string[]>([]),
    [index, choose] = useState(0),
    [open, flip] = useState(false),
    [search, set] = useState('');
  useEffect(() => {
    save(JSON.parse(localStorage.getItem(key) || '[]'));
  }, [key]);
  const [word, meaning, synonyms, sample] = cards[index];
  const term = encodeURIComponent(search.trim().toLowerCase() || word);
  const [lookup, setLookup] = useState<{
    word: string;
    synonyms: string[];
    meaning: string;
    example: string;
  }>();
  const [busy, wait] = useState(false),
    [msg, say] = useState('');
  async function searchWord() {
    if (busy) return;
    wait(true);
    say('');
    setLookup(undefined);
    try {
      const res = await fetch('/api/vocabulary?word=' + term);
      const d = await res.json();
      if (!res.ok) {
        say(d.error);
        return;
      }
      setLookup(d);
    } catch {
      say('Không thể tra từ lúc này. Hãy mở nguồn từ điển bên dưới.');
    } finally {
      wait(false);
    }
  }
  function next(pass: boolean) {
    const ids = known.filter((k) => k !== word);
    if (pass) ids.push(word);
    save(ids);
    localStorage.setItem(key, JSON.stringify(ids));
    flip(false);
    choose((index + 1) % cards.length);
    set('');
  }
  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-3xl font-black">Từ vựng SAT</h1>
      <section className="panel space-y-5">
        <div className="bar">
          Đã nhớ {known.length}/{cards.length}
          <progress className="flex-1" max={cards.length} value={known.length} />
        </div>
        <button
          className="w-full rounded-xl p-10 text-center bg-sky-50 space-y-4"
          onClick={() => flip(!open)}
        >
          <strong className="block text-4xl text-blue-950">{word}</strong>
          <i className="block text-lg">{sample}</i>
          <span className="block">
            {open ? meaning + ' · ' + synonyms : 'Chạm để xem nghĩa và từ đồng nghĩa'}
          </span>
        </button>
        <div className="bar justify-center">
          <button className="quiet" onClick={() => next(false)}>
            Ôn thêm
          </button>
          <button className="action" onClick={() => next(true)}>
            Đã nhớ →
          </button>
        </div>
        <div className="bar">
          {cards.map(([w], i) => (
            <button
              key={w}
              className={i === index ? 'action' : 'quiet'}
              onClick={() => {
                choose(i);
                set('');
                flip(false);
              }}
            >
              {known.includes(w) ? '✓ ' : ''}
              {w}
            </button>
          ))}
        </div>
      </section>
      <section className="panel bar">
        <form
          className="bar w-full"
          onSubmit={(e) => {
            e.preventDefault();
            searchWord();
          }}
        >
          <input
            value={search}
            aria-label="Từ tiếng Anh"
            maxLength={40}
            onChange={(e) => set(e.target.value)}
            placeholder={word}
          />
          <button className="action" disabled={busy}>
            {busy ? 'Đang tra…' : 'Tra từ'}
          </button>
        </form>
        {msg && <p role="status">{msg}</p>}
        {lookup && lookup.word === decodeURIComponent(term) && (
          <div className="w-full space-y-2">
            <h2>{lookup.word}</h2>
            <p>{lookup.meaning || 'Chưa tìm thấy nghĩa. Xem thêm Cambridge.'}</p>
            {lookup.example && (
              <p>
                <i>{lookup.example}</i>
              </p>
            )}
            <p className="text-sm">
              <a
                className="underline"
                href={'https://vi.wiktionary.org/wiki/' + term + '#Tiếng_Anh'}
                target="_blank"
                rel="noreferrer"
              >
                Wiktionary tiếng Việt
              </a>{' '}
              ·{' '}
              <a
                className="underline"
                target="_blank"
                rel="noreferrer"
                href="https://creativecommons.org/licenses/by-sa/4.0/"
              >
                CC BY-SA
              </a>
            </p>
            <p>Đồng nghĩa từ WordHippo · {lookup.synonyms.join(', ') || 'Mở nguồn để tra thêm'}</p>
          </div>
        )}
        <a
          target="_blank"
          rel="noreferrer"
          className="quiet"
          href={'https://www.wordhippo.com/what-is/another-word-for/' + term + '.html'}
        >
          Đồng nghĩa · WordHippo ↗
        </a>
        <a
          target="_blank"
          rel="noreferrer"
          className="quiet"
          href={'https://dictionary.cambridge.org/dictionary/english-vietnamese/' + term}
        >
          Nghĩa và ví dụ · Cambridge Anh Việt ↗
        </a>
      </section>
    </div>
  );
}
