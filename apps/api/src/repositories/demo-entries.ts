import { Pool } from 'pg';
import type {
  DemoDataEntry,
  OwnerId,
  ReasonCode,
  StrategyAttempt,
  StrategyCode,
  StrategyFeedback,
} from '../types/demo-entries.ts';

export interface DemoEntriesRepository {
  findAll(): Promise<DemoDataEntry[]>;
}

// Raw SQL rows before the TIMESTAMPTZ(3) Date values are mapped to the ISO strings
// required by the API contract. seed_key is deliberately not selected.
export type DemoEntryRow = {
  id: string;
  task_description: string;
  procrastination_reason: ReasonCode;
  recorded_at: Date;
  owner_id: OwnerId;
};

export type DemoAttemptRow = {
  id: string;
  entry_id: string;
  strategy_code: StrategyCode;
  feedback: Exclude<StrategyFeedback, null> | null;
  feedback_recorded_at: Date | null;
};

const ENTRIES_QUERY = `
  SELECT id, task_description, procrastination_reason, recorded_at, owner_id
  FROM demo_procrastination_entries
  ORDER BY recorded_at ASC, seed_key ASC
`;

const ATTEMPTS_QUERY = `
  SELECT id, entry_id, strategy_code, feedback, feedback_recorded_at
  FROM demo_strategy_attempts
  WHERE entry_id = ANY($1::uuid[])
  ORDER BY entry_id ASC
`;

// The Pool is created on the first findAll so importing this module (and importing
// the Express app in tests) needs neither DATABASE_URL nor a live connection.
let pool: Pool | undefined;

function getPool(): Pool {
  if (pool === undefined) {
    const connectionString = process.env.DATABASE_URL;
    if (typeof connectionString !== 'string' || connectionString.trim() === '') {
      throw new Error('DATABASE_URL is not set.');
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

export function mapDemoRows(
  entryRows: DemoEntryRow[],
  attemptRows: DemoAttemptRow[],
): DemoDataEntry[] {
  const attemptsByEntry = new Map<string, StrategyAttempt>();

  for (const row of attemptRows) {
    attemptsByEntry.set(row.entry_id, {
      id: row.id,
      entryId: row.entry_id,
      strategyCode: row.strategy_code,
      feedback: row.feedback,
      feedbackRecordedAt:
        row.feedback_recorded_at === null ? null : row.feedback_recorded_at.toISOString(),
    });
  }

  return entryRows.map((row) => ({
    id: row.id,
    taskDescription: row.task_description,
    procrastinationReason: row.procrastination_reason,
    recordedAt: row.recorded_at.toISOString(),
    ownerId: row.owner_id,
    strategyAttempt: attemptsByEntry.get(row.id) ?? null,
  }));
}

export function createPgDemoEntriesRepository(): DemoEntriesRepository {
  return {
    async findAll(): Promise<DemoDataEntry[]> {
      const activePool = getPool();
      const entriesResult = await activePool.query<DemoEntryRow>(ENTRIES_QUERY, []);
      const entryIds = entriesResult.rows.map((row) => row.id);
      const attemptsResult = await activePool.query<DemoAttemptRow>(ATTEMPTS_QUERY, [entryIds]);
      return mapDemoRows(entriesResult.rows, attemptsResult.rows);
    },
  };
}

function copyEntry(entry: DemoDataEntry): DemoDataEntry {
  const attempt = entry.strategyAttempt;
  return {
    id: entry.id,
    taskDescription: entry.taskDescription,
    procrastinationReason: entry.procrastinationReason,
    recordedAt: entry.recordedAt,
    ownerId: entry.ownerId,
    strategyAttempt: attempt === null
      ? null
      : {
          id: attempt.id,
          entryId: attempt.entryId,
          strategyCode: attempt.strategyCode,
          feedback: attempt.feedback,
          feedbackRecordedAt: attempt.feedbackRecordedAt,
        },
  };
}

export function createInMemoryDemoEntriesRepository(
  entries: DemoDataEntry[],
): DemoEntriesRepository {
  const stored = entries.map(copyEntry);

  return {
    async findAll(): Promise<DemoDataEntry[]> {
      return stored.map(copyEntry);
    },
  };
}
