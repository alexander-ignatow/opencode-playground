// Explicit types shared across the frontend. Personal records stay in the browser.

export type ReasonCode =
  | 'feeling_overwhelmed'
  | 'fear_of_failure'
  | 'low_motivation'
  | 'not_knowing_where_to_start'
  | 'tiredness';

export type StrategyCode =
  | 'break_into_five_minute_step'
  | 'write_imperfect_first_draft'
  | 'commit_to_two_minutes'
  | 'write_down_first_concrete_action'
  | 'take_short_restorative_break';

export type StrategyFeedback = 'helped' | 'partially_helped' | 'not_helped';

export interface ProcrastinationEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: ReasonCode;
  recordedAt: string;
  ownerId: string;
}

export interface StrategyAttempt {
  id: string;
  entryId: string;
  strategyCode: StrategyCode;
  feedback: StrategyFeedback | null;
  feedbackRecordedAt: string | null;
}

export interface DemoEntry extends ProcrastinationEntry {
  strategyAttempt?: StrategyAttempt | null;
}

export const OWNER_ID = 'public_demo';
