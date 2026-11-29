import { reasonLabel } from '../catalog.ts';
import type { ProcrastinationEntry } from '../types.ts';

interface EntryCardProps {
  entry: ProcrastinationEntry;
}

export default function EntryCard({ entry }: EntryCardProps) {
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
    </article>
  );
}
