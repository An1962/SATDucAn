import { describe, it, expect } from 'vitest';
import { reconcileContacts, contactTab, matchContact, parseContact, phoneKey } from '../../roster';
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

it('selects the exact form tabs and joins parent phone to student email only if unique', () => {
  const names = ['Học sinh cũ', 'FORM HỌC SINH ĐIỀN (2026)', 'FORM Phụ Huynh Điền'];
  expect(contactTab(names, false)).toBe(names[1]);
  expect(contactTab(names, true)).toBe(names[2]);
  const s = { phone: '0912345678', email: 'one@example.invalid' };
  const p = {
    'Số điện thoại học sinh': '+84912345678',
    'Email Address': 'other@example.invalid',
    parentemail: 'ph@example.invalid',
  };
  expect(parseContact(reconcileContacts([s], [p])[0].row).email).toBe(s.email);
  expect(reconcileContacts([s, { ...s, email: 'two@example.invalid' }], [p])[0].conflict).toBe(true);
  expect(reconcileContacts([s], [p, { ...p, parentemail: 'other@example.invalid' }])[0].conflict).toBe(true);
});
