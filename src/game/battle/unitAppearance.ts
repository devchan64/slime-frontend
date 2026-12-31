import {playerActorId} from '../../client/worldSeriesContract';
import type {Unit} from '../../client/types';
import {ATTACK_SKILL_ID, BATTLE_ACTION_TYPE} from '../../client/gameContract';
import {ACTOR_APPEARANCE_ID, GUILD_NOVICE_ROLE, BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {BATTLE_PRESENTATION_MOTION} from './motionContract';



// 플레이어와 동행자의 기존 전투 기록에는 별도 외형이 없다.
export function battleMonsterAppearance(unit?:Unit){
  return unit && (unit.monsterTypeId || (unit.appearance && unit.appearance!==ACTOR_APPEARANCE_ID.human)) ? unit : undefined;
}

export function battleAttackMotion(kind:string,result:{action:string;actionId?:string;presentationMotion?:string;healing?:number}){
  const {action, actionId, presentationMotion} = result;
  const motion = BATTLE_PRESENTATION_MOTION;
  if (presentationMotion === motion.support || result.healing !== undefined) return motion.none;
  if (kind !== ACTOR_APPEARANCE_ID.human) return motion.monster;
  if (presentationMotion === motion.ranged) return motion.none;
  if (action === BATTLE_ACTION_TYPE.attack) return motion.slash;
  if (action !== BATTLE_ACTION_TYPE.skill) return motion.none;

  if (actionId === ATTACK_SKILL_ID.longswordPoint || actionId === ATTACK_SKILL_ID.longswordThrust) return motion.thrust;
  if (actionId === ATTACK_SKILL_ID.longswordParry || actionId === ATTACK_SKILL_ID.longswordReturnWind) return motion.parry;
  if (actionId === ATTACK_SKILL_ID.longswordDouble || actionId === ATTACK_SKILL_ID.longswordWindPath) return motion.slash;
  if (actionId === ATTACK_SKILL_ID.longswordDisengage) return motion.risingSlash;
  // 구형 기록에 스킬 ID와 연출 정보가 함께 있으면 기존 시트 선택 순서를 유지한다.
  if (actionId === ATTACK_SKILL_ID.longswordCut || presentationMotion === motion.slash) return motion.slash;
  if (actionId === ATTACK_SKILL_ID.longswordHarassingCut) return motion.risingSlash;
  if (actionId === ATTACK_SKILL_ID.longswordGapThrust || actionId === ATTACK_SKILL_ID.spearThrust
      || presentationMotion === motion.thrust) return motion.thrust;
  if (actionId === ATTACK_SKILL_ID.longswordStrongStrike || presentationMotion === motion.strongStrike) return motion.strongStrike;
  if (presentationMotion === motion.heavySlash || presentationMotion === motion.risingSlash) return presentationMotion;
  if (actionId === ATTACK_SKILL_ID.longswordPushKick || presentationMotion === motion.pushKick) return motion.pushKick;
  return motion.none;
}

// 외형이 없는 이전 관전 응답에서만 기존 기본 시트를 사용한다.
export function battleCompanionId(unit:Pick<Unit,'storyCompanion'|'npcRole'|'worldSourceStory'>){
  return unit.npcRole===GUILD_NOVICE_ROLE?'guild-novice':unit.storyCompanion ?? playerActorId(unit);
}

export function spectatorActorKind(unit:Pick<Unit,'monsterTypeId'|'appearance'|'side'|'storyCompanion'|'npcRole'>){
  return unit.monsterTypeId || unit.appearance || (unit.side===BATTLE_UNIT_SIDE.enemy && !battleCompanionId(unit) ? ACTOR_APPEARANCE_ID.slime : ACTOR_APPEARANCE_ID.human);
}

// 인덱스가 없는 이전 응답에서는 같은 이름의 유닛이 여럿이면 강조하지 않는다.
export function spectatorTurnIndex(view:{currentActorIndex?:number|null;currentActor:string|null;units:{name:string}[]}){
  if(view.currentActorIndex!==undefined)return view.currentActorIndex;
  const index=view.units.findIndex(unit=>unit.name===view.currentActor);
  return index>=0 && !view.units.slice(index+1).some(unit=>unit.name===view.currentActor) ? index : null;
}
