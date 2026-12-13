import type Phaser from 'phaser';
import type {Battle} from '../../client/types';
import {CellAnimation} from './cellAnimation';
import {bindCellTexture} from './cellActor';
import {queuePlayerSlashAsset} from './playerSlash';
import {ACTOR_IDLE_ASSETS} from './idleActors';
import slimeAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.animation.json';
import slimeHurtMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.animation.json';
import fieldRabbitHurtMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.animation.json';
import fieldRabbitAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.animation.json';
import beastAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.animation.json';
import stoneCrabAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.animation.json';
import ridgeBoarAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.animation.json';
import lanternMothAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json';

type MonsterAttackAsset = {key: string; animation: CellAnimation; url: () => string};
export const MONSTER_ATTACK_ASSETS: Record<string, MonsterAttackAsset> = {
  'slime': {key: 'attack-slime', animation: new CellAnimation(slimeAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.png', import.meta.url).href},
  'field-rabbit': {key: 'attack-field-rabbit', animation: new CellAnimation(fieldRabbitAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.png', import.meta.url).href},
  'beast': {key: 'attack-beast', animation: new CellAnimation(beastAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png', import.meta.url).href},
  'stone-crab': {key: 'attack-stone-crab', animation: new CellAnimation(stoneCrabAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png', import.meta.url).href},
  'ridge-boar': {key: 'attack-ridge-boar', animation: new CellAnimation(ridgeBoarAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png', import.meta.url).href},
  'lantern-moth': {key: 'attack-lantern-moth', animation: new CellAnimation(lanternMothAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png', import.meta.url).href},
};
export const SLIME_HURT_ASSET: MonsterAttackAsset = {key:'hurt-slime',animation:new CellAnimation(slimeHurtMetadata),url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href};
export const MONSTER_HURT_ASSETS: Record<string, MonsterAttackAsset> = {
  slime: SLIME_HURT_ASSET,
  'field-rabbit': {key:'hurt-field-rabbit',animation:new CellAnimation(fieldRabbitHurtMetadata),url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href},
};
export function getMonsterHurtDuration(currentMonsterKind: string) {
  return MONSTER_HURT_ASSETS[currentMonsterKind]?.animation.data.clips[0].frames.reduce((currentTotalDuration,currentFrameRecord)=>currentTotalDuration+currentFrameRecord.durationMs,0) ?? 0;
}
export function shouldPlayMonsterHurt(currentMonsterKind: string,currentOutcomeValue: string|undefined,currentElapsedTime: number) {
  return currentElapsedTime>=0 && currentElapsedTime<getMonsterHurtDuration(currentMonsterKind) && !['miss','immune','healing'].includes(currentOutcomeValue??'');
}
export function updateMonsterHurtFrame(currentActorImage: Phaser.GameObjects.Image,currentMonsterKind: string,currentElapsedTime: number) {
  return updateMonsterActionFrame(currentActorImage,MONSTER_HURT_ASSETS[currentMonsterKind],currentElapsedTime);
}
export const SLIME_HURT_DURATION = SLIME_HURT_ASSET.animation.data.clips[0].frames.reduce((currentTotalDuration,currentFrameRecord)=>currentTotalDuration+currentFrameRecord.durationMs,0);
export function shouldPlaySlimeHurt(currentOutcomeValue:string|undefined,currentElapsedTime:number) {
  return currentElapsedTime>=0&&currentElapsedTime<SLIME_HURT_DURATION&&!['miss','immune','healing'].includes(currentOutcomeValue??'');
}

export function queueMonsterAttackAssets(currentRenderScene: Phaser.Scene, currentBattleState: Battle) {
  if(currentBattleState.units.some(unit=>unit.side==='ally'))queuePlayerSlashAsset(currentRenderScene);
  for (const currentEnemyUnit of currentBattleState.units) {
    if (currentEnemyUnit.side !== 'enemy') continue;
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
  return MONSTER_ATTACK_ASSETS[currentMonsterKind === 'ash-fox-combat' ? 'ash-fox' : currentMonsterKind]?.animation.data.clips[0];
}
export function updateMonsterAttackFrame(currentActorImage: Phaser.GameObjects.Image, currentMonsterKind: string,
  currentElapsedTime: number) {
  const currentAttackAsset = MONSTER_ATTACK_ASSETS[currentMonsterKind === 'ash-fox-combat' ? 'ash-fox' : currentMonsterKind];
  return updateMonsterActionFrame(currentActorImage,currentAttackAsset,currentElapsedTime);
}
export function updateSlimeHurtFrame(currentActorImage: Phaser.GameObjects.Image,currentElapsedTime: number) {
  return updateMonsterActionFrame(currentActorImage,SLIME_HURT_ASSET,currentElapsedTime);
}
function updateMonsterActionFrame(currentActorImage: Phaser.GameObjects.Image,currentAttackAsset: MonsterAttackAsset|undefined,currentElapsedTime: number) {
  if (!currentAttackAsset || !currentActorImage.scene.textures.exists(currentAttackAsset.key)) return false;
  const currentAnimationData = currentAttackAsset.animation;
  const currentClipRecord = currentAnimationData.data.clips[0];
  const currentSampleFrame = currentAnimationData.sample(currentClipRecord.clipId, currentElapsedTime).frame;
  const currentFrameName = `cell:${currentAnimationData.data.animationId}@${currentAnimationData.data.version}:${currentSampleFrame.frameId}`;
  if (currentActorImage.frame.name !== currentFrameName) {
    bindCellTexture(currentActorImage.scene, currentAttackAsset.key, currentAnimationData);
    currentActorImage.setTexture(currentAttackAsset.key, currentFrameName);
  }
  currentActorImage.setOrigin(currentSampleFrame.anchor.x / currentSampleFrame.rect.width, currentSampleFrame.anchor.y / currentSampleFrame.rect.height);
  return true;
}
