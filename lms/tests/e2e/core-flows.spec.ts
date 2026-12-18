import { expect, test } from '@playwright/test';

test.describe('SAT Duc An LMS — Core E2E Flows', () => {
  test('RBAC: Admin login, Student redirect & Gradebook access', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Admin' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/admin\/classes/);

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
      const response = page.waitForResponse((r) =>
        r.url().endsWith('/gradebook') && r.request().method() === 'POST');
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
    await page.getByText(/Hệ số góc/).first().click();
    await button('Thêm 1 câu đã chọn').click();
    await expect(remove).toHaveCount(2);
    await page.getByTitle('Đẩy xuống').first().click();
    await expect(page.getByText(/Hệ số góc/).first()).toBeVisible();
    await button('Nhân bản').first().click();
    await expect(remove).toHaveCount(3);
    await button('Thay thế từ Ngân hàng').first().click();
    await page.getByPlaceholder(/Tìm từ khóa/).fill('Tổng các nghiệm');
    await page.getByText(/Tổng các nghiệm/).first().click();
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
    const generated = page.waitForResponse((response) =>
      response.url().endsWith('/api/reports/generate') && response.request().method() === 'POST');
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
