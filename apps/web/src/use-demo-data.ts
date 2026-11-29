// Owns the read-only Demo Data request. Personal entries never depend on it.

import { useEffect, useState } from 'react';
import { fetchDemoEntries } from './api.ts';
import type { DemoEntry } from './types.ts';

export type DemoDataState =
  | { status: 'loading'; entries: [] }
  | { status: 'success'; entries: DemoEntry[] }
  | { status: 'error'; entries: [] };

export function useDemoData(): DemoDataState {
  const [state, setState] = useState<DemoDataState>({ status: 'loading', entries: [] });

  useEffect(() => {
    const controller = new AbortController();

    fetchDemoEntries(controller.signal)
      .then((entries) => {
        if (!controller.signal.aborted) setState({ status: 'success', entries });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error', entries: [] });
      });

    return () => controller.abort();
  }, []);

  return state;
}
