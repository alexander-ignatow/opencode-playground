import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import { ATTEMPTS_STORAGE_KEY } from './storage.ts';
import type { DemoEntry, ProcrastinationEntry, StrategyAttempt } from './types.ts';
import { isUuid, MESSAGES } from './validation.ts';

const STORAGE_KEY = 'unstuck.personalEntries.v1';

function demoResponse(entries: DemoEntry[], status = 200) {
  return new Response(JSON.stringify({ entries }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockDemoFetch(entries: DemoEntry[] = [], status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(demoResponse(entries, status));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function demoEntries(count: number): DemoEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `3f2504e0-4f89-41d3-9a0c-0305e82c330${index.toString().padStart(2, '0')}`,
    taskDescription: `Fictional task ${index + 1}`,
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-01T00:00:00.000Z',
    ownerId: 'public_demo',
  }));
}

function storedEntries(): ProcrastinationEntry[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === null ? [] : (JSON.parse(raw) as ProcrastinationEntry[]);
}

function storedAttempts(): StrategyAttempt[] {
  const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
  return raw === null ? [] : (JSON.parse(raw) as StrategyAttempt[]);
}

async function createEntry(description = 'Finish the report', reason = 'fear_of_failure') {
  fillForm(description, reason);
  submitForm();
}

async function renderApp() {
  const result = render(<App />);
  // Flush the Demo Data request so React state updates happen inside act().
  await act(async () => {});
  return result;
}

function fillForm(description: string, reason: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Task Description' }), {
    target: { value: description },
  });
  fireEvent.change(screen.getByRole('combobox', { name: 'Procrastination Reason' }), {
    target: { value: reason },
  });
}

function submitForm() {
  fireEvent.click(screen.getByRole('button', { name: 'Record entry' }));
}

