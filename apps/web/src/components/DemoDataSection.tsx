import { reasonLabel } from '../catalog.ts';
import type { DemoDataState } from '../use-demo-data.ts';
import { MESSAGES } from '../validation.ts';

interface DemoDataSectionProps {
  state: DemoDataState;
}

export default function DemoDataSection({ state }: DemoDataSectionProps) {
  return (
    <section aria-labelledby="demo-data-heading" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="demo-data-heading" className="text-xl font-semibold">
        Demo Data
      </h2>

      {state.status === 'loading' && (
        <p role="status" className="mt-4 text-sm text-slate-600">
          {MESSAGES.demoLoading}
        </p>
      )}

      {state.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {MESSAGES.demoError}
        </p>
      )}

      {state.status === 'success' &&
        (state.entries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">No Demo Data available.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {state.entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm"
              >
                <h3 className="break-words font-semibold">{entry.taskDescription}</h3>
                <p className="mt-1 text-slate-600">
                  Procrastination Reason: {reasonLabel(entry.procrastinationReason)}
                </p>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
