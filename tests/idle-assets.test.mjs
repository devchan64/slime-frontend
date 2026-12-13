import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const idleModulePath = pathToFileURL(resolve('src/game/animation/idleActors.ts')).href;
const idleBundleOutput = await build({entryPoints:['src/game/animation/idleActors.ts'],bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.url':JSON.stringify(idleModulePath)}});
const {ACTOR_IDLE_ASSETS,ACTOR_IDLE_TEXTURES,DEFAULT_IDLE_DIRECTION_ASSETS,resolveActorIdleAsset,updateActorIdleFrame,updateActorRestPlayback,calculateRestExitDuration} = await import(`data:text/javascript;base64,${Buffer.from(idleBundleOutput.outputFiles[0].text).toString('base64')}`);

test('캐릭터 대기·휴식과 몬스터 15종의 등록 파일·관리 ID가 중복되지 않는다',()=>{
 const registeredIdleAssets=Object.values(ACTOR_IDLE_ASSETS);
 assert.equal(registeredIdleAssets.length,17);
 assert.equal(new Set(registeredIdleAssets.map(idleAssetRecord=>idleAssetRecord.key)).size,17);
 assert.equal(new Set(registeredIdleAssets.map(idleAssetRecord=>idleAssetRecord.animation.data.animationId)).size,17);
 for(const idleAssetRecord of registeredIdleAssets) assert.ok(existsSync(new URL(idleAssetRecord.url)));
});
test('등록된 모든 방향은 지정된 시간 경계와 반복·정지 정책을 따른다',()=>{
 for(const idleAssetRecord of Object.values(ACTOR_IDLE_ASSETS)) {
  for(const idleClipRecord of idleAssetRecord.animation.data.clips) {
   let accumulatedFrameTime=0;
   for(const idleFrameRecord of idleClipRecord.frames) {
    assert.equal(idleAssetRecord.animation.sample(idleClipRecord.clipId,accumulatedFrameTime).frame.frameId,idleFrameRecord.frameId);
    accumulatedFrameTime+=idleFrameRecord.durationMs;
   }
   assert.equal(idleAssetRecord.animation.sample(idleClipRecord.clipId,accumulatedFrameTime).frame.frameId, idleClipRecord.loop ? idleClipRecord.frames[0].frameId : idleClipRecord.frames.at(-1).frameId);
  }
 }
});

test('첫 프레임이 이미 선택되어 있어도 발 기준점을 적용한다',()=>{
 const humanIdleAsset=ACTOR_IDLE_ASSETS.human;
 const initialIdleFrame=humanIdleAsset.animation.data.frames[0];
 const renderedCharacterImage={
  scene:{time:{now:0}}, frame:{name:`cell:${humanIdleAsset.animation.data.animationId}@${humanIdleAsset.animation.data.version}:${initialIdleFrame.frameId}`},
  originX:0.5,originY:0.5,
  getData(idleDataKey){return idleDataKey==='actorIdleKind'?'human':0;},
  setTexture(){throw new Error('동일 프레임은 다시 로드하지 않는다.');},
  setOrigin(selectedFrameOriginX,selectedFrameOriginY){this.originX=selectedFrameOriginX;this.originY=selectedFrameOriginY;return this;},
 };
 updateActorIdleFrame(renderedCharacterImage,'down_left');
 assert.equal(renderedCharacterImage.originX,initialIdleFrame.anchor.x/initialIdleFrame.rect.width);
 assert.equal(renderedCharacterImage.originY,initialIdleFrame.anchor.y/initialIdleFrame.rect.height);
});

test('정면왼쪽 대기 시트는 한 번 로드하고 6fps로 재생한다',()=>{
 assert.equal(ACTOR_IDLE_TEXTURES.length,17);
 assert.equal(new Set(ACTOR_IDLE_TEXTURES.map(currentAssetRecord=>currentAssetRecord.key)).size,17);
 const renderedCharacterImage={scene:{time:{now:0}},frame:{name:''},originX:0,originY:0,
  getData(currentDataName){return currentDataName==='actorIdleKind'?'human':0;},
  setTexture(currentTextureKey,currentFrameName){this.textureKey=currentTextureKey;this.frame.name=currentFrameName;return this;},
  setOrigin(currentOriginValueX,currentOriginValueY){this.originX=currentOriginValueX;this.originY=currentOriginValueY;return this;}};
 for(const [currentDirectionName,currentDirectionAsset] of Object.entries(DEFAULT_IDLE_DIRECTION_ASSETS)) {
  assert.ok(existsSync(new URL(currentDirectionAsset.url)));
  for(const currentFrameTime of [0,1000,2000,3000]) {
   renderedCharacterImage.scene.time.now=currentFrameTime;
   updateActorIdleFrame(renderedCharacterImage,currentDirectionName);
   assert.equal(renderedCharacterImage.textureKey,currentDirectionAsset.key);
   assert.match(renderedCharacterImage.frame.name,new RegExp(`${currentDirectionName}\\.${Math.floor((currentFrameTime % 1333)*6/1000)%8}$`));
  }
 }
 assert.throws(()=>resolveActorIdleAsset('human','invalid'));
});
test('정면왼쪽 대기 8프레임은 4열 2행의 등록된 셀을 사용한다',()=>{
 const currentAnimationData=ACTOR_IDLE_ASSETS.human.animation.data;
 assert.equal(currentAnimationData.frames.length,8);
 assert.deepEqual(currentAnimationData.sheet,{width:1173,height:1341});
 assert.deepEqual(Object.keys(DEFAULT_IDLE_DIRECTION_ASSETS),['down_left']);
 currentAnimationData.frames.forEach((currentFrameRecord,frameColumnIndex)=>{
  assert.equal(currentFrameRecord.frameId,`down_left.${frameColumnIndex}`);
  const currentColumnIndex=frameColumnIndex%4, currentRowIndex=Math.floor(frameColumnIndex/4);
  const currentLeftPosition=Math.floor(currentColumnIndex*1173/4), currentTopPosition=Math.floor(currentRowIndex*1341/2);
  assert.deepEqual(currentFrameRecord.rect,{x:currentLeftPosition,y:currentTopPosition,width:Math.floor((currentColumnIndex+1)*1173/4)-currentLeftPosition,height:Math.floor((currentRowIndex+1)*1341/2)-currentTopPosition});
 });
});

test('휴식은 진입 9프레임 뒤 고정되고 해제 7프레임은 반복하지 않는다',()=>{
 const restAssetAnimation = ACTOR_IDLE_ASSETS['human-rest'].animation;
 const entryClipIdentifier = restAssetAnimation.clip('rest-entry','down_right');
 const exitClipIdentifier = restAssetAnimation.clip('rest-exit','down_right');
 assert.equal(restAssetAnimation.data.clips.find(currentClipRecord=>currentClipRecord.clipId===entryClipIdentifier).frames.length,9);
 assert.equal(restAssetAnimation.data.clips.find(currentClipRecord=>currentClipRecord.clipId===exitClipIdentifier).frames.length,7);
 for(const currentClipRecord of restAssetAnimation.data.clips) assert.equal(currentClipRecord.loop,false);
 for(const currentTimeValue of [2000,10000,3600000]) assert.equal(restAssetAnimation.sample(entryClipIdentifier,currentTimeValue).frame.frameId,'down_right.8');
 assert.equal(restAssetAnimation.sample(exitClipIdentifier,1999).frame.frameId,'down_right.15');
 assert.equal(restAssetAnimation.sample(exitClipIdentifier,2000).frame.frameId,'down_right.15');
});

test('휴식 해제 완료 시 이미지의 대기 텍스처와 입식 배율을 복구한다',()=>{
 const restAssetAnimation = ACTOR_IDLE_ASSETS['human-rest'].animation;
 const spriteTextureRecord = {getSourceImage:()=>restAssetAnimation.data.sheet,has:()=>false,add:()=>true};
 const renderedCharacterData = new Map([['actorDisplayHeight',80],['actorIdleKind','human-rest'],['idlePhaseOffset',0]]);
 const renderedCharacterImage = {scene:{textures:{exists:()=>true,get:()=>spriteTextureRecord},time:{now:0}},frame:{name:''},
  getData(currentDataName){return renderedCharacterData.get(currentDataName);},
  setData(currentDataName,currentDataValue){renderedCharacterData.set(currentDataName,currentDataValue);return this;},
  setTexture(currentTextureKey,currentFrameName){this.textureKey=currentTextureKey;this.frame.name=currentFrameName;return this;},
  setOrigin(currentOriginValueX,currentOriginValueY){this.originX=currentOriginValueX;this.originY=currentOriginValueY;return this;},
  setScale(currentScaleValue){this.scaleValue=currentScaleValue;return this;}};
 assert.equal(calculateRestExitDuration(),1167);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,'down_left',{actionNameValue:'rest-entry',elapsedTimeValue:10000}),true);
 assert.match(renderedCharacterImage.frame.name,/down_right\.8$/);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,'down_left',{actionNameValue:'rest-exit',elapsedTimeValue:1999}),true);
 assert.match(renderedCharacterImage.frame.name,/down_right\.15$/);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,'down_left',null),false);
 updateActorIdleFrame(renderedCharacterImage,'down_left');
 assert.equal(renderedCharacterImage.textureKey,ACTOR_IDLE_ASSETS.human.key);
 assert.equal(renderedCharacterImage.getData('actorIdleKind'),'human');
 assert.equal(renderedCharacterImage.scaleValue,80/631);
});

