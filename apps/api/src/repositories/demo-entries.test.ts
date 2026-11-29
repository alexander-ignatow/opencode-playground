import { describe, expect, it } from 'vitest';
import type { DemoDataEntry } from '../types/demo-entries.ts';
import {
  createInMemoryDemoEntriesRepository,
  createPgDemoEntriesRepository,
  mapDemoRows,
  type DemoAttemptRow,
  type DemoEntryRow,
} from './demo-entries.ts';

const entryRows: DemoEntryRow[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    task_description: 'Finish the report',
    procrastination_reason: 'fear_of_failure',
    recorded_at: new Date('2026-11-25T00:00:00.123Z'),
    owner_id: 'public_demo',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    task_description: 'Read chapter three',
    procrastination_reason: 'feeling_overwhelmed',
    recorded_at: new Date('2026-11-24T00:00:00.000Z'),
    owner_id: 'public_demo',
  },
];

const attemptRows: DemoAttemptRow[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    entry_id: '11111111-1111-4111-8111-111111111111',
    strategy_code: 'write_imperfect_first_draft',
    feedback: null,
    feedback_recorded_at: null,
  },
];

describe('mapDemoRows', () => {
  it('maps Date columns to ISO strings, groups attempts and keeps null attempts', () => {
    expect(mapDemoRows(entryRows, attemptRows)).toEqual([
      {
        id: '11111111-1111-4111-8111-111111111111',
        taskDescription: 'Finish the report',
        procrastinationReason: 'fear_of_failure',
        recordedAt: '2026-11-25T00:00:00.123Z',
        ownerId: 'public_demo',
        strategyAttempt: {
          id: '22222222-2222-4222-8222-222222222222',
          entryId: '11111111-1111-4111-8111-111111111111',
          strategyCode: 'write_imperfect_first_draft',
          feedback: null,
          feedbackRecordedAt: null,
        },
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        taskDescription: 'Read chapter three',
        procrastinationReason: 'feeling_overwhelmed',
        recordedAt: '2026-11-24T00:00:00.000Z',
        ownerId: 'public_demo',
        strategyAttempt: null,
      },
    ]);
  });

  it('converts a recorded feedback Date to an ISO string with milliseconds', () => {
    const mapped = mapDemoRows(
      [entryRows[1]],
      [
        {
          id: '44444444-4444-4444-8444-444444444444',
          entry_id: '33333333-3333-4333-8333-333333333333',
          strategy_code: 'break_into_five_minute_step',
          feedback: 'helped',
          feedback_recorded_at: new Date('2026-11-26T00:00:00.456Z'),
        },
      ],
    );

    expect(mapped[0]?.strategyAttempt).toEqual({
      id: '44444444-4444-4444-8444-444444444444',
      entryId: '33333333-3333-4333-8333-333333333333',
      strategyCode: 'break_into_five_minute_step',
      feedback: 'helped',
      feedbackRecordedAt: '2026-11-26T00:00:00.456Z',
    });
  });
});

describe('createInMemoryDemoEntriesRepository', () => {
  const storedEntries: DemoDataEntry[] = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      taskDescription: 'Finish the report',
      procrastinationReason: 'fear_of_failure',
      recordedAt: '2026-11-25T00:00:00.000Z',
      ownerId: 'public_demo',
      strategyAttempt: {
        id: '22222222-2222-4222-8222-222222222222',
        entryId: '11111111-1111-4111-8111-111111111111',
        strategyCode: 'write_imperfect_first_draft',
        feedback: null,
        feedbackRecordedAt: null,
      },
    },
  ];

  it('returns ISO-string entries and does not expose stored objects for mutation', async () => {
    const repository = createInMemoryDemoEntriesRepository(storedEntries);

    const firstRead = await repository.findAll();
    expect(firstRead).toEqual(storedEntries);
    expect(firstRead[0]).not.toBe(storedEntries[0]);
    expect(firstRead[0]?.strategyAttempt).not.toBe(storedEntries[0]?.strategyAttempt);

    if (firstRead[0] && firstRead[0].strategyAttempt !== null) {
      firstRead[0].taskDescription = 'Mutated description';
      firstRead[0].strategyAttempt.feedback = 'not_helped';
    }

    expect(await repository.findAll()).toEqual(storedEntries);
  });
});

describe('createPgDemoEntriesRepository', () => {
  it('does not open a connection or require DATABASE_URL when created', () => {
    const previousUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    try {
      expect(() => createPgDemoEntriesRepository()).not.toThrow();
    } finally {
      if (previousUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = previousUrl;
      }
    }
  });
});
