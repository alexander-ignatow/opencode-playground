import { describe, expect, it } from 'vitest';
import { strategyForReason } from './catalog.ts';
import type { ProcrastinationEntry } from './types.ts';
import {
  MESSAGES,
  isIsoUtcTimestamp,
  isReasonCode,
  isStoredAttempt,
  isStoredEntry,
  isUuid,
  validateTaskDescription,
} from './validation.ts';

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

describe('strategyForReason', () => {
  it('maps every catalog reason to its predefined strategy', () => {
    expect(strategyForReason('feeling_overwhelmed')?.strategyCode).toBe(
      'break_into_five_minute_step',
    );
    expect(strategyForReason('fear_of_failure')?.strategyCode).toBe(
      'write_imperfect_first_draft',
    );
    expect(strategyForReason('low_motivation')?.strategyCode).toBe('commit_to_two_minutes');
    expect(strategyForReason('not_knowing_where_to_start')?.strategyCode).toBe(
      'write_down_first_concrete_action',
    );
    expect(strategyForReason('tiredness')?.strategyCode).toBe('take_short_restorative_break');
  });
});

describe('isStoredAttempt', () => {
  const entry: ProcrastinationEntry = {
    id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    taskDescription: 'Finish the report',
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  };
  const validAttempt = {
    id: '8f14e45f-ea0a-4b1f-8e63-14b2a6d05e55',
    entryId: entry.id,
    strategyCode: 'write_imperfect_first_draft',
    feedback: null,
    feedbackRecordedAt: null,
  };

  it('accepts an unevaluated attempt for a kept entry', () => {
    expect(isStoredAttempt(validAttempt, [entry])).toBe(true);
  });

  it('accepts recorded feedback with a UTC timestamp', () => {
    expect(
      isStoredAttempt(
        {
          ...validAttempt,
          feedback: 'partially_helped',
          feedbackRecordedAt: '2026-11-25T12:34:00.000Z',
        },
        [entry],
      ),
    ).toBe(true);
  });

  it('rejects malformed, orphaned and mismatched attempts', () => {
    expect(isStoredAttempt(null, [entry])).toBe(false);
    expect(isStoredAttempt({ ...validAttempt, id: 'bad-id' }, [entry])).toBe(false);
    expect(isStoredAttempt({ ...validAttempt, entryId: 'bad-id' }, [entry])).toBe(false);
    expect(isStoredAttempt(validAttempt, [])).toBe(false);
    expect(isStoredAttempt({ ...validAttempt, strategyCode: 'commit_to_two_minutes' }, [entry])).toBe(
      false,
    );
    expect(isStoredAttempt({ ...validAttempt, feedback: 'unknown' }, [entry])).toBe(false);
    expect(
      isStoredAttempt(
        { ...validAttempt, feedback: null, feedbackRecordedAt: '2026-11-25T12:34:00.000Z' },
        [entry],
      ),
    ).toBe(false);
    expect(
      isStoredAttempt(
        { ...validAttempt, feedback: 'helped', feedbackRecordedAt: null },
        [entry],
      ),
    ).toBe(false);
  });
});
