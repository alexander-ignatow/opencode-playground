import { describe, expect, it } from 'vitest';
import { MESSAGES, isIsoUtcTimestamp, isReasonCode, isStoredEntry, isUuid, validateTaskDescription } from './validation.ts';

describe('validateTaskDescription', () => {
  it('requires a non-blank description', () => {
    expect(validateTaskDescription('   ')).toBe(MESSAGES.emptyDescription);
    expect(validateTaskDescription('')).toBe(MESSAGES.emptyDescription);
  });

  it('limits the trimmed description to 500 characters', () => {
    expect(validateTaskDescription(`  ${'a'.repeat(500)}  `)).toBeNull();
    expect(validateTaskDescription('a'.repeat(501))).toBe(MESSAGES.tooLongDescription);
  });

  it('accepts a valid trimmed description', () => {
    expect(validateTaskDescription('  Finish the report  ')).toBeNull();
  });
});

describe('catalog guards', () => {
  it('accepts only catalog Reason Codes', () => {
    expect(isReasonCode('fear_of_failure')).toBe(true);
    expect(isReasonCode('unlisted_reason')).toBe(false);
  });

  it('recognizes UUIDs and UTC timestamps with milliseconds', () => {
    expect(isUuid('3f2504e0-4f89-41d3-9a0c-0305e82c3301')).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isIsoUtcTimestamp('2026-11-25T12:00:00.000Z')).toBe(true);
    expect(isIsoUtcTimestamp('2026-11-25T12:00:00Z')).toBe(false);
  });
});

describe('isStoredEntry', () => {
  const validEntry = {
    id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    taskDescription: 'Finish the report',
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  };

  it('accepts a complete stored entry', () => {
    expect(isStoredEntry(validEntry)).toBe(true);
  });

  it('rejects missing, malformed or untrimmed records', () => {
    expect(isStoredEntry(null)).toBe(false);
    expect(isStoredEntry({ ...validEntry, id: 'bad-id' })).toBe(false);
    expect(isStoredEntry({ ...validEntry, taskDescription: ' Finish the report' })).toBe(false);
    expect(isStoredEntry({ ...validEntry, procrastinationReason: 'unknown' })).toBe(false);
    expect(isStoredEntry({ ...validEntry, recordedAt: '2026-11-25' })).toBe(false);
    expect(isStoredEntry({ ...validEntry, ownerId: 'someone_else' })).toBe(false);
    expect(isStoredEntry({ ...validEntry, taskDescription: 'a'.repeat(501) })).toBe(false);
  });
});
