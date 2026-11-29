// Functions that call the backend live here. Personal data is never sent.

import type { DemoEntry } from './types.ts';

export interface VersionInfo {
  name: string;
  version: string;
}

export async function fetchVersion(signal?: AbortSignal): Promise<VersionInfo> {
  // A relative URL: in development Vite forwards /api/* to the Express server.
  const response = await fetch('/api/version', { signal });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as VersionInfo;
}

interface DemoEntriesResponse {
  entries: DemoEntry[];
}

export async function fetchDemoEntries(signal?: AbortSignal): Promise<DemoEntry[]> {
  const response = await fetch('/api/demo/entries', { signal });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const body = (await response.json()) as DemoEntriesResponse;
  if (!Array.isArray(body.entries)) {
    throw new Error('Demo Data response has no entries array');
  }
  return body.entries;
}
