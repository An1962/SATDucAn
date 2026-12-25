import { describe, expect, it } from 'vitest';
import { LANDING_CONTENT } from '@/data/content';
import { HALL_OF_FAME_STUDENTS, VI_SCHOOL_STATS, VI_TRACK_BREAKDOWN } from '@/data/students';

describe('Bilingual Landing Page data & copy standardization', () => {
  it('contains exactly 34 verified students (20 x 1600 and 14 x 1590)', () => {
    expect(HALL_OF_FAME_STUDENTS).toHaveLength(34);
    expect(HALL_OF_FAME_STUDENTS.filter((s) => s.score === 1600)).toHaveLength(20);
    expect(HALL_OF_FAME_STUDENTS.filter((s) => s.score === 1590)).toHaveLength(14);
    expect(VI_SCHOOL_STATS.reduce((sum, s) => sum + s.total, 0)).toBe(34);
    expect(VI_TRACK_BREAKDOWN.reduce((sum, t) => sum + t.count, 0)).toBe(34);
  });

  it('standardizes book title to "Unlock SAT 1600" and specialist wording across VI & EN', () => {
    const serialized = JSON.stringify(LANDING_CONTENT);
    // No shortened "Unlock SAT" without "1600"
    expect(serialized).not.toMatch(/Unlock SAT(?! 1600)/i);
    // Standardized specialist wording
    expect(serialized).not.toContain('9 học sinh 1600 SAT');
    expect(serialized).not.toMatch(/nine 1600 scorers/i);
    expect(serialized).toContain('9 chuyên gia 1600 SAT');
    expect(serialized.toLowerCase()).toContain('nine 1600 sat specialists');
  });

  it('accurately describes Dr. Benjamin D. VanWagoner as guest lecturer / quoted insights only', () => {
    expect(LANDING_CONTENT.vi.bookSpotlight.academicBoxBody).toContain('TS. Benjamin D. VanWagoner');
    expect(LANDING_CONTENT.vi.bookSpotlight.academicBoxBody).toContain('Đại học Columbia');
    expect(LANDING_CONTENT.vi.bookSpotlight.academicBoxBody).not.toMatch(/đồng tác giả|tác giả/i);
    expect(LANDING_CONTENT.en.bookSpotlight.academicBoxBody).toContain('Dr. Benjamin D. VanWagoner');
    expect(LANDING_CONTENT.en.bookSpotlight.academicBoxBody).toContain('Columbia University');
    expect(LANDING_CONTENT.en.bookSpotlight.academicBoxBody).not.toMatch(/co-author/i);
  });

  it('keeps shared KPI values identical across VI and EN', () => {
    expect(LANDING_CONTENT.vi.hero.kpis.map((k) => k.value)).toEqual(['20', '469+', '74%', '94%']);
    expect(LANDING_CONTENT.en.hero.kpis.map((k) => k.value)).toEqual(['20', '469+', '74%', '94%']);
  });
});
