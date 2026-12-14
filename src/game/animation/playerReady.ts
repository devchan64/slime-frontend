import type Phaser from 'phaser';
import {parseDocument} from 'yaml';
import {CellAnimation} from './cellAnimation';
import {resolveCharacterBodyHeight} from './characterBodyHeight';
import metadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/ready-v1.animation.json';
import source from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/source.yaml?raw';

const readySourceDocument=parseDocument(source,{uniqueKeys:true});
if(readySourceDocument.errors.length)throw Error('전투 준비 에셋 출처 YAML이 올바르지 않습니다.');
export const PLAYER_READY_BODY_HEIGHT=resolveCharacterBodyHeight(readySourceDocument.toJS(),metadata);
export const PLAYER_READY_ASSET={key:'player-longsword-ready-v1',animation:new CellAnimation(metadata),url:new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/ready-v1.png',import.meta.url).href};
export function queuePlayerReadyAsset(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(PLAYER_READY_ASSET.key))currentRenderScene.load.image(PLAYER_READY_ASSET.key,PLAYER_READY_ASSET.url);
}
