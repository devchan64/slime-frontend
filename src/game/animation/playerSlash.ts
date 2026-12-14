import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {renderBattleSpriteFrame} from './battleSpriteFrame';
import {resolveCharacterBodyHeight} from './characterBodyHeight';
import {parseDocument} from 'yaml';
import metadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash/slash-v1.animation.json';
import source from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash/source.yaml?raw';

const sourceDocument=parseDocument(source,{uniqueKeys:true});
if(sourceDocument.errors.length)throw Error('베기 에셋 출처 YAML이 올바르지 않습니다.');
export const PLAYER_SLASH_BODY_HEIGHT=resolveCharacterBodyHeight(sourceDocument.toJS(),metadata);
export const PLAYER_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash/slash-v1.png',import.meta.url).href};
export function queuePlayerSlashAsset(scene:Phaser.Scene){
 if(!scene.textures.exists(PLAYER_SLASH_ASSET.key))scene.load.image(PLAYER_SLASH_ASSET.key,PLAYER_SLASH_ASSET.url);
}
export function updatePlayerSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(PLAYER_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 const animation=PLAYER_SLASH_ASSET.animation;
 const frame=animation.sample(animation.data.clips[0].clipId,elapsed).frame;
 renderBattleSpriteFrame(image,PLAYER_SLASH_ASSET.key,animation,frame);
 image.setScale(image.getData('actorDisplayHeight')/PLAYER_SLASH_BODY_HEIGHT);
 return true;
}
