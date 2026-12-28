import { describe, it, expect } from 'vitest';
import { parseLead, hot, replies } from '../../workflow';
import { progressKey, completion } from '../../progress';
import { attendanceSummary } from '../../history';
import * as x from 'xlsx';
describe('Class workflows', () => {
  it('validates contact and derives source instead of trusting the browser', () => {
    const base = { fullName: '  QA Student ', contact: '+84 912 345 678', lang: 'vi' };
    expect(parseLead({ ...base, source: 'diagnostic' })).toMatchObject({
      fullName: 'QA Student',
      source: 'landing_vi',
    });
    expect(parseLead({ ...base, lang: 'en', contact: 'test@example.invalid' })).toMatchObject({
      source: 'landing_en',
    });
    for (const input of [
      null,
      {},
      { ...base, lang: 'x' },
      { ...base, contact: 'foo' },
      { ...base, schoolOrScore: 'x'.repeat(201) },
      { ...base, fullName: '  ' },
    ])
      expect(parseLead(input)).toBeNull();
  });
  it('groups by immutable question ID and notifies each student once per batch', () => {
    const groups = hot(
      ['A', 'B', 'B', 'B'].map((questionId, i) => ({ questionId, id: String(i), studentId: String(i % 2) })),
    );
    expect(groups.map((g) => g.length)).toEqual([3, 1]);
    const result = replies(groups[0], '$x=1$', 'TA');
    expect(result.ids).toEqual(['1', '2', '3']);
    expect(result.update).toMatchObject({ answeredById: 'TA', status: 'answered', response: '$x=1$' });
    expect(result.notices).toHaveLength(2);
  });
  it('upserts by student and lesson, counts submissions and marked media once', () => {
    const k = progressKey('S', 'V');
    expect(k.where.userId_lessonId).toEqual(k.create);
    expect(k.update).toEqual({});
    const marked = new Set(['V', 'V']),
      submitted = new Set(['A']);
    const lessons = ['video_embed', 'document_pdf', 'webtest_exam'].map((lessonType, i) => ({
      lessonType,
      id: ['V', 'P', 'T'][i],
      assignmentId: i === 2 ? 'A' : null,
    }));
    expect(completion(lessons, marked, submitted)).toEqual({ done: 2, total: 3, pct: 67 });
    expect(completion([], marked, submitted).pct).toBe(0);
  });
  it('keeps same-name students separate through an Excel round trip and counts late attendance', () => {
    const rows = attendanceSummary(
      ['present', 'late', 'absent_excused', 'absent_unexcused'].map((status, i) => ({
        id: i === 3 ? 'b' : 'a',
        name: 'QA',
        email: i === 3 ? 'b@test.invalid' : 'a@test.invalid',
        status,
      })),
    );
    const wb = x.utils.book_new();
    x.utils.book_append_sheet(wb, x.utils.json_to_sheet(rows), 'Chuyên cần');
    const output = x.utils.sheet_to_json(
      x.read(x.write(wb, { type: 'buffer', bookType: 'xlsx' })).Sheets['Chuyên cần'],
    );
    expect(output).toHaveLength(2);
    expect(output[0]).toMatchObject({ 'Chuyên cần': '66.7%', 'Đi muộn': 1 });
    expect(output[1]).toMatchObject({ 'Chuyên cần': '0.0%' });
  });
});
