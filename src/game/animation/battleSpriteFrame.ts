import type Phaser from 'phaser';
import {bindCellTexture} from './cellActor';
import type {CellAnimation, CellFrame} from './cellAnimation';

const prepared=new WeakMap<Phaser.Textures.Texture,WeakSet<CellAnimation>>();

/** 게임과 검수기가 같은 셀·앵커를 이미지에 적용한다. */
export function renderBattleSpriteFrame(image:Phaser.GameObjects.Image,key:string,animation:CellAnimation,frame:CellFrame,mirror=false){
  const name=`cell:${animation.data.animationId}@${animation.data.version}:${frame.frameId}`;
  const texture=image.scene.textures.get(key);
  let animations=prepared.get(texture);
  if(!animations){animations=new WeakSet();prepared.set(texture,animations);}
  if(!animations.has(animation)){bindCellTexture(image.scene,key,animation);animations.add(animation);}
  if(image.texture.key!==key || image.frame.name!==name)image.setTexture(key,name);
  const originX=frame.anchor.x/frame.rect.width;
  image.setOrigin(mirror?1-originX:originX,frame.anchor.y/frame.rect.height);
}
