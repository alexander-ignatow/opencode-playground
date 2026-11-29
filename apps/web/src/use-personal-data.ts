// Owns personal Procrastination Entries, storage warnings and the entry
// handler. Personal records never leave the browser.

import { useState } from 'react';
import { loadPersonalEntries, savePersonalEntries } from './storage.ts';
import { OWNER_ID, type ProcrastinationEntry, type ReasonCode } from './types.ts';
import { MESSAGES } from './validation.ts';

export interface PersonalData {
  entries: ProcrastinationEntry[];
  warnings: string[];
  addEntry: (taskDescription: string, reason: ReasonCode) => void;
}

export function usePersonalData(): PersonalData {
  const [initial] = useState(() => loadPersonalEntries());
  const [entries, setEntries] = useState<ProcrastinationEntry[]>(initial.entries);
  const [warnings, setWarnings] = useState<string[]>(() => {
    const messages: string[] = [];
    if (initial.unavailable) messages.push(MESSAGES.storageUnavailable);
    if (initial.corrupted) messages.push(MESSAGES.corruptedData);
    return messages;
  });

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

  return { entries, warnings, addEntry };
}
