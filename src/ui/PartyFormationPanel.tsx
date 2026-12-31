import {validateFormationPlayerState} from '../client/party-formation-receipt.mjs';
import type {State} from '../client/types';
import {PARTY_CANDIDATE_SOURCE, PARTY_CANDIDATE_STATUS} from '../client/party-candidate-validation.mjs';
import {captureFacilitySessionContext, matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {borrowedLoansPath, partyCandidatePath, partyMemberPath, partyRemovalPath} from '../client/party-formation-paths.mjs';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {GAME_STATE_PATH} from '../client/travelContract';
import {noticeText,type Notice} from '../client/notice';
import {parsePartyCandidatePage,PARTY_FORMATION_ACTION,submitPartyFormation,type PendingFormationRequest,type PartyCandidatePage,type PartyCandidateEntry} from '../client/partyFormation';
import {parseBorrowedLoanPage,type BorrowedLoanEntry} from '../client/borrowedLoans';
import {useTranslation} from '../i18n';

const PARTY_CANDIDATE_LABELS={AVAILABLE:'formation.available',ALREADY_BORROWED:'formation.borrowed',CP_OUT_OF_RANGE:'formation.cpBlocked',CAPACITY_FULL:'formation.full'};
const SELECTABLE_CANDIDATE_STATUSES = new Set<string>([PARTY_CANDIDATE_STATUS.available, PARTY_CANDIDATE_STATUS.borrowed]);
const FORMATION_SAVED_NOTICE = 'formation.saved';
export function PartyFormationPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false,showPartyCount=true}:{gameSessionClient:Client;currentFacilityIdentifier?:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean;showPartyCount?:boolean}){
  const {t:translateFormationText,locale:currentFormationLocale}=useTranslation();
  const [currentFormationLoaded,setCurrentFormationLoaded]=useState(false);
  const [currentCandidatePage,setCurrentCandidatePage]=useState<PartyCandidatePage|null>(null);
  const [currentBorrowedEntries,setCurrentBorrowedEntries]=useState<BorrowedLoanEntry[]>([]);
  const [currentSelectedCandidate,setCurrentSelectedCandidate]=useState<PartyCandidateEntry|null>(null);
  const [currentFormationNotice,setCurrentFormationNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const [currentFormationUncertain,setCurrentFormationUncertain]=useState(false);
  const activePanelReference=useRef(false),pendingRequestReference=useRef(false);
  const confirmedRequestVersion = useRef<number|null>(null);
  const originalCommandReference=useRef<PendingFormationRequest|null>(null);
  const originalSessionReference = useRef(captureFacilitySessionContext(gameSessionClient));
  function formationSessionMatches() {
    return activePanelReference.current && matchesFacilitySessionContext(gameSessionClient, originalSessionReference.current);
  }
  async function runFormationRequest(currentRequestAction:()=>Promise<void>){
    if(actionsAreDisabled||pendingRequestReference.current||!formationSessionMatches())return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentFormationNotice('');
    try{await currentRequestAction();}catch(currentRequestError){if(formationSessionMatches())setCurrentFormationNotice(currentRequestError as Error);}
    finally{pendingRequestReference.current=false;if(activePanelReference.current)setCurrentRequestPending(false);}
  }
  // 검증과 적용이 모두 끝나야 조회 대기를 해제한다. 실패하면 다음 새로고침에서도 상태만 다시 읽는다.
  function acceptConfirmedFormation(receivedPlayerState:State) {
    const originalRequestVersion = confirmedRequestVersion.current;
    if (originalRequestVersion === null) throw new Error('확인된 편성 요청이 없습니다.');
    validateFormationPlayerState(receivedPlayerState, gameSessionClient.state, originalRequestVersion);
    gameSessionClient.accept(receivedPlayerState);
    confirmedRequestVersion.current = null;
  }

  // 후보와 모든 대여 페이지를 같은 위치에서 확인한 뒤 화면을 한 번에 교체한다.
  async function loadFormationContents(currentPageCursor?: string) {
    const originalMapIdentifier = originalSessionReference.current.map;
    if (!originalMapIdentifier || !formationSessionMatches()) return;
    if (confirmedRequestVersion.current !== null) {
      const latestPlayerState = await gameSessionClient.request(GAME_STATE_PATH);
      if (!formationSessionMatches()) return;
      acceptConfirmedFormation(latestPlayerState);
      if (!formationSessionMatches()) return;
    }
    let currentReceivedPage: PartyCandidatePage | null = null;
    if (currentFacilityIdentifier) {
      const candidateResponseValue = await gameSessionClient.request(partyCandidatePath(currentFacilityIdentifier, currentPageCursor));
      if (!formationSessionMatches()) return;
      currentReceivedPage = parsePartyCandidatePage(candidateResponseValue, originalMapIdentifier, currentPageCursor);
    }

    const currentLoanEntries: BorrowedLoanEntry[] = [];
    const previousLoanIds = new Set<string>();
    const currentVisitedCursors = new Set<string>();
    let currentLoanCursor: string | null = null;
    do {
      const currentLoanResponse = await gameSessionClient.request(borrowedLoansPath(currentLoanCursor));
      if (!formationSessionMatches()) return;
      const currentLoanPage = parseBorrowedLoanPage(currentLoanResponse, previousLoanIds, currentLoanCursor);
      for (const currentLoanEntry of currentLoanPage.entries) previousLoanIds.add(currentLoanEntry.id);
      currentLoanEntries.push(...currentLoanPage.entries);
      currentLoanCursor = currentLoanPage.nextCursor;
      if (currentLoanCursor && currentVisitedCursors.has(currentLoanCursor)) throw new Error('대여 목록 페이지가 반복되었습니다.');
      if (currentLoanCursor) currentVisitedCursors.add(currentLoanCursor);
    } while (currentLoanCursor);

    setCurrentFormationLoaded(true);
    setCurrentCandidatePage(currentReceivedPage);
    setCurrentBorrowedEntries(currentLoanEntries);
    setCurrentSelectedCandidate(null);
  }
  function clearConfirmedFormation(originalRequestVersion:number) {
    originalCommandReference.current = null;
    confirmedRequestVersion.current = originalRequestVersion;
    setCurrentFormationUncertain(false);
    setCurrentFormationLoaded(false);
    setCurrentSelectedCandidate(null);
  }

  async function submitFormationChange(currentRequestedCommand?: PendingFormationRequest) {
    await runFormationRequest(async () => {
      if (currentRequestedCommand) originalCommandReference.current = currentRequestedCommand;
      const originalFormationCommand = originalCommandReference.current;
      if (!originalFormationCommand) return;
      const confirmedPlayerState = await submitPartyFormation({
        gameSessionClient, originalFormationCommand, formationSessionMatches,
        shouldRecoverReceipt: currentFormationUncertain,
        onReceiptConfirmed: () => clearConfirmedFormation(originalFormationCommand.body.expectedVersion),
        onSubmissionFailure: setCurrentFormationUncertain,
      });
      if (!confirmedPlayerState || !formationSessionMatches()) return;
      acceptConfirmedFormation(confirmedPlayerState);
      await loadFormationContents();
      if (formationSessionMatches()) setCurrentFormationNotice({key: FORMATION_SAVED_NOTICE});
    });
  }
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void runFormationRequest(()=>loadFormationContents());
  },[embeddedPanelEnabled,actionsAreDisabled]);
  function displayFormationMemberName(currentSourceKind:string|undefined,currentMemberName:string){return currentSourceKind===PARTY_CANDIDATE_SOURCE.guild?translateFormationText('formation.noviceName'):currentMemberName;}
  const currentSelectedLoanIds=gameSessionClient.state?.me.borrowedPartyLoanIds??[];
  const currentSelectedMembers=currentBorrowedEntries.filter(currentLoanEntry=>currentSelectedLoanIds.includes(currentLoanEntry.id));
  // 선택한 후보를 다른 시점의 플레이어 버전으로 확정하지 않는다.
  const candidatePageOutdated = currentCandidatePage !== null
    && currentCandidatePage.playerVersion !== gameSessionClient.state?.me.version;
  const [availableCandidatesOnly,setAvailableCandidatesOnly]=useState(false);
  const selectedCandidateIds = new Set(currentSelectedMembers.filter(member=>!member.expired).map(member=>member.sourceId));
  const displayedCandidateEntries = (currentCandidatePage?.entries ?? []).filter(candidate=>
    !availableCandidatesOnly || (!selectedCandidateIds.has(candidate.candidateId) && SELECTABLE_CANDIDATE_STATUSES.has(candidate.status)));
  const currentControlsDisabled=actionsAreDisabled||currentRequestPending||currentFormationUncertain;
  return <section class="guild-trade-panel">
    <button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void runFormationRequest(()=>loadFormationContents())}>{translateFormationText(embeddedPanelEnabled?'journal.refresh':(currentFacilityIdentifier?'formation.title':'formation.manage'))}</button>
    {currentFormationLoaded&&<div>
      {showPartyCount && <p>{translateFormationText('formation.count',{count:currentSelectedMembers.filter(currentLoanEntry=>!currentLoanEntry.expired).length+1})}</p>}
      <p>{translateFormationText(currentFacilityIdentifier?'formation.help':'formation.fieldHelp')}</p>
      <ul class="bag-items"><li><strong>{translateFormationText(gameSessionClient.state?.party && gameSessionClient.state.party.leader !== gameSessionClient.state.me.id ? 'formation.partyMemberSelf' : 'formation.partyOwnerName',{name:gameSessionClient.state?.me.name ?? translateFormationText('app.unknownPartyMember')})}</strong></li>{currentSelectedMembers.map(currentLoanEntry=><li key={currentLoanEntry.id}><strong>{displayFormationMemberName(currentLoanEntry.sourceKind,currentLoanEntry.name)}</strong>{currentLoanEntry.expired&&<span>{translateFormationText('formation.expired')}</span>}
        <button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void submitFormationChange({action:PARTY_FORMATION_ACTION.remove,loanId:currentLoanEntry.id,
          path:partyRemovalPath(currentLoanEntry.id),body:{requestId:crypto.randomUUID(),expectedVersion:gameSessionClient.state!.me.version}})}>{translateFormationText('formation.remove')}</button></li>)}</ul>
      {candidatePageOutdated && <p role="status">{translateFormationText('formation.refreshCandidates')}</p>}
      {currentCandidatePage && !candidatePageOutdated && <>
      {!currentCandidatePage.entries.length&&<p>{translateFormationText('formation.empty')}</p>}
      {!!currentCandidatePage.entries.length && <label>
        <input type="checkbox" checked={availableCandidatesOnly} onChange={event=>{
          setAvailableCandidatesOnly(event.currentTarget.checked);
          setCurrentSelectedCandidate(null);
        }}/> {translateFormationText('formation.availableOnly')}
      </label>}
      {currentCandidatePage.entries.length>0 && !displayedCandidateEntries.length &&
        <p role="status">{translateFormationText('formation.noEligibleHere')}</p>}
      <ul class="bag-items">{displayedCandidateEntries.map(currentCandidateEntry=>{
        const currentAlreadySelected=selectedCandidateIds.has(currentCandidateEntry.candidateId);
        const cpBlocked = currentCandidateEntry.status === PARTY_CANDIDATE_STATUS.cpBlocked;
        const selected = currentSelectedCandidate?.candidateId === currentCandidateEntry.candidateId;
        return <li key={currentCandidateEntry.candidateId}>
          <strong>{displayFormationMemberName(currentCandidateEntry.source,currentCandidateEntry.name)}</strong>
          {currentCandidateEntry.source === PARTY_CANDIDATE_SOURCE.guild &&
            <p>{translateFormationText(cpBlocked ? 'formation.noviceBlockedTerms' : 'formation.noviceTerms')}</p>}
          <p class={cpBlocked ? 'is-warning' : undefined}>
            {translateFormationText(currentAlreadySelected?'formation.selected':PARTY_CANDIDATE_LABELS[currentCandidateEntry.status])}
          </p>
          <button class="secondary compact" disabled={currentControlsDisabled||currentAlreadySelected||!SELECTABLE_CANDIDATE_STATUSES.has(currentCandidateEntry.status)||currentSelectedMembers.filter(currentLoanEntry=>!currentLoanEntry.expired).length>=3}
            aria-pressed={selected} onClick={()=>setCurrentSelectedCandidate(selected ? null : currentCandidateEntry)}>{translateFormationText('formation.choose')}</button></li>;
      })}</ul>
      {currentSelectedCandidate&&<div class="guild-sale-quote"><strong>{translateFormationText('formation.confirmName',{name:displayFormationMemberName(currentSelectedCandidate.source,currentSelectedCandidate.name)})}</strong>
        <button class="secondary compact" disabled={currentControlsDisabled} onClick={() => setCurrentSelectedCandidate(null)}>
          {translateFormationText('formation.cancelSelection')}
        </button>
        <button class="compact" disabled={currentControlsDisabled} onClick={()=>void submitFormationChange({action:PARTY_FORMATION_ACTION.add,path:partyMemberPath(currentFacilityIdentifier!),
          body:{requestId:crypto.randomUUID(),expectedVersion:currentCandidatePage.playerVersion,playerId:currentSelectedCandidate.candidateId}})}>{translateFormationText('formation.add')}</button></div>}
      {currentCandidatePage.nextCursor&&<button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void runFormationRequest(()=>loadFormationContents(currentCandidatePage.nextCursor!))}>{translateFormationText('formation.next')}</button>}
      </>}
    </div>}
    {currentFormationUncertain&&<button class="compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void submitFormationChange()}>{translateFormationText('formation.recover')}</button>}
    {currentRequestPending&&<p role="status">{translateFormationText('formation.pending')}</p>}
    {currentFormationNotice&&<p role="status">{noticeText(currentFormationNotice,currentFormationLocale,translateFormationText)}</p>}
  </section>;
}
