import type {companionPresentationSheets} from '../animation/companionBattle';
import {BOARD_IDLE_ASSETS,type IdleActorKind} from '../animation/idleActors';
import {HUMAN_READY_ASSET} from '../animation/humanReady';
import {HUMAN_SLASH_ASSET,HUMAN_PUSH_KICK_ASSET,HUMAN_HEAVY_SLASH_ASSET,HUMAN_RISING_SLASH_ASSET,HUMAN_THRUST_ASSET,HUMAN_STRONG_STRIKE_ASSET} from '../animation/humanSlash';
import {battleMonsterKind} from '../animation/monsterBattleAssets';
import {firstHitMarkerFrame,hitMarkerFrames,hurtMarkerOffset} from '../animation/cellAnimation';
import {getMonsterHurtDuration,MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS} from '../animation/monsterAttack';
import {BATTLE_PRESENTATION_DEFINITION as settings} from './actionDefinitions';
import {prepareBattlePlayback} from './actionTimeline';
import {battleAttackMotion} from './unitAppearance';

type Companion=ReturnType<typeof companionPresentationSheets>;

export function battleActionSheets(kind:IdleActorKind,companion:Companion,monster=battleMonsterKind(kind),
  result?:Parameters<typeof battleAttackMotion>[1]){
  const motion=result&&battleAttackMotion(kind,result);
  const playerAttack=motion==='strong-strike'?HUMAN_STRONG_STRIKE_ASSET:
    motion==='thrust'?HUMAN_THRUST_ASSET:
    motion==='rising-slash'?HUMAN_RISING_SLASH_ASSET:
    motion==='heavy-slash'?HUMAN_HEAVY_SLASH_ASSET:
    motion==='push-kick'?HUMAN_PUSH_KICK_ASSET:HUMAN_SLASH_ASSET;
  const standby=companion?.idle??BOARD_IDLE_ASSETS[kind];
  return {
    standby,
    idle:kind==='human'?companion?.idle??HUMAN_READY_ASSET:MONSTER_READY_ASSETS[monster]??standby,
    attack:kind==='human'?(companion?companion.attack:playerAttack):MONSTER_ATTACK_ASSETS[monster],
    hurt:kind==='human'?companion?.hurt:MONSTER_HURT_ASSETS[monster],
  };
}

// 관전은 공개된 결과만 전달한다. 시트 마커와 재생 길이는 양쪽에서 동일하게 계산한다.
export function planActionSheets(kind:IdleActorKind,companion:Companion,targetKind:IdleActorKind|undefined,
  result:Parameters<typeof prepareBattlePlayback>[0]['result'] & Parameters<typeof battleAttackMotion>[1],
  available:(key:string)=>boolean=()=>true,monster=battleMonsterKind(kind),targetCompanion?:Companion){
  const sheets=battleActionSheets(kind,companion,monster,result);
  const motion=battleAttackMotion(kind,result);
  const attack=motion!=='none' && sheets.attack && available(sheets.attack.key)?sheets.attack:undefined;
  const clip=attack && (companion?.attack?.clip??attack.animation.data.clips[0]);
  const fallback=companion?.idle.clip??sheets.standby.animation.data.clips.find(entry=>entry.action==='idle')??sheets.standby.animation.data.clips[0];
  const support=result.presentationMotion==='support'||result.healing!==undefined;
  const effectDuration=support
    ?settings.healingEffectDurationMs:settings.effectDurationMs;
  const hurt=targetCompanion?.hurt;
  const hurtDuration=hurt && available(hurt.key)
    ? hurt.clip.frames.reduce((sum,frame)=>sum+frame.durationMs,0)-hurtMarkerOffset(hurt.animation.data,hurt.clipId)
    : targetKind?getMonsterHurtDuration(targetKind):0;
  const plan=prepareBattlePlayback({
    frameDurations:(clip??fallback).frames.map(frame=>frame.durationMs),
    hasAttackClip:!!clip,humanSlash:motion==='slash'&&!!attack,
    supportWithoutAttack:support,
    contactFrameIndex:clip&&attack?firstHitMarkerFrame(attack.animation.data,clip.clipId):undefined,
    contactFrameIndices:clip&&attack?hitMarkerFrames(attack.animation.data,clip.clipId):[],
    result,layoutDuration:settings.layoutDurationMs,recoveryDuration:settings.recoveryDurationMs,effectDuration,hurtDuration,
  });
  return {...plan,attack,effectDuration,hurtDuration};
}
