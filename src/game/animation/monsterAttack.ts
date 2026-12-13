import type Phaser from 'phaser';
import type {Battle} from '../../client/types';
import {CellAnimation} from './cellAnimation';
import {bindCellTexture} from './cellActor';
import {queuePlayerSlashAsset} from './playerSlash';
import {ACTOR_IDLE_ASSETS} from './idleActors';
import slimeAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v1/sheet.animation.json';
import beastAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.animation.json';
import giantAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v2/sheet.animation.json';
import fieldRabbitAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/attack-v1/field-rabbit/attack-v1.animation.json';
import stoneCrabAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.animation.json';
import ridgeBoarAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.animation.json';
import lanternMothAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json';
import reedCrawlerAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v1/sheet.animation.json';
import ashFoxAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v1/sheet.animation.json';
import crystalLizardAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v1/sheet.animation.json';
import mossTurtleAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v1/sheet.animation.json';
import mistFrogAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v1/sheet.animation.json';
import sandScorpionAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v1/sheet.animation.json';
import emberHedgehogAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v1/sheet.animation.json';
import crystalBatAttackMetadata from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v1/sheet.animation.json';

type MonsterAttackAsset = {key: string; animation: CellAnimation; url: () => string};
export const MONSTER_ATTACK_ASSETS: Record<string, MonsterAttackAsset> = {
  'slime': {key: 'attack-slime', animation: new CellAnimation(slimeAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v1/sheet.png', import.meta.url).href},
  'beast': {key: 'attack-beast', animation: new CellAnimation(beastAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png', import.meta.url).href},
  'giant': {key: 'attack-giant', animation: new CellAnimation(giantAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v2/sheet.png', import.meta.url).href},
  'field-rabbit': {key: 'attack-field-rabbit', animation: new CellAnimation(fieldRabbitAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/attack-v1/field-rabbit/attack-v1.png', import.meta.url).href},
  'stone-crab': {key: 'attack-stone-crab', animation: new CellAnimation(stoneCrabAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png', import.meta.url).href},
  'ridge-boar': {key: 'attack-ridge-boar', animation: new CellAnimation(ridgeBoarAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png', import.meta.url).href},
  'lantern-moth': {key: 'attack-lantern-moth', animation: new CellAnimation(lanternMothAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png', import.meta.url).href},
  'reed-crawler': {key: 'attack-reed-crawler', animation: new CellAnimation(reedCrawlerAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v1/sheet.png', import.meta.url).href},
  'ash-fox': {key: 'attack-ash-fox', animation: new CellAnimation(ashFoxAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v1/sheet.png', import.meta.url).href},
  'crystal-lizard': {key: 'attack-crystal-lizard', animation: new CellAnimation(crystalLizardAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v1/sheet.png', import.meta.url).href},
  'moss-turtle': {key: 'attack-moss-turtle', animation: new CellAnimation(mossTurtleAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v1/sheet.png', import.meta.url).href},
  'mist-frog': {key: 'attack-mist-frog', animation: new CellAnimation(mistFrogAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v1/sheet.png', import.meta.url).href},
  'sand-scorpion': {key: 'attack-sand-scorpion', animation: new CellAnimation(sandScorpionAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v1/sheet.png', import.meta.url).href},
  'ember-hedgehog': {key: 'attack-ember-hedgehog', animation: new CellAnimation(emberHedgehogAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v1/sheet.png', import.meta.url).href},
  'crystal-bat': {key: 'attack-crystal-bat', animation: new CellAnimation(crystalBatAttackMetadata), url: () => new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v1/sheet.png', import.meta.url).href},
};

export function queueMonsterAttackAssets(currentRenderScene: Phaser.Scene, currentBattleState: Battle) {
  if(currentBattleState.units.some(unit=>unit.side==='ally'))queuePlayerSlashAsset(currentRenderScene);
  for (const currentEnemyUnit of currentBattleState.units) {
    if (currentEnemyUnit.side !== 'enemy') continue;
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
