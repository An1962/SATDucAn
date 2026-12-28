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
  vi.stubEnv('BREVO_API_KEY', '');
  vi.stubEnv('E2E_DRY_RUN', '0');
  vi.stubEnv('SMTP_HOST', 'mock.invalid');
  vi.stubEnv('SMTP_USER', 'mock');
  vi.stubEnv('SMTP_PASS', 'mock');
});
afterEach(() => {
  vi.unstubAllGlobals();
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

it('uses Brevo API without duplicate SMTP fallback, even on timeout', async () => {
  vi.stubEnv('BREVO_API_KEY', 'mock-only');
  vi.stubEnv('BREVO_FROM', 'QA <qa@example.invalid>');
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ messageId: 'sample' }))
    .mockRejectedValueOnce(new Error('timeout'));
  vi.stubGlobal('fetch', send);
  expect((await verifyMail()).status).toBe('ready');
  expect(send.mock.calls[0][1].method).toBe('GET');
  expect((await sendParentReportEmail(args)).status).toBe('sent');
  expect(JSON.parse(send.mock.calls[1][1].body).to).toEqual([{ email: args.recipientEmail }]);
  expect((await sendParentReportEmail(args)).status).toBe('unknown');
  expect(out.sendMail).not.toHaveBeenCalled();
});

it('reports the blocked IP and status without disclosing SMTP reply details', async () => {
  out.verify.mockRejectedValueOnce({
    responseCode: 535,
    response: '535 Unauthorized IP 192.0.2.15 account private@example.invalid',
  });
  const result = await verifyMail();
  expect(result.message).toContain('SMTP 535 · IP 192.0.2.15');
  expect(result.message).not.toContain('private');
  expect(out.sendMail).not.toHaveBeenCalled();
});
