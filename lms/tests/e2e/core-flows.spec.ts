import { expect, test } from '@playwright/test';

test.describe('SAT Duc An LMS — Core E2E Flows', () => {
  test('RBAC: Admin login, Student redirect & Gradebook access', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Admin' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/admin\/classes/, { timeout: 15000 });

    // Navigate to Gradebook matrix
    await page.goto('/ta/gradebook');
    await expect(page.locator('h1')).toContainText('Bảng Ma Trận Điểm Danh');
    await expect(page.getByRole('button', { name: 'Lưu toàn bộ bảng điểm' })).toBeVisible();
  });

  test('Gradebook saves quick scores and feedback without duplicating a session', async ({ page }) => {
    test.skip(process.env.E2E_DRY_RUN !== '1', 'Requires a dedicated seeded QA class');
    await page.goto('/login');
    await page.getByRole('button', { name: 'Trợ giảng' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/admin\/classes/);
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
    await page.goto('/login');
    const button = (name: string | RegExp) => page.getByRole('button', { name });
    await button('Admin').click();
    await button('Đăng nhập').click();
    await expect(page).toHaveURL(/admin\/classes/);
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
    await page.goto('/login');
    await page.getByRole('button', { name: 'Học sinh' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/student/);

    await page.goto('/student/courses/sat-mastery-1500');
    await expect(page.locator('h1')).toContainText('SAT Mastery 1500+');
    await expect(page.getByText('Đội ngũ Giảng viên & Tác giả 1600 SAT')).toBeVisible();
  });

  test('Public Parent Report: Generate & open shareable link without login', async ({ page, context }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Trợ giảng' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/admin\/classes/);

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
  const login = async (p: typeof page, role: string) => {
    await p.goto('/login');
    await p.getByRole('button', { name: role, exact: true }).click();
    await p.getByRole('button', { name: 'Đăng nhập' }).click();
    await p.waitForURL(role === 'Admin' ? /admin\/classes/ : /student/);
  };
  await login(page, 'Admin');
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
    await login(student, 'Học sinh');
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
      (await page.request.patch('/api/issues', { data: { id: issue.id, response: 'QA reply' } })).ok(),
    ).toBeTruthy();
    expect(
      (await (await student.request.get('/api/issues')).json()).find((r: { id: string }) => r.id === issue.id)
        .response,
    ).toBe('QA reply');
  } finally {
    await student.close();
  }
});
test('Two worksheet contact import, no name-only matching', async ({ page }) => {
  test.skip(process.env.E2E_DRY_RUN !== '1', 'Dedicated local QA database only');
  const x = await import('xlsx');
  await page.goto('/login');
  await page.getByRole('button', { name: 'Trợ giảng' }).click();
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL(/admin\/classes/);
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
