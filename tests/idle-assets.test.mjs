import {matchesSheetVersion} from '../scripts/actor-ledger.mjs';
import {actorDocument,lockedAnimation} from './ledger-fixtures.mjs';
import {test} from 'node:test';
import {readPngSourceDimensions} from '../scripts/map-sprite-dimensions.mjs';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {parse} from 'yaml';
const idleModulePath = pathToFileURL(resolve('src/game/animation/idleActors.ts')).href;
const idleBundleOutput = await build({stdin:{resolveDir:process.cwd(),contents:`
 export * from './src/game/animation/idleActors';
 export {monsterReferenceHeight} from './src/game/animation/actorScale';
`},bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.url':JSON.stringify(idleModulePath)}});
const {monsterReferenceHeight,ACTOR_IDLE_ASSETS,BOARD_IDLE_ASSETS,ACTOR_IDLE_TEXTURES,DEFAULT_IDLE_DIRECTION_ASSETS,resolveActorIdleAsset,updateActorIdleFrame,updateActorRestPlayback,calculateRestExitDuration} = await import(`data:text/javascript;base64,${Buffer.from(idleBundleOutput.outputFiles[0].text).toString('base64')}`);

test('대기·휴식과 전투 전용 시트는 텍스처 키와 애니메이션 ID·버전·이력 조합이 고유하다',()=>{
 const registeredIdleAssets=Object.values(ACTOR_IDLE_ASSETS);
 const registeredSpriteLock=parse(readFileSync('sprite-assets.lock.yaml','utf8'));
 const lockedMonsterSheets=registeredSpriteLock.files.map(currentAssetRecord=>currentAssetRecord.source_path)
   .filter(currentSheetPath=>/^assets\/sprites\/monsters\/registered\/[^/]+\/idle(?:-battle)?-(?:main|v\d+)\/sheet[.]animation[.]json$/.test(currentSheetPath));
 assert.equal(registeredIdleAssets.length,lockedMonsterSheets.length+2);
 assert.equal(new Set(registeredIdleAssets.map(idleAssetRecord=>idleAssetRecord.key)).size,registeredIdleAssets.length);
 const fieldFox=ACTOR_IDLE_ASSETS['ash-fox'].animation.data;
 assert.equal(fieldFox.animationId,'monster.ash-fox.idle');
 assert.equal(fieldFox.version,'v1');
 assert.equal(ACTOR_IDLE_ASSETS['ash-fox-combat'],undefined);
 assert.equal(new Set(registeredIdleAssets.map(({animation:{data}})=>data.animationId)).size,new Set(lockedMonsterSheets.map(currentSheetPath=>currentSheetPath.split('/')[4])).size+2);
 assert.equal(new Set(registeredIdleAssets.map(({animation:{data}})=>JSON.stringify([data.animationId,data.version,data.historyId]))).size,registeredIdleAssets.length);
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

function createIdleTextureManager() {
 const registeredTextureRecords = new Map(ACTOR_IDLE_TEXTURES.map(currentAssetRecord => [currentAssetRecord.key, {
   getSourceImage:()=>currentAssetRecord.animation.data.sheet,has:()=>false,add:()=>true,
 }]));
 return {exists:currentTextureKey=>registeredTextureRecords.has(currentTextureKey),get:currentTextureKey=>registeredTextureRecords.get(currentTextureKey)};
}
test('첫 프레임이 이미 선택되어 있어도 발 기준점을 적용한다',()=>{
 const humanIdleAsset=ACTOR_IDLE_ASSETS.human;
 const initialIdleFrame=humanIdleAsset.animation.data.frames[0];
 const renderedCharacterImage={
  scene:{time:{now:0},textures:createIdleTextureManager()},texture:{key:"idle-human"}, frame:{name:`cell:${humanIdleAsset.animation.data.animationId}@${humanIdleAsset.animation.data.version}:${initialIdleFrame.frameId}`},
  originX:0.5,originY:0.5,
  getData(idleDataKey){return idleDataKey==='actorIdleKind'?'human':0;},
  setTexture(){throw new Error('동일 프레임은 다시 로드하지 않는다.');},
  setOrigin(selectedFrameOriginX,selectedFrameOriginY){this.originX=selectedFrameOriginX;this.originY=selectedFrameOriginY;return this;},
 };
 updateActorIdleFrame(renderedCharacterImage,'down_left');
 assert.equal(renderedCharacterImage.originX,initialIdleFrame.anchor.x/initialIdleFrame.rect.width);
 assert.equal(renderedCharacterImage.originY,initialIdleFrame.anchor.y/initialIdleFrame.rect.height);
});

test('전투 복귀 직후 액션 로딩 전에도 머스킷병과 모든 전장 배우의 첫 프레임을 그릴 수 있다',()=>{
 const textures=createIdleTextureManager();
 assert.ok(textures.exists('idle-musketeer'));
 for(const [kind,asset] of Object.entries(BOARD_IDLE_ASSETS)){
  assert.ok(textures.exists(asset.key),kind);
 }
 assert.equal(ACTOR_IDLE_TEXTURES.length,Object.keys(BOARD_IDLE_ASSETS).length);
 assert.equal(new Set(ACTOR_IDLE_TEXTURES.map(currentAssetRecord=>currentAssetRecord.key)).size,ACTOR_IDLE_TEXTURES.length);
});

test('정면왼쪽 대기 시트는 한 번 로드하고 6fps로 재생한다',()=>{
 const renderedCharacterImage={scene:{time:{now:0},textures:createIdleTextureManager()},texture:{key:"idle-human"},frame:{name:''},originX:0,originY:0,
  getData(currentDataName){return currentDataName==='actorIdleKind'?'human':0;},
  setTexture(currentTextureKey,currentFrameName){this.textureKey=currentTextureKey;this.frame.name=currentFrameName;return this;},
  setOrigin(currentOriginValueX,currentOriginValueY){this.originX=currentOriginValueX;this.originY=currentOriginValueY;return this;}};
 for(const [currentDirectionName,currentDirectionAsset] of Object.entries(DEFAULT_IDLE_DIRECTION_ASSETS)) {
  assert.ok(existsSync(new URL(currentDirectionAsset.url)));
  for(const currentFrameTime of [0,1000,2000,3000,4000,4334]) {
   renderedCharacterImage.scene.time.now=currentFrameTime;
   updateActorIdleFrame(renderedCharacterImage,currentDirectionName);
   assert.equal(renderedCharacterImage.textureKey,currentDirectionAsset.key);
   assert.match(renderedCharacterImage.frame.name,new RegExp(`${currentDirectionName}\\.${Math.floor(currentFrameTime*6/1000)%12}$`));
  }
 }
 assert.throws(()=>resolveActorIdleAsset('human','invalid'));
});
test('정면오른쪽 대기 12프레임은 6열 2행의 등록된 셀을 사용한다',()=>{
 const currentAnimationData=ACTOR_IDLE_ASSETS.human.animation.data;
 assert.equal(currentAnimationData.frames.length,12);
 // 좌우 여백을 잘라낸 시트도 실제 PNG와 좌표맵이 일치해야 한다.
 const sheet=readPngSourceDimensions(readFileSync(new URL(ACTOR_IDLE_ASSETS.human.url)));
 assert.deepEqual(currentAnimationData.sheet,sheet);
 assert.equal(sheet.height,512);
 assert.equal(sheet.width%6,0);
 const cellWidth=sheet.width/6;
 assert.deepEqual(Object.keys(DEFAULT_IDLE_DIRECTION_ASSETS),['down_right']);
 currentAnimationData.frames.forEach((currentFrameRecord,frameColumnIndex)=>{
  assert.equal(currentFrameRecord.frameId,`down_right.${frameColumnIndex}`);
  const currentColumnIndex=frameColumnIndex%6, currentRowIndex=Math.floor(frameColumnIndex/6);
  assert.deepEqual(currentFrameRecord.rect,{x:currentColumnIndex*cellWidth,y:currentRowIndex*256,width:cellWidth,height:256});
 });
});

test('라이트아머 휴식 v1은 11장으로 앉고 마지막 자세를 유지한 뒤 10장으로 일어난다',()=>{
 const animation = ACTOR_IDLE_ASSETS['human-rest'].animation;
 const {version, sheet, frames, clips, fps} = animation.data;
 assert.equal(version,'v1');
 assert.ok(animation.data.historyId);
 const actor=actorDocument('player-garam');
 const bindings=actor.sprite_action_bindings.rows.filter(row=>row[1]==='field'&&row[3]===animation.data.animationId);
 assert.deepEqual(bindings.map(row=>row[2]).sort(),['rest','rest-entry','rest-exit']);
 for(const binding of bindings){
  const selected=actor.sprite_sheet_versions.rows.find(row=>row[0]===binding[3]&&row[1]===binding[4]);
  assert.ok(matchesSheetVersion(animation.data,selected[5],binding[4]));
 }
 assert.equal(fps,6);
 assert.equal(frames.length,21);
 assert.deepEqual(sheet,readPngSourceDimensions(readFileSync(new URL(ACTOR_IDLE_ASSETS['human-rest'].url))));
 const cellWidth=sheet.width/7;
 assert.equal(cellWidth,146);
 assert.equal(sheet.height,768);
 frames.forEach((frame,i)=>{
  assert.deepEqual(frame.rect,{x:i%7*cellWidth,y:Math.floor(i/7)*256,width:cellWidth,height:256});
  assert.deepEqual(frame.anchor,{x:88,y:248});
 });
 for(const [action,start,count] of [['rest-entry',0,11],['idle',10,1],['rest-exit',11,10]]){
  const id=animation.clip(action,'down_right');
  const clip=clips.find(c=>c.clipId===id);
  assert.equal(clip.loop,false);
  assert.equal(clip.frames.length,count);
  for(let i=0;i<count;i++){
   assert.equal(animation.sample(id,Math.round(i*1000/6)+1).frame.frameId,'down_right.'+(start+i));
  }
  assert.equal(animation.sample(id,3600000).frame.frameId,'down_right.'+(start+count-1));
 }
});

test('휴식 해제 완료 시 이미지의 대기 텍스처와 입식 배율을 복구한다',()=>{
 const restAssetAnimation = ACTOR_IDLE_ASSETS['human-rest'].animation;

 const renderedCharacterData = new Map([['actorDisplayHeight',80],['actorIdleKind','human-rest'],['idlePhaseOffset',0]]);
 const renderedCharacterImage = {scene:{textures:createIdleTextureManager(),time:{now:0}},frame:{name:''},
  getData(currentDataName){return renderedCharacterData.get(currentDataName);},
  setData(currentDataName,currentDataValue){renderedCharacterData.set(currentDataName,currentDataValue);return this;},
  setTexture(currentTextureKey,currentFrameName){this.textureKey=currentTextureKey;this.frame.name=currentFrameName;return this;},
  setOrigin(currentOriginValueX,currentOriginValueY){this.originX=currentOriginValueX;this.originY=currentOriginValueY;return this;},
  setScale(currentScaleValue){this.scaleValue=currentScaleValue;return this;}};
 assert.equal(calculateRestExitDuration(),1667);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,{actionNameValue:'rest-entry',elapsedTimeValue:10000}),true);
 assert.match(renderedCharacterImage.frame.name,/down_right\.10$/);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,{actionNameValue:'rest-exit',elapsedTimeValue:1999}),true);
 assert.match(renderedCharacterImage.frame.name,/down_right\.20$/);
 assert.equal(updateActorRestPlayback(renderedCharacterImage,null),false);
 updateActorIdleFrame(renderedCharacterImage,'down_left');
 assert.equal(renderedCharacterImage.textureKey,ACTOR_IDLE_ASSETS.human.key);
 assert.equal(renderedCharacterImage.getData('actorIdleKind'),'human');
 // 대기 시트 down_right.0의 발 앵커 249와 머리 기준 3를 사용한다.
 assert.equal(renderedCharacterImage.scaleValue,80/(249-3));
});

