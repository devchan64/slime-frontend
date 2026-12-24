import type {Unit} from '../../client/types';

// 플레이어와 동행자의 기존 전투 기록에는 별도 외형이 없다.
export function battleMonsterAppearance(unit?:Unit){
  return unit && (unit.monsterTypeId || (unit.appearance && unit.appearance!=='human')) ? unit : undefined;
}

export function battleAttackMotion(kind:string,result:{action:string;actionId?:string;presentationMotion?:string;healing?:number}){
  if(result.presentationMotion==='support'||result.healing!==undefined)return 'none';
  if(kind!=='human')return 'monster';
  if(result.action==='SKILL' && result.presentationMotion!=='ranged' &&
    (result.actionId==='longsword_cut'||result.presentationMotion==='slash'))return 'slash';
  if(result.action==='SKILL' && result.actionId==='longsword_harassing_cut' && result.presentationMotion!=='ranged')return 'rising-slash';
  if(result.action==='SKILL' && (result.actionId==='longsword_gap_thrust'||result.actionId==='spear_thrust'||result.presentationMotion==='thrust') && result.presentationMotion!=='ranged')return 'thrust';
  if(result.action==='SKILL' && (result.actionId==='longsword_strong_strike'||result.presentationMotion==='strong-strike') && result.presentationMotion!=='ranged')return 'strong-strike';
  if(result.action==='SKILL' && (result.presentationMotion==='heavy-slash'||result.presentationMotion==='rising-slash'))return result.presentationMotion;
  if(result.action==='SKILL' && result.presentationMotion!=='ranged' &&
    (result.actionId==='longsword_push_kick'||result.presentationMotion==='push-kick'))return 'push-kick';
  return result.action==='ATTACK'&&result.presentationMotion!=='ranged'?'slash':'none';
}

// 외형이 없는 이전 관전 응답에서만 기존 기본 시트를 사용한다.
export function battleCompanionId(unit:Pick<Unit,'storyCompanion'|'npcRole'>){
  return unit.npcRole==='guildNovice'?'guild-novice':unit.storyCompanion;
}

export function spectatorActorKind(unit:Pick<Unit,'monsterTypeId'|'appearance'|'side'|'storyCompanion'|'npcRole'>){
  return unit.monsterTypeId || unit.appearance || (unit.side==='enemy' && !battleCompanionId(unit)?'slime':'human');
}

// 인덱스가 없는 이전 응답에서는 같은 이름의 유닛이 여럿이면 강조하지 않는다.
export function spectatorTurnIndex(view:{currentActorIndex?:number|null;currentActor:string|null;units:{name:string}[]}){
  if(view.currentActorIndex!==undefined)return view.currentActorIndex;
  const index=view.units.findIndex(unit=>unit.name===view.currentActor);
  return index>=0 && !view.units.slice(index+1).some(unit=>unit.name===view.currentActor) ? index : null;
}
