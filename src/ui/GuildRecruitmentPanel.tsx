import {ConfirmationButton} from './ConfirmationButton';
import {localizedMapName} from '../client/mapText';
import {hasLocalCitizenship} from '../client/citizenship-summary-validation.mjs';
import {GUILD_RECRUITMENT_PATH, guildRegistrationPath} from '../client/guild-recruitment-validation.mjs';
import {captureFacilitySessionContext, matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError, REQUEST_FAILED, isCommandOutcomeUncertain} from '../client/response';
import {LocalizedError,noticeText,type Notice} from '../client/notice';
import {parseGuildRecruitmentPage,validateGuildRegistrationResult,type GuildRecruitmentPage} from '../client/guildRecruitment';
import {useTranslation} from '../i18n';

const REGISTRATION_STATE_CHANGED = 'STATE_CHANGED';
const REGISTRATION_REFRESH_FAILED = 'guild.registrationRefreshFailed';

export function GuildRecruitmentPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false}:{gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateRecruitmentText,locale:currentRecruitmentLocale}=useTranslation();
  const [currentRegistrationPage,setCurrentRegistrationPage]=useState<GuildRecruitmentPage|null>(null);
  const [currentRecruitmentNotice,setCurrentRecruitmentNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const [currentResultUncertain,setCurrentResultUncertain]=useState(false);
  const recruitmentActionsDisabled = useRef(actionsAreDisabled);
  recruitmentActionsDisabled.current = actionsAreDisabled;
  const activePanelReference=useRef(false);
  const pendingRequestReference=useRef(false);
  const confirmedRegistrationVersion = useRef<number | null>(null);
  const confirmedRegistrationState = useRef<boolean | null>(null);
  const initialSessionReference = useRef(captureFacilitySessionContext(gameSessionClient));
  function recruitmentSessionMatches() {
    return activePanelReference.current && matchesFacilitySessionContext(gameSessionClient, initialSessionReference.current);
  }
  async function runRecruitmentRequest(currentRequestAction:()=>Promise<void>){
    if(actionsAreDisabled||pendingRequestReference.current||!recruitmentSessionMatches())return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentRecruitmentNotice('');
    try{await currentRequestAction();}catch(currentRequestError){if(recruitmentSessionMatches())setCurrentRecruitmentNotice(currentRequestError as Error);}
    finally{pendingRequestReference.current=false;if(recruitmentSessionMatches())setCurrentRequestPending(false);}
  }
  async function refreshRecruitmentPage() {
    try {
      const receivedRegistrationData = await gameSessionClient.request(GUILD_RECRUITMENT_PATH);
      if (!recruitmentSessionMatches()) return;
      const minimumPlayerVersion = Math.max(currentRegistrationPage?.playerVersion ?? 0, confirmedRegistrationVersion.current ?? 0, gameSessionClient.state?.me.version ?? 0);
      const receivedRegistrationPage = parseGuildRecruitmentPage(receivedRegistrationData, minimumPlayerVersion);
      setCurrentRegistrationPage(receivedRegistrationPage);
      setCurrentResultUncertain(false);
      confirmedRegistrationVersion.current = null;
      confirmedRegistrationState.current = null;
      return receivedRegistrationPage;
    } catch (registrationReadError) {
      if (confirmedRegistrationVersion.current !== null) throw new LocalizedError(REGISTRATION_REFRESH_FAILED);
      throw registrationReadError;
    }
  }

  function loadRecruitmentStatus() {
    return runRecruitmentRequest(async () => { await refreshRecruitmentPage(); });
  }

  function canRegisterHere() {
    const state = gameSessionClient.state;
    return state && hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime);
  }

  function changeRecruitmentStatus() {
    return runRecruitmentRequest(async () => {
      const currentCityIdentifier = initialSessionReference.current.map;
      if (!currentCityIdentifier || !currentRegistrationPage || currentResultUncertain) return;
      const requestedRegistrationState = !currentRegistrationPage.entries.some(
        currentRegistrationEntry => currentRegistrationEntry.cityId === currentCityIdentifier,
      );
      // 시민권 만료 후에도 기존 모집 후보는 철회할 수 있다.
      if (requestedRegistrationState && !canRegisterHere()) return;
      // 확인 창이 열린 동안 다른 요청이 버전을 올렸거나 같은 변경을 마쳤을 수 있다.
      const latestRegistrationPage = await refreshRecruitmentPage();
      if (!latestRegistrationPage || !recruitmentSessionMatches() || recruitmentActionsDisabled.current ||
          (requestedRegistrationState && !canRegisterHere())) return;
      if (latestRegistrationPage.entries.some(entry => entry.cityId === currentCityIdentifier) === requestedRegistrationState) return;
      try {
        const currentChangeResponse = await gameSessionClient.request(guildRegistrationPath(currentFacilityIdentifier), {
          registered: requestedRegistrationState, expectedVersion: latestRegistrationPage.playerVersion,
        });
        if (!recruitmentSessionMatches()) return;
        validateGuildRegistrationResult(currentChangeResponse, currentCityIdentifier, requestedRegistrationState);
        confirmedRegistrationState.current = requestedRegistrationState;
        confirmedRegistrationVersion.current = currentChangeResponse.playerVersion;
      } catch (registrationChangeError) {
        if (!recruitmentSessionMatches()) return;
        if (registrationChangeError instanceof ApiError && registrationChangeError.status === 409) {
          // 충돌 뒤에는 조회만 한다. 재조회 실패 시 마지막 표시를 보존하고 쓰기는 보류한다.
          setCurrentResultUncertain(true);
          try {
            await refreshRecruitmentPage();
          } catch {
            // 아래에서 최초 거절 사유를 유지한다.
          }
          if (!registrationChangeError.messages && (registrationChangeError.code === REGISTRATION_STATE_CHANGED ||
              registrationChangeError.code === REQUEST_FAILED)) {
            throw new LocalizedError('guild.registrationChanged');
          }
        } else {
          setCurrentResultUncertain(isCommandOutcomeUncertain(registrationChangeError));
        }
        throw registrationChangeError;
      }
      await refreshRecruitmentPage();
    });
  }
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void loadRecruitmentStatus();
  },[embeddedPanelEnabled,actionsAreDisabled]);
  const currentRegistrationEnabled=confirmedRegistrationState.current ?? currentRegistrationPage?.entries.some(currentRegistrationEntry=>currentRegistrationEntry.cityId===initialSessionReference.current.map)??false;
  const needsCitizenship = !currentRegistrationEnabled && !canRegisterHere();
  const state = gameSessionClient.state;
  const registrationTarget = {
    city: state ? localizedMapName(state.map.name,state.map.nameTranslations,currentRecruitmentLocale) : "",
    player: state?.me.nickname || state?.me.name || translateRecruitmentText("app.unknownPartyMember"),
  };
  return <section class="guild-trade-panel">
    <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void loadRecruitmentStatus()}>{translateRecruitmentText(embeddedPanelEnabled?'journal.refresh':('guild.registrationStatus'))}</button>
    {currentRegistrationPage&&state&&<div>
      <p>{translateRecruitmentText(currentRegistrationEnabled?'guild.registered':'guild.unregistered')}</p>
      {needsCitizenship
        ? <p role="status">{translateRecruitmentText('guild.registrationCitizenship')}</p>
        : <p>{translateRecruitmentText('guild.registrationHelp')}</p>}
      <ConfirmationButton class="compact" key={String(currentRegistrationEnabled)}
        label={translateRecruitmentText(currentRegistrationEnabled?'guild.unregister':'guild.register')}
        description={translateRecruitmentText(currentRegistrationEnabled?'guild.confirmUnregister':'guild.confirmRegister',registrationTarget)}
        disabled={confirmedRegistrationVersion.current !== null || needsCitizenship||actionsAreDisabled||currentRequestPending||currentResultUncertain}
        onConfirm={()=>void changeRecruitmentStatus()}/>
    </div>}
    {currentResultUncertain&&<p role="status">{translateRecruitmentText('guild.registrationUncertain')}</p>}
    {currentRequestPending&&<p role="status">{translateRecruitmentText('guild.pending')}</p>}
    {currentRecruitmentNotice&&<p role="status">{noticeText(currentRecruitmentNotice,currentRecruitmentLocale,translateRecruitmentText)}</p>}
  </section>;
}
