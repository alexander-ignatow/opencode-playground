import type { ProcrastinationEntry, ReasonCode, StrategyAttempt } from '../types.ts';
import { MESSAGES } from '../validation.ts';
import EntryCard from './EntryCard.tsx';
import EntryForm from './EntryForm.tsx';

interface MyEntriesSectionProps {
  entries: ProcrastinationEntry[];
  attempts: StrategyAttempt[];
  warnings: string[];
  onAddEntry: (taskDescription: string, reason: ReasonCode) => void;
  onGetStrategy: (entryId: string) => void;
}

export default function MyEntriesSection({
  entries,
  attempts,
  warnings,
  onAddEntry,
  onGetStrategy,
}: MyEntriesSectionProps) {
  return (
    <section aria-labelledby="my-entries-heading" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="my-entries-heading" className="text-xl font-semibold">
        My entries
      </h2>

      {warnings.map((message) => (
        <p key={message} role="alert" className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          {message}
        </p>
      ))}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-slate-600">Record a Procrastination Entry</h3>
        <div className="mt-3">
          <EntryForm onAddEntry={onAddEntry} />
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="mt-6 text-sm text-slate-600">{MESSAGES.emptyEntries}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryCard
                entry={entry}
                attempt={attempts.find((attempt) => attempt.entryId === entry.id) ?? null}
                onGetStrategy={onGetStrategy}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
