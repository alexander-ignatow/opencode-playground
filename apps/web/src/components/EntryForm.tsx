import { useState, type FormEvent } from 'react';
import { reasonCatalog } from '../catalog.ts';
import type { ReasonCode } from '../types.ts';
import { isReasonCode, MESSAGES, validateTaskDescription } from '../validation.ts';

interface EntryFormProps {
  onAddEntry: (taskDescription: string, reason: ReasonCode) => void;
}

export default function EntryForm({ onAddEntry }: EntryFormProps) {
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextDescriptionError = validateTaskDescription(description);
    const nextReasonError = isReasonCode(reason) ? null : MESSAGES.missingReason;
    setDescriptionError(nextDescriptionError);
    setReasonError(nextReasonError);

    if (nextDescriptionError || !isReasonCode(reason)) return;

    onAddEntry(description.trim(), reason);
    setDescription('');
    setReason('');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="task-description" className="block text-sm font-medium">
          Task Description
        </label>
        <input
          id="task-description"
          name="taskDescription"
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-invalid={descriptionError !== null}
          aria-describedby={descriptionError ? 'task-description-error' : undefined}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        {descriptionError && (
          <p id="task-description-error" role="alert" className="mt-1 text-sm text-red-700">
            {descriptionError}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="procrastination-reason" className="block text-sm font-medium">
          Procrastination Reason
        </label>
        <select
          id="procrastination-reason"
          name="procrastinationReason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          aria-invalid={reasonError !== null}
          aria-describedby={reasonError ? 'procrastination-reason-error' : undefined}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Choose a Procrastination Reason</option>
          {reasonCatalog.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
        {reasonError && (
          <p id="procrastination-reason-error" role="alert" className="mt-1 text-sm text-red-700">
            {reasonError}
          </p>
        )}
      </div>

      <button
        type="submit"
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Record entry
      </button>
    </form>
  );
}
