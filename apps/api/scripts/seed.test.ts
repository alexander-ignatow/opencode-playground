import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  getDatabaseUrl,
  main,
  mapSeedFixture,
  readSeedEntries,
  reasonCatalog,
  seedDatabase,
  type SeedClient,
  type SeedPool,
  type SeedPoolClient,
} from './seed.ts';

type StrategyFeedback = 'helped' | 'partially_helped' | 'not_helped' | null;
type ReasonLabel = keyof typeof reasonCatalog;

interface SeedStrategyAttempt {
  strategy: string;
  feedback: StrategyFeedback;
  feedbackRecordedOn: string | null;
}

interface SeedEntry {
  seedKey: string;
  taskDescription: string;
  procrastinationReason: string;
  recordedOn: string;
  strategyAttempt: SeedStrategyAttempt | null;
}

interface SeedFixture {
  procrastinationEntries: SeedEntry[];
}

const feedbackValues = ['helped', 'partially_helped', 'not_helped'];
const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
const seedFile = fileURLToPath(new URL('../../../data/seed.json', import.meta.url));
const fixture = JSON.parse(readFileSync(seedFile, 'utf8')) as SeedFixture;

function isDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false;
  const iso = `${value}T00:00:00.000Z`;
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.toISOString() === iso;
}

class StubSeedClient implements SeedClient {
  readonly calls: Array<{ text: string; values: unknown[] }> = [];
  failOnEntry = false;

  async query(text: string, values: unknown[] = []): Promise<{ rows: Array<Record<string, unknown>> }> {
    this.calls.push({ text, values });

    if (text.startsWith('INSERT INTO demo_procrastination_entries')) {
      if (this.failOnEntry) throw new Error('database unavailable');
      return { rows: [{ id: `db-${String(values[1])}` }] };
    }
    return { rows: [] };
  }
}

class StubPoolClient implements SeedPoolClient {
  readonly calls: Array<{ text: string; values: unknown[] }> = [];
  releaseCount = 0;
  readonly failOnEntry: boolean;

  constructor(failOnEntry = false) {
    this.failOnEntry = failOnEntry;
  }

  async query(text: string, values: unknown[] = []): Promise<{ rows: Array<Record<string, unknown>> }> {
    this.calls.push({ text, values });

    if (text.startsWith('INSERT INTO demo_procrastination_entries')) {
      if (this.failOnEntry) throw new Error('database unavailable');
      return { rows: [{ id: `db-${String(values[1])}` }] };
    }
    return { rows: [] };
  }

  release(): void {
    this.releaseCount += 1;
  }
}

class StubSeedPool implements SeedPool {
  readonly clients: StubPoolClient[] = [];
  endCount = 0;
  readonly failOnEntry: boolean;

  constructor(failOnEntry = false) {
    this.failOnEntry = failOnEntry;
  }

  async connect(): Promise<SeedPoolClient> {
    const client = new StubPoolClient(this.failOnEntry);
    this.clients.push(client);
    return client;
  }

  async end(): Promise<void> {
    this.endCount += 1;
  }
}

function validRow() {
  return {
    seedKey: 'demo-test',
    taskDescription: '  Finish the report  ',
    procrastinationReason: 'Fear of failure',
    recordedOn: '2026-11-25',
    strategyAttempt: {
      strategy: 'Write an imperfect first draft',
      feedback: 'helped',
      feedbackRecordedOn: '2026-11-26',
    },
  };
}

