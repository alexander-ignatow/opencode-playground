// Predefined catalog from docs/requirements.md §6.5. Catalog order also fixes
// the tie-break used by Basic Insights in a later story.

import type { ReasonCode, StrategyCode, StrategyFeedback } from './types.ts';

export interface ReasonOption {
  code: ReasonCode;
  label: string;
  strategyCode: StrategyCode;
  strategyLabel: string;
}

export const reasonCatalog: readonly ReasonOption[] = [
  {
    code: 'feeling_overwhelmed',
    label: 'Feeling overwhelmed',
    strategyCode: 'break_into_five_minute_step',
    strategyLabel: 'Break the task into a five-minute step',
  },
  {
    code: 'fear_of_failure',
    label: 'Fear of failure',
    strategyCode: 'write_imperfect_first_draft',
    strategyLabel: 'Write an imperfect first draft',
  },
  {
    code: 'low_motivation',
    label: 'Low motivation',
    strategyCode: 'commit_to_two_minutes',
    strategyLabel: 'Commit to just two minutes',
  },
  {
    code: 'not_knowing_where_to_start',
    label: 'Not knowing where to start',
    strategyCode: 'write_down_first_concrete_action',
    strategyLabel: 'Write down the first concrete action',
  },
  {
    code: 'tiredness',
    label: 'Tiredness',
    strategyCode: 'take_short_restorative_break',
    strategyLabel: 'Take a short restorative break',
  },
];

export function reasonLabel(code: ReasonCode): string {
  return reasonCatalog.find((option) => option.code === code)?.label ?? code;
}

export function strategyForReason(code: ReasonCode): ReasonOption | undefined {
  return reasonCatalog.find((option) => option.code === code);
}

export function strategyLabel(code: StrategyCode): string {
  return reasonCatalog.find((option) => option.strategyCode === code)?.strategyLabel ?? code;
}

export const feedbackCatalog: readonly { value: StrategyFeedback; label: string }[] = [
  { value: 'helped', label: 'Helped' },
  { value: 'partially_helped', label: 'Partially helped' },
  { value: 'not_helped', label: 'Did not help' },
];
