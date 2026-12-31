import {battleMonsterAppearance} from '../battle/unitAppearance';
import {BOARD_ANIMATION_FRAME_RATE} from '../animation/boardAnimation';
import {sampleWalkingContact, resumeWalkingPhase, walkingStops, walkingProgress} from '@slime/engine/actor/movementTransition';
import {isHealthDepleted} from '../../client/health-state.mjs';
import {sampleGroundSegment, BATTLE_TILE_MOVEMENT_DURATION_MS} from './movementTransition';
import { screenFacing, type WorldFacing } from '../animation/facing';
import type {Battle, Position} from '../../client/types';
import {BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {BATTLE_ACTION_TYPE} from '../../client/gameContract';

const RAON_COMPANION = 'raon';
const RAON_PULSE_EFFECTS = new Set<NonNullable<Battle['log'][number]['escortEffect']>>(['protect','rally_guard']);
const RAON_PULSE_DURATION_MS = 540;

type Point = {x:number;y:number;depth:number};
const BATTLE_WALK_FRAMES_PER_TILE = BATTLE_TILE_MOVEMENT_DURATION_MS * BOARD_ANIMATION_FRAME_RATE / 1000;
type Track = {startsAtTurn:boolean;stops:boolean[];points:Point[];started:number;animationStartedAt:number;segmentWorldFacings:(WorldFacing|undefined)[]};
function movementEnd(track:Track):number {
  return track.started + (track.points.length - 1) * BATTLE_TILE_MOVEMENT_DURATION_MS;
}

/** 새로 수신한 확정 이동 로그만 재생하며 초기 접속의 과거 기록은 재생하지 않는다. */
export class BattleMotion {
  private space='';
  private logCount=0;
  // 로그가 앞에서 잘려도 같은 이동을 가리키도록 서버의 절대 순번을 사용한다.
  private arrivals = new Map<number, number>();
  onMovingRows?: (battleId:string, rows:readonly number[]) => void;
  private battleId = '';

  updateMovingRows(now:number) {
    if (!this.arrivals.size) return;
    let changed = false;
    for (const [row, arrival] of this.arrivals) {
      if (now < arrival) continue;
      this.arrivals.delete(row);
      changed = true;
    }
    if (changed) this.onMovingRows?.(this.battleId, [...this.arrivals.keys()]);
  }
  private positions=new Map<string,Position>();
  private livingUnitIds = new Set<string>();
  private battleExitEffects = new Map<string,{position:Position;started?:number}>();
  private escortPulses = new Map<string, {started?:number}>();
  private seenEscortExecutions = new Set<string>();
  private tracks=new Map<string,Track[]>();

  // 교대로 이동하는 유닛은 앞 경로가 끝날 때까지 그 경로의 위치를 표시한다.
  private displayedTrack(id:string, now:number) {
    const queue=this.tracks.get(id);
    return queue?.find(track=>now < movementEnd(track)) ?? queue?.at(-1);
  }

  private lastMovementEnd(now:number) {
    let end=now;
    for (const queue of this.tracks.values()) {
      const last=queue.at(-1);
      if (last) end=Math.max(end,movementEnd(last));
    }
    return end;
  }

  clear(){
    this.space='';
    this.logCount=0;
    if (this.arrivals.size) this.onMovingRows?.(this.battleId, []);
    this.arrivals.clear();
    this.positions.clear();
    this.tracks.clear();
    this.livingUnitIds.clear();
    this.battleExitEffects.clear();
    this.escortPulses.clear();
    this.seenEscortExecutions.clear();
  }
  sync(space:string,battle:Battle|null,project:(p:Position, battleUnitIdentifier?: string)=>Point,now:number){
    if(!battle){this.clear();return;}
    const offset=battle.logOffset ?? 0;
    const total=offset+battle.log.length;
    // 수신 공백으로 경로가 끊겼다면 현재 위치를 새 기준점으로 삼는다.
    if(space!==this.space || total<this.logCount || offset>this.logCount){
      this.clear();this.space=space;this.logCount=total;
      for (const event of battle.log) {
        if (event.escortEffect && event.executionId) this.seenEscortExecutions.add(event.executionId);
      }
    }
    this.battleId = battle.id;
    const previousRows = this.arrivals.size;
    for(let row=this.logCount; row<total; row++){
      const event = battle.log[row-offset];
      if (event.escortEffect) this.queueEscortPulse(battle, event);
      if(event.action!==BATTLE_ACTION_TYPE.move || !event.path?.length)continue;
      if (event.pathFacings !== undefined) {
        if (event.pathFacings.length !== event.path.length) throw new Error('이동 경로와 구간별 방향 개수가 다릅니다.');
        for (const segmentWorldFacing of event.pathFacings) screenFacing(segmentWorldFacing, 0);
      }
      const old=this.positions.get(event.unitId);
      if(!old)continue;
      const queue=this.tracks.get(event.unitId) ?? [];
      const previousMotionTrack=queue.at(-1);
      const availableAt=this.lastMovementEnd(now);
      // 다른 유닛의 이동이 사이에 끼면 새 경로를 뒤에 예약한다.
      const currentMotionTrack=previousMotionTrack && availableAt > now &&
        movementEnd(previousMotionTrack) === availableAt ? previousMotionTrack : undefined;
      const completedSegmentCount=currentMotionTrack ? Math.floor(Math.max(0,now-currentMotionTrack.started)/BATTLE_TILE_MOVEMENT_DURATION_MS) : 0;
      // 새 로그가 도착해도 진행 중인 칸의 시작 시각과 보간 곡선을 유지한다.
      const currentMovementStart=currentMotionTrack ? currentMotionTrack.started+completedSegmentCount*BATTLE_TILE_MOVEMENT_DURATION_MS : availableAt;
      const points=currentMotionTrack ? currentMotionTrack.points.slice(completedSegmentCount) : [project(old,event.unitId)];
      const segmentWorldFacings=currentMotionTrack ? currentMotionTrack.segmentWorldFacings.slice(completedSegmentCount) : [];
      segmentWorldFacings.push(...event.path.map((_, pathSegmentIndex) => event.pathFacings?.[pathSegmentIndex]));
      points.push(...event.path.map(battlePathPosition => project(battlePathPosition, event.unitId)));
      const movementStopFlags = walkingStops(points, currentMotionTrack?.stops.slice(completedSegmentCount) ?? [],
        Math.max(0, now - currentMovementStart) / BATTLE_TILE_MOVEMENT_DURATION_MS, BATTLE_WALK_FRAMES_PER_TILE);
      // 완료 구간을 잘라낸 뒤에도 회전 직후의 첫 자세를 유지한다.
      const startsAtTurn = currentMotionTrack !== undefined &&
        (completedSegmentCount > 0 ? currentMotionTrack.stops[completedSegmentCount] : currentMotionTrack.startsAtTurn);
      const animationStartedAt = currentMotionTrack?.animationStartedAt ?? (previousMotionTrack
        ? resumeWalkingPhase(currentMovementStart, previousMotionTrack.started, previousMotionTrack.animationStartedAt,
          previousMotionTrack.points.length - 1, BATTLE_TILE_MOVEMENT_DURATION_MS)
        : currentMovementStart);
      if (currentMotionTrack) queue.pop();
      const pending=queue.filter(track=>movementEnd(track)>now);
      pending.push({points, startsAtTurn, stops:movementStopFlags, started:currentMovementStart, animationStartedAt, segmentWorldFacings});
      this.tracks.set(event.unitId,pending);
      this.arrivals.set(row, movementEnd(pending[pending.length-1]));
      this.positions.set(event.unitId,event.path[event.path.length-1]);
    }
    this.logCount=total;
    if (previousRows !== this.arrivals.size) this.onMovingRows?.(battle.id, [...this.arrivals.keys()]);
    for (const id of this.escortPulses.keys()) {
      if (!battle.units.some(unit => unit.id === id && unit.side === BATTLE_UNIT_SIDE.ally && !isHealthDepleted(unit))) {
        this.escortPulses.delete(id);
      }
    }
    // 초회 접속과 중복 수신은 제외하고 생존 → 전투불능 전환만 기록한다.
    for (const currentBattleUnit of battle.units) {
      this.positions.set(currentBattleUnit.id, {...currentBattleUnit.position});
      if (currentBattleUnit.side !== BATTLE_UNIT_SIDE.ally && !battleMonsterAppearance(currentBattleUnit)) continue;
      if (!isHealthDepleted(currentBattleUnit)) {
        this.livingUnitIds.add(currentBattleUnit.id);
        this.battleExitEffects.delete(currentBattleUnit.id);
      } else if (this.livingUnitIds.delete(currentBattleUnit.id)) {
        this.battleExitEffects.set(currentBattleUnit.id, {position:{...currentBattleUnit.position}});
      }
    }
    for (const currentBattleUnit of battle.units) {
      if (isHealthDepleted(currentBattleUnit)) continue;
      for (const [fallenUnitId, battleExitEffect] of this.battleExitEffects) {
        if (currentBattleUnit.position.column === battleExitEffect.position.column &&
            currentBattleUnit.position.row === battleExitEffect.position.row) this.battleExitEffects.delete(fallenUnitId);
      }
    }
    for(const id of this.tracks.keys())if(!battle.units.some(u=>u.id===id && !isHealthDepleted(u)))this.tracks.delete(id);
  }
  private queueEscortPulse(battle:Battle, event:Battle['log'][number]) {
    if (event.action !== BATTLE_ACTION_TYPE.skill || !event.targetId ||
        !event.escortEffect || !RAON_PULSE_EFFECTS.has(event.escortEffect)) return;
    const actor = battle.units.find(unit => unit.id === event.unitId);
    if (actor?.storyCompanion !== RAON_COMPANION || actor.side !== BATTLE_UNIT_SIDE.ally) return;
    if (event.executionId) {
      if (this.seenEscortExecutions.has(event.executionId)) return;
      this.seenEscortExecutions.add(event.executionId);
    }
    this.escortPulses.set(event.targetId, {});
  }

  // 전투판이 보이고 대상이 멈춘 뒤에만 시작한다. 이탈한 아군의 자리에 효과를 남기지 않는다.
  sampleEscortPulses(now:number) {
    const visible:{position:Position;progress:number}[] = [];
    for (const [id,pulse] of this.escortPulses) {
      const position = this.positions.get(id);
      if (!position || !this.livingUnitIds.has(id)) {
        this.escortPulses.delete(id);
        continue;
      }
      if (this.isSettling(id,now)) continue;
      pulse.started ??= now;
      const progress = (now - pulse.started) / RAON_PULSE_DURATION_MS;
      if (progress >= 1) this.escortPulses.delete(id);
      else visible.push({position,progress});
    }
    return visible;
  }

  // 별도 피격 화면이 끝나고 전장이 보이는 첫 프레임부터 재생한다.
  sampleBattleExits(currentRenderTime:number) {
    const visibleBattleExits:{position:Position;progress:number}[]=[];
    for (const [fallenUnitId, battleExitEffect] of this.battleExitEffects) {
      battleExitEffect.started ??= currentRenderTime;
      const exitEffectProgress = (currentRenderTime - battleExitEffect.started) / 900;
      if (exitEffectProgress >= 1) this.battleExitEffects.delete(fallenUnitId);
      else visibleBattleExits.push({position:battleExitEffect.position,progress:exitEffectProgress});
    }
    return visibleBattleExits;
  }
  currentWorldFacing(battleUnitIdentifier:string,currentRenderTime:number):WorldFacing|undefined {
    const currentMotionTrack=this.displayedTrack(battleUnitIdentifier,currentRenderTime);
    if(!currentMotionTrack || currentRenderTime < currentMotionTrack.started)return undefined;
    const currentSegmentIndex=Math.floor(Math.max(0,currentRenderTime-currentMotionTrack.started)/BATTLE_TILE_MOVEMENT_DURATION_MS);
    return currentMotionTrack.segmentWorldFacings[currentSegmentIndex];
  }
  walkingContact(actorStableIdentifier: string, currentRenderTime: number) {
    const currentMotionTrack = this.displayedTrack(actorStableIdentifier,currentRenderTime);
    if (!currentMotionTrack || currentRenderTime < currentMotionTrack.started) return;
    return sampleWalkingContact(currentMotionTrack.points, currentMotionTrack.stops,
      (currentRenderTime - currentMotionTrack.started) / BATTLE_TILE_MOVEMENT_DURATION_MS,
      BATTLE_WALK_FRAMES_PER_TILE, currentMotionTrack.startsAtTurn);
  }
  movementElapsedMilliseconds(actorStableIdentifier:string,currentRenderTime:number):number|undefined {
    if(!this.isMovementActive(actorStableIdentifier,currentRenderTime))return undefined;
    return Math.max(0,currentRenderTime-this.displayedTrack(actorStableIdentifier,currentRenderTime)!.animationStartedAt);
  }
  isSettling(id:string, now:number):boolean {
    const track = this.tracks.get(id)?.at(-1);
    // 마지막 이동 칸과 카메라가 정착한 뒤 공격 화면으로 전환한다.
    return !!track && now < movementEnd(track) + 90;
  }
  isMovementActive(actorStableIdentifier:string,currentRenderTime:number):boolean {
    const currentMotionTrack=this.displayedTrack(actorStableIdentifier,currentRenderTime);
    if(!currentMotionTrack)return false;
    return currentRenderTime >= currentMotionTrack.started && currentRenderTime < movementEnd(currentMotionTrack);
  }
  offset(id:string,now:number):Point{
    const track=this.displayedTrack(id,now);
    // 판의 기준 좌표는 이미 마지막 이동 목적지다. 대기 중에도 그 지점을 기준으로 보정한다.
    const destination=this.tracks.get(id)?.at(-1)?.points.at(-1);
    if (!track || !destination) return {x:0,y:0,depth:0};
    const position=this.sample(track,now);
    return {x:position.x-destination.x,y:position.y-destination.y,depth:position.depth-destination.depth};
  }
  private sample(track:Track,now:number):Point{
    const progress=Math.max(0,now-track.started)/BATTLE_TILE_MOVEMENT_DURATION_MS;
    const index=Math.min(Math.floor(progress),track.points.length-1);
    const a=track.points[index],b=track.points[Math.min(index+1,track.points.length-1)],t=walkingProgress(progress-index, track.stops, index, BATTLE_WALK_FRAMES_PER_TILE);
    return sampleGroundSegment(a,b,t);
  }
}
