import type {Battle, Unit} from '../../client/types';
import type {PresentationHitMarker, PresentationHitResult} from '@slime/engine/battle/actionTimeline';
import {BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {BATTLE_HIT_OUTCOME} from './motionContract';

export * from '@slime/engine/battle/actionTimeline';

/** 정산 전 마지막 화면에 관찰한 전투의 확정 타격만 연결한다. */
export function withFinalAction(battle: Battle, action?: Battle['log'][number]): Battle {
  if (!action || !action.targetId || !['ATTACK', 'SKILL'].includes(action.action)
      || !battle.units.some(unit => unit.id === action.unitId)
      || !battle.units.some(unit => unit.id === action.targetId)) return battle;
  const seen = battle.log.some(event => action.executionId
    ? event.executionId === action.executionId
    : action.at !== undefined && event.at === action.at && event.unitId === action.unitId
      && event.targetId === action.targetId && event.turnId === action.turnId && event.action === action.action);
  const defeated = action.presentationHits?.some(hit =>
    hit.targetId === action.targetId && hit.targetHealthDepleted);
  return {
    ...battle,
    units: defeated ? battle.units.map(unit => unit.id === action.targetId
      ? {...unit, hp: 0, healthDepleted: true, healthFull: false} : unit) : battle.units,
    log: seen ? battle.log : [...battle.log, action],
  };
}

export type BattleActionEntry = {executionIdentifier:string; actorSnapshot:Unit; targetSnapshot:Unit; resultRecord:Battle['log'][number]; playbackSpeedMultiplier?:number};
export const ACTION_QUEUE_CAPACITY = 64;
const AUTOMATIC_PRESENTATION_SPEED_MULTIPLIER = 2;
/** 누적 로그의 위치는 전투 내 불변 실행 식별자다. 최초 스냅샷은 기준점으로만 사용한다. */
export class BattleActionTimeline {
  private currentBattleIdentity = '';
  private observedActionCount = 0;
  private observedExecutionIdentifiers=new Set<string>();
  private previousUnitRecords = new Map<string,Unit>();
  readonly pendingActionEntries:BattleActionEntry[] = [];
  synchronizeActionResults(currentBattleState:Battle|null,currentSessionIdentity:string,currentPresentationEnabled:boolean){
    if(!currentBattleState){this.clearActionTimeline();return;}
    const currentBattleIdentity=`${currentSessionIdentity}:${currentBattleState.id}`;
    const offset=currentBattleState.logOffset ?? 0;
    const total=offset+currentBattleState.log.length;
    if(currentBattleIdentity!==this.currentBattleIdentity || total<this.observedActionCount || offset>this.observedActionCount){
      this.clearActionTimeline();this.currentBattleIdentity=currentBattleIdentity;
      this.observedActionCount=total;
      for(const currentInitialResult of currentBattleState.log)if(currentInitialResult.executionId)this.observedExecutionIdentifiers.add(currentInitialResult.executionId);
    }
    const currentUnitRecords=new Map(currentBattleState.units.map(currentUnitRecord=>[currentUnitRecord.id,currentUnitRecord]));
    // 한 번에 여러 행동이 수신돼도 바로 앞 행동의 확정 HP에서 시작한다.
    const previousTargetHealth = new Map<string,number>();
    for(let currentLogIndex=this.observedActionCount-offset;currentLogIndex<currentBattleState.log.length;currentLogIndex++){
      const currentResultRecord=currentBattleState.log[currentLogIndex];
      // 호위는 피격이나 회복이 없어 위치와 상태만 즉시 반영한다.
      if(currentResultRecord.escortEffect)continue;
      if(!['ATTACK','SKILL'].includes(currentResultRecord.action) || !currentResultRecord.targetId)continue;
      if(currentResultRecord.executionId){
        if(this.observedExecutionIdentifiers.has(currentResultRecord.executionId))continue;
        this.observedExecutionIdentifiers.add(currentResultRecord.executionId);
      }
      if(!currentPresentationEnabled)continue;
      const currentActorSnapshot=this.previousUnitRecords.get(currentResultRecord.unitId)??currentUnitRecords.get(currentResultRecord.unitId);
      const currentTargetSnapshot=this.previousUnitRecords.get(currentResultRecord.targetId)??currentUnitRecords.get(currentResultRecord.targetId);
      if(!currentActorSnapshot||!currentTargetSnapshot)throw Error('전투 액션의 행동자 또는 대상이 없습니다.');
      if(this.pendingActionEntries.length>=ACTION_QUEUE_CAPACITY)throw Error('전투 액션 연출 대기열 한도를 초과했습니다.');
      this.pendingActionEntries.push({executionIdentifier:currentResultRecord.executionId?`${currentSessionIdentity}:${currentResultRecord.executionId}`:`${currentBattleIdentity}:${offset+currentLogIndex}`,actorSnapshot:{...currentActorSnapshot},targetSnapshot:{...currentTargetSnapshot,hp:previousTargetHealth.get(currentTargetSnapshot.id) ?? currentTargetSnapshot.hp},resultRecord:currentResultRecord,playbackSpeedMultiplier:currentBattleState.units.some(currentUnitRecord=>currentUnitRecord.side===BATTLE_UNIT_SIDE.ally&&currentUnitRecord.automaticPlay===true)?AUTOMATIC_PRESENTATION_SPEED_MULTIPLIER:1});
      if (currentTargetSnapshot.side === BATTLE_UNIT_SIDE.ally && currentResultRecord.targetHp !== undefined)
        previousTargetHealth.set(currentTargetSnapshot.id,currentResultRecord.targetHp);
    }
    this.observedActionCount=total;this.previousUnitRecords=currentUnitRecords;
    if(!currentPresentationEnabled)this.pendingActionEntries.length=0;
  }
  clearActionTimeline(){this.observedExecutionIdentifiers.clear();this.currentBattleIdentity='';this.observedActionCount=0;this.previousUnitRecords.clear();this.pendingActionEntries.length=0;}
}


/** 같은 화면 프레임에 도착한 결과도 서버 순서대로 개별 행에 표시한다. */
// 합산 피해를 역산하지 않고 마지막 실제 타격에서만 서버의 잔여 HP를 표시한다.
export function resolveHitHealthChange(currentActionEntry:BattleActionEntry, actionHitMarkers:PresentationHitMarker[], currentHitIndex:number) {
  const {targetSnapshot:hitTargetUnit,resultRecord:hitActionRecord}=currentActionEntry;
  const {hp:previousHitPoints,maxHp:maximumHitPoints}=hitTargetUnit;
  const remainingHitPoints=hitActionRecord.targetHp;
  if (hitTargetUnit.side !== BATTLE_UNIT_SIDE.ally || remainingHitPoints === undefined ||
      ![previousHitPoints,remainingHitPoints,maximumHitPoints].every(Number.isFinite) ||
      remainingHitPoints < 0 || remainingHitPoints >= previousHitPoints || previousHitPoints > maximumHitPoints ||
      !actionHitMarkers[currentHitIndex]?.result.damage || actionHitMarkers[currentHitIndex].result.visualOnly ||
      actionHitMarkers.slice(currentHitIndex+1).some(currentHitMarker=>!currentHitMarker.result.visualOnly && currentHitMarker.result.damage)) return;
  return {hp:remainingHitPoints,maxHp:maximumHitPoints,previousHitPoints};
}

export type BattleResultPart = {kind:'label'|'damage'|'healing'; value:string};

export function formatPresentationHitResult(result:PresentationHitResult):BattleResultPart[] {
  const parts:BattleResultPart[] = [];
  const outcome = result.outcome;
  if (outcome === BATTLE_HIT_OUTCOME.guarded || outcome === BATTLE_HIT_OUTCOME.miss || outcome === BATTLE_HIT_OUTCOME.immune) {
    parts.push({kind:'label', value:{guarded:'battle.resultGuarded',miss:'battle.resultMiss',immune:'battle.resultImmune'}[outcome]});
    if (outcome !== BATTLE_HIT_OUTCOME.guarded) return parts;
  }
  if (result.damage !== undefined) parts.push({kind:'damage', value:String(result.damage)});
  if (result.healing !== undefined) parts.push({kind:'healing', value:'+' + result.healing});
  if (result.targetHealthDepleted && !result.visualOnly) parts.push({kind:'label', value:'battle.incapacitated'});
  return parts;
}
