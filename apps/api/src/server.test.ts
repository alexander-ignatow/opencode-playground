import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createInMemoryDemoEntriesRepository } from './repositories/demo-entries.ts';
import { app, createApp } from './server.ts';

describe('GET /api/version', () => {
  it('responds with the API name and a semantic version', async () => {
    const response = await request(app).get('/api/version');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      name: 'api',
      version: expect.stringMatching(/^\d+\.\d+\.\d+/),
    });
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
  });
});

describe('createApp', () => {
  it('keeps /api/version and unknown-route 404 working with an injected repository', async () => {
    const testApp = createApp(createInMemoryDemoEntriesRepository([]));

    expect((await request(testApp).get('/api/version')).status).toBe(200);
    expect((await request(testApp).get('/api/does-not-exist')).status).toBe(404);
  });
});