test('오른쪽 앞 캐릭터 대기는 기존 왼쪽 앞 시트를 사용한다',()=>{
 assert.equal(resolveActorIdleAsset('human','down_right'),ACTOR_IDLE_ASSETS.human);
 assert.equal(resolveActorIdleAsset('human-rest','down_right'),ACTOR_IDLE_ASSETS['human-rest']);
 assert.throws(()=>resolveActorIdleAsset('slime','down_right'));
});

const MAIN_SHEET_VERSION = 'main';
test('야외 대기 시트는 개별 신장·그림자 또는 등록된 기본 체급을 적용한다',async()=>{
 const {resolveMonsterFieldShadow}=await import('../packages/field-renderer/field-renderer.mjs');
 for(const [id,asset] of Object.entries(ACTOR_IDLE_ASSETS)){
  if(id==='human'||id==='human-rest')continue;
  const currentActorLedger=actorDocument('monster-'+id.replace(/-combat$/,''));
  const sheet=asset.animation.data;
  const context=id.endsWith('-combat')?'battle':'field';
  const binding=currentActorLedger.sprite_action_bindings.rows.find(row=>row[1]===context&&row[2]==='idle'&&row[3]===sheet.animationId);
  assert.ok(binding,id);
  const source=currentActorLedger.sprite_sheet_versions.rows.find(row=>row[0]===binding[3]&&row[1]===binding[4])[5];
  assert.ok(matchesSheetVersion(sheet,source,binding[4]),id);
  // 개별 신장과 그림자를 지정하지 않은 채택본은 바인딩의 신장이 실제 기준 높이와 같아야 한다.
  if(binding[4]===MAIN_SHEET_VERSION && source.confirmedRevision && source.bodyReference===undefined){
   assert.equal(source.referenceBodyHeight,undefined,id);
   assert.equal(source.gameBodyHeight,undefined,id);
   assert.equal(source.fieldShadow,undefined,id);
   const registeredBodyHeight=Number(binding[currentActorLedger.sprite_action_bindings.columns.indexOf('body_height')]);
   assert.ok(registeredBodyHeight>0,id);
   for(const currentIdleFrame of sheet.frames){
    assert.equal(monsterReferenceHeight(id,binding[2],currentIdleFrame.rect.height),registeredBodyHeight,id);
    assert.ok(currentIdleFrame.anchor.y>=registeredBodyHeight && currentIdleFrame.anchor.y<=currentIdleFrame.rect.height,id);
   }
   continue;
  }
  const frame=asset.animation.data.frames.find(row=>row.frameId===source.bodyReference?.frameId);
  assert.ok(frame && source.bodyReference.headY>=0 && source.bodyReference.headY<frame.anchor.y,id);
  assert.ok(Number.isFinite(source.referenceBodyHeight) && source.referenceBodyHeight>0,id);
  if(source.gameBodyHeight===undefined){
   const ledger=readFileSync('src/game/animation/ledger.generated.ts','utf8');
   const percentages=JSON.parse(ledger.match(/fieldActorHeightPercent = (\{[^\n]*?\})/)[1]);
   assert.ok(percentages[id]>0,id);
  }else assert.ok([40,80,120].includes(source.gameBodyHeight),id);
  const shadow=resolveMonsterFieldShadow(source.fieldShadow,source.gameBodyHeight ?? source.referenceBodyHeight);
  assert.equal(shadow.outer.width,2*shadow.outer.height,id);
 }
});

