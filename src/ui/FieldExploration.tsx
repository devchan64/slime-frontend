import {useEffect,useRef,useState} from 'preact/hooks';
import type {State,Position} from '../client/types';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';
import {fieldDistance} from './fieldNavigation';
import {fieldActionContext,canContinueFieldAction} from './fieldActionContext';
import {needsExplorationCardHint,hasExplorationSkill,validateExplorationResult,describeExplorationReward, MINERAL_RESOURCE_KIND} from '../client/exploration-result.mjs';
import {FIELD_MODE} from '../client/travelContract';
const EXPLORATION_COMMAND_PATH = '/v1/game/skills/explore';
const EXPLORATION_BLOCK_REASON = {
  busy: 'exploreBusy', safe: 'exploreSafe', skill: 'exploreSkill', range: 'exploreRange', fatigue: 'exploreFp',
} as const;

// 여러 조건이 겹치면 서버 요청을 막는 사유 중 가장 먼저 안내할 항목을 반환한다.
function explorationBlockReason(currentGameState: State, currentExplorationCheck: {
  currentActionsDisabled: boolean;
  currentSafePosition: boolean;
  currentSkillUnavailable: boolean;
  currentTargetDistance: number;
  currentSkillRange: number;
  requiredFatiguePoints: number;
}) {
  const {currentActionsDisabled, currentSafePosition, currentSkillUnavailable,
    currentTargetDistance, currentSkillRange, requiredFatiguePoints} = currentExplorationCheck;
  if (currentActionsDisabled || currentGameState.me.mode !== FIELD_MODE || currentGameState.reservation || currentGameState.battle) {
    return EXPLORATION_BLOCK_REASON.busy;
  }
  if (currentSafePosition) return EXPLORATION_BLOCK_REASON.safe;
  if (currentSkillUnavailable) return EXPLORATION_BLOCK_REASON.skill;
  if (currentTargetDistance > currentSkillRange) return EXPLORATION_BLOCK_REASON.range;
  if ((currentGameState.me.fp ?? 0) < requiredFatiguePoints) return EXPLORATION_BLOCK_REASON.fatigue;
  return null;
}

export function skillCardStorageButton(label:string, openStorage?:()=>void) {
 return openStorage && <button type="button" class="secondary compact" aria-haspopup="dialog"
   onClick={()=>openStorage()}>{label}</button>;
}

