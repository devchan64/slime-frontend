import type {Client} from '../client/api';
import type {State} from '../client/types';
import {ApiError} from '../client/response';
import {GAME_API_PATH} from '../client/gameContract';
import {GAME_STATE_PATH,STALE_STATE} from '../client/travelContract';
import {MONSTER_AVAILABLE_STATE,MONSTER_RESERVED_STATE,MONSTER_ENGAGED_STATE} from '../client/fieldTarget';
import {fieldActionContext,canContinueFieldAction} from './fieldActionContext';
import {fieldDistance} from './fieldNavigation';

const ENCOUNTER_TARGET_BUSY='ENCOUNTER_BUSY';
const ENCOUNTER_RANGE_REJECTED='OUT_OF_RANGE';
const REFRESH_FAILURE_NOTICE='field.encounterRefreshFailed';
const SOLO_REJECTION_CODES=new Set([ENCOUNTER_TARGET_BUSY,ENCOUNTER_RANGE_REJECTED,STALE_STATE]);

function isSoloWorldField(fieldGameState:State|null):fieldGameState is State {
  return !!fieldGameState?.me.openWorldOnly && !fieldGameState.party && !fieldGameState.me.partyId &&
    !fieldGameState.reservation && !fieldGameState.battle && !fieldGameState.me.battleId;
}

function currentEncounterReason(latestFieldState:State,selectedMonsterId:string) {
  const selectedFieldMonster=latestFieldState.monsters.find(entry=>entry.id===selectedMonsterId);
  if(!selectedFieldMonster)return 'field.encounterTargetMissing';
  if(selectedFieldMonster.state===MONSTER_RESERVED_STATE || selectedFieldMonster.state===MONSTER_ENGAGED_STATE)
    return 'field.approachTargetBusy';
  if(selectedFieldMonster.state===MONSTER_AVAILABLE_STATE &&
      fieldDistance(latestFieldState.me.position,selectedFieldMonster.position)>1)return 'field.encounterCheckDistance';
  return 'field.encounterCheckTarget';
}

// 시각과 자원만 바뀌면 같은 안내를 유지한다. 같은 이름의 다른 슬롯으로 넘기지 않는다.
function createEncounterNotice(rejectionFieldState:State,selectedMonsterId:string,rejectedRequestCode:string){
  const initialFieldContext=fieldActionContext(rejectionFieldState);
  const initialMapIdentifier=rejectionFieldState.map.id;
  const initialTargetSpecies=rejectionFieldState.monsters.find(monster=>monster.id===selectedMonsterId)?.monsterTypeId;
  const initialTargetCondition=currentEncounterReason(rejectionFieldState,selectedMonsterId);
  const encounterNoticeKey=rejectedRequestCode===STALE_STATE ? 'field.encounterVersionChanged' : initialTargetCondition;
  return {
    key:encounterNoticeKey,
    remainsVisible(latestFieldState:State|null){
      return isSoloWorldField(latestFieldState) && canContinueFieldAction(initialFieldContext,latestFieldState)
        && latestFieldState.map.id===initialMapIdentifier
        && latestFieldState.monsters.find(monster=>monster.id===selectedMonsterId)?.monsterTypeId===initialTargetSpecies
        && currentEncounterReason(latestFieldState,selectedMonsterId)===initialTargetCondition;
    },
  };
}

// 조회 실패 안내는 다음 상태 수신 시 해제한다.
function failedEncounterRefresh(requestedFieldState:State){
  return {key:REFRESH_FAILURE_NOTICE,remainsVisible:(latestFieldState:State|null)=>latestFieldState===requestedFieldState};
}

function olderFieldSnapshot(previousFieldState:State & {version?:number},refreshedFieldState:State & {version?:number}){
  return refreshedFieldState.cursor<previousFieldState.cursor ||
    refreshedFieldState.me.version<previousFieldState.me.version ||
    (refreshedFieldState.version!==undefined && previousFieldState.version!==undefined &&
      refreshedFieldState.version<previousFieldState.version) ||
    refreshedFieldState.serverTime<previousFieldState.serverTime;
}

// 마지막 보행 직후 한 번만 예약한다. 거절 후에는 상태를 읽되 같은 선택이 유지되는 동안만 안내한다.
export async function reserveWithFieldNotice(
  gameSessionClient:Pick<Client,'state'|'command'|'request'|'accept'>,
  selectedMonsterId:string, selectionStillCurrent:()=>boolean,
) {
  const requestedFieldState=gameSessionClient.state;
  if(isSoloWorldField(requestedFieldState) && !selectionStillCurrent())return;
  try {
    await gameSessionClient.command(GAME_API_PATH.reserveEncounter,{monsterId:selectedMonsterId});
    return;
  } catch (reservationError) {
    if(!isSoloWorldField(requestedFieldState) || !(reservationError instanceof ApiError) ||
        reservationError.status!==409 || !SOLO_REJECTION_CODES.has(reservationError.code))throw reservationError;
    const requestedFieldContext=fieldActionContext(requestedFieldState);
    function currentFieldMatches(candidateFieldState:State|null):candidateFieldState is State {
      return selectionStillCurrent() && isSoloWorldField(candidateFieldState) &&
        canContinueFieldAction(requestedFieldContext,candidateFieldState) &&
        candidateFieldState.map.id===requestedFieldState?.map.id;
    }
    if(!currentFieldMatches(gameSessionClient.state))return;
    if(gameSessionClient.state===requestedFieldState){
      try{
        const refreshedFieldState:State=await gameSessionClient.request(GAME_STATE_PATH);
        if(!currentFieldMatches(gameSessionClient.state) || !currentFieldMatches(refreshedFieldState))return;
        if(gameSessionClient.state===requestedFieldState){
          if(olderFieldSnapshot(requestedFieldState,refreshedFieldState))return failedEncounterRefresh(requestedFieldState);
          gameSessionClient.accept(refreshedFieldState);
        }
      }catch(fieldLookupError){
        if(!currentFieldMatches(gameSessionClient.state))return;
        if(fieldLookupError instanceof ApiError && fieldLookupError.status===401)throw fieldLookupError;
        if(gameSessionClient.state===requestedFieldState)return failedEncounterRefresh(requestedFieldState);
      }
    }
    const latestFieldState=gameSessionClient.state;
    if(currentFieldMatches(latestFieldState))
      return createEncounterNotice(latestFieldState,selectedMonsterId,reservationError.code);
  }
}
