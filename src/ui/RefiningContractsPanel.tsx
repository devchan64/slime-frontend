import {validateRefiningClaim} from '../client/refining-validation.mjs';
import {refiningFacilityPaths} from '../client/workshop-paths.mjs';
import {captureFacilitySessionContext, matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {ProcessingDetails} from './ProcessingDetails';
import {RefiningCreatePanel} from './RefiningCreatePanel';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {parseRefiningContracts,type RefiningContractPage} from '../client/refining';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';
import {WORKSHOP_CONTRACT_STATUS} from '../client/workshop-kinds.mjs';
import {SUPPORTED_INTERFACE_LOCALE} from '../i18n/supportedLocales';

export function RefiningContractsPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,showCreate=true,showContracts=true}:{gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;showCreate?:boolean;showContracts?:boolean}) {
  const {t:translateRefiningText,locale:currentRefiningLocale}=useTranslation();
  const [currentContractPage,setCurrentContractPage]=useState<RefiningContractPage|null>(null);
  const [currentRequestNotice,setCurrentRequestNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const activePanelReference=useRef(false);
  const pendingRequestReference=useRef(false);
  const currentRefiningPaths = refiningFacilityPaths(currentFacilityIdentifier);
  const initialSessionReference = useRef(captureFacilitySessionContext(gameSessionClient));
  function matchesRefiningSession() {
    return activePanelReference.current && matchesFacilitySessionContext(gameSessionClient, initialSessionReference.current);
  }
  async function loadRefiningContracts(currentPageCursor:string|null=null,currentContractIdentifier?:string) {
    if(actionsAreDisabled || pendingRequestReference.current || !matchesRefiningSession()) return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentRequestNotice('');
    try {
      if(currentContractIdentifier) {
        const originalPlayerState = gameSessionClient.state;
        const selectedContractEntry = currentContractPage?.entries.find(currentContractEntry => currentContractEntry.contractId === currentContractIdentifier);
        if (!originalPlayerState || !selectedContractEntry) return;
        const currentClaimResponse = await gameSessionClient.request(currentRefiningPaths.claim(currentContractIdentifier), {
          expectedVersion: originalPlayerState.me.version,
        });
        if (!matchesRefiningSession()) return;
        validateRefiningClaim(currentClaimResponse, originalPlayerState, currentContractIdentifier, selectedContractEntry.quote);
        // 수령 확정 뒤 목록 조회만 실패해도 이미 지급된 계약의 수령 버튼은 남기지 않는다.
        setCurrentContractPage(null);
        gameSessionClient.accept(currentClaimResponse.state);
        if(!matchesRefiningSession()) return;
      }
      const currentReceivedPage=parseRefiningContracts(await gameSessionClient.request(currentRefiningPaths.contractPage(currentPageCursor)));
      if(currentReceivedPage.entries.some(currentContractEntry=>currentContractEntry.facilityId!==currentFacilityIdentifier))throw new Error('요청한 작업장과 가공 계약 목록이 일치하지 않습니다.');
      if(matchesRefiningSession()) setCurrentContractPage(currentReceivedPage);
    } catch(currentRequestError) {if(matchesRefiningSession()) setCurrentRequestNotice(currentRequestError as Error);}
    finally {pendingRequestReference.current=false;if(matchesRefiningSession()) setCurrentRequestPending(false);}
  }
  useEffect(()=>{activePanelReference.current=true;return ()=>{activePanelReference.current=false;};},[]);
  // 통합 계약 탭을 열 때 첫 페이지를 조회한다. 독립 화면의 수동 조회는 유지한다.
  const openedContractsTab = useRef(false);
  useEffect(()=>{
    if (!showContracts || showCreate) {
      openedContractsTab.current=false;
    } else if (!openedContractsTab.current && !actionsAreDisabled && !currentRequestPending) {
      openedContractsTab.current=true;
      setCurrentContractPage(null);
      void loadRefiningContracts();
    }
  },[showContracts,showCreate,actionsAreDisabled,currentRequestPending]);
  return <section class="workshop-panel" hidden={!showCreate && !showContracts}>
    <RefiningCreatePanel hidden={!showCreate} gameSessionClient={gameSessionClient} currentFacilityIdentifier={currentFacilityIdentifier} actionsAreDisabled={actionsAreDisabled||currentRequestPending} onRefiningCreated={()=>void loadRefiningContracts()}/>
    {showContracts && <>
    <h3>{translateRefiningText('workshop.refiningContracts')}</h3>
    <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void loadRefiningContracts()}>{translateRefiningText(currentContractPage ? 'journal.refresh' : 'workshop.loadRefiningContracts')}</button>
    {currentRequestPending&&<p role="status">{translateRefiningText('workshop.pending')}</p>}
    {currentRequestNotice&&<p role="alert">{noticeText(currentRequestNotice,currentRefiningLocale,translateRefiningText)}</p>}
    {currentContractPage&&!currentContractPage.entries.length&&<p>{translateRefiningText('workshop.empty')}</p>}
    <ul>{currentContractPage?.entries.map(currentContractEntry=><li key={currentContractEntry.contractId}>
      <strong>{currentContractEntry.quote.outputMaterial[currentRefiningLocale===SUPPORTED_INTERFACE_LOCALE.korean?'name':'englishName']} × {currentContractEntry.quote.outputQuantity}</strong>
      <ProcessingDetails currentProcessingQuote={currentContractEntry.quote}/>
      <p>{translateRefiningText(`workshop.${currentContractEntry.status.toLowerCase().replaceAll('_','')}`)}</p>
      <p>{translateRefiningText('workshop.paidTotal',{cost:currentContractEntry.quote.costP})}</p>
      <p>{translateRefiningText('workshop.readyAt',{time:new Date(currentContractEntry.readyAt*1000).toLocaleString(currentRefiningLocale)})}</p>
      {currentContractEntry.status===WORKSHOP_CONTRACT_STATUS.ready&&<button class="compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void loadRefiningContracts(null,currentContractEntry.contractId)}>{translateRefiningText('workshop.claim')}</button>}
    </li>)}</ul>
    {currentContractPage?.nextCursor&&<button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void loadRefiningContracts(currentContractPage.nextCursor)}>{translateRefiningText('workshop.next')}</button>}
    </>}
  </section>;
}
