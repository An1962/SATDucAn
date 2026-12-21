import { describe, it, expect } from 'vitest';
import { matchContact, parseContact, phoneKey } from '../../roster';
describe('import 2 tabs', () => {
  const person = { id: '1', email: 'one@example.test', role: 'student', phone: '+84 912 345 678' };
  it('ignores respondent email and name', () => {
    const row = parseContact({
      'Email Address': 'ph@example.test',
      'Email của Phụ Huynh': 'parent@example.test',
      'Số điện thoại học sinh': 912345678,
    });
    expect(row.email).toBe('');
    expect(row.parent_email).toBe('parent@example.test');
    expect(matchContact([person], row.email, row.phone)).toEqual(person);
    expect(matchContact([person], '', '')).toBeNull();
  });
  it('skips ambiguous rows and staff', () => {
    expect(phoneKey(person.phone)).toBe('0912345678');
    expect(matchContact([person], 'two@example.test', '0912345678')).toBe('conflict');
    expect(matchContact([person, person], '', '0912345678')).toBe('conflict');
    expect(matchContact([{ ...person, role: 'admin' }], person.email, '')).toBe('conflict');
  });
});