test('오른쪽 앞 캐릭터 대기는 기존 왼쪽 앞 시트를 사용한다',()=>{
 assert.equal(resolveActorIdleAsset('human','down_right'),ACTOR_IDLE_ASSETS.human);
 assert.equal(resolveActorIdleAsset('human-rest','down_right'),ACTOR_IDLE_ASSETS['human-rest']);
 assert.throws(()=>resolveActorIdleAsset('slime','down_right'));
});

test('야외필드 대기 시트마다 앵커 위 머리 기준과 체급별 그림자를 등록한다',async()=>{
 const {parse}=await import('yaml');
 const {resolveMonsterFieldShadow}=await import('../packages/field-renderer/field-renderer.mjs');
 for(const [id,asset] of Object.entries(ACTOR_IDLE_ASSETS)){
  if(id==='human'||id==='human-rest')continue;
  const source=parse(readFileSync(new URL(asset.url.replace(/\.png$/,'.source.yaml')),'utf8'));
  const frame=asset.animation.data.frames.find(row=>row.frameId===source.bodyReference?.frameId);
  assert.ok(frame && source.bodyReference.headY>=0 && source.bodyReference.headY<frame.anchor.y,id);
  assert.ok(Number.isFinite(source.referenceBodyHeight) && source.referenceBodyHeight>0,id);
  assert.ok([40,80,120].includes(source.gameBodyHeight),id);
  const shadow=resolveMonsterFieldShadow(source.fieldShadow,source.gameBodyHeight);
  assert.equal(shadow.outer.width,2*shadow.outer.height,id);
 }
});
