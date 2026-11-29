import DemoDataSection from './components/DemoDataSection.tsx';
import MyEntriesSection from './components/MyEntriesSection.tsx';
import { useDemoData } from './use-demo-data.ts';
import { usePersonalData } from './use-personal-data.ts';

export default function App() {
  const personalData = usePersonalData();
  const demoData = useDemoData();

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-8">
        <header>
          <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase">UNSTUCK</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Understand what keeps you from starting
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Record a postponed task and the reason behind it. Your entries stay in this browser.
          </p>
        </header>

        <MyEntriesSection
          entries={personalData.entries}
          attempts={personalData.attempts}
          warnings={personalData.warnings}
          onAddEntry={personalData.addEntry}
          onGetStrategy={personalData.addStrategyAttempt}
        />
        <DemoDataSection state={demoData} />
      </div>
    </main>
  );
}
