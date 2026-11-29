import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPersonalEntries, savePersonalEntries } from './storage.ts';
import type { ProcrastinationEntry } from './types.ts';
import { MESSAGES } from './validation.ts';

const STORAGE_KEY = 'unstuck.personalEntries.v1';

const entry: ProcrastinationEntry = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  taskDescription: 'Finish the report',
  procrastinationReason: 'fear_of_failure',
  recordedAt: '2026-11-25T12:00:00.000Z',
  ownerId: 'public_demo',
};

describe('personal browser storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts empty and round-trips saved entries', () => {
    expect(loadPersonalEntries()).toEqual({ entries: [], corrupted: false, unavailable: false });

    expect(savePersonalEntries([entry])).toBe(true);
    expect(loadPersonalEntries()).toEqual({
      entries: [entry],
      corrupted: false,
      unavailable: false,
    });
  });

  it('skips malformed records and continues with valid ones', () => {
    const broken = { ...entry, id: 'not-a-uuid' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, broken, entry]));

    expect(loadPersonalEntries()).toEqual({
      entries: [entry],
      corrupted: true,
      unavailable: false,
    });
  });

  it('reports unparseable stored data as corrupted', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');

    expect(loadPersonalEntries()).toEqual({
      entries: [],
      corrupted: true,
      unavailable: false,
    });
  });

  it('keeps entries in memory when storage is unavailable', () => {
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

    expect(loadPersonalEntries()).toEqual({ entries: [], corrupted: false, unavailable: true });
    expect(savePersonalEntries([entry])).toBe(false);
    expect(setItem).toHaveBeenCalledOnce();
    expect(MESSAGES.storageUnavailable).toContain('Changes will last only until you close this tab.');
  });
});
