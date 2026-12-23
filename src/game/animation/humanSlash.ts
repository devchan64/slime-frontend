import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as attackSheetUrl} from './player-attack-catalog';
import {selectedSheetMetadata as kick, selectedSourceMetadata as kickSource, selectedSheetUrl as kickUrl} from './player-push-kick-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {playActorSpriteFrame} from './actorSpriteEngine';
import {resolveActorBodyHeight} from './actorBodyHeight';

export const HUMAN_SLASH_BODY_HEIGHT=resolveActorBodyHeight(source,metadata);
export const HUMAN_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:attackSheetUrl};
export const HUMAN_PUSH_KICK_ASSET={key:'player-push-kick-main',animation:new CellAnimation(kick),url:kickUrl};
const kickHeight=resolveActorBodyHeight(kickSource,kick);
export function humanAttackHeight(key?:string){
 return key===HUMAN_PUSH_KICK_ASSET.key?kickHeight:HUMAN_SLASH_BODY_HEIGHT;
}
export function queueHumanSlashAsset(scene:Phaser.Scene){
 for(const asset of [HUMAN_SLASH_ASSET,HUMAN_PUSH_KICK_ASSET])if(!scene.textures.exists(asset.key))scene.load.image(asset.key,asset.url);
}
export function updateHumanSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(HUMAN_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 playActorSpriteFrame(image, HUMAN_SLASH_ASSET, elapsed);
 image.setScale(image.getData('actorDisplayHeight')/HUMAN_SLASH_BODY_HEIGHT);
 return true;
}
