export const PLAYER_RECORD_PATHS:Readonly<{automaticPattern:string;achievements:string;achievementCatalog:string;journal:string}>;
export function detailedJournalPath(requestedJournalLocale:string):string;
export function huntLedgerPagePath(previousHuntCursor:number, requestedPageSize:number):string;
