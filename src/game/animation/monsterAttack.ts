import {resolveStoryActorId} from '../story-actors';
import {companionBattleSheets} from './companionBattle';
import {battleCompanionId,battleMonsterAppearance} from '../battle/unitAppearance';
import {combatActorKind,combatSheetId} from './monsterProfiles';
import type Phaser from 'phaser';
import type {Battle} from '../../client/types';
import {hurtMarkerOffset} from './cellAnimation';
import {playActorSpriteFrame} from '@slime/engine/actor/actorSpriteEngine';
import {shouldPlayBattleHurt} from '../battle/actionTimeline';
import {queueHumanSlashAsset} from './humanSlash';
import {queueHumanReadyAsset} from './humanReady';
import {ACTOR_IDLE_ASSETS} from './idleActors';
import {MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS,MONSTER_HIDE_ASSETS,MONSTER_RELEASE_ASSETS,battleMonsterKind,type MonsterBattleAsset} from './monsterBattleAssets';
export {MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS} from './monsterBattleAssets';
export function getMonsterHurtDuration(currentMonsterKind: string) {
  const animation=MONSTER_HURT_ASSETS[battleMonsterKind(currentMonsterKind)]?.animation;
  if(!animation)return 0;
  const clip=animation.data.clips[0];
  return clip.frames.reduce((sum,frame)=>sum+frame.durationMs,0)-hurtMarkerOffset(animation.data,clip.clipId);
}
export function shouldPlayMonsterHurt(currentMonsterKind: string,currentOutcomeValue: string|undefined,currentElapsedTime: number) {
  return shouldPlayBattleHurt(currentElapsedTime,getMonsterHurtDuration(currentMonsterKind),currentOutcomeValue);
}
export function updateMonsterHurtFrame(currentActorImage: Phaser.GameObjects.Image,currentMonsterKind: string,currentElapsedTime: number) {
  return updateMonsterActionFrame(currentActorImage,MONSTER_HURT_ASSETS[battleMonsterKind(currentMonsterKind)],currentElapsedTime);
}
export function queueBattleActionAssets(currentRenderScene: Phaser.Scene, currentBattleState: Battle) {
  if(currentBattleState.units.some(unit=>!battleMonsterAppearance(unit))){queueHumanSlashAsset(currentRenderScene);queueHumanReadyAsset(currentRenderScene);}
  const queuedCompanions=new Set(currentBattleState.units.map(unit=>resolveStoryActorId(battleCompanionId(unit))));
  for(const id of queuedCompanions){
    const sheets=companionBattleSheets(id);
    if(sheets)for(const sheet of [sheets.idle,sheets.walk,sheets.ready,sheets.attack,sheets.hurt]){
      if(sheet&&!currentRenderScene.textures.exists(sheet.key))currentRenderScene.load.image(sheet.key,sheet.url);
    }
  }
  const selectedMonsterKinds=new Set(currentBattleState.units.filter(battleMonsterAppearance)
    .flatMap(unit=>{
      const kind=battleMonsterKind(unit.monsterTypeId??unit.appearance??'');
      return [kind,combatSheetId(kind,unit.sizeClass)];
    }));
  for(const currentMonsterKind of selectedMonsterKinds){
    for(const currentActionAssets of [MONSTER_READY_ASSETS,MONSTER_HURT_ASSETS,MONSTER_ATTACK_ASSETS,MONSTER_HIDE_ASSETS,MONSTER_RELEASE_ASSETS]){
      const currentActionAsset=currentActionAssets[currentMonsterKind];
      if(currentActionAsset&&!currentRenderScene.textures.exists(currentActionAsset.key))
        currentRenderScene.load.image(currentActionAsset.key,currentActionAsset.url());
    }
    const currentCombatKind=combatActorKind(currentMonsterKind);
    if(currentCombatKind!==currentMonsterKind){
      const currentCombatIdleAsset=ACTOR_IDLE_ASSETS[currentCombatKind];
      if(!currentRenderScene.textures.exists(currentCombatIdleAsset.key))
        currentRenderScene.load.image(currentCombatIdleAsset.key,currentCombatIdleAsset.url);
    }
  }
}

export function getMonsterAttackClip(currentMonsterKind: string) {
  return MONSTER_ATTACK_ASSETS[battleMonsterKind(currentMonsterKind)]?.animation.data.clips[0];
}
export function updateMonsterAttackFrame(currentActorImage: Phaser.GameObjects.Image, currentMonsterKind: string,
  currentElapsedTime: number) {
  const currentAttackAsset = MONSTER_ATTACK_ASSETS[battleMonsterKind(currentMonsterKind)];
  return updateMonsterActionFrame(currentActorImage,currentAttackAsset,currentElapsedTime);
}
export function updateMonsterActionFrame(currentActorImage: Phaser.GameObjects.Image,currentAttackAsset: MonsterBattleAsset|undefined,currentElapsedTime: number) {
  if (!currentAttackAsset || !currentActorImage.scene.textures.exists(currentAttackAsset.key)) return false;
  playActorSpriteFrame(currentActorImage, currentAttackAsset, currentElapsedTime);
  return true;
}
