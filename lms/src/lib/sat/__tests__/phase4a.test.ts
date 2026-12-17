import { describe, expect, it } from 'vitest';
import { formatMatrixCellLabel, resolveManualScore } from '../gradebook';
import { buildParentReportEmailHtml } from '../../email/mailer';

describe('Phase 4A Gradebook Helpers', () => {
  it('auto-assigns 10/10 on submit when autoFullScoreOnSubmit is enabled', () => {
    expect(resolveManualScore({ isSubmitted: true }, true)).toBe(10);
    expect(resolveManualScore({ isSubmitted: true }, false)).toBeNull();
    expect(resolveManualScore({ isSubmitted: true, manualScore: 8.5 }, true)).toBe(8.5);
  });

  it('formats webtest and manual_task matrix cells accurately', () => {
    expect(
      formatMatrixCellLabel({
        taskType: 'webtest',
        rawCorrect: 3,
        rawTotal: 4,
        totalScore: 720,
      }),
    ).toBe('720/800 (3/4)');

    expect(
      formatMatrixCellLabel({
        taskType: 'manual_task',
        manualScore: 10,
      }),
    ).toBe('10/10');
  });
});

describe('Phase 4A Parent Report Email Template', () => {
  it('renders SATFelis Royal Blue / Gold HTML with escaped student data and CTA link', () => {
    const html = buildParentReportEmailHtml({
      studentName: 'Trần Bảo An',
      className: 'SAT Target 1500+',
      periodLabel: 'Tuần 1 - Tháng 12',
      attendanceRatePercent: 95,
      homeworkRatePercent: 100,
      testResults: [
        {
          title: 'Dịch Buổi 1',
          taskType: 'manual_task',
          rawCorrect: 0,
          rawTotal: 0,
          totalScore: null,
          manualScore: 10,
        },
      ],
      taComment: 'Em học rất chăm chỉ <script>alert(1)</script>.',
      reportUrl: 'http://localhost:3000/parent-report/abc123',
    });

    expect(html).toContain('#0F5286');
    expect(html).toContain('#FFD700');
    expect(html).toContain('Trần Bảo An');
    expect(html).toContain('95%');
    expect(html).toContain('10/10');
    expect(html).toContain('http://localhost:3000/parent-report/abc123');
    expect(html).not.toContain('<script>alert(1)</script>');
  });
});
