import { describe, expect, it } from 'vitest';
import { computeScaledScore, routeModule2 } from '../adaptive-scorer';
import { applySpacedReview } from '../spaced-repetition';

describe('Adaptive Scorer', () => {
  it('routes Module 2 to hard or easy based on threshold', () => {
    expect(routeModule2(15, 27)).toBe('hard'); // ceil(27*0.55) = 15
    expect(routeModule2(14, 27)).toBe('easy');
    expect(routeModule2(10, 22, 10)).toBe('hard');
    expect(routeModule2(9, 22, 10)).toBe('easy');
  });

  it('computes 200-800 scaled scores rounded to 10', () => {
    expect(computeScaledScore('math', 'hard', 44, 44)).toBe(800);
    expect(computeScaledScore('math', 'easy', 0, 44)).toBe(200);
    const easyMax = computeScaledScore('rw', 'easy', 54, 54);
    expect(easyMax).toBeLessThanOrEqual(650);
    expect(easyMax % 10).toBe(0);
  });

  it('uses custom scoring table lookup when provided', () => {
    const custom = new Map<number, number>([[30, 640]]);
    expect(computeScaledScore('rw', 'hard', 30, 54, custom)).toBe(640);
  });
});

describe('SM-2 Spaced Repetition', () => {
  it('resets stage and increments lapses on again, advances on good/easy', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    const good1 = applySpacedReview({ stage: 0, times: 0, lapses: 0 }, 'good', now);
    expect(good1.stage).toBe(1);
    expect(good1.times).toBe(1);
    expect(good1.dueAt.getTime()).toBeGreaterThan(now.getTime());

    const again = applySpacedReview({ stage: 3, times: 4, lapses: 0 }, 'again', now);
    expect(again.stage).toBe(0);
    expect(again.lapses).toBe(1);

    const easy = applySpacedReview({ stage: 2, times: 2, lapses: 0 }, 'easy', now);
    expect(easy.stage).toBe(4);
    expect(easy.resolved).toBe(true);
  });
});
