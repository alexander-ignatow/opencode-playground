// Browser-only storage for personal Procrastination Entries. Nothing here
// sends data to the API or Neon.

import type { ProcrastinationEntry } from './types.ts';
import { isStoredEntry } from './validation.ts';

const STORAGE_KEY = 'unstuck.personalEntries.v1';

export interface LoadedPersonalEntries {
  entries: ProcrastinationEntry[];
  corrupted: boolean;
  unavailable: boolean;
}

export function loadPersonalEntries(): LoadedPersonalEntries {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { entries: [], corrupted: false, unavailable: true };
  }

  if (raw === null) return { entries: [], corrupted: false, unavailable: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { entries: [], corrupted: true, unavailable: false };
  }

  if (!Array.isArray(parsed)) return { entries: [], corrupted: true, unavailable: false };

  const entries: ProcrastinationEntry[] = [];
  const seenIds = new Set<string>();
  let corrupted = false;

  for (const candidate of parsed) {
    if (!isStoredEntry(candidate) || seenIds.has(candidate.id)) {
      corrupted = true;
      continue;
    }
    seenIds.add(candidate.id);
    entries.push(candidate);
  }

  return { entries, corrupted, unavailable: false };
}

export function savePersonalEntries(entries: ProcrastinationEntry[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
