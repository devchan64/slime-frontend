export const QUEST_STATUS: {
  readonly available: 'AVAILABLE'; readonly locked: 'LOCKED'; readonly accepted: 'ACCEPTED';
  readonly completed: 'COMPLETED'; readonly expired: 'EXPIRED';
};
export const QUEST_ACTION: {readonly accept: 'accept'; readonly complete: 'complete'};
export const JOURNAL_STATUSES: readonly ['ACCEPTED', 'COMPLETED'];
export function matchesDialogueAction(status: unknown, action: unknown): boolean;
export const QUEST_JOURNAL_CATEGORY: {readonly main: 'main'; readonly timed: 'timed'; readonly refining: 'refining'};
