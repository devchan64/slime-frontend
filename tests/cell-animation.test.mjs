import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EventEmitter} from 'node:events';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:`export * from './src/game/animation/cellAnimation';export * from './src/game/animation/cellAsset';export * from './src/game/animation/cellActor';export * from './src/game/animation/actorSheetLoader';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {CellAnimation,CellActor,preloadActorSheets,readCellAsset,verifyCellSheet,hurtMarkerOffset}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

test('프레임 마커는 클립 내 프레임만 참조하며 피격 시작은 하나만 허용한다',()=>{
 const data=copy();
 data.markers=[{clipId:data.clips[0].clipId,frameIndex:0,type:'hit'}];
 assert.equal(new CellAnimation(data).data.markers[0].frameIndex,0);
 assert.throws(()=>new CellAnimation({...data,markers:[{...data.markers[0],frameIndex:999}]}));
 assert.throws(()=>new CellAnimation({...data,markers:[data.markers[0],data.markers[0]]}));
});
test('피격 시작 마커는 앞선 프레임의 길이만큼 재생 시작을 이동한다',()=>{
 const data=copy(),clip=data.clips[0];
 data.markers=[{clipId:clip.clipId,frameIndex:1,type:'hurtStart'}];
 assert.equal(hurtMarkerOffset(new CellAnimation(data).data,clip.clipId),clip.frames[0].durationMs);
 assert.equal(hurtMarkerOffset({...data,markers:[]},clip.clipId),0);
});
const manifest=JSON.parse(readFileSync('tests/fixtures/cell-animation-v2.json','utf8'));
const copy=()=>structuredClone(manifest.animation);

test('FPS 메타데이터를 검증하되 클립의 프레임 재생 시간은 유지한다',()=>{
 const original=copy(),animation=new CellAnimation({...original,fps:12}),clip=animation.clip('idle','down_left');
 assert.equal(animation.data.fps,12);
 assert.equal(animation.sample(clip,99.9).frame.frameId,'frame.0');
 assert.equal(animation.sample(clip,100).frame.frameId,'frame.1');
 for(const fps of [0,-1,1.5,'12'])assert.throws(()=>new CellAnimation({...original,fps}));
});

test('셀 에셋은 기존 및 새 프로젝트 라이선스를 읽고 미확인 라이선스를 거부한다',()=>{
 for (const licenseId of ['CC-BY-4.0', 'CC-BY-NC-SA-4.0', 'LicenseRef-SLIME-Asset-1.0'])
  assert.doesNotThrow(()=>readCellAsset({...manifest, licenseId}));
 assert.throws(()=>readCellAsset({...manifest, licenseId:'unknown'}), /라이선스/);
});

test('워크플로우 export의 v2 공개 항목을 읽고 정확한 프레임 경계·반복을 재생한다',()=>{
 const asset=readCellAsset(manifest),animation=asset.animation,clip=animation.clip('idle','down_left');
 for(const [time,frame] of [[0,'frame.0'],[99.9,'frame.0'],[100,'frame.1'],[349.9,'frame.1'],[350,'frame.0'],[700,'frame.0']])
  assert.equal(animation.sample(clip,time).frame.frameId,frame);
 assert.equal(animation.sample(clip,350*1e10+100).frame.frameId,'frame.1');
 assert.equal(animation.sample(clip,0).completed,false);
});
test('비반복 종료는 마지막 프레임을 유지하고 명시한 후속 클립은 남은 시간부터 재생한다',()=>{
 const data=copy();for(const c of data.clips)c.loop=false;
 let animation=new CellAnimation(data),clip=animation.clip('idle','down_left');
 assert.equal(animation.sample(clip,350).frame.frameId,'frame.1');
 assert.equal(animation.sample(clip,350).completed,true);
 for(const c of [...data.clips])data.clips.push({...structuredClone(c),clipId:`walk.${c.direction}`,action:'walk',nextClipId:c.clipId});
 animation=new CellAnimation(data);clip=animation.clip('walk','down_left');
 assert.equal(animation.sample(clip,350).clipId,'idle.down_left');
 assert.equal(animation.sample(clip,450).frame.frameId,'frame.1');
 assert.equal(animation.sample(clip,700).completed,true);
});
test('클립 순환의 긴 경과 시간도 단계 수만큼만 계산한다',()=>{
 const data=copy();
 for(const c of [...data.clips]){
  c.loop=false;c.nextClipId=`other.${c.direction}`;
  data.clips.push({...structuredClone(c),clipId:`other.${c.direction}`,action:'other',nextClipId:c.clipId});
 }
 const animation=new CellAnimation(data);
 const sample=animation.sample('idle.down_left',700*1e10+450);
 assert.equal(sample.clipId,'other.down_left');assert.equal(sample.frame.frameId,'frame.1');
});
test('원본 데이터 수정은 컴파일된 재생 상태에 영향을 주지 않는다',()=>{
 const data=copy(),animation=new CellAnimation(data);data.frames[0].anchor.x=99;
 assert.equal(animation.sample('idle.down_left',0).frame.anchor.x,.5);
 assert.throws(()=>animation.data.frames[0].anchor.x=99,TypeError);
 for(const elapsed of [-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>animation.sample('idle.down_left',elapsed));
 assert.throws(()=>animation.clip('unknown','down_left'));assert.throws(()=>animation.sample('unknown',0));
});
test('프레임 밖 앵커도 재생 좌표를 유지한다',()=>{
 const data=copy();data.frames[0].anchor={x:-3,y:8};
 assert.deepEqual(new CellAnimation(data).sample('idle.down_left',0).frame.anchor,{x:-3,y:8});
});
test('잘못된 영역·기준점·시간·방향·참조·종료를 대체하지 않는다',()=>{
 for(const change of [d=>d.frames[0].rect.x=4,d=>d.frames[0].anchor.x=NaN,
  d=>d.clips[0].frames[0].durationMs=0,d=>d.clips[0].frames[0].durationMs=true,
  d=>d.clips.pop(),d=>d.clips[0].direction='north',d=>d.clips[0].frames[0].frameId='missing',
  d=>d.animationId+='\n',d=>d.clips.push(structuredClone(d.clips[0])),d=>d.frames[0].extra=1,d=>d.clips[0].nextClipId='idle.down_right']){
  const data=copy();change(data);assert.throws(()=>new CellAnimation(data));
 }
});
test('공개 manifest의 이전 버전·경로·해시·비공개 필드는 거절한다',()=>{
 for(const change of [d=>d.compatibleSchemaVersion=1,d=>d.files=['../tile.png'],d=>d.hashes={},
  d=>d.assetId+='\n',d=>d.generation={},d=>d.attribution='',d=>d.assetType='TERRAIN_TILE']){
  const data=structuredClone(manifest);change(data);assert.throws(()=>readCellAsset(data));
 }
});
test('시트 해시 검증은 변경된 바이트를 거절하고 원본 버퍼와 독립된 Blob을 반환한다',async()=>{
 const bytes=new TextEncoder().encode('synthetic sheet byte test');
 const hash=createHash('sha256').update(bytes).digest('hex'),filename=hash+'.png';
 const asset=readCellAsset({...manifest,files:[filename],hashes:{[filename]:hash}});
 const blobPromise=verifyCellSheet(asset,bytes.buffer);bytes[0]=0;
 const blob=await blobPromise;assert.equal(await blob.text(),'synthetic sheet byte test');
 await assert.rejects(()=>verifyCellSheet(asset,bytes.buffer),/SHA-256/);
});
function scene(){
 const events=new EventEmitter(),frames=new Map();
 const texture={getSourceImage:()=>({width:4,height:2}),has:key=>frames.has(key),add:(key,...rect)=>{frames.set(key,rect);return {};}};
 const image=new EventEmitter();Object.assign(image,{x:10,y:20,depth:5,setScale(scale){this.scale=scale;return this;},setTexture(key,frame){this.key=key;this.frame=frame;return this;},setOrigin(x,y){this.origin={x,y};return this;},destroy(){this.emit('destroy');}});
 return {events,time:{now:0},textures:{exists:()=>true,get:()=>texture},add:{image:()=>image},frames,image,texture};
}
test('Phaser 어댑터는 발 위치·깊이·배율을 보존하고 이미지 제거 시 update를 해제한다',()=>{
 const s=scene(),animation=new CellAnimation(copy()),actor=new CellActor(s,'sheet',animation,{x:10,y:20,scale:.5,action:'idle',direction:'down_left'});
 assert.equal(s.frames.size,4);assert.deepEqual(actor.image.origin,{x:.5,y:1});
 s.time.now=100;s.events.emit('update',100);assert.match(actor.image.frame,/frame.1$/);
 actor.play('idle','down_left');assert.match(actor.image.frame,/frame.1$/);
 actor.play('idle','down_left',true);assert.match(actor.image.frame,/frame.0$/);
 assert.equal(actor.image.x,10);assert.equal(actor.image.y,20);assert.equal(actor.image.depth,5);assert.equal(actor.image.scale,.5);
 actor.image.destroy();assert.equal(s.events.listenerCount('update'),0);assert.equal(s.events.listenerCount('shutdown'),0);
 assert.throws(()=>actor.play('idle','down_left'));actor.destroy();
});
test('Phaser 장면 종료 시 어댑터가 정리되고 누락·크기 불일치 시트를 거절한다',()=>{
 const animation=new CellAnimation(copy()),options={x:0,y:0,scale:1,action:'idle',direction:'down_left'};
 const s=scene();new CellActor(s,'sheet',animation,options);s.events.emit('shutdown');assert.equal(s.events.listenerCount('update'),0);
 const missing=scene();missing.textures.exists=()=>false;assert.throws(()=>new CellActor(missing,'sheet',animation,options));
 const wrong=scene();wrong.texture.getSourceImage=()=>({width:5,height:2});assert.throws(()=>new CellActor(wrong,'sheet',animation,options));
 assert.equal(wrong.events.listenerCount('update'),0);
});

test('재확정 이력은 v1 시트에만 허용하고 알 수 없는 필드는 거절한다',()=>{
  const sheet={...copy(),version:'v1',historyId:'job-1'};
  assert.equal(new CellAnimation(sheet).data.historyId,'job-1');
  for(const change of [{version:'v2'},{historyId:''},{historyId:3},{unknown:1}])
    assert.throws(()=>new CellAnimation({...sheet,...change}));
});

function loadRestSheet(cachedWidth){
 const load=new EventEmitter(),requests=[],errors=[],images=new Map();
 const key='resting-human',height=768;
 const asset={key,url:'http://localhost/rest.png?t=123',animation:{data:{
  animationId:'human.rest',version:'v1',sheet:{width:1022,height},
 }}};
 const textures={
  exists:id=>images.has(id),get:id=>images.get(id),remove:id=>images.delete(id),
  renameTexture(from,to){images.set(to,images.get(from));images.delete(from);},
 };
 const image=width=>({getSourceImage:()=>({width,height})});
 if(cachedWidth)images.set(key,image(cachedWidth));
 load.image=(id,url)=>requests.push({id,url:new URL(url)});
 preloadActorSheets({load,textures},[asset],error=>errors.push(error));
 function receive(width){
  const {id}=requests.at(-1);
  images.set(id,image(width));
  load.emit('filecomplete',id,'image');
 }
 return {load,requests,errors,images,receive,key};
}

test('휴식 시트가 같은 경로에서 잘리면 새 크기로 요청하고 이전 PNG는 한 번만 다시 받는다',()=>{
 const {load,requests,errors,images,receive,key}=loadRestSheet();
 assert.equal(requests[0].url.searchParams.get('sheet'),'v1-1022x768');
 assert.equal(requests[0].url.searchParams.get('t'),'123');
 receive(1792);
 assert.equal(images.size,0);
 assert.notEqual(requests[1].id,key);
 assert.ok(requests[1].url.searchParams.has('retry'));
 receive(1022);
 load.emit('complete');
 assert.equal(load.listenerCount('filecomplete'),0);
 assert.equal(requests.length,2);
 assert.deepEqual([...images.keys()],[key]);
 assert.equal(images.get(key).getSourceImage().width,1022);
 assert.deepEqual(errors,[]);
});

test('맵 재진입 시 기존 휴식 텍스처의 크기를 확인하고 재요청도 다르면 초기화 전에 오류를 보고한다',()=>{
 const valid=loadRestSheet(1022);
 assert.equal(valid.requests.length,0);
 const {requests,errors,images,receive}=loadRestSheet(1792);
 assert.equal(images.size,0);
 receive(1792);
 assert.equal(requests.length,1);
 assert.equal(images.size,0);
 assert.equal(errors.length,1);
 assert.match(errors[0].message,/resting-human.*human.rest@v1.*1022×768.*1792×768/);
});
