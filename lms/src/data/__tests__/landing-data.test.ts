import { describe, expect, it } from 'vitest';
import { LANDING_CONTENT } from '../content';
import { HALL_OF_FAME_STUDENTS } from '../students';

describe('Landing Page bilingual content & 34-student Hall of Fame', () => {
  it('contains exactly 34 verified students (20 x 1600 and 14 x 1590)', () => {
    expect(HALL_OF_FAME_STUDENTS).toHaveLength(34);
    expect(HALL_OF_FAME_STUDENTS.filter((s) => s.score === 1600)).toHaveLength(20);
    expect(HALL_OF_FAME_STUDENTS.filter((s) => s.score === 1590)).toHaveLength(14);
    const uniqueNames = new Set(HALL_OF_FAME_STUDENTS.map((s) => s.name));
    expect(uniqueNames.size).toBe(34);
  });

  it('standardizes book title as "Unlock SAT 1600" everywhere without bare "Unlock SAT"', () => {
    const serialized = JSON.stringify(LANDING_CONTENT);
    // Every occurrence of "Unlock SAT" must be followed by " 1600"
    const bareMatches = serialized.match(/Unlock SAT(?! 1600)/g);
    expect(bareMatches).toBeNull();
  });

  it('uses "9 chuyên gia 1600 SAT" (VI) and "nine 1600 SAT specialists" (EN)', () => {
    const viStr = JSON.stringify(LANDING_CONTENT.vi);
    const enStr = JSON.stringify(LANDING_CONTENT.en);
    expect(viStr).not.toMatch(/9 học sinh 1600/i);
    expect(viStr).toContain('9 chuyên gia 1600 SAT');
    expect(enStr).not.toMatch(/nine 1600 scorers/i);
    expect(enStr).toMatch(/nine 1600 SAT specialists/i);
  });

  it('attributes Dr. Benjamin D. VanWagoner strictly as guest lecturer with quoted insights, never author/co-author', () => {
    const viHighlight = LANDING_CONTENT.vi.bookSpotlight.academicHighlight;
    const enHighlight = LANDING_CONTENT.en.bookSpotlight.academicHighlight;
    expect(viHighlight.content).toContain('TS. Benjamin D. VanWagoner');
    expect(viHighlight.content).not.toMatch(/đồng tác giả|tác giả/i);
    expect(viHighlight.verifiedQuote).toBeUndefined();

    expect(enHighlight.content).toContain('Dr. Benjamin D. VanWagoner');
    expect(enHighlight.content).not.toMatch(/co-author|author/i);
    expect(enHighlight.verifiedQuote).toBeUndefined();
  });
});