describe('data/seed.json fixture', () => {
  it('has 14 entries with unique, non-empty seed keys', () => {
    const keys = fixture.procrastinationEntries.map((entry) => entry.seedKey);

    expect(fixture.procrastinationEntries).toHaveLength(14);
    expect(keys.every((key) => typeof key === 'string' && key.trim().length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('has trimmed task descriptions of 1–500 characters and catalog reason labels', () => {
    for (const entry of fixture.procrastinationEntries) {
      expect(entry.taskDescription).toBe(entry.taskDescription.trim());
      expect(entry.taskDescription.length).toBeGreaterThan(0);
      expect(entry.taskDescription.length).toBeLessThanOrEqual(500);
      expect(Object.keys(reasonCatalog)).toContain(entry.procrastinationReason);
    }
  });

  it('has two entries without an attempt and one attempt without feedback', () => {
    const attempts = fixture.procrastinationEntries
      .map((entry) => entry.strategyAttempt)
      .filter((attempt): attempt is SeedStrategyAttempt => attempt !== null);

    expect(attempts).toHaveLength(12);
    expect(attempts.filter((attempt) => attempt.feedback === null)).toHaveLength(1);
  });

  it('uses valid date-only values and the strategy mapped to each reason', () => {
    for (const entry of fixture.procrastinationEntries) {
      expect(isDateOnly(entry.recordedOn)).toBe(true);

      const attempt = entry.strategyAttempt;
      if (attempt === null) continue;

      expect(attempt.strategy).toBe(
        reasonCatalog[entry.procrastinationReason as ReasonLabel]?.strategyLabel,
      );

      if (attempt.feedback === null) {
        expect(attempt.feedbackRecordedOn).toBeNull();
      } else {
        expect(feedbackValues).toContain(attempt.feedback);
        expect(isDateOnly(attempt.feedbackRecordedOn ?? '')).toBe(true);
      }
    }
  });
});

describe('mapSeedFixture', () => {
  it('maps labels and date-only values to stored codes and UTC timestamps', () => {
    const entries = readSeedEntries();

    expect(entries).toHaveLength(14);
    expect(entries[0]).toMatchObject({
      seedKey: 'demo-001',
      taskDescription: 'Start studying for a mathematics exam',
      procrastinationReason: 'feeling_overwhelmed',
      recordedAt: '2026-10-26T00:00:00.000Z',
      ownerId: 'public_demo',
      attempt: {
        strategyCode: 'break_into_five_minute_step',
        feedback: 'helped',
        feedbackRecordedAt: '2026-10-26T00:00:00.000Z',
      },
    });
    expect(entries.filter((entry) => entry.attempt !== null)).toHaveLength(12);
  });

  it('keeps entries without an attempt and unevaluated feedback as null', () => {
    const entries = readSeedEntries();

    expect(entries.filter((entry) => entry.attempt === null)).toHaveLength(2);
    expect(entries.find((entry) => entry.seedKey === 'demo-012')?.attempt).toMatchObject({
      feedback: null,
      feedbackRecordedAt: null,
    });
  });

  it('rejects a non-array root, duplicate seed keys and unknown reason labels', () => {
    expect(() => mapSeedFixture({})).toThrow(/procrastinationEntries array/);

    const row = validRow();
    expect(() => mapSeedFixture({ procrastinationEntries: [row, row] })).toThrow(/duplicates seedKey/);
    expect(() =>
      mapSeedFixture({
        procrastinationEntries: [{ ...row, procrastinationReason: 'Unknown reason' }],
      }),
    ).toThrow(/unknown procrastinationReason/);
  });

  it('rejects mismatched strategies, invalid dates and feedback/date mismatch', () => {
    const row = validRow();

    expect(() =>
      mapSeedFixture({
        procrastinationEntries: [
          {
            ...row,
            strategyAttempt: { ...row.strategyAttempt, strategy: 'Commit to just two minutes' },
          },
        ],
      }),
    ).toThrow(/does not match its reason/);
    expect(() =>
      mapSeedFixture({ procrastinationEntries: [{ ...row, recordedOn: '25-11-2026' }] }),
    ).toThrow(/YYYY-MM-DD/);
    expect(() =>
      mapSeedFixture({
        procrastinationEntries: [
          { ...row, strategyAttempt: { ...row.strategyAttempt, feedback: null } },
        ],
      }),
    ).toThrow(/both null/);
  });

  it('rejects empty or overlong task descriptions', () => {
    const row = validRow();

    expect(() =>
      mapSeedFixture({ procrastinationEntries: [{ ...row, taskDescription: '   ' }] }),
    ).toThrow(/must not be empty/);
    expect(() =>
      mapSeedFixture({ procrastinationEntries: [{ ...row, taskDescription: 'x'.repeat(501) }] }),
    ).toThrow(/500 characters or fewer/);
  });
});

describe('seedDatabase', () => {
  it('upserts entries and attempts in one transaction using immutable seed keys', async () => {
    const client = new StubSeedClient();
    const result = await seedDatabase(client, readSeedEntries());

    expect(result).toEqual({ entries: 14, attempts: 12 });
    expect(client.calls[0]?.text).toBe('BEGIN');
    expect(client.calls.at(-1)?.text).toBe('COMMIT');

    const entryInserts = client.calls.filter((call) =>
      call.text.includes('INSERT INTO demo_procrastination_entries'),
    );
    const attemptInserts = client.calls.filter((call) =>
      call.text.includes('INSERT INTO demo_strategy_attempts'),
    );

    expect(entryInserts).toHaveLength(14);
    expect(attemptInserts).toHaveLength(12);
    expect(entryInserts.every((call) => call.text.includes('ON CONFLICT (seed_key) DO UPDATE'))).toBe(
      true,
    );
    expect(attemptInserts.every((call) => call.text.includes('ON CONFLICT (entry_id) DO UPDATE'))).toBe(
      true,
    );
    expect(attemptInserts[0]?.values[1]).toBe('db-demo-001');
  });

  it('rolls back and rethrows when an entry upsert fails', async () => {
    const client = new StubSeedClient();
    client.failOnEntry = true;

    await expect(seedDatabase(client, readSeedEntries())).rejects.toThrow('database unavailable');
    expect(client.calls.at(-1)?.text).toBe('ROLLBACK');
  });
});

describe('main', () => {
  it('uses one checked-out client for BEGIN, upserts and COMMIT, then releases it', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const pool = new StubSeedPool();

    try {
      await main(pool);
      expect(log).toHaveBeenCalledWith('Seeded 14 Demo Data entries and 12 Strategy Attempts.');
    } finally {
      log.mockRestore();
    }

    expect(pool.clients).toHaveLength(1);
    expect(pool.endCount).toBe(1);

    const client = pool.clients[0];
    expect(client?.releaseCount).toBe(1);
    expect(client?.calls[0]?.text).toBe('BEGIN');
    expect(client?.calls.at(-1)?.text).toBe('COMMIT');
    expect(client?.calls.filter((call) =>
      call.text.includes('INSERT INTO demo_procrastination_entries'),
    )).toHaveLength(14);
    expect(client?.calls.filter((call) =>
      call.text.includes('INSERT INTO demo_strategy_attempts'),
    )).toHaveLength(12);
  });

  it('rolls back and releases the same client when an upsert fails', async () => {
    const pool = new StubSeedPool(true);

    await expect(main(pool)).rejects.toThrow('database unavailable');

    expect(pool.clients).toHaveLength(1);
    expect(pool.endCount).toBe(1);

    const client = pool.clients[0];
    expect(client?.calls.at(-1)?.text).toBe('ROLLBACK');
    expect(client?.releaseCount).toBe(1);
  });
});

describe('getDatabaseUrl', () => {
  it('reads DATABASE_URL from the provided environment', () => {
    expect(getDatabaseUrl({ DATABASE_URL: 'postgresql://example' })).toBe('postgresql://example');
  });

  it('fails clearly when DATABASE_URL is missing or blank', () => {
    expect(() => getDatabaseUrl({})).toThrow(/DATABASE_URL/);
    expect(() => getDatabaseUrl({ DATABASE_URL: '   ' })).toThrow(/DATABASE_URL/);
  });
});
