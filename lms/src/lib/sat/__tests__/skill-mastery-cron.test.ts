import { describe, expect, it } from 'vitest';
import { classifyCollegeBoardDomain, summarizeSkillMastery } from '../skill-mastery';
import { classifyReminderWindow } from '../deadline-reminders';

describe('College Board Skill Mastery analytics', () => {
  it('maps Reading & Writing and Math skills to the 8 official College Board domains', () => {
    expect(classifyCollegeBoardDomain('rw', 'Words in Context').domain).toBe('Craft and Structure');
    expect(classifyCollegeBoardDomain('rw', 'Transitions').domain).toBe('Expression of Ideas');
    expect(classifyCollegeBoardDomain('rw', 'Boundaries & Punctuation').domain).toBe(
      'Standard English Conventions',
    );
    expect(classifyCollegeBoardDomain('rw', 'Command of Evidence').domain).toBe('Information and Ideas');

    expect(classifyCollegeBoardDomain('math', 'Systems of two linear equations').domain).toBe('Algebra');
    expect(classifyCollegeBoardDomain('math', 'Quadratic functions').domain).toBe('Advanced Math');
    expect(classifyCollegeBoardDomain('math', 'Probability & Percentages').domain).toBe(
      'Problem-Solving and Data Analysis',
    );
    expect(classifyCollegeBoardDomain('math', 'Right triangles & Trigonometry').domain).toBe(
      'Geometry and Trigonometry',
    );
  });

  it('summarizes accuracy percentages, mastery levels, strongest and weakest domains', () => {
    const summary = summarizeSkillMastery([
      { section: 'math', skill: 'Linear equations', isCorrect: true },
      { section: 'math', skill: 'Linear equations', isCorrect: true },
      { section: 'math', skill: 'Quadratics', isCorrect: false },
      { section: 'math', skill: 'Quadratics', isCorrect: false },
      { section: 'rw', skill: 'Words in Context', isCorrect: true },
      { section: 'rw', skill: 'Boundaries', isCorrect: false },
    ]);

    expect(summary.totalAnswered).toBe(6);
    expect(summary.overallAccuracy).toBe(50);
    expect(summary.strongest?.domain).toBe('Algebra');
    expect(summary.strongest?.accuracyPercent).toBe(100);
    expect(summary.strongest?.level).toBe('strong');
    expect(summary.weakest?.domain).toBe('Advanced Math');
    expect(summary.weakest?.accuracyPercent).toBe(0);
    expect(summary.weakest?.level).toBe('needs_focus');
  });
});

describe('Deadline reminder window classification', () => {
  const now = new Date('2026-12-28T12:00:00Z');

  it('classifies <= 6h as 6h window, 6h..24h as 24h window, and past or >24h as null', () => {
    expect(classifyReminderWindow(new Date('2026-12-28T11:59:00Z'), now)).toBeNull();
    expect(classifyReminderWindow(new Date('2026-12-28T15:00:00Z'), now)).toBe('6h');
    expect(classifyReminderWindow(new Date('2026-12-28T18:00:00Z'), now)).toBe('6h');
    expect(classifyReminderWindow(new Date('2026-12-29T06:00:00Z'), now)).toBe('24h');
    expect(classifyReminderWindow(new Date('2026-12-29T12:00:00Z'), now)).toBe('24h');
    expect(classifyReminderWindow(new Date('2026-12-29T13:00:00Z'), now)).toBeNull();
  });
});
