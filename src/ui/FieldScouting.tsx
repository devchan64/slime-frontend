import {FIELD_MODE} from '../client/travelContract';
import {type FieldCommandHandler, GAME_API_PATH} from '../client/gameContract';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {State} from '../client/types';
import type {Client} from '../client/api';
import {scoutingBlockReason,readScoutingRange,parseScoutingObservation,SCOUTING_RISK_LABELS,type ScoutingObservation} from '../client/scouting';
import {fieldActionContext,canContinueFieldAction} from './fieldActionContext';
import {fieldDistance} from './fieldNavigation';
import {useTranslation} from '../i18n';
import {MONSTER_AVAILABLE_STATE} from '../client/fieldTarget';

export function FieldScouting({currentGameState,currentTargetMonster,currentServerTime,currentActionsDisabled,currentGameClient,submitScoutCommand}:{
  currentGameState:State;currentTargetMonster:State['monsters'][number];currentServerTime:number;currentActionsDisabled:boolean;currentGameClient:Client;
  submitScoutCommand:(currentCommandPath:string,currentCommandBody:Record<string,unknown>,currentResultHandler:FieldCommandHandler,onConflict?:(message:string)=>void)=>unknown;
}) {
  const {t}=useTranslation();
  const [currentObservationResult,setCurrentObservationResult]=useState<(ScoutingObservation & {species?:string})|null>(null);
  const [scoutError,setScoutError]=useState("");
  const currentMountedReference=useRef(true);
  const currentPendingReference=useRef(false);
  useEffect(()=>()=>{currentMountedReference.current=false;},[]);
  useEffect(()=>{if(currentActionsDisabled)setCurrentObservationResult(null);},[currentActionsDisabled]);
  const currentScoutingPolicy=currentGameState.me.scouting;
  if(!currentScoutingPolicy)return null;
  const currentScoutingLevel=currentGameState.me.skills.scouting??0;
  const currentLiteracyLevel=currentGameState.me.skills.literacy??0;
  const currentAllowedDistance=readScoutingRange(currentScoutingPolicy, currentScoutingLevel);
  const currentTargetDistance=fieldDistance(currentGameState.me.position,currentTargetMonster.position);
  const currentSafePosition=currentGameState.map.safeTown || fieldDistance(currentGameState.me.position,currentGameState.map.startPoint)<=currentGameState.map.safeRadius;
  const fp = currentGameState.me.fp ?? 0;
  const available = currentTargetMonster.state === MONSTER_AVAILABLE_STATE;
  const reason = available && scoutingBlockReason(currentScoutingPolicy, {
    skill:currentGameState.me.skills.scouting, literacy:currentLiteracyLevel, safe:currentSafePosition, distance:currentTargetDistance, fp,
  });
  const resting = currentGameState.me.fieldRest?.active === true;
  const blockedWithoutRest=currentActionsDisabled || currentGameState.me.mode!==FIELD_MODE || !!currentGameState.me.battleId
    || !available || !!reason;
  const currentScoutingDisabled = resting || blockedWithoutRest;
  const currentVisibleResult=currentObservationResult && currentObservationResult.species===currentTargetMonster.monsterTypeId && currentObservationResult.expiresAt>currentServerTime && currentGameState.me.mode===FIELD_MODE
    && currentTargetMonster.state===MONSTER_AVAILABLE_STATE ? currentObservationResult:null;
  return <div class="field-scouting-controls"><button class="secondary compact" disabled={currentScoutingDisabled}
    title={t('field.scoutHelp',{range:currentAllowedDistance,cost:currentScoutingPolicy.fpCost})}
    onClick={()=>{
      if(currentPendingReference.current || currentScoutingDisabled || currentGameClient.state?.me.fieldRest?.active)return;
      setScoutError("");
      currentPendingReference.current=true;
      const currentRequestContext=fieldActionContext(currentGameState);
      const currentCommandPromise=submitScoutCommand(GAME_API_PATH.scout,{monsterId:currentTargetMonster.id},currentCommandResult=>{
        if(!currentMountedReference.current || !canContinueFieldAction(currentRequestContext,currentGameClient.state))return;
        const currentParsedResult=parseScoutingObservation(currentCommandResult.scouting);
        if(currentParsedResult.mapId!==currentGameState.map.id || currentParsedResult.monsterId!==currentTargetMonster.id)throw new Error('정찰 요청과 결과 대상이 다릅니다.');
        setCurrentObservationResult({...currentParsedResult,species:currentTargetMonster.monsterTypeId});
      },message=>{
        if(currentMountedReference.current && canContinueFieldAction(currentRequestContext,currentGameClient.state)) setScoutError(message);
      });
      void Promise.resolve(currentCommandPromise).finally(()=>{currentPendingReference.current=false;});
    }}>{t('field.scoutButton',{cost:currentScoutingPolicy.fpCost})}</button>
    {available && scoutError && <p role="alert">{scoutError}</p>}
    {resting && !blockedWithoutRest && <small>{t("field.stopRestToScout")}</small>}
    {reason && <small>{t(reason.key, reason.values)}</small>}
    {currentVisibleResult && <p role="status" aria-live="polite">{t('field.scoutAtObservation')} · {!currentVisibleResult.succeeded?t('field.scoutFailed'):
      currentVisibleResult.countBand!.maximumCount===null?t('field.scoutCountAtLeast',{minimum:currentVisibleResult.countBand!.minimumCount}):
      currentVisibleResult.countBand!.minimumCount===currentVisibleResult.countBand!.maximumCount?t('field.scoutCountExact',{count:currentVisibleResult.countBand!.minimumCount}):
      t('field.scoutCountRange',{minimum:currentVisibleResult.countBand!.minimumCount,maximum:currentVisibleResult.countBand!.maximumCount!})}
      {currentVisibleResult.riskGrade && <span title={t('field.scoutRiskHelp')}>{' · '}{t(SCOUTING_RISK_LABELS[currentVisibleResult.riskGrade])}</span>}
      {' · '}{t('field.scoutExpires',{seconds:Math.max(0,Math.ceil(currentVisibleResult.expiresAt-currentServerTime))})}</p>}
  </div>;
}