for(const id of ['guard','pursuer','captain','serk']) test(id+'의 야외 대기는 전투 준비와 구분된 왼쪽 16프레임을 6fps로 반복한다',()=>{
 const actor=resolveActorIdleAsset(id,'down_left');
 const frames=16;
 assert.equal(actor,ACTOR_IDLE_ASSETS[id]);
 assert.equal(actor.key,'idle-'+id);
 assert.equal(actor.animation.data.animationId,'monster.'+id+'.idle');
 const clip=actor.animation.data.clips.find(c=>c.action==='idle');
 assert.equal(clip.direction,'down_left');
 assert.equal(clip.loop,true);
 assert.equal(clip.frames.length,frames);
 assert.equal(clip.frames.reduce((ms,f)=>ms+f.durationMs,0),Math.round(frames*1000/6));
 assert.equal(actor.animation.sample(clip.clipId,Math.round(frames*1000/6)).frame.frameId,clip.frames[0].frameId);
});

test('대기 카탈로그의 PNG와 좌표맵은 같은 몬스터의 잠긴 원본을 가리킨다',()=>{
 const root='assets/sprites/monsters/standing-v1/';
 const files=parse(readFileSync('sprite-assets.lock.yaml','utf8')).files;
 const locked=new Set(files.map(row=>row.source_path));
 const catalog=root+'catalog.yaml';
 assert.ok(locked.has(catalog));
 const {assets}=parse(readFileSync(resolve('../slime-assets',catalog),'utf8'));
 assert.equal(new Set(assets.map(row=>row.id)).size,assets.length);
 assert.ok(assets.some(row=>row.id==='beast'));
 for(const row of assets){
  assert.equal(row.sheet,'down-left-v1/'+row.id+'-idle-v1.png');
  assert.equal(row.animation,row.sheet.replace(/\.png$/,'.animation.json'));
  for(const path of [row.sheet,row.animation])assert.ok(locked.has(root+path),path);
  assert.equal(lockedAnimation(root+row.animation).animationId,'monster.'+row.id+'.idle');
 }
});

