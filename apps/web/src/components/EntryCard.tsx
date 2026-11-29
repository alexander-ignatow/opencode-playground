import { useState } from 'react';
import { feedbackCatalog, reasonLabel, strategyLabel } from '../catalog.ts';
import type { ProcrastinationEntry, StrategyAttempt, StrategyFeedback } from '../types.ts';

interface EntryCardProps {
  entry: ProcrastinationEntry;
  attempt: StrategyAttempt | null;
  onGetStrategy: (entryId: string) => void;
}

export default function EntryCard({ entry, attempt, onGetStrategy }: EntryCardProps) {
  const [selectedFeedback, setSelectedFeedback] = useState<StrategyFeedback | ''>('');

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="break-words font-semibold">{entry.taskDescription}</h3>
      <dl className="mt-2 space-y-1 text-sm text-slate-600">
        <div>
          <dt className="inline font-medium">Procrastination Reason: </dt>
          <dd className="inline">{reasonLabel(entry.procrastinationReason)}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Recorded: </dt>
          <dd className="inline">{entry.recordedAt}</dd>
        </div>
      </dl>

      {attempt ? (
        <>
          <p className="mt-3 text-sm">
            <span className="font-medium">Strategy Suggestion: </span>
            <span>{strategyLabel(attempt.strategyCode)}</span>
          </p>
          <fieldset className="mt-3">
            <legend className="text-sm font-medium">Strategy Feedback</legend>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {feedbackCatalog.map((choice) => (
                <label
                  key={choice.value}
                  htmlFor={`feedback-${choice.value}-${entry.id}`}
                  className="text-sm"
                >
                  <input
                    id={`feedback-${choice.value}-${entry.id}`}
                    type="radio"
                    name={`feedback-${entry.id}`}
                    value={choice.value}
                    checked={selectedFeedback === choice.value}
                    onChange={() => setSelectedFeedback(choice.value)}
                    className="mr-1"
                  />
                  {choice.label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        <button
          type="button"
          onClick={() => onGetStrategy(entry.id)}
          className="mt-3 rounded-lg border border-indigo-600 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          Get strategy
        </button>
      )}
    </article>
  );
}
