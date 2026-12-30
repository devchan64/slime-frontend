const PARTY_PLAYER_PATTERN = /^(?:[a-z0-9]{1,40}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const PARTY_NOVICE_IDENTIFIER = 'guild:novice';
export const PARTY_CANDIDATE_SOURCE = {guild:'GUILD', user:'USER'};
export const PARTY_CANDIDATE_STATUS = {
  available:'AVAILABLE', borrowed:'ALREADY_BORROWED', cpBlocked:'CP_OUT_OF_RANGE', full:'CAPACITY_FULL',
};

export function isPartyCandidateCursor(currentCursorValue) {
  return typeof currentCursorValue === 'string' && PARTY_PLAYER_PATTERN.test(currentCursorValue);
}

export function resolvePartyCandidateSource(candidateIdentifierValue){
  if(candidateIdentifierValue===PARTY_NOVICE_IDENTIFIER)return PARTY_CANDIDATE_SOURCE.guild;
  if(isPartyCandidateCursor(candidateIdentifierValue))return PARTY_CANDIDATE_SOURCE.user;
  throw new Error('파티 후보 ID가 올바르지 않습니다.');
}

export function parsePartyCandidatePage(currentResponseValue,currentCityIdentifier,currentPageCursor){
  if(!currentResponseValue||currentResponseValue.cityId!==currentCityIdentifier||!Number.isSafeInteger(currentResponseValue.playerVersion)||currentResponseValue.playerVersion<0
    ||!Number.isFinite(currentResponseValue.serverTime)||!Array.isArray(currentResponseValue.entries))throw new Error('파티 후보 목록 형식이 올바르지 않습니다.');
  // 길드 기본 후보는 첫 페이지에만 별도로 오며 유저 목록의 커서가 될 수 없다.
  const nextCandidateCursor = currentResponseValue.nextCursor;
  if (nextCandidateCursor !== null && (!isPartyCandidateCursor(nextCandidateCursor)
      || nextCandidateCursor !== currentResponseValue.entries.at(-1)?.playerId)) {
    throw new Error('후보 목록 커서가 올바르지 않습니다.');
  }
  if (currentPageCursor !== undefined && currentResponseValue.entries.some(currentUserEntry => currentUserEntry?.playerId === currentPageCursor)) {
    throw new Error('이미 조회한 파티 후보가 반복되었습니다.');
  }
  const currentGuildEntries=currentResponseValue.guildEntries??[];
  if(!Array.isArray(currentGuildEntries)||currentGuildEntries.some(currentGuildEntry=>!currentGuildEntry||currentGuildEntry.source!==PARTY_CANDIDATE_SOURCE.guild
    ||currentGuildEntry.costP!==0||currentGuildEntry.contractDays!==7))throw new Error('길드 기본 후보 형식이 올바르지 않습니다.');
  if(currentResponseValue.entries.some((currentUserEntry)=>!currentUserEntry||currentUserEntry.source!==PARTY_CANDIDATE_SOURCE.user))throw new Error('유저 후보 형식이 올바르지 않습니다.');
  const currentCombinedEntries=[...currentGuildEntries,...currentResponseValue.entries];
  const currentCandidateIdentifiers=new Set();
  for(const currentCandidateEntry of currentCombinedEntries){
    if(!currentCandidateEntry||Object.hasOwn(currentCandidateEntry,'candidateId')||resolvePartyCandidateSource(currentCandidateEntry.playerId)!==currentCandidateEntry.source||currentCandidateIdentifiers.has(currentCandidateEntry.playerId)
      ||typeof currentCandidateEntry.name!=='string'||!currentCandidateEntry.name.trim()
      ||!Object.values(PARTY_CANDIDATE_STATUS).includes(currentCandidateEntry.status)||typeof currentCandidateEntry.cpEligible!=='boolean'
      ||!Number.isSafeInteger(currentCandidateEntry.remainingBorrowerSlots)||currentCandidateEntry.remainingBorrowerSlots<0||currentCandidateEntry.remainingBorrowerSlots>3)throw new Error('파티 후보 정보가 올바르지 않습니다.');
    currentCandidateIdentifiers.add(currentCandidateEntry.playerId);
  }
  const {cityId,playerVersion,serverTime,nextCursor}=currentResponseValue;
  return {cityId,playerVersion,serverTime,nextCursor,entries:currentCombinedEntries.map(({playerId,...currentCandidateFields})=>({...currentCandidateFields,candidateId:playerId}))};
}

export function resolveBorrowedLoanSource(sourcePlayerId,sourceKind){
  // 보존된 계약에는 신규 모집에서 허용하지 않는 계정 ID가 남아 있을 수 있다.
  if(sourcePlayerId!==undefined && (typeof sourcePlayerId!=='string'||!sourcePlayerId.trim()
    || (sourcePlayerId.includes(':')&&sourcePlayerId!==PARTY_NOVICE_IDENTIFIER)))throw new Error('대여 원본 구분이 올바르지 않습니다.');
  const resolvedSourceKind=sourcePlayerId===undefined?undefined:sourcePlayerId===PARTY_NOVICE_IDENTIFIER?PARTY_CANDIDATE_SOURCE.guild:PARTY_CANDIDATE_SOURCE.user;
  if(sourceKind!==undefined&&sourceKind!==resolvedSourceKind)throw new Error('대여 원본 구분이 올바르지 않습니다.');
  return resolvedSourceKind;
}
