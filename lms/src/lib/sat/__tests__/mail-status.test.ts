import { it, expect, vi, afterEach } from 'vitest';
import { GET, POST } from '@/app/api/reports/mail-status/route';
import { leadAlerts, notifyLead } from '@/lib/email/lead';
const auth = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth', () => ({ requireRole: auth }));
vi.mock('@/lib/db', () => ({
  prisma: { user: { findUnique: async () => ({ email: 'owner@example.invalid' }) } },
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('restricts mail status, never exposes credentials and sends only to the authenticated account', async () => {
  auth
    .mockResolvedValueOnce({ error: new Response(null, { status: 403 }) })
    .mockResolvedValue({ user: { id: 'staff' } });
  expect((await GET()).status).toBe(403);
  expect(auth).toHaveBeenCalledWith(['admin', 'ta']);
  vi.stubEnv('BREVO_API_KEY', 'private-key');
  vi.stubEnv('SMTP_USER', 'private-user');
  vi.stubEnv('SMTP_PASS', 'private-pass');
  vi.stubEnv('BREVO_FROM', 'School <sender@example.invalid>');
  vi.stubEnv('E2E_DRY_RUN', '0');
  const config = await (await GET()).json();
  expect(config.mode).toBe('brevo_api');
  expect(config.senderEmail).toBe('sender@example.invalid');
  expect(config.configured).toContain('BREVO_API_KEY');
  expect(JSON.stringify(config)).not.toContain('private-');
  const send = vi
    .fn()
    .mockResolvedValue(Response.json({ code: 'unauthorized', message: 'private-key' }, { status: 401 }));
  vi.stubGlobal('fetch', send);
  const result = await POST(
    new Request('http://localhost/api/reports/mail-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'override@example.invalid' }),
    }),
  );
  expect(result.status).toBe(502);
  const text = await result.text();
  expect(text).toContain('401');
  expect(text).not.toContain('private-key');
  expect(JSON.parse(send.mock.calls[0][1].body).to).toEqual([{ email: 'owner@example.invalid' }]);
  vi.stubEnv('E2E_DRY_RUN', '1');
  expect((await (await GET()).json()).mode).toBe('dry_run');
});
it('creates one alert per admin, labels both languages and sends one escaped message to the fallback inbox', async () => {
  const lead = {
    lang: 'en',
    source: 'landing_en',
    fullName: 'QA <test>',
    contact: 'qa@example.invalid',
    schoolOrScore: '1200',
    targetDateOrScore: '1500',
    timeZone: 'UTC+7',
  };
  const admins = [{ id: 'A' }, { id: 'B' }];
  const alerts = leadAlerts(lead, admins);
  expect(alerts.map((i) => i.userId)).toEqual(['A', 'B']);
  expect(alerts[0]).toMatchObject({
    type: 'system',
    link: '/admin/leads',
    title: expect.stringContaining('[Lead EN 1-on-1]'),
  });
  expect(leadAlerts({ ...lead, lang: 'vi' }, admins)[0].title).toContain('[Lead VI]');
  vi.stubEnv('E2E_DRY_RUN', '0');
  vi.stubEnv('ADMIN_NOTIFY_EMAIL', '');
  vi.stubEnv('BREVO_API_KEY', 'test-key');
  vi.stubEnv('BREVO_FROM', '');
  vi.stubEnv('SMTP_FROM', 'QA <notify@example.invalid>');
  const send = vi.fn().mockResolvedValue(Response.json({ messageId: 'qa' }, { status: 201 }));
  vi.stubGlobal('fetch', send);
  await notifyLead(lead);
  expect(send).toHaveBeenCalledTimes(1);
  const msg = JSON.parse(send.mock.calls[0][1].body);
  expect(msg.to).toEqual([{ email: 'notify@example.invalid' }]);
  for (const s of ['QA &lt;test&gt;', lead.contact, 'EN', '1500', 'UTC+7'])
    expect(msg.htmlContent).toContain(s);
});
