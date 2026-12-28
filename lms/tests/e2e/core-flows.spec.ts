import { expect, test, type Page } from '@playwright/test';
import { DEMO_ACCOUNTS } from '../../prisma/demo-accounts';

type Role = 'admin' | 'ta' | 'student';
const staffPath = '/noi-bo/duc-an';

function credentials(role: Role) {
  const { email, password } = DEMO_ACCOUNTS.find((account) => account.role === role)!;
  return { email, password };
}

test.beforeEach(({ baseURL }) => {
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(new URL(baseURL!).hostname);
});

async function login(page: Page, role: Role) {
  const student = role === 'student';
  await page.goto(student ? '/login' : staffPath);
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(new URL(page.url()).hostname);
  const { email, password } = credentials(role);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(student ? /\/student$/ : /\/admin\/classes$/, { timeout: 15000 });
}

test('Public login leads only to the student portal, including on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/');
  await expect(page.locator('a[href*="noi-bo"], a[href*="/admin"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Quản trị|Admin|Trợ giảng/i })).toHaveCount(0);
  await page.getByRole('link', { name: 'Đăng nhập LMS', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Đăng nhập học sinh' })).toBeVisible();
  expect(await page.content()).not.toContain(staffPath);
  expect(await page.content()).not.toContain(credentials('admin').email);
  await expect(page.getByText(/Admin|Trợ giảng|tài khoản test/i)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeInViewport();
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  await login(page, 'student');
  await page.goto('/admin/classes');
  await expect(page).toHaveURL(/\/student$/);
  expect((await page.request.get('/api/admin/questions')).status()).toBe(403);
});

test('Server refuses cross-portal sign-in even with a supplied role', async ({ page }) => {
  await page.goto(staffPath);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  for (const role of ['admin', 'ta', 'student'] as const) {
    const staff = role === 'student';
    const resp = await page.request.post(staff ? staffPath + '/session' : '/api/auth/login', {
      data: { ...credentials(role), portal: staff ? 'staff' : 'student', role: staff ? 'admin' : 'student' },
    });
    expect(resp.status()).toBe(401);
    expect(resp.headers()['set-cookie']).toBeUndefined();
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  }
});

test.describe('SAT Duc An LMS — Core E2E Flows', () => {
  test('RBAC: Admin login and Gradebook access', async ({ page }) => {
    await login(page, 'admin');

    // Navigate to Gradebook matrix
    await page.goto('/ta/gradebook');
    await expect(page.locator('h1')).toContainText('Bảng Ma Trận Điểm Danh');
    await expect(page.getByRole('button', { name: 'Lưu toàn bộ bảng điểm' })).toBeVisible();
  });

  test('Gradebook saves quick scores and feedback without duplicating a session', async ({ page }) => {
    test.skip(process.env.E2E_DRY_RUN !== '1', 'Requires a dedicated seeded QA class');
    await login(page, 'ta');
    await page.goto('/ta/gradebook');
    await page.getByRole('button', { name: 'Đã nộp (10)' }).first().click();
    await page.getByRole('button', { name: 'Chưa nộp (0)' }).nth(1).click();
    const scores = page.getByPlaceholder('Điểm', { exact: true });
    await scores.nth(2).fill('8.5');
    const feedback = page.getByPlaceholder(/Nhận xét ngắn/).nth(2);
    await feedback.fill('QA feedback');
    const save = async () => {
      const response = page.waitForResponse(
        (r) => r.url().endsWith('/gradebook') && r.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Lưu toàn bộ bảng điểm' }).click();
      const result = await response;
      expect(result.ok()).toBeTruthy();
      await expect(page.getByRole('button', { name: 'Lưu toàn bộ bảng điểm' })).toBeEnabled();
      return (await result.json()).sessionId;
    };
    const session = await save();
    expect(session).toBeTruthy();
    expect(await save()).toBe(session);
    await page.reload();
    await expect(scores.first()).toHaveValue('10');
    await expect(scores.nth(1)).toHaveValue('0');
    await expect(scores.nth(2)).toHaveValue('8.5');
    await expect(feedback).toHaveValue('QA feedback');
  });

  test('Question Bank lookup and Exam Editor lifecycle', async ({ page }) => {
    test.setTimeout(90000);
    await login(page, 'admin');
    const button = (name: string | RegExp) => page.getByRole('button', { name });
    await page.goto('/admin/exams');
    await button(/Tra cứu Ngân hàng/).click();
    await page.getByPlaceholder(/Tìm từ khóa/).fill('slope');
    await expect(page.getByText(/Hệ số góc/).first()).toBeVisible();
    await page.goto('/admin/exams');
    await button(/Tạo \/ Import mã đề mới/).click();
    const title = 'QA Editor ' + Date.now();
    await page.getByPlaceholder('Tên mã đề mới...').fill(title);
    await button(/Tạo & Mở Editor/).click();
    await expect(page).toHaveURL(/exams\/[^/]+\/edit/);
    await button(/Thêm lẻ 1 câu mới/).click();
    await page.locator('select:has(option[value="spr"])').selectOption('spr');
    await page.getByPlaceholder(/15\/2/).fill('42');
    await page.getByPlaceholder(/VD: If/).fill('QA unique stem');
    await button('Lưu câu hỏi').click();
    const remove = page.getByRole('button', { name: 'Xóa', exact: true });
    await expect(remove).toHaveCount(1);
    await button('Thêm câu từ Ngân hàng').click();
    await page.getByPlaceholder(/Tìm từ khóa/).fill('slope');
    await page
      .getByText(/Hệ số góc/)
      .first()
      .click();
    await button('Thêm 1 câu đã chọn').click();
    await expect(remove).toHaveCount(2);
    await page.getByTitle('Đẩy xuống').first().click();
    await expect(page.getByText(/Hệ số góc/).first()).toBeVisible();
    await button('Nhân bản').first().click();
    await expect(remove).toHaveCount(3);
    await button('Thay thế từ Ngân hàng').first().click();
    await page.getByPlaceholder(/Tìm từ khóa/).fill('Tổng các nghiệm');
    await page
      .getByText(/Tổng các nghiệm/)
      .first()
      .click();
    await button('Thay thế bằng câu đã chọn').click();
    await expect(page.getByText(/Đã thay thế câu hỏi/)).toBeVisible();
    await expect(page.getByText(/Tổng các nghiệm/).first()).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await remove.first().click();
    await expect(remove).toHaveCount(2);
    await page.reload();
    await expect(remove).toHaveCount(2);
  });

  test('Diagnostic Funnel: Self-registration launches Exam Runner', async ({ page }) => {
    const uniq = Date.now();
    await page.goto('/diagnostic');
    await page.getByPlaceholder('Nguyễn Minh Anh').fill(`Lead Test ${uniq}`);
    await page.getByPlaceholder('hocvien@gmail.com').fill(`lead.${uniq}@example.com`);
    await page.getByPlaceholder('090xxxxxxx').fill('0900000000');
    await page.getByRole('button', { name: /Bắt đầu làm bài/i }).click();

    // Expect ExamRunnerFrame iframe to mount
    const frame = page.locator('iframe[title="SAT Bluebook Runner"]');
    await expect(frame).toBeVisible({ timeout: 15_000 });
  });

  test('Student Courses & Exam Runner Resume', async ({ page }) => {
    await login(page, 'student');

    await page.goto('/student/courses/sat-mastery-1500');
    await expect(page.locator('h1')).toContainText('SAT Mastery 1500+');
    await expect(page.getByText('Đội ngũ Giảng viên & Tác giả 1600 SAT')).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: /Bắt đầu bài đầu tiên/ }).click();
    await expect(page).toHaveURL(/lesson=/);
    const heading = page.locator('#lesson-player h1');
    await expect(heading).toBeInViewport();
    const title = await heading.innerText();
    await page.reload();
    await expect(heading).toHaveText(title);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('Public Parent Report: Generate & open shareable link without login', async ({ page, context }) => {
    await login(page, 'ta');

    await page.goto('/ta/reports');
    const genBtn = page.getByRole('button', { name: /Tổng hợp & Xuất link báo cáo/i });
    await expect(genBtn).toBeEnabled({ timeout: 10_000 });
    const generated = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/reports/generate') && response.request().method() === 'POST',
    );
    await genBtn.click();
    const { report } = await (await generated).json();
    const link = page.getByRole('link', { name: 'Mở trang Phụ huynh' }).first();
    await expect(link).toHaveAttribute('href', `/parent-report/${report.shareToken}`, { timeout: 10_000 });
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/parent-report\/[a-f0-9]+$/);

    // Open in fresh unauthenticated context
    const anonPage = await context.browser()!.newPage();
    await anonPage.goto(new URL(href!, page.url()).href);
    await expect(anonPage.getByText('Báo Cáo Phụ Huynh')).toBeVisible();
    await anonPage.close();
    await page.getByRole('button', { name: 'Xem trước Email' }).click();
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
    if (process.env.E2E_DRY_RUN === '1') {
      page.once('dialog', (dialog) => dialog.accept('qa@example.invalid'));
      await page.getByRole('button', { name: 'Gửi thử' }).click();
      await expect(page.getByText(/Đã chạy DRY_RUN/)).toBeVisible();
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('button', { name: /Gửi báo cáo hàng loạt/ }).click();
      await expect(page.getByText('dry_run', { exact: true }).first()).toBeVisible();
    }
  });
});

test('Published standalone exam opens for student, supports reports and hides answer key', async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.E2E_DRY_RUN !== '1', 'Dedicated local QA database only');
  await login(page, 'admin');
  test.setTimeout(90000);
  const title = 'QA Library ' + Date.now();
  const result = await page.request.post('/api/exams/import', {
    data: {
      title,
      section: 'math',
      bank: {
        questions: [
          {
            type: 'spr',
            stem: 'Solve $3{x}^{2}+bx+5=0$',
            correct: '42//42.0',
            explAnswer: 'UniqueQAExplanation',
          },
          {
            type: 'mcq',
            stem: 'Select the larger number.',
            stimulus:
              '<table><tr><td>2</td><td>4</td></tr></table><svg viewBox="0 0 10 10" width="20" height="20"><circle cx="5" cy="5" r="4" /></svg>',
            options: { A: '$2$', B: '$4$', C: '$0$', D: '$1$' },
            correct: 'B',
          },
        ],
      },
    },
  });
  expect(result.ok()).toBeTruthy();
  const id = (await result.json()).exam.id;
  for (const [field, q, count] of [
    ['prompt', '3x²+bx+5=0', 1],
    ['solution', 'UniqueQAExplanation', 1],
    ['prompt', 'UniqueQAExplanation', 0],
    ['answer', '42', 1],
  ] as const) {
    const r = await page.request.get('/api/admin/questions', { params: { examId: id, field, q } });
    expect((await r.json()).questions).toHaveLength(count);
  }
  const student = await browser.newPage({ baseURL });
  try {
    await login(student, 'student');
    const link = student.getByRole('link', { name: new RegExp(title) });
    await expect(link).toBeVisible();
    const started = student.waitForResponse(
      (r) => r.url().endsWith('/api/attempts') && r.request().method() === 'POST',
    );
    await link.click();
    const { attempt, runnerPayload } = await (await started).json();
    expect(runnerPayload.questions[0].correct).toBe('');
    const frame = student.frameLocator('iframe[title="SAT Bluebook Runner"]');
    await expect(frame.locator('#question-text-area .katex').first()).toBeVisible({ timeout: 15000 });
    await expect(frame.locator('#header-test-title')).toHaveText(title);
    await frame.getByRole('button', { name: 'Hỏi bài / Báo lỗi' }).click();
    const ask = frame.getByRole('dialog');
    await ask.locator('textarea').fill('QA modal ' + title);
    const asked = student.waitForResponse(
      (r) => r.url().endsWith('/api/issues') && r.request().method() === 'POST',
    );
    await ask.getByRole('button', { name: 'Gửi' }).click();
    expect((await asked).ok()).toBeTruthy();
    await ask.getByRole('button', { name: 'Đóng' }).click();
    await frame.locator('#spr-input').fill('42');
    await frame.locator('#mark-btn').click();
    await expect(frame.locator('#spr-input')).toHaveValue('42');
    await frame.locator('#btn-next').click();
    await expect(frame.locator('#stimulus-area svg circle')).toHaveCount(1);
    await expect(frame.locator('#stimulus-area td').first()).toHaveCSS('border-top-width', '1px');
    await expect(frame.locator('#opt-row-B .katex')).toBeVisible();
    await frame.locator('#opt-row-B').click();
    await expect(frame.locator('#opt-row-B')).toHaveAttribute('aria-checked', 'true');
    await frame.locator('#btn-next').click();
    await expect(frame.locator('#rev-answered-count')).toHaveText('2');
    await expect(frame.locator('#rev-marked-count')).toHaveText('1');
    await expect(frame.locator('#review-timer-mirror')).not.toHaveText('32:00');
    expect(await (await student.request.get('/api/attempts/' + attempt.id)).text()).not.toContain(
      'UniqueQAExplanation',
    );
    const graded = student.waitForResponse(
      (r) => r.url().endsWith('/api/attempts/' + attempt.id) && r.request().method() === 'POST',
    );
    await frame.locator('#review-page button[onclick="confirmAndSubmit()"]').click();
    expect((await (await graded).json()).summary.correct).toBe(2);
    await expect(frame.locator('#score-display')).toBeVisible();
    const report = await student.request.post('/api/issues', {
      data: { questionId: runnerPayload.questions[0].id, attemptId: attempt.id, description: title },
    });
    expect(report.ok()).toBeTruthy();
    const issue = (await (await page.request.get('/api/issues')).json()).find(
      (r: { description: string }) => r.description === title,
    );
    expect(
      (
        await page.request.patch('/api/issues', { data: { id: issue.id, batch: true, response: 'QA reply' } })
      ).ok(),
    ).toBeTruthy();
    expect(
      (await (await student.request.get('/api/issues')).json()).find((r: { id: string }) => r.id === issue.id)
        .response,
    ).toBe('QA reply');
    const notices = await (await student.request.get('/api/notifications')).json();
    const reply = notices.items.find((n: { type: string }) => n.type === 'qa_reply');
    expect(reply.isRead).toBe(false);
    expect((await student.request.patch('/api/notifications', { data: { id: reply.id } })).ok()).toBe(true);
    expect(
      (
        await student.request.patch('/api/issues', { data: { id: issue.id, response: 'forbidden' } })
      ).status(),
    ).toBe(403);
    await student.setViewportSize({ width: 375, height: 812 });
    await student.goto('/student');
    await expect(
      student.getByRole('navigation', { name: 'Học tập' }).getByRole('link', { name: 'Bài tập' }),
    ).toHaveAttribute('aria-current', 'page');
    const search = student.getByRole('searchbox', { name: 'Tìm bài' });
    await search.fill('no-result-' + Date.now());
    await student.getByRole('button', { name: 'Hiện tất cả bài' }).click();
    await student.getByRole('button', { name: /^Đã nộp/ }).click();
    await search.fill(title);
    const card = student.getByRole('article').filter({ hasText: title });
    await expect(card).toContainText('2/2 câu đúng');
    expect(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    let startedAgain = false;
    student.on('request', (r) => {
      if (r.url().endsWith('/api/attempts') && r.method() === 'POST') startedAgain = true;
    });
    const review = student.waitForResponse(
      (r) => r.url().endsWith('/api/attempts/' + attempt.id) && r.request().method() === 'GET',
    );
    await card.getByRole('link', { name: 'Xem lại bài' }).click();
    expect((await (await review).json()).runnerPayload.mode).toBe('review');
    await expect(student.locator('iframe[title="SAT Bluebook Runner"]')).toBeVisible();
    expect(startedAgain).toBe(false);
  } finally {
    await student.close();
  }
});
test('Two worksheet contact import, no name-only matching', async ({ page }) => {
  test.skip(process.env.E2E_DRY_RUN !== '1', 'Dedicated local QA database only');
  const x = await import('xlsx');
  await login(page, 'ta');
  const email = 'roster' + Date.now() + '@example.invalid',
    phone = '09' + String(Date.now()).slice(-8);
  const book = x.utils.book_new();
  x.utils.book_append_sheet(
    book,
    x.utils.json_to_sheet([
      { 'Họ tên học sinh': 'Test QA', 'Email của học sinh': email, 'Số điện thoại học sinh': phone },
    ]),
    'FORM HỌC SINH ĐIỀN (2026)',
  );
  x.utils.book_append_sheet(
    book,
    x.utils.json_to_sheet([
      {
        'Họ tên học sinh': 'Test QA',
        'Số điện thoại học sinh': '+84' + phone.slice(1),
        'Email của Phụ Huynh': 'parent@example.invalid',
      },
      { 'Họ tên học sinh': 'Test QA', 'Email của Phụ Huynh': 'other@example.invalid' },
    ]),
    'FORM Phụ Huynh Điền',
  );
  const file = {
    name: 'qa.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: x.write(book, { type: 'buffer', bookType: 'xlsx' }),
  };
  const send = async (parents: string) =>
    (await page.request.post('/api/admin/students/import', { multipart: { file, parents } })).json();
  expect((await send('false')).summary.created).toBe(1);
  expect((await send('true')).summary).toMatchObject({ created: 0, updated: 1, errorCount: 1 });
});
test('Class deadline, student submission, saved marks and private parent updates', async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.E2E_DRY_RUN !== '1', 'Dedicated local QA only');
  test.setTimeout(120000);
  await login(page, 'ta');
  const post = async (path: string, data: object) => {
    const res = await page.request.post('/api/' + path, { data });
    expect(res.ok(), path + ' ' + res.status()).toBeTruthy();
    return res.json();
  };
  expect((await post('reports/send', { mode: 'verify' })).status).toBe('dry_run');
  const name = 'QA lớp ' + Date.now();
  const group = (await post('classes', { name })).class;
  const classId = group.id;
  const path = 'classes/' + classId;
  const first = (await post(path + '/members', { email: credentials('student').email })).member.user;
  const second = (
    await post(path + '/members', {
      fullName: 'QA B',
      email: 'qa' + Date.now() + '@example.invalid',
      password: 'ClassQA-' + Date.now(),
      parentEmail: 'parent-b@example.invalid',
    })
  ).member.user;
  const task = (
    await post('assignments', {
      classId,
      title: 'QA Dịch ' + Date.now(),
      taskType: 'manual_task',
      autoFullScoreOnSubmit: false,
    })
  ).assignment;
  const deadline = new Date(Date.now() + 15 * 60000).toISOString();
  await post(path + '/plan', { op: 'assign', ids: [task.id], deadline, lockAfter: true });
  const student = await browser.newPage({ baseURL });
  try {
    await login(student, 'student');
    const reminder = (
      await (await student.request.get('/api/assignments?reminders=1')).json()
    ).assignments.find((a: { id: string }) => a.id === task.id);
    expect(reminder.dueAt).toBe(deadline);
    expect((await student.request.get('/api/' + path + '/sessions')).status()).toBe(403);
    const submit = async () =>
      expect(
        (
          await student.request.post('/api/attempts', {
            data: { assignmentId: task.id, note: 'QA translation' },
          })
        ).status(),
      ).toBe(201);
    await student.goto('/student?task=' + task.id);
    const manual = student.getByRole('article').filter({ hasText: task.title });
    await manual.locator('summary').first().click();
    const send = manual.getByRole('button', { name: 'Nộp bài ngay' });
    await send.click();
    await expect(manual).toContainText('Nhập nội dung, liên kết hoặc chọn tệp.');
    const note = manual.getByRole('textbox');
    await note.fill('QA translation');
    await student.getByRole('button', { name: /Tất cả bài/ }).click();
    await student.getByRole('button', { name: /^Tự luyện/ }).click();
    await student.getByRole('button', { name: /^Cần làm/ }).click();
    await expect(note).toHaveValue('QA translation');
    await student.getByRole('button', { name: /^Tất cả/ }).click();
    await send.click();
    await expect(manual).toContainText('Chờ chấm');
    await page.goto('/ta/assignments?classId=' + classId);
    await expect(page.getByText(task.title, { exact: true })).toBeVisible();
    await expect(page.getByText('1/2 đã nộp')).toBeVisible();
    await page.goto('/ta/gradebook/' + classId);
    await page.getByRole('button', { name: 'Xem bài nộp' }).first().click();
    await expect(page.getByRole('dialog')).toContainText('QA translation');
    await page.getByRole('dialog').getByRole('spinbutton').fill('8.5');
    await page.getByRole('button', { name: 'Áp dụng vào bảng điểm' }).click();
    await page.getByRole('button', { name: 'Chưa nộp (0)' }).nth(1).click();
    await page.getByLabel('Nhận xét ' + first.email, { exact: true }).fill('QA private A');
    await page.getByLabel('Nhận xét ' + second.email, { exact: true }).fill('QA private B');
    await page.locator('tbody select').nth(1).selectOption('absent_excused');
    const save = async () => {
      const wait = page.waitForResponse(
        (r) => r.url().includes('/gradebook') && r.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Lưu toàn bộ bảng điểm' }).click();
      const res = await wait;
      expect(res.ok()).toBeTruthy();
      await expect(page.getByRole('button', { name: 'Xem trước Email' })).toBeVisible();
      return (await res.json()).sessionId;
    };
    const sessionId = await save();
    const file = await page.request.get('/api/admin/history?classId=' + classId);
    expect(file.ok()).toBeTruthy();
    const x = await import('xlsx');
    const book = x.read(await file.body());
    expect(book.SheetNames).toHaveLength(3);
    expect(x.utils.sheet_to_csv(book.Sheets['Lịch sử từng buổi'])).toContain('QA private A');
    const load = async () =>
      (await page.request.get('/api/' + path + '/gradebook?sessionId=' + sessionId)).json();
    const saved = await load();
    expect(saved.scoresMap[second.id][task.id].status).toBe('missing');
    const version = saved.version;
    const reportsPage = await page.context().newPage();
    await reportsPage.goto('/ta/reports?classId=' + classId);
    await reportsPage.getByLabel('Phạm vi báo cáo').selectOption(sessionId);
    await expect(reportsPage.getByRole('button', { name: /Gửi báo cáo hàng loạt/ })).toContainText('(2)');
    await reportsPage.getByRole('button', { name: 'Xem trước Email' }).click();
    await expect(reportsPage.frameLocator('iframe[title="Email Preview"]').locator('body')).toContainText(
      'QA private A',
    );
    await reportsPage.close();
    const history = await (await page.request.get('/api/' + path + '/gradebook?history=1')).json();
    expect(history.history[0].rows).toHaveLength(2);
    const base = { classId, sessionId, version };
    await submit();
    expect((await load()).scoresMap[first.id][task.id].manualScore).toBe(8.5);
    const previous = (await post('reports/send', { ...base, mode: 'preview', studentId: first.id })).html;
    expect(previous).toContain('8.5/10');
    expect(previous).toContain('QA private A');
    expect(previous).not.toContain('QA private B');
    expect(
      (await (await page.request.get('/api/reports/generate?classId=' + classId)).json()).reports,
    ).toHaveLength(0);
    const batch = await post('reports/send', {
      ...base,
      mode: 'batch',
      studentIds: [first.id, second.id],
      recipients: { [first.id]: first.parentEmail, [second.id]: second.parentEmail },
      taComment: 'wrong',
    });
    expect(batch.results.map((r: { status: string }) => r.status)).toEqual(['dry_run', 'dry_run']);
    const reports = (await (await page.request.get('/api/reports/generate?classId=' + classId)).json())
      .reports;
    expect(reports).toHaveLength(2);
    const b = reports.find((r: { studentId: string }) => r.studentId === second.id);
    expect(b.taComment).toBe('QA private B');
    const shared = (await (await student.request.get('/api/reports/share/' + b.shareToken)).json()).report;
    expect(shared.student.parentEmail).toBeUndefined();
    expect(shared.summary.attendance.attendanceRatePercent).toBe(0);
    expect(shared.summary.homework.completedCount).toBe(0);
    expect(shared.summary.testResults[0].status).toBe('missing');
    await page.getByPlaceholder('Điểm', { exact: true }).first().fill('9');
    expect(await save()).toBe(sessionId);
    expect(
      (
        await page.request.post('/api/reports/send', {
          data: { ...base, mode: 'preview', studentId: first.id },
        })
      ).status(),
    ).toBe(409);
    const live = await (await page.request.get('/api/' + path + '/gradebook?sessionId=new')).json();
    expect(live.scoresMap[first.id][task.id].manualScore).toBeNull();
    expect((await load()).scoresMap[first.id][task.id].manualScore).toBe(9);
  } finally {
    await student.close();
  }
});
test('TA inspects timing, solutions and wrong answers on a class webtest', async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.E2E_DRY_RUN !== '1', 'Dedicated local QA only');
  test.setTimeout(90000);
  await login(page, 'ta');
  const post = async (path: string, data: object) => {
    const result = await page.request.post('/api/' + path, { data });
    expect(result.ok(), path).toBeTruthy();
    return result.json();
  };
  const title = 'QA Review ' + Date.now();
  const { exam } = await post('exams/import', {
    title,
    section: 'math',
    bank: { questions: [{ type: 'spr', stem: 'Solve $x+2=6$', correct: '4', explAnswer: 'Subtract two.' }] },
  });
  const { classes } = await (await page.request.get('/api/classes')).json();
  const cls = classes.find((c: { members: { user: { email: string } }[] }) =>
    c.members.some((m) => m.user.email === credentials('student').email),
  );
  const { assignment } = await post('assignments', {
    classId: cls.id,
    taskType: 'webtest',
    title,
    examId: exam.id,
  });
  const student = await browser.newPage({ baseURL });
  try {
    await login(student, 'student');
    const { attempt, runnerPayload } = await (
      await student.request.post('/api/attempts', { data: { assignmentId: assignment.id } })
    ).json();
    const q = runnerPayload.questions[0].id;
    const graded = await student.request.post('/api/attempts/' + attempt.id, {
      data: { elapsedSec: 18, userAnswers: { [q]: '7' }, timeByQuestion: { [q]: 17 } },
    });
    expect(graded.ok()).toBeTruthy();
    await page.goto('/ta/assignments?classId=' + cls.id);
    await page.getByPlaceholder('Tìm bài, tên hoặc email').fill(title);
    await page.getByRole('button', { name: 'Xem bài làm' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Sai · 17 giây');
    await expect(dialog.locator('.katex').first()).toBeVisible();
    await dialog.getByText('Lời giải', { exact: true }).click();
    await expect(dialog.getByText('Subtract two.')).toBeVisible();
    const logs = async () => (await (await student.request.get('/api/error-logs')).json()).logs;
    const original = (await logs()).find((l: { questionId: string }) => l.questionId === q);
    expect(original).toBeTruthy();
    const review = await (
      await student.request.post('/api/error-logs/practice-set', { data: { errorLogIds: [original.id] } })
    ).json();
    const again = await (
      await student.request.post('/api/attempts', { data: { assignmentId: review.assignmentId } })
    ).json();
    expect(
      (
        await student.request.post('/api/attempts/' + again.attempt.id, {
          data: { elapsedSec: 10, userAnswers: { [again.runnerPayload.questions[0].id]: '4' } },
        })
      ).ok(),
    ).toBe(true);
    const after = (await logs()).find((l: { id: string }) => l.id === original.id);
    expect(after.stage).toBeGreaterThan(original.stage);
    expect(Date.parse(after.dueAt)).toBeGreaterThan(Date.now());
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  } finally {
    await student.close();
  }
});

