import { describe, expect, it } from 'vitest';
import { SatParser } from '../parser';

describe('SatParser', () => {
  it('parses MCQ and SPR questions from Vietnamese/English text', () => {
    const sample = `
Câu 1:
Bài đọc: Scientists measured the albedo of several glaciers.
Câu hỏi: Which choice best states the main idea?
A. Glaciers reflect sunlight.
B. Oceans are warming fast.
C. Clouds trap heat.
D. Ice cores melt slowly.
Đáp án: A
Lời giải: The passage focuses on glacier albedo.

Câu 2:
If $3x + 5 = 20$, what is the value of $x$?
Đáp án: 5; 5.0
Lời giải: $3x = 15 \\Rightarrow x = 5$.
`;
    const res = SatParser.parse(sample);
    expect(res.stats.total).toBe(2);
    expect(res.stats.mcq).toBe(1);
    expect(res.stats.spr).toBe(1);
    expect(res.stats.errors).toBe(0);

    expect(res.questions[0].type).toBe('mcq');
    expect(res.questions[0].correct).toBe('A');
    expect(res.questions[0].stimulus).toContain('albedo');

    expect(res.questions[1].type).toBe('spr');
    expect(res.questions[1].correct).toBe('5; 5.0');
  });

  it('grades MCQ case-insensitively and handles missing keys', () => {
    expect(SatParser.grade({ type: 'mcq', correct: 'B' }, 'b')).toBe('correct');
    expect(SatParser.grade({ type: 'mcq', correct: 'B' }, 'C')).toBe('incorrect');
    expect(SatParser.grade({ type: 'mcq', correct: 'B' }, '')).toBe('unanswered');
    expect(SatParser.grade({ type: 'mcq', correct: '' }, 'A')).toBe('ungraded');
  });

  it('grades SPR fractions, decimals, comma decimals, and TeX \\frac', () => {
    const q = { type: 'spr', correct: '3/4; 0.75' };
    expect(SatParser.grade(q, '0.75')).toBe('correct');
    expect(SatParser.grade(q, '0,75')).toBe('correct');
    expect(SatParser.grade(q, '3/4')).toBe('correct');
    expect(SatParser.grade(q, '$\\frac{3}{4}$')).toBe('correct');
    expect(SatParser.grade(q, '6/8')).toBe('correct');
    expect(SatParser.grade(q, '0.74')).toBe('incorrect');
  });
});
