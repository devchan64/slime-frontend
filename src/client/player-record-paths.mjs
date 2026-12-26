export const PLAYER_RECORD_PATHS = {
  automaticPattern:'/v2/players/me/automatic-pattern',
  achievements:'/v2/players/me/achievements',
  achievementCatalog:'/v1/achievements',
  journal:'/v1/game/main-events',
};
const JOURNAL_DETAIL_QUERY = '?includeCapacity=true&includeStory=true&language=';
const HUNT_LEDGER_PATH = '/v2/players/me/hunts';
export function detailedJournalPath(requestedJournalLocale) {
  return PLAYER_RECORD_PATHS.journal + JOURNAL_DETAIL_QUERY + encodeURIComponent(requestedJournalLocale);
}

export function huntLedgerPagePath(previousHuntCursor, requestedPageSize) {
  const ledgerPageQuery = new URLSearchParams({after:String(previousHuntCursor), limit:String(requestedPageSize)});
  return HUNT_LEDGER_PATH + '?' + ledgerPageQuery;
}