test('Private mistake practice stays open on failed save and resumes the same attempt', async ({ page }) => {
  await login(page, 'student');
  await page.goto('/student/error-logs');
  const create = page.getByRole('button', { name: /Tạo đề luyện lại/ });
  await expect(create).toBeVisible();
  const started = page.waitForResponse(
    (r) => r.url().endsWith('/api/attempts') && r.request().method() === 'POST',
  );
  await create.click();
  const { attempt, runnerPayload } = await (await started).json();
  const data = await (await page.request.get('/api/assignments?library=1')).json();
  const row = data.assignments.find((a: { id: string }) => a.id === attempt.assignmentId);
  expect(row.assigned).toBe(false);
  expect(row.class.id).toBe('course-library');
  expect(data.practice.some((p: { id: string }) => p.id === 'practice-' + row.exam.id)).toBe(false);
  expect(runnerPayload.mode).toBe('exam');
  const frame = page.frameLocator('iframe[title="SAT Bluebook Runner"]');
  const leave = async () => {
    const exit = frame.locator('button[onclick="returnToTeacher(true)"]');
    if (!(await exit.isVisible())) await frame.locator('#more-btn').click();
    page.once('dialog', (d) => d.accept());
    await exit.click();
  };
  await expect(frame.locator('#more-btn')).toBeVisible({ timeout: 15000 });
  const endpoint = '**/api/attempts/' + attempt.id;
  await page.route(endpoint, (route) => route.abort());
  await leave();
  await expect(page.getByText(/Chưa lưu được tiến độ/)).toBeVisible();
  await page.unroute(endpoint);
  await leave();
  await expect(page).toHaveURL(/\/student$/);
  const resume = page.waitForResponse(
    (r) => r.url().endsWith('/api/attempts') && r.request().method() === 'POST',
  );
  await page.locator('article a[href="/exam/' + attempt.assignmentId + '"]').click();
  expect((await (await resume).json()).attempt.id).toBe(attempt.id);
});
test('Landing VI and EN create real leads and admin can follow up', async ({ page }) => {
  const label = 'QA Lead ' + Date.now();
  for (const lang of ['vi', 'en']) {
    await page.goto('/?lang=' + lang + '#register');
    const form = page.locator('#register form');
    if (lang === 'en') await form.locator('input[type=checkbox]').check();
    await form
      .locator('input[type=text]')
      .nth(0)
      .fill(label + lang);
    await form.locator('input[type=text]').nth(1).fill('qa@example.invalid');
    const saved = page.waitForResponse((r) => r.url().endsWith('/api/public/leads'));
    await form.locator('button[type=submit]').click();
    expect((await saved).status()).toBe(201);
    await expect(form).toHaveCount(0);
  }
  await login(page, 'admin');
  await page.goto('/admin/leads');
  await page.getByLabel('Nguồn đăng ký').selectOption('landing_en');
  const row = page.locator('form').filter({ hasText: label + 'en' });
  await expect(row).toBeVisible();
  await row.locator('select').selectOption('contacted');
  await row.locator('textarea').fill('QA callback');
  await row.getByRole('button', { name: 'Lưu' }).click();
  await expect(row.locator('output')).toHaveText('Đã lưu');
  await page.reload();
  await expect(row.locator('textarea')).toHaveValue('QA callback');
});
test('Student progress, vocabulary migration and staff access boundaries', async ({
  page,
  browser,
  baseURL,
}) => {
  await login(page, 'student');
  for (const url of ['admin/history?classId=invalid', 'admin/submission?id=invalid', 'admin/leads'])
    expect((await page.request.get('/api/' + url)).status()).toBe(403);
  const { courses, user } = await (await page.request.get('/api/student/courses')).json();
  const c = courses.find((c: { slug: string }) => c.slug === 'sat-mastery-1500');
  const lesson = c.sections
    .flatMap((s: { lessons: unknown[] }) => s.lessons)
    .find(
      (l: { lessonType: string; contentUrl: string }) =>
        l.contentUrl && ['video_embed', 'document_pdf'].includes(l.lessonType),
    );
  expect(lesson).toBeTruthy();
  const url = '/api/student/lessons/' + lesson.id + '/progress';
  const first = await page.request.post(url);
  expect(first.ok()).toBeTruthy();
  expect((await (await page.request.post(url)).json()).id).toBe((await first.json()).id);
  const me = await (await page.request.get('/api/auth/me')).json();
  const word = 'study' + Date.now();
  await page.evaluate(
    ({ key, word }) =>
      localStorage.setItem(
        key,
        JSON.stringify([
          { word, vietnamese: 'học', synonyms: [], antonyms: [], examples: [], quizzes: [], suggestions: [] },
        ]),
      ),
    { key: 'sat_vocab_' + me.user.id + '_history', word },
  );
  const loaded = page.waitForResponse(
    (r) => r.url().endsWith('/api/vocabulary/history') && r.request().method() === 'GET',
  );
  await page.goto('/student/vocab');
  expect((await (await loaded).json()).some((e: { word: string }) => e.word === word)).toBe(true);
  const other = await browser.newPage({ baseURL });
  try {
    await login(other, 'ta');
    expect((await other.request.get('/api/vocabulary/history')).status()).toBe(403);
    expect((await other.request.post(url)).status()).toBe(403);
    const admin = await (await other.request.get('/api/admin/courses/' + c.id)).json();
    expect(
      admin.progress.some(
        (r: { userId: string; lessonId: string }) => r.userId === me.user.id && r.lessonId === lesson.id,
      ),
    ).toBe(true);
    expect(admin.learners.some((l: { email: string }) => l.email === user.email)).toBe(true);
    await other.goto('/admin/qa');
    await expect(other.getByRole('heading', { name: 'Hỏi đáp & báo lỗi' })).toBeVisible();
  } finally {
    await other.close();
  }
  const device = await browser.newPage({ baseURL });
  try {
    await login(device, 'student');
    const history = await (await device.request.get('/api/vocabulary/history')).json();
    expect(history.some((e: { word: string }) => e.word === word)).toBe(true);
    expect((await device.request.delete('/api/vocabulary/history?word=' + word)).ok()).toBeTruthy();
  } finally {
    await device.close();
  }
});
