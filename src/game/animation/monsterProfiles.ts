import {combatIdleActors} from './monster-settings-catalog';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';
const LARGE_MONSTER_SIZE = 'large';
const MEDIUM_MONSTER_SIZE = 'medium';


export function battleMonsterKind(currentActorKind:string){
  const baseMonsterKind=currentActorKind.replace(/-combat$/,'');
  // 기존 전투 기록의 잿빛여우 ID도 현재 준비·공격·피격 시트를 사용한다.
  return baseMonsterKind===ACTOR_APPEARANCE_ID.ashFox||combatIdleActors.has(baseMonsterKind)?baseMonsterKind:currentActorKind;
}

export function combatActorKind(currentActorKind:string){
  return combatIdleActors.has(currentActorKind)?currentActorKind+'-combat':currentActorKind;
}

export function combatSheetId(kind:string,sizeClass?:string){
  return monsterSheetId(battleMonsterKind(kind),sizeClass);
}

export function monsterSheetId(id:string,sizeClass?:string){
  if(id===ACTOR_APPEARANCE_ID.beast&&sizeClass===LARGE_MONSTER_SIZE)return ACTOR_APPEARANCE_ID.beastElder;
  if(id===ACTOR_APPEARANCE_ID.mossTurtle&&sizeClass===MEDIUM_MONSTER_SIZE)return ACTOR_APPEARANCE_ID.orchardMossTurtle;
  return id;
}
