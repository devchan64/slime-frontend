import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {bindCellTexture} from './cellActor';
import {resolveCharacterBodyHeight} from './characterBodyHeight';
import {parseDocument} from 'yaml';
import metadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash-v1/slash-v1.animation.json';
import source from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash-v1/source.yaml?raw';

const sourceDocument=parseDocument(source,{uniqueKeys:true});
if(sourceDocument.errors.length)throw Error('베기 에셋 출처 YAML이 올바르지 않습니다.');
const bodyHeight=resolveCharacterBodyHeight(sourceDocument.toJS(),metadata);
export const PLAYER_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash-v1/slash-v1.png',import.meta.url).href};
export function queuePlayerSlashAsset(scene:Phaser.Scene){
 if(!scene.textures.exists(PLAYER_SLASH_ASSET.key))scene.load.image(PLAYER_SLASH_ASSET.key,PLAYER_SLASH_ASSET.url);
}
export function updatePlayerSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(PLAYER_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 const animation=PLAYER_SLASH_ASSET.animation;
 const frame=animation.sample(animation.data.clips[0].clipId,elapsed).frame;
 const frameName=`cell:${animation.data.animationId}@${animation.data.version}:${frame.frameId}`;
 if(image.frame.name!==frameName){bindCellTexture(image.scene,PLAYER_SLASH_ASSET.key,animation);image.setTexture(PLAYER_SLASH_ASSET.key,frameName);}
 image.setOrigin(frame.anchor.x/frame.rect.width,frame.anchor.y/frame.rect.height).setScale(image.getData('actorDisplayHeight')/bodyHeight);
 return true;
}