test('야외 대기 13종은 v1 이미지와 같은 등록 이력의 좌표맵을 사용한다',()=>{
 const files=parse(readFileSync('sprite-assets.lock.yaml','utf8')).files;
 for(const id of ['crystal-bat','ember-hedgehog','mist-frog','moss-turtle','sand-scorpion','ash-fox','crystal-lizard','field-rabbit','giant','lantern-moth','reed-crawler','ridge-boar','stone-crab']){
  const base='monsters/standing-v1/'+id+'-idle-v1';
  const source='assets/sprites/monsters/standing-v1/down-left-v1/'+id+'-idle-v1';
  const sheet=lockedAnimation(source+'.animation.json');
  assert.equal(sheet.version,'v1',id);
  assert.ok(sheet.historyId,id);
  assert.equal(sheet.fps,6);
  assert.equal(sheet.frames.length,8);
  assert.equal(sheet.clips[0].direction,'down_left');
  assert.equal(sheet.clips[0].loop,true);
  const actor=actorDocument('monster-'+id);
  for(const suffix of ['.png','.animation.json']){
   const logical='assets/'+base+suffix;
   assert.equal(files.find(row=>row.path===logical)?.source_path,source+suffix);
   const entry=actor.registrations.find(row=>row.source.sheetHistoryId===sheet.historyId && (suffix==='.png'?row.image:row.sheet));
   if(entry.frontend_path)assert.equal(entry.frontend_path,'src/'+logical);
   assert.equal(entry.version,'v1');
   assert.equal(entry.source.sheetHistoryId,sheet.historyId);
  }
 }
});

