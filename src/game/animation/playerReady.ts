import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as readySheetUrl} from './player-ready-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {resolveCharacterBodyHeight} from './characterBodyHeight';

export const PLAYER_READY_BODY_HEIGHT=resolveCharacterBodyHeight(source,metadata);
export const PLAYER_READY_ASSET={key:'player-longsword-ready-v1',animation:new CellAnimation(metadata),url:readySheetUrl};
export function queuePlayerReadyAsset(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(PLAYER_READY_ASSET.key))currentRenderScene.load.image(PLAYER_READY_ASSET.key,PLAYER_READY_ASSET.url);
}
