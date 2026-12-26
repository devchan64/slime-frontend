import {captureFacilitySessionContext, matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {borrowedLoansPath, partyCandidatePath, partyMemberPath} from '../client/party-formation-paths.mjs';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {parsePartyCandidatePage,validatePartyFormationReceipt,type PartyCandidatePage,type PartyCandidateEntry} from '../client/partyFormation';
import {parseBorrowedLoanPage,type BorrowedLoanEntry} from '../client/borrowedLoans';
import {useTranslation} from '../i18n';

const PARTY_CANDIDATE_LABELS={AVAILABLE:'formation.available',ALREADY_BORROWED:'formation.borrowed',CP_OUT_OF_RANGE:'formation.cpBlocked',CAPACITY_FULL:'formation.full'};
type PendingFormationRequest={body:Record<string,unknown>;path:string;action:'ADD'|'REMOVE';loanId?:string};
export function PartyFormationPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false}:{gameSessionClient:Client;currentFacilityIdentifier?:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateFormationText,locale:currentFormationLocale}=useTranslation();
  const [currentFormationLoaded,setCurrentFormationLoaded]=useState(false);
  const [currentCandidatePage,setCurrentCandidatePage]=useState<PartyCandidatePage|null>(null);
  const [currentBorrowedEntries,setCurrentBorrowedEntries]=useState<BorrowedLoanEntry[]>([]);
  const [currentSelectedCandidate,setCurrentSelectedCandidate]=useState<PartyCandidateEntry|null>(null);
  const [currentFormationNotice,setCurrentFormationNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const [currentFormationUncertain,setCurrentFormationUncertain]=useState(false);
  const activePanelReference=useRef(false),pendingRequestReference=useRef(false);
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
  // 후보와 모든 대여 페이지를 같은 위치에서 확인한 뒤 화면을 한 번에 교체한다.
  async function loadFormationContents(currentPageCursor?: string) {
    const originalMapIdentifier = originalSessionReference.current.map;
    if (!originalMapIdentifier || !formationSessionMatches()) return;
    let currentReceivedPage: PartyCandidatePage | null = null;
    if (currentFacilityIdentifier) {
      const candidateResponseValue = await gameSessionClient.request(partyCandidatePath(currentFacilityIdentifier, currentPageCursor));
      if (!formationSessionMatches()) return;
      currentReceivedPage = parsePartyCandidatePage(candidateResponseValue, originalMapIdentifier);
    }

    const currentLoanEntries: BorrowedLoanEntry[] = [];
    const currentVisitedCursors = new Set<string>();
    let currentLoanCursor: string | null = null;
    do {
      const currentLoanResponse = await gameSessionClient.request(borrowedLoansPath(currentLoanCursor));
      if (!formationSessionMatches()) return;
      const currentLoanPage = parseBorrowedLoanPage(currentLoanResponse);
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
  async function submitFormationChange(currentRequestedCommand?:PendingFormationRequest){await runFormationRequest(async()=>{
    if(currentRequestedCommand)originalCommandReference.current=currentRequestedCommand;
    const currentOriginalCommand=originalCommandReference.current;if(!currentOriginalCommand)return;
    let currentReceiptConfirmed=false;
    if(currentFormationUncertain){
      try{
        const currentStoredReceipt=await gameSessionClient.request('/v1/game/borrowed-party-results/'+currentOriginalCommand.body.requestId);
        validatePartyFormationReceipt(currentStoredReceipt,String(currentOriginalCommand.body.requestId),currentOriginalCommand.action,currentOriginalCommand.loanId);currentReceiptConfirmed=true;
      }catch(currentRecoveryError){if(!(currentRecoveryError instanceof ApiError&&currentRecoveryError.status===404&&currentRecoveryError.code==='PARTY_FORMATION_NOT_FOUND'))throw currentRecoveryError;}
      if(!formationSessionMatches())return;
    }
    if(!currentReceiptConfirmed){
      try{
        const currentCommandResponse=await gameSessionClient.request(currentOriginalCommand.path,currentOriginalCommand.body);
        validatePartyFormationReceipt(currentCommandResponse.receipt,String(currentOriginalCommand.body.requestId),currentOriginalCommand.action,currentOriginalCommand.loanId);
        if(!formationSessionMatches())return;
        gameSessionClient.accept(currentCommandResponse.state);
      }catch(currentCommandError){if(formationSessionMatches())setCurrentFormationUncertain(!(currentCommandError instanceof ApiError)||currentCommandError.status>=500);throw currentCommandError;}
    }else{
      const currentLatestState=await gameSessionClient.request('/v1/game/state');if(!formationSessionMatches())return;gameSessionClient.accept(currentLatestState);
    }
    if(!formationSessionMatches())return;
    setCurrentFormationUncertain(false);originalCommandReference.current=null;
    setCurrentFormationLoaded(false);
    setCurrentSelectedCandidate(null);
    await loadFormationContents();
    if(formationSessionMatches())setCurrentFormationNotice({key:'formation.saved'});
  });}
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void runFormationRequest(()=>loadFormationContents());
  },[embeddedPanelEnabled,actionsAreDisabled]);
  function displayFormationMemberName(currentSourceKind:string|undefined,currentMemberName:string){return currentSourceKind==='GUILD'?translateFormationText('formation.noviceName'):currentMemberName;}
  const currentSelectedLoanIds=gameSessionClient.state?.me.borrowedPartyLoanIds??[];
  const currentSelectedMembers=currentBorrowedEntries.filter(currentLoanEntry=>currentSelectedLoanIds.includes(currentLoanEntry.id));
  const currentControlsDisabled=actionsAreDisabled||currentRequestPending||currentFormationUncertain;
  return <section class="guild-trade-panel">
    <button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void runFormationRequest(()=>loadFormationContents())}>{translateFormationText(embeddedPanelEnabled?'journal.refresh':(currentFacilityIdentifier?'formation.title':'formation.manage'))}</button>
    {currentFormationLoaded&&<div>
      <p>{translateFormationText('formation.count',{count:currentSelectedMembers.filter(currentLoanEntry=>!currentLoanEntry.expired).length+1})}</p>
      <p>{translateFormationText(currentFacilityIdentifier?'formation.help':'formation.fieldHelp')}</p>
      <ul class="bag-items"><li><strong>{translateFormationText(gameSessionClient.state?.party && gameSessionClient.state.party.leader !== gameSessionClient.state.me.id ? 'formation.partyMemberSelf' : 'formation.partyOwnerName',{name:gameSessionClient.state?.me.name ?? translateFormationText('app.unknownPartyMember')})}</strong></li>{currentSelectedMembers.map(currentLoanEntry=><li key={currentLoanEntry.id}><strong>{displayFormationMemberName(currentLoanEntry.sourceKind,currentLoanEntry.name)}</strong>{currentLoanEntry.expired&&<span>{translateFormationText('formation.expired')}</span>}
        <button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void submitFormationChange({action:'REMOVE',loanId:currentLoanEntry.id,
          path:`/v1/game/borrowed-party/${encodeURIComponent(currentLoanEntry.id)}/remove`,body:{requestId:crypto.randomUUID(),expectedVersion:gameSessionClient.state!.me.version}})}>{translateFormationText('formation.remove')}</button></li>)}</ul>
      {currentCandidatePage&&<>
      {!currentCandidatePage.entries.length&&<p>{translateFormationText('formation.empty')}</p>}
      <ul class="bag-items">{currentCandidatePage.entries.map(currentCandidateEntry=>{
        const currentAlreadySelected=currentSelectedMembers.some(currentLoanEntry=>!currentLoanEntry.expired&&currentLoanEntry.sourceId===currentCandidateEntry.candidateId);
        return <li key={currentCandidateEntry.candidateId}><strong>{displayFormationMemberName(currentCandidateEntry.source,currentCandidateEntry.name)}</strong>{currentCandidateEntry.source==='GUILD'&&<p>{translateFormationText('formation.noviceTerms')}</p>}<p>{translateFormationText(currentAlreadySelected?'formation.selected':PARTY_CANDIDATE_LABELS[currentCandidateEntry.status])}</p>
          <button class="secondary compact" disabled={currentControlsDisabled||currentAlreadySelected||!['AVAILABLE','ALREADY_BORROWED'].includes(currentCandidateEntry.status)||currentSelectedMembers.filter(currentLoanEntry=>!currentLoanEntry.expired).length>=3}
            onClick={()=>setCurrentSelectedCandidate(currentCandidateEntry)}>{translateFormationText('formation.choose')}</button></li>;
      })}</ul>
      {currentSelectedCandidate&&<div class="guild-sale-quote"><strong>{translateFormationText('formation.confirmName',{name:displayFormationMemberName(currentSelectedCandidate.source,currentSelectedCandidate.name)})}</strong>
        <button class="compact" disabled={currentControlsDisabled} onClick={()=>void submitFormationChange({action:'ADD',path:partyMemberPath(currentFacilityIdentifier!),
          body:{requestId:crypto.randomUUID(),expectedVersion:gameSessionClient.state!.me.version,playerId:currentSelectedCandidate.candidateId}})}>{translateFormationText('formation.add')}</button></div>}
      {currentCandidatePage.nextCursor&&<button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void runFormationRequest(()=>loadFormationContents(currentCandidatePage.nextCursor!))}>{translateFormationText('formation.next')}</button>}
      </>}
    </div>}
    {currentFormationUncertain&&<button class="compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void submitFormationChange()}>{translateFormationText('formation.recover')}</button>}
    {currentRequestPending&&<p role="status">{translateFormationText('formation.pending')}</p>}
    {currentFormationNotice&&<p role="status">{noticeText(currentFormationNotice,currentFormationLocale,translateFormationText)}</p>}
  </section>;
}
