import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

type StrategyFeedback = 'helped' | 'partially_helped' | 'not_helped' | null;
type OwnerId = 'public_demo';

// Mirrors the Reason -> Strategy mapping in docs/requirements.md §6.5.
export const reasonCatalog = {
  'Feeling overwhelmed': {
    reasonCode: 'feeling_overwhelmed',
    strategyLabel: 'Break the task into a five-minute step',
    strategyCode: 'break_into_five_minute_step',
  },
  'Fear of failure': {
    reasonCode: 'fear_of_failure',
    strategyLabel: 'Write an imperfect first draft',
    strategyCode: 'write_imperfect_first_draft',
  },
  'Low motivation': {
    reasonCode: 'low_motivation',
    strategyLabel: 'Commit to just two minutes',
    strategyCode: 'commit_to_two_minutes',
  },
  'Not knowing where to start': {
    reasonCode: 'not_knowing_where_to_start',
    strategyLabel: 'Write down the first concrete action',
    strategyCode: 'write_down_first_concrete_action',
  },
  Tiredness: {
    reasonCode: 'tiredness',
    strategyLabel: 'Take a short restorative break',
    strategyCode: 'take_short_restorative_break',
  },
} as const;

type ReasonLabel = keyof typeof reasonCatalog;
type ReasonCode = (typeof reasonCatalog)[ReasonLabel]['reasonCode'];
type StrategyCode = (typeof reasonCatalog)[ReasonLabel]['strategyCode'];

export interface MappedSeedAttempt {
  id: string;
  strategyCode: StrategyCode;
  feedback: StrategyFeedback;
  feedbackRecordedAt: string | null;
}

export interface MappedSeedEntry {
  seedKey: string;
  id: string;
  taskDescription: string;
  procrastinationReason: ReasonCode;
  recordedAt: string;
  ownerId: OwnerId;
  attempt: MappedSeedAttempt | null;
}