describe('Story 1 — Record procrastination', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T12:00:00.000Z'));
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores a trimmed entry with the fixed clock and keeps it after a refresh', async () => {
    mockDemoFetch();
    const { unmount } = await renderApp();

    fillForm('  Finish the report  ', 'fear_of_failure');
    submitForm();

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    const demoData = screen.getByRole('region', { name: 'Demo Data' });
    expect(within(myEntries).getByText('Finish the report')).toBeInTheDocument();
    expect(within(demoData).queryByText('Finish the report')).not.toBeInTheDocument();

    const stored = storedEntries();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      taskDescription: 'Finish the report',
      procrastinationReason: 'fear_of_failure',
      recordedAt: '2026-11-25T12:00:00.000Z',
      ownerId: 'public_demo',
    });
    expect(isUuid(stored[0].id)).toBe(true);

    unmount();
    await renderApp();
    expect(within(screen.getByRole('region', { name: 'My entries' })).getByText('Finish the report')).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(1);
  });

  it('shows the exact description errors and stores nothing', async () => {
    mockDemoFetch();
    await renderApp();

    fireEvent.change(screen.getByRole('textbox', { name: 'Task Description' }), {
      target: { value: '   ' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Procrastination Reason' }), {
      target: { value: 'fear_of_failure' },
    });
    submitForm();
    expect(screen.getByText(MESSAGES.emptyDescription)).toBeInTheDocument();
    expect(screen.getByText(MESSAGES.emptyEntries)).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(0);

    fireEvent.change(screen.getByRole('textbox', { name: 'Task Description' }), {
      target: { value: 'a'.repeat(501) },
    });
    submitForm();
    expect(screen.getByText(MESSAGES.tooLongDescription)).toBeInTheDocument();
    expect(screen.getByText(MESSAGES.emptyEntries)).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(0);
  });

  it('requires a reason and keeps the form usable afterwards', async () => {
    mockDemoFetch();
    await renderApp();

    fillForm('Finish the report', '');
    submitForm();
    expect(screen.getByText(MESSAGES.missingReason)).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(0);

    fillForm('Finish the report', 'fear_of_failure');
    submitForm();
    expect(screen.queryByText(MESSAGES.missingReason)).not.toBeInTheDocument();
    expect(storedEntries()).toHaveLength(1);
    expect(screen.getByText('Finish the report')).toBeInTheDocument();
  });

  it('shows 14 read-only Demo Data entries and a separate empty My entries section', async () => {
    mockDemoFetch(demoEntries(14));
    await renderApp();

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    const demoData = screen.getByRole('region', { name: 'Demo Data' });
    expect(within(myEntries).getByText(MESSAGES.emptyEntries)).toBeInTheDocument();
    expect(within(demoData).getAllByRole('listitem')).toHaveLength(14);
    expect(within(demoData).queryAllByRole('button')).toHaveLength(0);
    expect(within(demoData).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(demoData).queryAllByRole('combobox')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'My entries', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Demo Data', level: 2 })).toBeInTheDocument();
  });

  it('keeps personal data usable while Demo Data is loading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)));
    await renderApp();

    const demoData = screen.getByRole('region', { name: 'Demo Data' });
    expect(within(demoData).getByText(MESSAGES.demoLoading)).toBeInTheDocument();
    expect(within(demoData).queryAllByRole('listitem')).toHaveLength(0);

    fillForm('Finish the report', 'fear_of_failure');
    submitForm();
    expect(screen.getByText('Finish the report')).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(1);
  });

  it('keeps personal data usable when the Demo Data request fails', async () => {
    mockDemoFetch([], 500);
    await renderApp();

    const demoData = screen.getByRole('region', { name: 'Demo Data' });
    expect(within(demoData).getByText(MESSAGES.demoError)).toBeInTheDocument();
    expect(within(demoData).queryAllByRole('listitem')).toHaveLength(0);

    fillForm('Finish the report', 'fear_of_failure');
    submitForm();
    expect(screen.getByText('Finish the report')).toBeInTheDocument();
    expect(storedEntries()).toHaveLength(1);
  });

  it('shows the storage warning once and keeps the entry in memory when storage is full', async () => {
    mockDemoFetch();
    const setItem = vi.fn(() => {
      throw new Error('storage full');
    });
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem,
      clear: () => undefined,
    });
    await renderApp();

    fillForm('Finish the report', 'fear_of_failure');
    submitForm();

    expect(screen.getByText('Finish the report')).toBeInTheDocument();
    expect(screen.getAllByText(MESSAGES.storageUnavailable)).toHaveLength(1);
    expect(setItem).toHaveBeenCalledOnce();
  });

  it('skips corrupted stored entries and shows the warning', async () => {
    mockDemoFetch();
    localStorage.setItem(STORAGE_KEY, '{not json');
    await renderApp();

    expect(screen.getByText(MESSAGES.corruptedData)).toBeInTheDocument();
    expect(screen.getByText(MESSAGES.emptyEntries)).toBeInTheDocument();

    fillForm('Finish the report', 'fear_of_failure');
    submitForm();
    expect(screen.getByText('Finish the report')).toBeInTheDocument();
  });
});

