import { expect, test } from '@playwright/test';

const STORAGE_KEY = 'unstuck.personalEntries.v1';

interface StoredEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: string;
  recordedAt: string;
  ownerId: string;
}

test('records a Procrastination Entry and keeps it across a refresh', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-25T12:00:00.000Z'));
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const myEntries = page.getByRole('region', { name: 'My entries' });
  await myEntries.getByRole('textbox', { name: 'Task Description' }).fill('  Finish the report  ');
  await myEntries
    .getByRole('combobox', { name: 'Procrastination Reason' })
    .selectOption({ label: 'Fear of failure' });
  await myEntries.getByRole('button', { name: 'Record entry' }).click();

  await expect(myEntries.getByText('Finish the report')).toBeVisible();
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredEntry[],
    STORAGE_KEY,
  );
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({
    taskDescription: 'Finish the report',
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  });
  expect(stored[0].id).toMatch(/^[0-9a-f-]{36}$/i);

  await page.reload();
  await expect(
    page.getByRole('region', { name: 'My entries' }).getByText('Finish the report'),
  ).toBeVisible();
});

test('validates the form without storing anything', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const myEntries = page.getByRole('region', { name: 'My entries' });
  await myEntries.getByRole('button', { name: 'Record entry' }).click();
  await expect(myEntries.getByText('Enter a task description.')).toBeVisible();
  await expect(myEntries.getByText('Choose a procrastination reason.')).toBeVisible();
  await expect(myEntries.getByText('You have no saved entries yet.')).toBeVisible();

  await myEntries.getByRole('textbox', { name: 'Task Description' }).fill('a'.repeat(501));
  await myEntries
    .getByRole('combobox', { name: 'Procrastination Reason' })
    .selectOption({ label: 'Tiredness' });
  await myEntries.getByRole('button', { name: 'Record entry' }).click();
  await expect(myEntries.getByText('Task description must be 500 characters or fewer.')).toBeVisible();

  const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
  expect(stored).toBeNull();
});

test('does not require horizontal scrolling at either test viewport', async ({ page }) => {
  await page.goto('/');

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${viewport.width}px`).toBe(false);
  }
});

test('shows read-only Demo Data and stays usable when the request fails', async ({ page }) => {
  await page.goto('/');
  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await expect(demoData.getByRole('listitem')).toHaveCount(14);
  expect(await demoData.getByRole('button').count()).toBe(0);

  await page.route('**/api/demo/entries', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'DEMO_DATA_UNAVAILABLE', message: 'Could not load Demo Data.' },
      }),
    }),
  );
  await page.reload();

  await expect(
    demoData.getByText('Could not load Demo Data. Your entries are still available.'),
  ).toBeVisible();
  await expect(demoData.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Record entry' })).toBeEnabled();
});
