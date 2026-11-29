// Pure validation helpers and the exact UI strings from docs/requirements.md.

import { reasonCatalog, strategyForReason } from './catalog.ts';
import {
  OWNER_ID,
  type ProcrastinationEntry,
  type ReasonCode,
  type StrategyAttempt,
  type StrategyFeedback,
} from './types.ts';

export const MESSAGES = {
  emptyDescription: 'Enter a task description.',
  tooLongDescription: 'Task description must be 500 characters or fewer.',
  missingReason: 'Choose a procrastination reason.',
  storageUnavailable:
    'Personal entries cannot be saved in this browser. Changes will last only until you close this tab.',
  corruptedData: 'Some saved entries could not be read and were skipped.',
  emptyEntries: 'You have no saved entries yet.',
  demoLoading: 'Loading Demo Data...',
  demoError: 'Could not load Demo Data. Your entries are still available.',
} as const;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_UTC_MILLISECONDS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function validateTaskDescription(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return MESSAGES.emptyDescription;
  if (trimmed.length > 500) return MESSAGES.tooLongDescription;
  return null;
}

export function isReasonCode(value: string): value is ReasonCode {
  return reasonCatalog.some((option) => option.code === value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function isIsoUtcTimestamp(value: unknown): value is string {
  return typeof value === 'string' && ISO_UTC_MILLISECONDS_PATTERN.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isStoredEntry(value: unknown): value is ProcrastinationEntry {
  if (!isRecord(value)) return false;
  if (!isUuid(value.id)) return false;
  if (typeof value.taskDescription !== 'string') return false;
  if (value.taskDescription.trim() !== value.taskDescription) return false;
  if (value.taskDescription.length < 1 || value.taskDescription.length > 500) return false;
  if (typeof value.procrastinationReason !== 'string' || !isReasonCode(value.procrastinationReason)) {
    return false;
  }
  if (!isIsoUtcTimestamp(value.recordedAt)) return false;
  return value.ownerId === OWNER_ID;
}

export function isStrategyFeedback(value: unknown): value is StrategyFeedback {
  return value === 'helped' || value === 'partially_helped' || value === 'not_helped';
}

export function isStoredAttempt(
  value: unknown,
  entries: readonly ProcrastinationEntry[],
): value is StrategyAttempt {
  if (!isRecord(value)) return false;
  if (!isUuid(value.id)) return false;

  const entryId = value.entryId;
  if (!isUuid(entryId)) return false;
  const entry = entries.find((candidate) => candidate.id === entryId);
  if (!entry) return false;

  const expectedStrategyCode = strategyForReason(entry.procrastinationReason)?.strategyCode;
  if (value.strategyCode !== expectedStrategyCode) return false;

  if (value.feedback === null) return value.feedbackRecordedAt === null;
  if (!isStrategyFeedback(value.feedback)) return false;
  return isIsoUtcTimestamp(value.feedbackRecordedAt);
}
