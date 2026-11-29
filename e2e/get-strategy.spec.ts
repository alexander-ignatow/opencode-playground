import { expect, test } from '@playwright/test';

const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const ATTEMPTS_KEY = 'unstuck.strategyAttempts.v1';

interface StoredAttempt {
  id: string;
  entryId: string;
  strategyCode: string;
  feedback: string | null;
  feedbackRecordedAt: string | null;
}

async function recordEntry(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const myEntries = page.getByRole('region', { name: 'My entries' });
  await myEntries.getByRole('textbox', { name: 'Task Description' }).fill('Finish the report');
  await myEntries
    .getByRole('combobox', { name: 'Procrastination Reason' })
    .selectOption({ label: 'Fear of failure' });
  await myEntries.getByRole('button', { name: 'Record entry' }).click();
  return myEntries;
}

test('shows no suggestion before Get strategy and keeps one attempt after a refresh', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-25T12:00:00.000Z'));
  const myEntries = await recordEntry(page);

  await expect(myEntries.getByRole('button', { name: 'Get strategy' })).toBeVisible();
  await expect(myEntries.getByText('Write an imperfect first draft')).toHaveCount(0);
  await expect(myEntries.getByRole('radio')).toHaveCount(0);

  await myEntries.getByRole('button', { name: 'Get strategy' }).click();

  await expect(myEntries.getByText('Write an imperfect first draft')).toBeVisible();
  await expect(myEntries.getByRole('button', { name: 'Get strategy' })).toHaveCount(0);
  await expect(myEntries.getByRole('radio')).toHaveCount(3);

  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredAttempt[],
    ATTEMPTS_KEY,
  );
  const entryId = await page.evaluate((key) => {
    const entries = JSON.parse(localStorage.getItem(key) ?? '[]') as { id: string }[];
    return entries[0].id;
  }, ENTRIES_KEY);
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({
    id: expect.any(String),
    entryId,
    strategyCode: 'write_imperfect_first_draft',
    feedback: null,
    feedbackRecordedAt: null,
  });
  expect(stored[0].id).toMatch(/^[0-9a-f-]{36}$/i);

  await page.reload();
  const afterRefresh = page.getByRole('region', { name: 'My entries' });
  await expect(afterRefresh.getByText('Write an imperfect first draft')).toBeVisible();
  await expect(afterRefresh.getByRole('button', { name: 'Get strategy' })).toHaveCount(0);
  const afterReload = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredAttempt[],
    ATTEMPTS_KEY,
  );
  expect(afterReload).toEqual(stored);
});

test('shows the suggestion in memory and warns once when storage is unavailable', async ({
  page,
}) => {
  await page.addInitScript((attemptsKey) => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === attemptsKey) throw new Error('storage full');
      originalSetItem.call(this, key, value);
    };
  }, ATTEMPTS_KEY);

  const myEntries = await recordEntry(page);
  await myEntries.getByRole('button', { name: 'Get strategy' }).click();

  await expect(myEntries.getByText('Write an imperfect first draft')).toBeVisible();
  await expect(myEntries.getByRole('radio')).toHaveCount(3);
  await expect(
    myEntries.getByText(
      'Personal entries cannot be saved in this browser. Changes will last only until you close this tab.',
    ),
  ).toHaveCount(1);
  expect(await page.evaluate((key) => localStorage.getItem(key), ATTEMPTS_KEY)).toBeNull();
});
