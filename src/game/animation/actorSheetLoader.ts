import type Phaser from 'phaser';
import type {ActorSpriteSheet} from '@slime/engine/actor/actorSpriteEngine';
import {cellSheetMismatch} from './cellActor';

type Sheet = ActorSpriteSheet & {url:string};

function requestUrl(asset:Sheet, retry:boolean) {
  const url=new URL(asset.url);
  if (url.protocol!=='http:' && url.protocol!=='https:') return asset.url;
  const {version,sheet}=asset.animation.data;
  // 편집 후 같은 경로와 버전을 유지해도 잘라낸 시트는 이전 크기의 캐시와 분리한다.
  url.searchParams.set('sheet',`${version}-${sheet.width}x${sheet.height}`);
  if (retry) url.searchParams.set('retry',String(Date.now()));
  return url.href;
}

export function preloadActorSheets(scene:Phaser.Scene, assets:Sheet[], onFailure:(error:Error)=>void) {
  const pending=new Map<string,Sheet>();
  const {load,textures}=scene;
  function enqueue(asset:Sheet,retry:boolean) {
    // Phaser는 완료 이벤트가 끝날 때까지 같은 키의 재등록을 차단한다.
    const key=retry ? `reload:${asset.key}` : asset.key;
    pending.set(key,asset);
    load.image(key,requestUrl(asset,retry));
  }
  function validate(key:string,type:string) {
    const asset=pending.get(key);
    if (type!=='image' || !asset) return;
    pending.delete(key);
    const mismatch=cellSheetMismatch(asset.key,asset.animation,textures.get(key).getSourceImage());
    if (mismatch) {
      textures.remove(key);
      if (key===asset.key) enqueue(asset,true);
      else onFailure(mismatch);
    } else if (key!==asset.key) {
      textures.renameTexture(key,asset.key);
    }
  }
  load.on('filecomplete',validate);
  load.once('complete',()=>load.off('filecomplete',validate));
  for (const asset of assets) {
    if (textures.exists(asset.key)) {
      pending.set(asset.key,asset);
      validate(asset.key,'image');
    } else enqueue(asset,false);
  }
}
