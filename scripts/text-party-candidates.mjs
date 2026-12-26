import {partyCandidatePath,partyMemberPath} from '../src/client/party-formation-paths.mjs';
import {isPartyCandidateCursor,PARTY_CANDIDATE_STATUS,PARTY_CANDIDATE_SOURCE,parsePartyCandidatePage,resolvePartyCandidateSource} from '../src/client/party-candidate-validation.mjs';
import {PARTY_FORMATION_ACTION, validateFormationPlayerState, validatePartyFormationReceipt} from '../src/client/party-formation-receipt.mjs';
import {GUILD_FACILITY_KIND, canUseFieldFacility, captureFacilityQuoteContext,
  matchesFacilityQuoteContext, requireCurrentFacilityQuote} from './text-facility-context.mjs';

export const LOAN_COMMAND_ACTION = {candidates:'candidates', add:'add', remove:'remove', participation:'participation'};
const GUILD_IDENTIFIER_PATTERN = /^[a-z][a-z0-9-]{0,99}$/;
const PARTY_CANDIDATE_STATUS_LABELS = {
  [PARTY_CANDIDATE_STATUS.available]:'참가 가능',
  [PARTY_CANDIDATE_STATUS.borrowed]:'기존 대여',
  [PARTY_CANDIDATE_STATUS.cpBlocked]:'CP 조건 불충족',
  [PARTY_CANDIDATE_STATUS.full]:'대여 정원 초과',
};

function requireGuildEntrance(currentGameState, currentFacilityIdentifier) {
  const guildEntrance = currentGameState?.map?.buildings?.find(building =>
    building.facilityId === currentFacilityIdentifier && building.facilityKind === GUILD_FACILITY_KIND)?.entrance;
  if (!canUseFieldFacility(currentGameState) || !guildEntrance || !currentGameState.me.position
      || currentGameState.me.position.column !== guildEntrance.column || currentGameState.me.position.row !== guildEntrance.row) {
    throw new Error('전투·조우를 종료하고 해당 길드회관 입구로 이동하세요.');
  }
}

function sanitizePartyCandidateText(currentDisplayText){return currentDisplayText.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ');}
export async function executePartyCandidateCommand(currentTextClient,currentCommandArguments){
 const [currentActionName,currentFacilityIdentifier,...currentActionArguments]=currentCommandArguments;
 if(![LOAN_COMMAND_ACTION.candidates,LOAN_COMMAND_ACTION.add].includes(currentActionName)||!GUILD_IDENTIFIER_PATTERN.test(currentFacilityIdentifier??'')
  ||(currentActionName===LOAN_COMMAND_ACTION.candidates?currentActionArguments.length>1:currentActionArguments.length!==1))
  throw new Error('loans candidates 길드ID [다음커서] / loans add 길드ID 후보 ID로 입력하세요.');
 const currentGameState=currentTextClient.state;
 requireGuildEntrance(currentGameState,currentFacilityIdentifier);
 if(currentActionName===LOAN_COMMAND_ACTION.candidates){
  const currentRequestContext=captureFacilityQuoteContext(currentTextClient);
  currentTextClient.partyCandidateRequest=currentRequestContext;
  currentTextClient.partyCandidatePage=null;
  const currentPageCursor=currentActionArguments[0];
  if(currentPageCursor!==undefined&&!isPartyCandidateCursor(currentPageCursor))throw new Error('후보 목록에 표시된 다음커서를 입력하세요.');
  const candidatePagePath=partyCandidatePath(currentFacilityIdentifier,currentPageCursor);
  const receivedCandidatePage=await currentTextClient.request(candidatePagePath);
  requireCurrentFacilityQuote(currentTextClient,currentRequestContext,currentTextClient.partyCandidateRequest);
  requireGuildEntrance(currentTextClient.state,currentFacilityIdentifier);
  const currentCandidatePage=parsePartyCandidatePage(receivedCandidatePage,currentGameState.map.id,currentPageCursor);
  if(currentCandidatePage.playerVersion!==currentGameState.me.version)throw new Error('후보 조회 중 상태가 변경되었습니다. 다시 조회하세요.');
  currentTextClient.partyCandidatePage={context:currentRequestContext,facilityId:currentFacilityIdentifier,data:currentCandidatePage};
  return (currentCandidatePage.entries.map(currentCandidateEntry=>`${sanitizePartyCandidateText(currentCandidateEntry.name)} [${currentCandidateEntry.candidateId}] · ${PARTY_CANDIDATE_STATUS_LABELS[currentCandidateEntry.status]}${currentCandidateEntry.source===PARTY_CANDIDATE_SOURCE.guild?' · 무료 7일 · 길드 NPC':' · 플레이어'}`).join('\n')||'이 페이지에 모집 후보가 없습니다.')
   +(currentCandidatePage.nextCursor?'\n다음 조회: loans candidates '+currentFacilityIdentifier+' '+currentCandidatePage.nextCursor:'');
 }
 const currentCandidateIdentifier=currentActionArguments[0];
 resolvePartyCandidateSource(currentCandidateIdentifier);
 const currentSavedPage=currentTextClient.partyCandidatePage;
 const currentSelectedCandidate=currentSavedPage?.data.entries.find(currentCandidateEntry=>currentCandidateEntry.candidateId===currentCandidateIdentifier);
 if(!currentSavedPage||!matchesFacilityQuoteContext(currentTextClient,currentSavedPage.context)
  ||currentSavedPage.facilityId!==currentFacilityIdentifier||!currentSelectedCandidate)throw new Error('현재 길드에서 loans candidates로 해당 후보를 먼저 조회하세요.');
 if(!currentSelectedCandidate.cpEligible||![PARTY_CANDIDATE_STATUS.available,PARTY_CANDIDATE_STATUS.borrowed].includes(currentSelectedCandidate.status))throw new Error('이 후보는 현재 참가 조건을 충족하지 않습니다.');
 currentTextClient.partyCandidatePage=null;
 return currentTextClient.command(partyMemberPath(currentFacilityIdentifier),{playerId:currentCandidateIdentifier},
  currentResponseRecord=>`대여 편성 추가: ${sanitizePartyCandidateText(currentSelectedCandidate.name)} [${currentResponseRecord.receipt.loanId}]`,{
   validateCommandResponse:(currentResponseRecord,currentRequestPayload)=>{
    validatePartyFormationReceipt(currentResponseRecord.receipt,currentRequestPayload.requestId,PARTY_FORMATION_ACTION.add);
    validateFormationPlayerState(currentResponseRecord.state,currentTextClient.state,currentRequestPayload.expectedVersion);
   },
  });
}
