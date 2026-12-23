import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sendParentReportEmail, verifyMail } from '../../email/mailer';
const out = vi.hoisted(() => ({
  sendMail: vi.fn(),
  verify: vi.fn(),
  close: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));
vi.mock('nodemailer', () => ({ default: { createTransport: () => out } }));
vi.mock('@/lib/db', () => ({ prisma: { emailLog: out } }));
const args = {
  reportId: 'mock-report',
  recipientEmail: 'parent@example.invalid',
  subject: 'QA',
  html: 'QA',
  deliveryKey: 'mock-delivery',
};
beforeEach(() => {
  vi.stubEnv('E2E_DRY_RUN', '0');
  vi.stubEnv('SMTP_HOST', 'mock.invalid');
  vi.stubEnv('SMTP_USER', 'mock');
  vi.stubEnv('SMTP_PASS', 'mock');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it('verifies SMTP without sending and hides server details', async () => {
  out.verify.mockRejectedValueOnce({ code: 'EAUTH', response: 'private details' });
  const check = await verifyMail();
  expect(check.status).toBe('failed');
  expect(check.message).not.toContain('private details');
  expect(out.sendMail).not.toHaveBeenCalled();
});
it('reserves one batch letter, records acceptance and blocks repeat sends', async () => {
  out.sendMail.mockResolvedValue({ accepted: [args.recipientEmail] });
  expect((await sendParentReportEmail(args)).status).toBe('sent');
  out.create.mockRejectedValueOnce({ code: 'P2002' });
  out.updateMany.mockResolvedValueOnce({ count: 0 });
  expect((await sendParentReportEmail(args)).status).toBe('skipped_duplicate');
  expect(out.sendMail).toHaveBeenCalledTimes(1);
});
it('keeps ambiguous delivery out of automatic retries', async () => {
  out.sendMail.mockRejectedValueOnce({ code: 'ETIMEDOUT', command: 'DATA' });
  expect((await sendParentReportEmail(args)).status).toBe('unknown');
  expect(out.update).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ status: 'unknown' }) }),
  );
});
it('never attempts real delivery with incomplete configuration', async () => {
  vi.stubEnv('SMTP_USER', '');
  expect((await sendParentReportEmail(args)).status).toBe('dry_run');
  expect(out.sendMail).not.toHaveBeenCalled();
});
