export function resolvePartyCandidateSource(candidateIdentifierValue){
  if(candidateIdentifierValue==='guild:novice')return 'GUILD';
  if(typeof candidateIdentifierValue==='string'&&/^[a-z0-9]{1,40}$/.test(candidateIdentifierValue))return 'USER';
  throw new Error('파티 후보 ID가 올바르지 않습니다.');
}

export function parsePartyCandidatePage(currentResponseValue,currentCityIdentifier){
  if(!currentResponseValue||currentResponseValue.cityId!==currentCityIdentifier||!Number.isSafeInteger(currentResponseValue.playerVersion)||currentResponseValue.playerVersion<0
    ||!Number.isFinite(currentResponseValue.serverTime)||!Array.isArray(currentResponseValue.entries)||(currentResponseValue.nextCursor!==null&&typeof currentResponseValue.nextCursor!=='string'))throw new Error('파티 후보 목록 형식이 올바르지 않습니다.');
  const currentGuildEntries=currentResponseValue.guildEntries??[];
  if(!Array.isArray(currentGuildEntries)||currentGuildEntries.some(currentGuildEntry=>!currentGuildEntry||currentGuildEntry.source!=='GUILD'
    ||currentGuildEntry.costP!==0||currentGuildEntry.contractDays!==7))throw new Error('길드 기본 후보 형식이 올바르지 않습니다.');
  if(currentResponseValue.entries.some((currentUserEntry)=>!currentUserEntry||currentUserEntry.source!=='USER'))throw new Error('유저 후보 형식이 올바르지 않습니다.');
  const currentCombinedEntries=[...currentGuildEntries,...currentResponseValue.entries];
  const currentCandidateIdentifiers=new Set();
  for(const currentCandidateEntry of currentCombinedEntries){
    if(!currentCandidateEntry||Object.hasOwn(currentCandidateEntry,'candidateId')||resolvePartyCandidateSource(currentCandidateEntry.playerId)!==currentCandidateEntry.source||currentCandidateIdentifiers.has(currentCandidateEntry.playerId)
      ||typeof currentCandidateEntry.name!=='string'||!currentCandidateEntry.name.trim()||!['USER','GUILD'].includes(currentCandidateEntry.source)
      ||!['AVAILABLE','ALREADY_BORROWED','CP_OUT_OF_RANGE','CAPACITY_FULL'].includes(currentCandidateEntry.status)||typeof currentCandidateEntry.cpEligible!=='boolean'
      ||!Number.isSafeInteger(currentCandidateEntry.remainingBorrowerSlots)||currentCandidateEntry.remainingBorrowerSlots<0||currentCandidateEntry.remainingBorrowerSlots>3)throw new Error('파티 후보 정보가 올바르지 않습니다.');
    currentCandidateIdentifiers.add(currentCandidateEntry.playerId);
  }
  const {cityId,playerVersion,serverTime,nextCursor}=currentResponseValue;
  return {cityId,playerVersion,serverTime,nextCursor,entries:currentCombinedEntries.map(({playerId,...currentCandidateFields})=>({...currentCandidateFields,candidateId:playerId}))};
}

export function resolveBorrowedLoanSource(sourcePlayerId,sourceKind){
  // 보존된 계약에는 신규 모집에서 허용하지 않는 계정 ID가 남아 있을 수 있다.
  if(sourcePlayerId!==undefined && (typeof sourcePlayerId!=='string'||!sourcePlayerId.trim()
    || (sourcePlayerId.includes(':')&&sourcePlayerId!=='guild:novice')))throw new Error('대여 원본 구분이 올바르지 않습니다.');
  const resolvedSourceKind=sourcePlayerId===undefined?undefined:sourcePlayerId==='guild:novice'?'GUILD':'USER';
  if(sourceKind!==undefined&&sourceKind!==resolvedSourceKind)throw new Error('대여 원본 구분이 올바르지 않습니다.');
  return resolvedSourceKind;
}
