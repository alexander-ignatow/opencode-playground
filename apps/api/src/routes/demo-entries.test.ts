import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryDemoEntriesRepository } from '../repositories/demo-entries.ts';
import type { DemoEntriesRepository } from '../repositories/demo-entries.ts';
import { app, createApp } from '../server.ts';
import type { DemoDataEntry } from '../types/demo-entries.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

const demoEntries: DemoDataEntry[] = [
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
      feedback: 'partially_helped',
      feedbackRecordedAt: '2026-11-26T00:00:00.000Z',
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
];

describe('GET /api/demo/entries', () => {
  it('returns the exact Demo Data shape with an explicit null strategyAttempt', async () => {
    const testApp = createApp(createInMemoryDemoEntriesRepository(demoEntries));

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ entries: demoEntries });
    expect(Object.keys(response.body.entries[0]).sort()).toEqual([
      'id',
      'ownerId',
      'procrastinationReason',
      'recordedAt',
      'strategyAttempt',
      'taskDescription',
    ]);
    expect(response.body.entries[0]).not.toHaveProperty('seedKey');
    expect(response.body.entries[1].strategyAttempt).toBeNull();
  });

  it('returns an empty entries array when there is no Demo Data', async () => {
    const testApp = createApp(createInMemoryDemoEntriesRepository([]));

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ entries: [] });
  });

  it('returns the exact failure body without leaking the repository error', async () => {
    const failingRepository: DemoEntriesRepository = {
      async findAll() {
        throw new Error('connection refused for secret-database-host');
      },
    };
    const testApp = createApp(failingRepository);

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'DEMO_DATA_UNAVAILABLE',
        message: 'Could not load Demo Data.',
      },
    });
    expect(response.text).not.toContain('secret-database-host');
    expect(response.text).not.toContain('connection refused');
  });

  it('returns the exact failure body from the exported app when DATABASE_URL is unavailable', async () => {
    vi.stubEnv('DATABASE_URL', '');

    const response = await request(app).get('/api/demo/entries');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'DEMO_DATA_UNAVAILABLE',
        message: 'Could not load Demo Data.',
      },
    });
    expect(response.text).not.toContain('DATABASE_URL');
    expect(response.text).not.toContain('not set');
  });
});
