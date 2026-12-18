import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as readySheetUrl} from './player-ready-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {resolveActorBodyHeight} from './actorBodyHeight';

export const HUMAN_READY_BODY_HEIGHT=resolveActorBodyHeight(source,metadata);
export const HUMAN_READY_ASSET={key:'player-longsword-ready-v1',animation:new CellAnimation(metadata),url:readySheetUrl};
export function queueHumanReadyAsset(currentRenderScene:Phaser.Scene){
  if(!currentRenderScene.textures.exists(HUMAN_READY_ASSET.key))currentRenderScene.load.image(HUMAN_READY_ASSET.key,HUMAN_READY_ASSET.url);
}