export interface SeedClient {
  query(text: string, values: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export interface SeedPoolClient extends SeedClient {
  release(): void;
}

export interface SeedPool {
  connect(): Promise<SeedPoolClient>;
  end(): Promise<void>;
}

export interface SeedResult {
  entries: number;
  attempts: number;
}

function fail(message: string): never {
  throw new Error(message);
}

function requireObject(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail(`${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string') return fail(`${field} must be a string.`);
  return value;
}

function requireNonEmptyString(value: unknown, field: string): string {
  const result = requireString(value, field);
  if (result.trim() === '') return fail(`${field} must not be empty.`);
  return result;
}

function requireSeedKey(value: unknown, field: string): string {
  const result = requireNonEmptyString(value, field);
  if (result !== result.trim()) return fail(`${field} must not have surrounding whitespace.`);
  return result;
}

function requireTaskDescription(value: unknown, field: string): string {
  const trimmed = requireString(value, field).trim();
  if (trimmed.length === 0) return fail(`${field} must not be empty.`);
  if (trimmed.length > 500) return fail(`${field} must be 500 characters or fewer.`);
  return trimmed;
}

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

function toUtcTimestamp(value: unknown, field: string): string {
  const dateOnly = requireString(value, field);
  if (!dateOnlyPattern.test(dateOnly)) {
    return fail(`${field} must be a date in YYYY-MM-DD format.`);
  }
  const iso = `${dateOnly}T00:00:00.000Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString() !== iso) {
    return fail(`${field} is not a valid calendar date.`);
  }
  return iso;
}

function isFeedback(value: unknown): value is Exclude<StrategyFeedback, null> {
  return value === 'helped' || value === 'partially_helped' || value === 'not_helped';
}

function requireFeedback(value: unknown, field: string): Exclude<StrategyFeedback, null> {
  if (!isFeedback(value)) {
    return fail(`${field} must be helped, partially_helped or not_helped.`);
  }
  return value;
}

export function mapSeedFixture(raw: unknown): MappedSeedEntry[] {
  const fixture = requireObject(raw, 'data/seed.json');
  if (!Array.isArray(fixture.procrastinationEntries)) {
    return fail('data/seed.json must contain a procrastinationEntries array.');
  }

  const seenKeys = new Set<string>();

  return fixture.procrastinationEntries.map((value, index) => {
    const label = `data/seed.json entry ${index + 1}`;
    const source = requireObject(value, label);
    const seedKey = requireSeedKey(source.seedKey, `${label} seedKey`);
    if (seenKeys.has(seedKey)) return fail(`${label} duplicates seedKey "${seedKey}".`);
    seenKeys.add(seedKey);

    const reasonLabel = requireNonEmptyString(
      source.procrastinationReason,
      `${label} procrastinationReason`,
    );
    if (!Object.hasOwn(reasonCatalog, reasonLabel)) {
      return fail(`${label} has an unknown procrastinationReason "${reasonLabel}".`);
    }
    const catalogEntry = reasonCatalog[reasonLabel as ReasonLabel];

    const entry: MappedSeedEntry = {
      seedKey,
      id: randomUUID(),
      taskDescription: requireTaskDescription(source.taskDescription, `${label} taskDescription`),
      procrastinationReason: catalogEntry.reasonCode,
      recordedAt: toUtcTimestamp(source.recordedOn, `${label} recordedOn`),
      ownerId: 'public_demo',
      attempt: null,
    };

    if (source.strategyAttempt !== null && source.strategyAttempt !== undefined) {
      const rawAttempt = requireObject(source.strategyAttempt, `${label} strategyAttempt`);
      const strategyLabel = requireNonEmptyString(rawAttempt.strategy, `${label} strategy`);
      if (strategyLabel !== catalogEntry.strategyLabel) {
        return fail(`${label} strategy "${strategyLabel}" does not match its reason.`);
      }

      const feedback = rawAttempt.feedback === null
        ? null
        : requireFeedback(rawAttempt.feedback, `${label} feedback`);
      const feedbackRecordedAt = rawAttempt.feedbackRecordedOn === null
        ? null
        : toUtcTimestamp(rawAttempt.feedbackRecordedOn, `${label} feedbackRecordedOn`);
      if ((feedback === null) !== (feedbackRecordedAt === null)) {
        return fail(`${label} must set feedback and feedbackRecordedOn together or leave both null.`);
      }

      entry.attempt = {
        id: randomUUID(),
        strategyCode: catalogEntry.strategyCode,
        feedback,
        feedbackRecordedAt,
      };
    }

    return entry;
  });
}

const seedFile = fileURLToPath(new URL('../../../data/seed.json', import.meta.url));

export function readSeedEntries(): MappedSeedEntry[] {
  return mapSeedFixture(JSON.parse(readFileSync(seedFile, 'utf8')) as unknown);
}

export async function seedDatabase(client: SeedClient, entries: MappedSeedEntry[]): Promise<SeedResult> {
  await client.query('BEGIN', []);
  try {
    let attempts = 0;

    for (const entry of entries) {
      const result = await client.query(
        `INSERT INTO demo_procrastination_entries
           (id, seed_key, task_description, procrastination_reason, recorded_at, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (seed_key) DO UPDATE
           SET task_description = EXCLUDED.task_description,
               procrastination_reason = EXCLUDED.procrastination_reason,
               recorded_at = EXCLUDED.recorded_at
         RETURNING id`,
        [
          entry.id,
          entry.seedKey,
          entry.taskDescription,
          entry.procrastinationReason,
          entry.recordedAt,
          entry.ownerId,
        ],
      );
      const entryId = result.rows[0]?.id;
      if (typeof entryId !== 'string') {
        throw new Error(`Entry upsert did not return an id for seedKey "${entry.seedKey}".`);
      }

      if (entry.attempt !== null) {
        await client.query(
          `INSERT INTO demo_strategy_attempts
             (id, entry_id, strategy_code, feedback, feedback_recorded_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (entry_id) DO UPDATE
             SET strategy_code = EXCLUDED.strategy_code,
                 feedback = EXCLUDED.feedback,
                 feedback_recorded_at = EXCLUDED.feedback_recorded_at`,
          [
            entry.attempt.id,
            entryId,
            entry.attempt.strategyCode,
            entry.attempt.feedback,
            entry.attempt.feedbackRecordedAt,
          ],
        );
        attempts += 1;
      }
    }

    await client.query('COMMIT', []);
    return { entries: entries.length, attempts };
  } catch (error) {
    await client.query('ROLLBACK', []);
    throw error;
  }
}

export function getDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.DATABASE_URL;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('DATABASE_URL is not set. Add it to .env or the environment.');
  }
  return value;
}

function createPgSeedPool(connectionString: string): SeedPool {
  const pool = new Pool({ connectionString });

  return {
    async connect() {
      const client = await pool.connect();
      return {
        query: (text, values) => client.query(text, values),
        release: () => client.release(),
      };
    },
    async end() {
      await pool.end();
    },
  };
}

export async function main(pool: SeedPool = createPgSeedPool(getDatabaseUrl())): Promise<void> {
  const entries = readSeedEntries();
  let client: SeedPoolClient | undefined;

  try {
    const activeClient = await pool.connect();
    client = activeClient;

    const result = await seedDatabase(
      { query: (text, values) => activeClient.query(text, values) },
      entries,
    );
    console.log(`Seeded ${result.entries} Demo Data entries and ${result.attempts} Strategy Attempts.`);
  } finally {
    client?.release();
    await pool.end();
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
