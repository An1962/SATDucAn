import { describe, expect, it } from 'vitest';
import { cleanPhone, matchAttendanceNames } from '@/lib/roster';

describe('Phone normalization & Bulk Attendance Name Matcher', () => {
  it('strips spaces, dashes, dots, and normalizes +84 in phone numbers', () => {
    expect(cleanPhone('036 286 3856')).toBe('0362863856');
    expect(cleanPhone('036-286.3856')).toBe('0362863856');
    expect(cleanPhone('+84 36 286 3856')).toBe('0362863856');
    expect(cleanPhone('   ')).toBeNull();
  });

  it('matches unique students, flags duplicate names as ambiguous, and reports unmatched lines', () => {
    const roster = [
      { id: '1', fullName: 'Trần Bảo An', email: 'an1@test.vn', phone: '0362863856' },
      { id: '2', fullName: 'Nguyễn Minh Anh', email: 'ma1@test.vn', phone: '0901111111' },
      { id: '3', fullName: 'Lê Minh Anh', email: 'ma2@test.vn', phone: '0902222222' },
    ];

    const res = matchAttendanceNames(
      '1. Tran Bao An\n2. Minh Anh\n3. Không Có Tên',
      roster,
    );

    expect(res.matched).toHaveLength(1);
    expect(res.matched[0].student.id).toBe('1');
    expect(res.ambiguous).toHaveLength(1);
    expect(res.ambiguous[0].candidates.map((c) => c.id)).toEqual(['2', '3']);
    expect(res.unmatched).toEqual(['Không Có Tên']);
  });
});
