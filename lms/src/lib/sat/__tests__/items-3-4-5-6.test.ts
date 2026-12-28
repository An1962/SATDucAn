import { describe, expect, it } from 'vitest';
import { computeVocabProgress, parseBulkVocabLines } from '../vocab-sets';
import { computeScoreGrowth, computeStudyStreak } from '../growth';

describe('Item 4: Teacher-assigned SAT Vocab Sets helpers', () => {
  it('parses pipe-delimited, hyphen-delimited, and numbered bulk vocab lines without duplicates', () => {
    const words = parseBulkVocabLines(`
      1. ephemeral | phù du, ngắn ngủi | /ɪˈfem.ər.əl/ | Fame is ephemeral.
      2. ubiquitous - có mặt ở khắp nơi
      - pragmatic: thực tế
      ephemeral | duplicate should be ignored
    `);
    expect(words).toHaveLength(3);
    expect(words[0]).toEqual({
      word: 'ephemeral',
      meaning: 'phù du, ngắn ngủi',
      phonetic: '/ɪˈfem.ər.əl/',
      example: 'Fame is ephemeral.',
    });
    expect(words[1]).toEqual({ word: 'ubiquitous', meaning: 'có mặt ở khắp nơi' });
    expect(words[2]).toEqual({ word: 'pragmatic', meaning: 'thực tế' });
  });

  it('computes vocab mastery percentage and completion status accurately', () => {
    const words = parseBulkVocabLines('ephemeral - ngắn ngủi\npragmatic - thực tế');
    expect(computeVocabProgress(words, ['EPHEMERAL'])).toEqual({
      masteredCount: 1,
      total: 2,
      percent: 50,
      completed: false,
    });
    expect(computeVocabProgress(words, ['ephemeral', 'pragmatic'])).toEqual({
      masteredCount: 2,
      total: 2,
      percent: 100,
      completed: true,
    });
  });
});

describe('Item 5: Score Growth & Study Streak helpers', () => {
  it('calculates current streak, longest streak, and 7-day activity window in Vietnam timezone', () => {
    const now = new Date('2026-12-28T10:00:00Z'); // 17:00 VN on Dec 28
    const dates = [
      new Date('2026-12-20T05:00:00Z'),
      new Date('2026-12-21T05:00:00Z'),
      new Date('2026-12-22T05:00:00Z'),
      new Date('2026-12-23T05:00:00Z'), // 4-day run
      new Date('2026-12-26T05:00:00Z'),
      new Date('2026-12-27T05:00:00Z'),
      new Date('2026-12-28T05:00:00Z'), // 3-day current streak
    ];
    const streak = computeStudyStreak(dates, now);
    expect(streak.currentStreak).toBe(3);
    expect(streak.longestStreak).toBe(4);
    expect(streak.activeLast7Days).toHaveLength(7);
    expect(streak.activeLast7Days.slice(-3)).toEqual([true, true, true]);
  });

  it('computes baseline, latest, best, and delta score growth', () => {
    const growth = computeScoreGrowth([{ score: 560 }, { score: 640 }, { score: 710 }]);
    expect(growth).toEqual({
      baselineScore: 560,
      latestScore: 710,
      bestScore: 710,
      delta: 150,
      attemptCount: 3,
    });
  });
});
