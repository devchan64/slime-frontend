import type {companionPresentationSheets} from '../animation/companionBattle';
import {BOARD_IDLE_ASSETS,type IdleActorKind} from '../animation/idleActors';
import {HUMAN_READY_ASSET} from '../animation/humanReady';
import {HUMAN_HURT_ASSET,HUMAN_SLASH_ASSET,HUMAN_PUSH_KICK_ASSET,HUMAN_HEAVY_SLASH_ASSET,HUMAN_RISING_SLASH_ASSET,HUMAN_THRUST_ASSET,HUMAN_STRONG_STRIKE_ASSET,HUMAN_PARRY_ASSET} from '../animation/humanSlash';
import {battleMonsterKind} from '../animation/monsterBattleAssets';
import {firstHitMarkerFrame,hitMarkerFrames,hurtMarkerOffset} from '../animation/cellAnimation';
import {getMonsterHurtDuration,MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS} from '../animation/monsterAttack';
import {BATTLE_PRESENTATION_DEFINITION as settings} from './actionDefinitions';
import {prepareBattlePlayback,shouldPlayBattleHurt} from './actionTimeline';
import {battleAttackMotion} from './unitAppearance';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION} from '../animation/clipContract';
import {BATTLE_PRESENTATION_MOTION} from './motionContract';
const playerAttackSheets = new Map<string, typeof HUMAN_SLASH_ASSET>([
  [BATTLE_PRESENTATION_MOTION.strongStrike, HUMAN_STRONG_STRIKE_ASSET],
  [BATTLE_PRESENTATION_MOTION.parry, HUMAN_PARRY_ASSET],
  [BATTLE_PRESENTATION_MOTION.thrust, HUMAN_THRUST_ASSET],
  [BATTLE_PRESENTATION_MOTION.risingSlash, HUMAN_RISING_SLASH_ASSET],
  [BATTLE_PRESENTATION_MOTION.heavySlash, HUMAN_HEAVY_SLASH_ASSET],
  [BATTLE_PRESENTATION_MOTION.pushKick, HUMAN_PUSH_KICK_ASSET],
]);


const HUMAN_ACTOR_KIND = ACTOR_APPEARANCE_ID.human;

type Companion=ReturnType<typeof companionPresentationSheets>;

// 피격 원화가 없는 동료는 자기 대기 자세를 유지한다.
function humanHurtSheet(companion:Companion){
  return companion ? companion.hurt : HUMAN_HURT_ASSET;
}

export function battleActionSheets(kind:IdleActorKind,companion:Companion,monster=battleMonsterKind(kind),
  result?:Parameters<typeof battleAttackMotion>[1]){
  const motion=result&&battleAttackMotion(kind,result);
  const playerAttack = (motion && playerAttackSheets.get(motion)) ?? HUMAN_SLASH_ASSET;
  const standby=companion?.idle??BOARD_IDLE_ASSETS[kind];
  return {
    standby,
    idle:kind===HUMAN_ACTOR_KIND?companion?.idle??HUMAN_READY_ASSET:MONSTER_READY_ASSETS[monster]??standby,
    attack:kind===HUMAN_ACTOR_KIND?(companion?companion.attack:playerAttack):MONSTER_ATTACK_ASSETS[monster],
    hurt:kind===HUMAN_ACTOR_KIND?humanHurtSheet(companion):MONSTER_HURT_ASSETS[monster],
  };
}

// 관전은 공개된 결과만 전달한다. 시트 마커와 재생 길이는 양쪽에서 동일하게 계산한다.
export function planActionSheets(kind:IdleActorKind,companion:Companion,targetKind:IdleActorKind|undefined,
  result:Parameters<typeof prepareBattlePlayback>[0]['result'] & Parameters<typeof battleAttackMotion>[1],
  available:(key:string)=>boolean=()=>true,monster=battleMonsterKind(kind),targetCompanion?:Companion){
  const sheets=battleActionSheets(kind,companion,monster,result);
  const motion=battleAttackMotion(kind,result);
  const attack=motion!==BATTLE_PRESENTATION_MOTION.none && sheets.attack && available(sheets.attack.key)?sheets.attack:undefined;
  const clip=attack && (companion?.attack?.clip??attack.animation.data.clips[0]);
  const fallback=companion?.idle.clip??sheets.standby.animation.data.clips.find(entry=>entry.action===ACTOR_CLIP_ACTION.idle)??sheets.standby.animation.data.clips[0];
  const support=result.presentationMotion===BATTLE_PRESENTATION_MOTION.support||result.healing!==undefined;
  const effectDuration=support
    ?settings.healingEffectDurationMs:settings.effectDurationMs;
  const targetHurtSheet=targetKind===HUMAN_ACTOR_KIND?humanHurtSheet(targetCompanion):undefined;
  const targetHurtDuration=targetHurtSheet && available(targetHurtSheet.key)
    ? targetHurtSheet.clip.frames.reduce((totalDurationMs,currentHurtFrame)=>totalDurationMs+currentHurtFrame.durationMs,0)
      -hurtMarkerOffset(targetHurtSheet.animation.data,targetHurtSheet.clipId)
    : targetKind && targetKind!==HUMAN_ACTOR_KIND?getMonsterHurtDuration(targetKind):0;
  // 확정 결과가 없는 구형 공격은 기존 피격을 유지하고, 모든 타격이 빗나가면 피격 시트를 기다리지 않는다.
  const hasHurtReaction=!support && (result.presentationHits?.some(currentHitResult=>
    shouldPlayBattleHurt(0,targetHurtDuration,currentHitResult.outcome)) ?? true);
  const hurtDuration=hasHurtReaction?targetHurtDuration:0;
  const plan=prepareBattlePlayback({
    frameDurations:(clip??fallback).frames.map(frame=>frame.durationMs),
    hasAttackClip:!!clip,humanSlash:motion===BATTLE_PRESENTATION_MOTION.slash&&!!attack,
    supportWithoutAttack:support,
    contactFrameIndex:clip&&attack?firstHitMarkerFrame(attack.animation.data,clip.clipId):undefined,
    contactFrameIndices:clip&&attack?hitMarkerFrames(attack.animation.data,clip.clipId):[],
    result,layoutDuration:settings.layoutDurationMs,recoveryDuration:settings.recoveryDurationMs,effectDuration,hurtDuration,
  });
  return {...plan,attack,effectDuration,hurtDuration};
}
