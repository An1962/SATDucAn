import { describe, it, expect } from 'vitest';
import { isComplete, emptyMark, scoreText } from '../marks';
import { validMailbox, buildParentReportEmailHtml } from '../../email/mailer';
describe('Class reports', () => {
  it('tracks submitted zero separately from a missing assignment', () => {
    const t = { ...emptyMark, taskType: 'manual_task', manualScore: 0 };
    expect(scoreText({ ...t, status: 'missing' })).toBe('Chưa nộp (0)');
    expect(scoreText({ ...t, status: 'graded' })).toBe('0/10');
    expect(isComplete('missing')).toBe(false);
    expect(isComplete('submitted')).toBe(true);
  });
  it('allows only one mailbox per student', () => {
    expect(validMailbox('one+qa@example.com')).toBe(true);
    expect(validMailbox('a@example.com,b@example.com')).toBe(false);
    expect(validMailbox('abc@example.com\r\nBcc: b@example.com')).toBe(false);
  });
  it('does not invent perfect attendance and escapes feedback', () => {
    const html = buildParentReportEmailHtml({
      studentName: 'QA',
      className: 'QA',
      periodLabel: 'QA',
      attendanceRatePercent: null,
      homeworkRatePercent: 0,
      taComment: '',
      reportUrl: '#',
      testResults: [{ ...emptyMark, title: 'QA', taFeedback: '<script>test</script>', taskType: 'webtest' }],
    });
    expect(html).not.toContain('>100%');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Chưa nộp');
    expect(html).toContain('Chưa có nhận xét');
  });
});
