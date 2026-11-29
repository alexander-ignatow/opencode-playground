import { expect, test } from '@playwright/test';

test('the frontend loads and the version endpoint responds', async ({ page, request }) => {
  // Check the API directly; the page no longer displays the version.
  const apiResponse = await request.get('/api/version');
  expect(apiResponse.ok()).toBe(true);
  const { name, version } = (await apiResponse.json()) as { name: string; version: string };
  expect(name).toBeTruthy();
  expect(version).toMatch(/^\d+\.\d+\.\d+/);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Understand what keeps you from starting',
  );
});
