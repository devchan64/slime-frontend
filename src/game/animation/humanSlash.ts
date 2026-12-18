import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as attackSheetUrl} from './player-attack-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {playActorSpriteFrame} from './actorSpriteEngine';
import {resolveActorBodyHeight} from './actorBodyHeight';

export const HUMAN_SLASH_BODY_HEIGHT=resolveActorBodyHeight(source,metadata);
export const HUMAN_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:attackSheetUrl};
export function queueHumanSlashAsset(scene:Phaser.Scene){
 if(!scene.textures.exists(HUMAN_SLASH_ASSET.key))scene.load.image(HUMAN_SLASH_ASSET.key,HUMAN_SLASH_ASSET.url);
}
export function updateHumanSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(HUMAN_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 playActorSpriteFrame(image, HUMAN_SLASH_ASSET, elapsed);
 image.setScale(image.getData('actorDisplayHeight')/HUMAN_SLASH_BODY_HEIGHT);
 return true;
}
