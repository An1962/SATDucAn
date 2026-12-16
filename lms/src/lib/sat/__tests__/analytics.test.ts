import { describe, expect, it } from 'vitest';
import { calculateAttendanceRate, extractTopWeakSkills } from '../analytics';

describe('Attendance & Analytics Helpers', () => {
  it('computes attendance rate accurately across all statuses', () => {
    const res = calculateAttendanceRate([
      'present',
      'present',
      'late',
      'absent_excused',
      'absent_unexcused',
    ]);
    expect(res.totalSessions).toBe(5);
    expect(res.presentCount).toBe(2);
    expect(res.lateCount).toBe(1);
    expect(res.absentExcusedCount).toBe(1);
    expect(res.absentUnexcusedCount).toBe(1);
    expect(res.attendanceRatePercent).toBe(60); // 3/5
  });

  it('extracts top weak skills sorted by frequency', () => {
    const top = extractTopWeakSkills([
      'Linear equations',
      'Quadratic functions',
      'Linear equations',
      'Percentages',
      'Linear equations',
      'Quadratic functions',
    ], 2);
    expect(top).toEqual([
      { skill: 'Linear equations', count: 3 },
      { skill: 'Quadratic functions', count: 2 },
    ]);
  });
});
