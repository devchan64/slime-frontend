import {combatIdleActors} from './monster-settings-catalog';

export function battleMonsterKind(currentActorKind:string){
  const baseMonsterKind=currentActorKind.replace(/-combat$/,'');
  // 기존 전투 기록의 잿빛여우 ID도 현재 준비·공격·피격 시트를 사용한다.
  return baseMonsterKind==='ash-fox'||combatIdleActors.has(baseMonsterKind)?baseMonsterKind:currentActorKind;
}

export function combatActorKind(currentActorKind:string){
  return combatIdleActors.has(currentActorKind)?currentActorKind+'-combat':currentActorKind;
}

// 필드 액터는 유지하고 전투 동작만 출현 체급에 맞춰 선택한다.
export function combatSheetId(kind:string,sizeClass?:string){
  const id=battleMonsterKind(kind);
  if(id==='beast'&&sizeClass==='large')return 'beast-elder';
  if(id==='moss-turtle'&&sizeClass==='medium')return 'orchard-moss-turtle';
  return id;
}
