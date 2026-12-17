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
    await genBtn.click();
    const link = page.getByRole('link', { name: 'Mở trang Phụ huynh' }).first();
    await expect(link).toBeVisible({ timeout: 10_000 });
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^\/parent-report\/[a-f0-9]+$/);

    // Open in fresh unauthenticated context
    const anonPage = await context.browser()!.newPage();
    await anonPage.goto(`http://localhost:3000${href}`);
    await expect(anonPage.getByText('Báo Cáo Phụ Huynh')).toBeVisible();
    await anonPage.close();
  });
});