export function FieldExploration({onOpenCardStorage,cardPathAlreadyVisible,currentGameState,currentTargetPosition,currentGameClient,currentActionsDisabled,submitExplorationCommand}:{
 onOpenCardStorage?:()=>void;
 cardPathAlreadyVisible?:boolean;
 currentGameState:State;currentTargetPosition:Position;currentGameClient:Client;currentActionsDisabled:boolean;
 submitExplorationCommand:(currentPath:string,currentBody:Record<string,unknown>,currentResultHandler:(currentResult:any)=>void,onConflict?:(message:string)=>void)=>unknown;
}){
 const {t:translateExplorationText,locale:currentLocaleCode}=useTranslation();
 const [currentResultMessage,setCurrentResultMessage]=useState('');
 const currentPendingReference=useRef(false),currentMountedReference=useRef(true);
 useEffect(()=>()=>{currentMountedReference.current=false;},[]);
 const currentPolicyRecord=currentGameState.me.exploration;
 if(!currentPolicyRecord)return null;
 const currentTargetDistance=Math.abs(currentGameState.me.position.column-currentTargetPosition.column)+Math.abs(currentGameState.me.position.row-currentTargetPosition.row);
 const currentSafePosition=currentGameState.map.safeTown||fieldDistance(currentGameState.me.position,currentGameState.map.startPoint)<=currentGameState.map.safeRadius;
 const resting = currentGameState.me.fieldRest?.active === true;
 const literacy = currentGameState.me.skills?.literacy ?? 0;
 const needsLiteracy = literacy < currentPolicyRecord.literacyRequired;
 // 휴식을 끄는 것만으로 실행할 수 있는 탐색이 있을 때만 해제를 권한다.
 const optionBlockReason = (option:typeof currentPolicyRecord.options.mineral) => {
   return explorationBlockReason(currentGameState, {
     currentActionsDisabled, currentSafePosition, currentSkillUnavailable: !hasExplorationSkill(option) || needsLiteracy,
     currentTargetDistance, currentSkillRange: option.range, requiredFatiguePoints: currentPolicyRecord.fpCost,
   });
 };
 const canExploreAfterRest = resting && Object.values(currentPolicyRecord.options).some(option=>optionBlockReason(option)===null);
 return <div class="field-exploration">
 <p><strong>{translateExplorationText('field.exploreTarget', {
   column:currentTargetPosition.column, row:currentTargetPosition.row, distance:currentTargetDistance,
 })}</strong></p>
 <p>{translateExplorationText('field.exploreHelp',{cost:currentPolicyRecord.fpCost})}</p>
 {([MINERAL_RESOURCE_KIND,'treasure'] as const).map(currentResourceKind=>{
  const currentOptionRecord=currentPolicyRecord.options[currentResourceKind];
  const skillName = translateExplorationText('field.explore'+(currentResourceKind===MINERAL_RESOURCE_KIND?'Mineral':'Treasure'));
  const needsSkill = !hasExplorationSkill(currentOptionRecord);
  const currentBlockedReason = optionBlockReason(currentOptionRecord);
  const currentButtonDisabled=resting || currentBlockedReason!==null;
  let reason = '';
  if (currentBlockedReason === EXPLORATION_BLOCK_REASON.skill) {
    if (needsSkill) reason = translateExplorationText('field.exploreSkill', {name: skillName});
  } else if (currentBlockedReason && currentBlockedReason !== EXPLORATION_BLOCK_REASON.safe) {
    const values: Record<string, number> = currentBlockedReason === EXPLORATION_BLOCK_REASON.range ? {range: currentOptionRecord.range}
      : currentBlockedReason === EXPLORATION_BLOCK_REASON.fatigue ? {cost: currentPolicyRecord.fpCost} : {};
    reason = translateExplorationText('field.' + currentBlockedReason, values);
  }
  const hint = currentButtonDisabled ? reason : translateExplorationText('field.exploreRequirements', {
    range: currentOptionRecord.range, chance: currentOptionRecord.successPercent,
  });
  return <div><button disabled={currentButtonDisabled} title={hint || undefined} onClick={()=>{
   if(currentPendingReference.current||currentButtonDisabled||currentGameClient.state?.me.fieldRest?.active)return;
   currentPendingReference.current=true;setCurrentResultMessage('');
   const currentCommandContext=fieldActionContext(currentGameState);
   const currentCommandPromise=submitExplorationCommand(EXPLORATION_COMMAND_PATH,{position:currentTargetPosition,resourceKind:currentResourceKind},currentCommandResult=>{
    if(!currentMountedReference.current||!canContinueFieldAction(currentCommandContext,currentGameClient.state))return;
    const currentExplorationResult=validateExplorationResult(currentCommandResult.exploration,currentGameState.map.id,currentResourceKind,currentTargetPosition);
    setCurrentResultMessage((currentExplorationResult.succeeded?translateExplorationText('field.exploreReward',{reward:describeExplorationReward(currentExplorationResult,currentCommandResult.state?.me.bag?.items,currentLocaleCode)})+' ':'')+translateExplorationText(currentExplorationResult.succeeded?'field.exploreSuccess':'field.exploreFailure'));
   },message=>{
    if(currentMountedReference.current && canContinueFieldAction(currentCommandContext,currentGameClient.state)) setCurrentResultMessage(message);
   });
   void Promise.resolve(currentCommandPromise).finally(()=>{currentPendingReference.current=false;});
  }}>{skillName}</button>{hint && <p>{hint}</p>}</div>;
 })}
 {currentResultMessage&&<p role="status">{currentResultMessage}</p>}
 {!cardPathAlreadyVisible && !currentSafePosition && !currentActionsDisabled && !currentGameState.reservation && !currentGameState.battle &&
   currentGameState.me.mode === FIELD_MODE && currentGameState.me.skills &&
   needsExplorationCardHint(currentPolicyRecord.options, currentGameState.me.skills) &&
   <details><summary>{translateExplorationText('field.exploreLearningGuide')}</summary>
     <p>{translateExplorationText(currentGameState.me.openWorldOnly ? 'field.worldSkillCardPath' : 'field.skillCardPath')}</p>
     {skillCardStorageButton(translateExplorationText('journal.traceCards'),onOpenCardStorage)}
   </details>}
 {!currentSafePosition && !currentActionsDisabled && needsLiteracy &&
   <p>{translateExplorationText('field.exploreLiteracy', {required: currentPolicyRecord.literacyRequired, current: literacy})}</p>}
 {currentSafePosition&&<p>{translateExplorationText('field.exploreSafe')}</p>}
 {canExploreAfterRest && <p>{translateExplorationText("field.stopRestToExplore")}</p>}
 </div>;
}
