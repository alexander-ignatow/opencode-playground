import { Router } from 'express';
import type { DemoEntriesRepository } from '../repositories/demo-entries.ts';
import {
  DemoDataUnavailableError,
  type DemoDataEntriesResponse,
} from '../types/demo-entries.ts';

export function createDemoEntriesRouter(repository: DemoEntriesRepository): Router {
  const router = Router();

  router.get('/', async (_request, response, next) => {
    try {
      const entries = await repository.findAll();
      const body: DemoDataEntriesResponse = { entries };
      response.json(body);
    } catch (error) {
      next(error instanceof DemoDataUnavailableError ? error : new DemoDataUnavailableError());
    }
  });

  return router;
}