test('잿빛여우 야외 대기는 idle-v1, 전투 준비는 ready-v1만 연결한다',()=>{
 const settings=parse(readFileSync('actor-sprites.yaml','utf8'));
 const actor=actorDocument('monster-ash-fox');
 assert.equal(settings.combat_idle['ash-fox'],undefined);
 assert.ok(!actor.sprite_action_bindings.rows.some(row=>row[1]==='battle'&&row[2]==='idle'));
 assert.ok(!readFileSync('sprite-assets.lock.yaml','utf8').includes('/ash-fox/idle-battle-v1/'));
 for(const [context,action] of [['field','idle'],['battle','ready']]){
  const prefix='assets/sprites/monsters/registered/ash-fox/'+action+'-v1/sheet';
  const sheet=lockedAnimation(prefix+'.animation.json');
  if(context==='field'){
   const asset=ACTOR_IDLE_ASSETS['ash-fox'];
   assert.ok(new URL(asset.url).pathname.endsWith('/'+prefix+'.png'));
   assert.deepEqual(asset.animation.data,sheet);
  }
  const binding=actor.sprite_action_bindings.rows.find(row=>row[1]===context&&row[2]===action);
  const selected=actor.sprite_sheet_versions.rows.find(row=>row[0]===binding[3]&&row[1]===binding[4]);
  assert.equal(selected[4],prefix+'.animation.json');
  assert.ok(matchesSheetVersion(sheet,selected[5],binding[4]));
 }
});
