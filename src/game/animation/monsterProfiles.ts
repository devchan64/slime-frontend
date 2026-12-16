import {combatIdleActors} from './monster-settings-catalog';

export function battleMonsterKind(currentActorKind:string){
  const baseMonsterKind=currentActorKind.replace(/-combat$/,'');
  return combatIdleActors.has(baseMonsterKind)?baseMonsterKind:currentActorKind;
}

export function combatActorKind(currentActorKind:string){
  return combatIdleActors.has(currentActorKind)?currentActorKind+'-combat':currentActorKind;
}
