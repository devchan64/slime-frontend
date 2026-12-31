import {selectedSheetMetadata as metadata, selectedSourceMetadata as source, selectedSheetUrl as attackSheetUrl} from './player-attack-catalog';
import {selectedSheetMetadata as kick, selectedSourceMetadata as kickSource, selectedSheetUrl as kickUrl} from './player-push-kick-catalog';
import {selectedSheetMetadata as heavy, selectedSourceMetadata as heavySource, selectedSheetUrl as heavyUrl} from './player-heavy-slash-catalog';
import {selectedSheetMetadata as rising, selectedSourceMetadata as risingSource, selectedSheetUrl as risingUrl} from './player-rising-slash-catalog';
import {selectedSheetMetadata as thrust, selectedSourceMetadata as thrustSource, selectedSheetUrl as thrustUrl} from './player-thrust-catalog';
import {selectedSheetMetadata as strongStrike, selectedSourceMetadata as strongStrikeSource, selectedSheetUrl as strongStrikeUrl} from './player-strong-strike-catalog';
import {selectedSheetMetadata as parry, selectedSourceMetadata as parrySource, selectedSheetUrl as parryUrl} from './player-parry-catalog';
import {selectedSheetMetadata as playerHurtMetadata, selectedSourceMetadata as playerHurtSource, selectedSheetUrl as playerHurtUrl} from './player-hurt-catalog';
import type Phaser from 'phaser';
import {CellAnimation} from './cellAnimation';
import {playActorSpriteFrame} from '@slime/engine/actor/actorSpriteEngine';
import {resolveActorBodyHeight} from './actorBodyHeight';

export const HUMAN_SLASH_BODY_HEIGHT=resolveActorBodyHeight(source,metadata);
export const HUMAN_SLASH_ASSET={key:'player-longsword-slash-v1',animation:new CellAnimation(metadata),url:attackSheetUrl};
export const HUMAN_PUSH_KICK_ASSET={key:'player-push-kick-main',animation:new CellAnimation(kick),url:kickUrl};
export const HUMAN_HEAVY_SLASH_ASSET={key:'player-heavy-slash-main',animation:new CellAnimation(heavy),url:heavyUrl};
export const HUMAN_RISING_SLASH_ASSET={key:'player-rising-slash-main',animation:new CellAnimation(rising),url:risingUrl};
export const HUMAN_THRUST_ASSET={key:'player-thrust-main',animation:new CellAnimation(thrust),url:thrustUrl};
export const HUMAN_STRONG_STRIKE_ASSET={key:'player-strong-strike-main',animation:new CellAnimation(strongStrike),url:strongStrikeUrl};
export const HUMAN_PARRY_ASSET={key:'player-parry-main',animation:new CellAnimation(parry),url:parryUrl};
const playerHurtAnimation=new CellAnimation(playerHurtMetadata);
const [playerHurtClip]=playerHurtAnimation.data.clips;
export const HUMAN_HURT_ASSET={
 key:'player-hurt-main',animation:playerHurtAnimation,url:playerHurtUrl,clip:playerHurtClip,clipId:playerHurtClip.clipId,
 bodyHeight:resolveActorBodyHeight(playerHurtSource,playerHurtMetadata),
};
const heavyHeight=resolveActorBodyHeight(heavySource,heavy);
const risingHeight=resolveActorBodyHeight(risingSource,rising);
const thrustHeight=resolveActorBodyHeight(thrustSource,thrust);
const strongStrikeHeight=resolveActorBodyHeight(strongStrikeSource,strongStrike);
const parryHeight=resolveActorBodyHeight(parrySource,parry);
const kickHeight=resolveActorBodyHeight(kickSource,kick);
export function humanAttackHeight(key?:string){
 if(key===HUMAN_HEAVY_SLASH_ASSET.key)return heavyHeight;
 if(key===HUMAN_RISING_SLASH_ASSET.key)return risingHeight;
 if(key===HUMAN_THRUST_ASSET.key)return thrustHeight;
 if(key===HUMAN_STRONG_STRIKE_ASSET.key)return strongStrikeHeight;
 if(key===HUMAN_PARRY_ASSET.key)return parryHeight;
 return key===HUMAN_PUSH_KICK_ASSET.key?kickHeight:HUMAN_SLASH_BODY_HEIGHT;
}
export function queueHumanSlashAsset(scene:Phaser.Scene){
 for(const asset of [HUMAN_SLASH_ASSET,HUMAN_PUSH_KICK_ASSET,HUMAN_HEAVY_SLASH_ASSET,HUMAN_RISING_SLASH_ASSET,HUMAN_THRUST_ASSET,HUMAN_STRONG_STRIKE_ASSET,HUMAN_PARRY_ASSET,HUMAN_HURT_ASSET])if(!scene.textures.exists(asset.key))scene.load.image(asset.key,asset.url);
}
export function updateHumanSlashFrame(image:Phaser.GameObjects.Image,elapsed:number){
 if(!image.scene.textures.exists(HUMAN_SLASH_ASSET.key))return false;
 if(image.getData('slashIdleScale')===undefined)image.setData('slashIdleScale',image.scaleX);
 playActorSpriteFrame(image, HUMAN_SLASH_ASSET, elapsed);
 image.setScale(image.getData('actorDisplayHeight')/HUMAN_SLASH_BODY_HEIGHT);
 return true;
}
