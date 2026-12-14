import type Phaser from 'phaser';
import type {Battle} from '../../client/types';
import {CellAnimation,hurtMarkerOffset} from './cellAnimation';
import {renderBattleSpriteFrame} from './battleSpriteFrame';
import {shouldPlayBattleHurt} from '../battle/actionTimeline';
import {queuePlayerSlashAsset} from './playerSlash';
import {queuePlayerReadyAsset} from './playerReady';
import {ACTOR_IDLE_ASSETS} from './idleActors';
import {MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS,battleMonsterKind,type MonsterBattleAsset} from './monsterBattleAssets';
export {MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS} from './monsterBattleAssets';
export const SLIME_HURT_ASSET=MONSTER_HURT_ASSETS.slime;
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
export const SLIME_HURT_DURATION = SLIME_HURT_ASSET.animation.data.clips[0].frames.reduce((currentTotalDuration,currentFrameRecord)=>currentTotalDuration+currentFrameRecord.durationMs,0);
export function shouldPlaySlimeHurt(currentOutcomeValue:string|undefined,currentElapsedTime:number) {
  return shouldPlayBattleHurt(currentElapsedTime,SLIME_HURT_DURATION,currentOutcomeValue);
}

export function queueMonsterAttackAssets(currentRenderScene: Phaser.Scene, currentBattleState: Battle) {
  if(currentBattleState.units.some(unit=>unit.side==='ally')){queuePlayerSlashAsset(currentRenderScene);queuePlayerReadyAsset(currentRenderScene);}
  for (const currentEnemyUnit of currentBattleState.units) {
    if (currentEnemyUnit.side !== 'enemy') continue;
    const currentReadyAsset = MONSTER_READY_ASSETS[battleMonsterKind(currentEnemyUnit.monsterTypeId ?? currentEnemyUnit.appearance ?? '')];
    if (currentReadyAsset && !currentRenderScene.textures.exists(currentReadyAsset.key)) currentRenderScene.load.image(currentReadyAsset.key,currentReadyAsset.url());
    const currentHurtAsset = MONSTER_HURT_ASSETS[currentEnemyUnit.monsterTypeId ?? currentEnemyUnit.appearance ?? ''];
    if (currentHurtAsset && !currentRenderScene.textures.exists(currentHurtAsset.key)) currentRenderScene.load.image(currentHurtAsset.key,currentHurtAsset.url());
    if ((currentEnemyUnit.monsterTypeId ?? currentEnemyUnit.appearance) === 'ash-fox') {
      const currentCombatIdleAsset = ACTOR_IDLE_ASSETS['ash-fox-combat'];
      if (!currentRenderScene.textures.exists(currentCombatIdleAsset.key)) currentRenderScene.load.image(currentCombatIdleAsset.key, currentCombatIdleAsset.url);
    }
    const currentAttackAsset = MONSTER_ATTACK_ASSETS[currentEnemyUnit.monsterTypeId ?? currentEnemyUnit.appearance ?? ''];
    if (currentAttackAsset && !currentRenderScene.textures.exists(currentAttackAsset.key))
      currentRenderScene.load.image(currentAttackAsset.key, currentAttackAsset.url());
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
export function updateSlimeHurtFrame(currentActorImage: Phaser.GameObjects.Image,currentElapsedTime: number) {
  return updateMonsterActionFrame(currentActorImage,SLIME_HURT_ASSET,currentElapsedTime);
}
export function updateMonsterActionFrame(currentActorImage: Phaser.GameObjects.Image,currentAttackAsset: MonsterBattleAsset|undefined,currentElapsedTime: number) {
  if (!currentAttackAsset || !currentActorImage.scene.textures.exists(currentAttackAsset.key)) return false;
  const currentAnimationData = currentAttackAsset.animation;
  const currentClipRecord = currentAnimationData.data.clips[0];
  const currentSampleFrame = currentAnimationData.sample(currentClipRecord.clipId, currentElapsedTime).frame;
  renderBattleSpriteFrame(currentActorImage,currentAttackAsset.key,currentAnimationData,currentSampleFrame);
  return true;
}
