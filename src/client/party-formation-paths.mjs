const PARTY_GUILD_ROOT = '/v2/game/guilds/';
const PARTY_CANDIDATE_SUFFIX = '/party-candidates';
const PARTY_MEMBER_SUFFIX = '/party-members';
const BORROWED_LOANS_PATH = '/v2/players/me/loans';
const PARTY_AFTER_QUERY = '?after=';

function partyPageQuery(currentPageCursor) {
  return currentPageCursor ? PARTY_AFTER_QUERY + encodeURIComponent(currentPageCursor) : '';
}

export function partyCandidatePath(currentFacilityIdentifier, currentPageCursor) {
  return PARTY_GUILD_ROOT + encodeURIComponent(currentFacilityIdentifier) + PARTY_CANDIDATE_SUFFIX + partyPageQuery(currentPageCursor);
}

export function partyMemberPath(currentFacilityIdentifier) {
  return PARTY_GUILD_ROOT + encodeURIComponent(currentFacilityIdentifier) + PARTY_MEMBER_SUFFIX;
}

export function borrowedLoansPath(currentPageCursor) {
  return BORROWED_LOANS_PATH + partyPageQuery(currentPageCursor);
}

const BORROWED_PARTY_ROOT = '/v1/game/borrowed-party/';
const PARTY_REMOVAL_SUFFIX = '/remove';
const PARTY_PARTICIPATION_SUFFIX = 'participation';
export const PARTY_PARTICIPATION_PATH = BORROWED_PARTY_ROOT + PARTY_PARTICIPATION_SUFFIX;

export function partyRemovalPath(currentLoanIdentifier) {
  return BORROWED_PARTY_ROOT + encodeURIComponent(currentLoanIdentifier) + PARTY_REMOVAL_SUFFIX;
}