describe('Story 2 — Get a strategy', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T12:00:00.000Z'));
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('offers Get strategy with no suggestion or feedback choices before an attempt exists', async () => {
    mockDemoFetch();
    await renderApp();
    await createEntry();

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    expect(within(myEntries).getByRole('button', { name: 'Get strategy' })).toBeInTheDocument();
    expect(within(myEntries).queryByText('Write an imperfect first draft')).not.toBeInTheDocument();
    expect(within(myEntries).queryAllByRole('radio')).toHaveLength(0);
    expect(storedAttempts()).toHaveLength(0);
  });

  it('stores exactly one mapped Strategy Attempt and shows the suggestion', async () => {
    const fetchMock = mockDemoFetch();
    await renderApp();
    await createEntry();

    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    expect(within(myEntries).getByText('Write an imperfect first draft')).toBeInTheDocument();
    expect(within(myEntries).queryByRole('button', { name: 'Get strategy' })).not.toBeInTheDocument();
    expect(within(myEntries).getAllByRole('radio')).toHaveLength(3);

    const stored = storedAttempts();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toEqual({
      id: expect.any(String),
      entryId: storedEntries()[0].id,
      strategyCode: 'write_imperfect_first_draft',
      feedback: null,
      feedbackRecordedAt: null,
    });
    expect(isUuid(stored[0].id)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/demo/entries', {
      signal: expect.any(AbortSignal),
    });
  });

  it('keeps the same suggestion without a second attempt after a refresh', async () => {
    mockDemoFetch();
    const { unmount } = await renderApp();
    await createEntry();
    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));
    const originalAttempt = storedAttempts()[0];

    unmount();
    await renderApp();

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    expect(within(myEntries).getByText('Write an imperfect first draft')).toBeInTheDocument();
    expect(within(myEntries).queryByRole('button', { name: 'Get strategy' })).not.toBeInTheDocument();
    expect(storedAttempts()).toEqual([originalAttempt]);
  });

  it('shows the suggestion in memory without persisting it when storage is unavailable', async () => {
    mockDemoFetch();
    const written = new Map<string, string>();
    const setItem = vi.fn((key: string, value: string) => {
      if (key === ATTEMPTS_STORAGE_KEY) throw new Error('storage full');
      written.set(key, value);
    });
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => written.get(key) ?? null,
      setItem,
      clear: () => written.clear(),
    });
    await renderApp();
    await createEntry();

    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    const myEntries = screen.getByRole('region', { name: 'My entries' });
    expect(within(myEntries).getByText('Write an imperfect first draft')).toBeInTheDocument();
    expect(within(myEntries).getAllByRole('radio')).toHaveLength(3);
    expect(within(myEntries).queryByRole('button', { name: 'Get strategy' })).not.toBeInTheDocument();
    expect(screen.getAllByText(MESSAGES.storageUnavailable)).toHaveLength(1);
    expect(written.has(ATTEMPTS_STORAGE_KEY)).toBe(false);
  });

  it('uses the catalog strategy for another reason', async () => {
    mockDemoFetch();
    await renderApp();
    await createEntry('Prepare for the exam', 'tiredness');

    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    expect(screen.getByText('Take a short restorative break')).toBeInTheDocument();
    expect(storedAttempts()[0].strategyCode).toBe('take_short_restorative_break');
  });

  it('creates one attempt for each of two entries in the same session', async () => {
    mockDemoFetch();
    await renderApp();
    await createEntry('Finish the report', 'fear_of_failure');
    await createEntry('Prepare for the exam', 'tiredness');

    const buttons = screen.getAllByRole('button', { name: 'Get strategy' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    expect(screen.getByText('Write an imperfect first draft')).toBeInTheDocument();
    expect(screen.getByText('Take a short restorative break')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Get strategy' })).toHaveLength(0);
    expect(storedAttempts()).toHaveLength(2);
  });

  it('shows the warning once when storage is unavailable at load and the attempt write fails', async () => {
    mockDemoFetch();
    const setItem = vi.fn(() => {
      throw new Error('storage full');
    });
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage blocked');
      },
      setItem,
      clear: () => undefined,
    });
    await renderApp();
    await createEntry();
    expect(screen.getAllByText(MESSAGES.storageUnavailable)).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    expect(screen.getAllByText(MESSAGES.storageUnavailable)).toHaveLength(1);
    expect(screen.getByText('Write an imperfect first draft')).toBeInTheDocument();
  });

  it('warns about corrupted attempts and keeps entries interactive', async () => {
    mockDemoFetch();
    const entry: ProcrastinationEntry = {
      id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
      taskDescription: 'Finish the report',
      procrastinationReason: 'fear_of_failure',
      recordedAt: '2026-11-25T12:00:00.000Z',
      ownerId: 'public_demo',
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    localStorage.setItem(ATTEMPTS_STORAGE_KEY, '{not json');
    await renderApp();

    expect(screen.getByText(MESSAGES.corruptedData)).toBeInTheDocument();
    expect(screen.getByText('Finish the report')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Get strategy' }));

    expect(screen.getByText('Write an imperfect first draft')).toBeInTheDocument();
    expect(storedAttempts()).toEqual([
      expect.objectContaining({ entryId: entry.id, strategyCode: 'write_imperfect_first_draft' }),
    ]);
  });
});
