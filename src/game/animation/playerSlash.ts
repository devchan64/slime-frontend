import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as attackSheetUrl} from './player-attack-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {playActorSpriteFrame} from './actorSpriteEngine';
import {resolveCharacterBodyHeight} from './characterBodyHeight';

export const PLAYER_SLASH_BODY_HEIGHT=resolveCharacterBodyHeight(source,metadata);
export const PLAYER_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:attackSheetUrl};
export function queuePlayerSlashAsset(scene:Phaser.Scene){
 if(!scene.textures.exists(PLAYER_SLASH_ASSET.key))scene.load.image(PLAYER_SLASH_ASSET.key,PLAYER_SLASH_ASSET.url);
}
export function updatePlayerSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(PLAYER_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 playActorSpriteFrame(image, PLAYER_SLASH_ASSET, elapsed);
 image.setScale(image.getData('actorDisplayHeight')/PLAYER_SLASH_BODY_HEIGHT);
 return true;
}
