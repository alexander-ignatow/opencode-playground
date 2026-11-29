// Owns personal Procrastination Entries, Strategy Attempts, storage warnings
// and the handlers that change them. Personal records never leave the browser.

import { useState } from 'react';
import { strategyForReason } from './catalog.ts';
import {
  loadPersonalEntries,
  loadStrategyAttempts,
  savePersonalEntries,
  saveStrategyAttempts,
} from './storage.ts';
import {
  OWNER_ID,
  type ProcrastinationEntry,
  type ReasonCode,
  type StrategyAttempt,
} from './types.ts';
import { MESSAGES } from './validation.ts';

export interface PersonalData {
  entries: ProcrastinationEntry[];
  attempts: StrategyAttempt[];
  warnings: string[];
  addEntry: (taskDescription: string, reason: ReasonCode) => void;
  addStrategyAttempt: (entryId: string) => void;
}

export function usePersonalData(): PersonalData {
  const [initial] = useState(() => {
    const loadedEntries = loadPersonalEntries();
    const loadedAttempts = loadStrategyAttempts(loadedEntries.entries);
    const messages: string[] = [];
    if (loadedEntries.unavailable || loadedAttempts.unavailable) {
      messages.push(MESSAGES.storageUnavailable);
    }
    if (loadedEntries.corrupted || loadedAttempts.corrupted) {
      messages.push(MESSAGES.corruptedData);
    }
    return {
      entries: loadedEntries.entries,
      attempts: loadedAttempts.attempts,
      warnings: [...new Set(messages)],
    };
  });

  const [entries, setEntries] = useState<ProcrastinationEntry[]>(initial.entries);
  const [attempts, setAttempts] = useState<StrategyAttempt[]>(initial.attempts);
  const [warnings, setWarnings] = useState<string[]>(initial.warnings);

  function showWarning(message: string) {
    setWarnings((current) => (current.includes(message) ? current : [...current, message]));
  }

  function addEntry(taskDescription: string, reason: ReasonCode) {
    const entry: ProcrastinationEntry = {
      id: crypto.randomUUID(),
      taskDescription,
      procrastinationReason: reason,
      recordedAt: new Date().toISOString(),
      ownerId: OWNER_ID,
    };
    const nextEntries = [...entries, entry];
    setEntries(nextEntries);

    if (!savePersonalEntries(nextEntries)) {
      showWarning(MESSAGES.storageUnavailable);
    }
  }

  function addStrategyAttempt(entryId: string) {
    if (attempts.some((attempt) => attempt.entryId === entryId)) return;

    const entry = entries.find((candidate) => candidate.id === entryId);
    const strategyCode = entry && strategyForReason(entry.procrastinationReason)?.strategyCode;
    if (!strategyCode) return;

    const attempt: StrategyAttempt = {
      id: crypto.randomUUID(),
      entryId,
      strategyCode,
      feedback: null,
      feedbackRecordedAt: null,
    };
    const nextAttempts = [...attempts, attempt];
    setAttempts(nextAttempts);

    if (!saveStrategyAttempts(nextAttempts)) {
      showWarning(MESSAGES.storageUnavailable);
    }
  }

  return { entries, attempts, warnings, addEntry, addStrategyAttempt };
}
