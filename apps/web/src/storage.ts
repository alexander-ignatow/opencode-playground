// Browser-only storage for personal Procrastination Entries and Strategy
// Attempts. Nothing here sends data to the API or Neon.

import type { ProcrastinationEntry, StrategyAttempt } from './types.ts';
import { isStoredAttempt, isStoredEntry } from './validation.ts';

export const ENTRIES_STORAGE_KEY = 'unstuck.personalEntries.v1';
export const ATTEMPTS_STORAGE_KEY = 'unstuck.strategyAttempts.v1';

export interface LoadedPersonalEntries {
  entries: ProcrastinationEntry[];
  corrupted: boolean;
  unavailable: boolean;
}

export interface LoadedStrategyAttempts {
  attempts: StrategyAttempt[];
  corrupted: boolean;
  unavailable: boolean;
}

export function loadPersonalEntries(): LoadedPersonalEntries {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(ENTRIES_STORAGE_KEY);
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
    window.localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export function loadStrategyAttempts(
  entries: readonly ProcrastinationEntry[],
): LoadedStrategyAttempts {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
  } catch {
    return { attempts: [], corrupted: false, unavailable: true };
  }

  if (raw === null) return { attempts: [], corrupted: false, unavailable: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { attempts: [], corrupted: true, unavailable: false };
  }

  if (!Array.isArray(parsed)) return { attempts: [], corrupted: true, unavailable: false };

  const attempts: StrategyAttempt[] = [];
  const seenIds = new Set<string>();
  const seenEntryIds = new Set<string>();
  let corrupted = false;

  for (const candidate of parsed) {
    if (
      !isStoredAttempt(candidate, entries) ||
      seenIds.has(candidate.id) ||
      seenEntryIds.has(candidate.entryId)
    ) {
      corrupted = true;
      continue;
    }
    seenIds.add(candidate.id);
    seenEntryIds.add(candidate.entryId);
    attempts.push(candidate);
  }

  return { attempts, corrupted, unavailable: false };
}

export function saveStrategyAttempts(attempts: StrategyAttempt[]): boolean {
  try {
    window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts));
    return true;
  } catch {
    return false;
  }
}
