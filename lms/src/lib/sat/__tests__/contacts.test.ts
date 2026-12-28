import { enrichStudentsWithParents, reconcileContactsSmart } from '../../roster';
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

it('does not link siblings or copy conflicting email addresses', () => {
  const pupil = { email: 'a@example.invalid', phone: '0911111111', parent_phone: '0922222222' };
  const ph = { parent_phone: pupil.parent_phone, parent_email: 'parent@example.invalid' };
  const read = (rows: Record<string, string>[]) =>
    parseContact(enrichStudentsWithParents([pupil], rows)[0]).parent_email;
  expect(read([ph])).toBe('');
  expect(read([{ ...ph, phone: pupil.phone, email: 'b@example.invalid' }])).toBe('');
  expect(read([{ ...ph, phone: pupil.phone }])).toBe(ph.parent_email);
  expect(
    read([
      { ...ph, phone: pupil.phone },
      { ...ph, phone: pupil.phone, parent_email: 'second@example.invalid' },
    ]),
  ).toBe('');
});

it('prefers newer Timestamp and distinct parent email even when older row appears lower in sheet', () => {
  const student = {
    full_name: 'Nguyễn Nam Sang',
    email: 'student@example.invalid',
    phone: '0867003228',
  };
  const newerParentRow = {
    Timestamp: '12/21/2026 11:32:49',
    'Số điện thoại học sinh': '84867003228',
    'Email của Phụ Huynh': 'parent.real@example.invalid',
  };
  const olderStudentEmailRow = {
    Timestamp: '7/29/2026 19:16:02',
    'Số điện thoại học sinh': '867003228',
    'Email của Phụ Huynh': 'student@example.invalid',
  };
  const res = reconcileContactsSmart([student], [newerParentRow, olderStudentEmailRow], true);
  expect(res.pairs).toHaveLength(1);
  expect(res.pairs[0].conflict).toBe(false);
  expect(parseContact(res.pairs[0].row).parent_email).toBe('parent.real@example.invalid');

  // Even when preferLatestParent is false, a row repeating the student's own email must not conflict with a distinct parent email
  const resStrict = reconcileContactsSmart([student], [newerParentRow, olderStudentEmailRow], false);
  expect(resStrict.pairs).toHaveLength(1);
  expect(resStrict.pairs[0].conflict).toBe(false);
  expect(parseContact(resStrict.pairs[0].row).parent_email).toBe('parent.real@example.invalid');
});
