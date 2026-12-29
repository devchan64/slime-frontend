import {EventEmitter} from 'node:events';
import {resolveGuardDisplayPlacement,projectGuardDisplayCenter} from '@slime/engine/field/guard-placement';
import {test, beforeEach, afterEach} from 'node:test';
let originalWindowDescriptor;
let currentMotionPreference;
beforeEach(() => {
 originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
 currentMotionPreference = {matches:false};
 Object.defineProperty(globalThis, 'window', {configurable:true, value:{matchMedia(mediaQueryValue){
  assert.equal(mediaQueryValue, '(prefers-reduced-motion: reduce)');
  return currentMotionPreference;
 }}});
});
afterEach(() => {
 if(originalWindowDescriptor) Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
 else delete globalThis.window;
});
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile, readdir} from 'node:fs/promises';
const buildingDirectory = 'assets/buildings/';
const buildingFiles = await readdir('../slime-assets/' + buildingDirectory);
function buildingImages(pattern) {
  return Object.fromEntries(buildingFiles.filter(file => pattern.test(file))
    .map(file => ['../../../../slime-assets/' + buildingDirectory + file, file]));
}
const guardImages = buildingImages(/^guard-center-.*-(main|v1)\.png$/);
const towerImages = buildingImages(/^ward-tower-.*-main\.png$/);
import {buildMaterialFrameModule} from '../scripts/asset-list-module.mjs';
const {outputFiles}=await build({stdin:{contents:"export * from './src/game/terrain/guardCenters.ts'; export {MainScene} from './src/game/scenes/MainScene.ts'; export {ACTOR_IDLE_TEXTURES} from './src/game/animation/idleActors.ts'; export {DEFAULT_HUMAN_WALK_ASSET} from './src/game/animation/walkingActors.ts';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(process.cwd()+'/package.json');const testAssetGlob=patterns=>String(patterns).includes('guard-center-') ? "+JSON.stringify(guardImages)+" : String(patterns).includes('ward-tower-') ? "+JSON.stringify(towerImages)+" : {};"},
 loader:{'.yaml':'text','.webp':'empty','.png':'empty'},define:{'import.meta.glob':'testAssetGlob','import.meta.url':'"file:///test/scene.js"'},plugins:[{name:'phaser-double',setup(build){
  build.onLoad({filter:/field-material-frames\.yaml$/},async ({path})=>({contents:buildMaterialFrameModule(await readFile(path,'utf8')),loader:'js'}));
  build.onResolve({filter:/i18n$/},()=>({path:'i18n',namespace:'locale-double'}));
  build.onLoad({filter:/.*/,namespace:'locale-double'},()=>({contents:'export const getLocale = () => "ko"; export const t = currentMessageKey => currentMessageKey;'}));
  build.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'double'}));
  build.onLoad({filter:/.*/,namespace:'double'},()=>({contents:'export default {Scenes:{Events:{SHUTDOWN:"shutdown",DESTROY:"destroy"}},Core:{Events:{POST_RENDER:"postrender"}},Loader:{Events:{FILE_LOAD_ERROR:"loaderror",COMPLETE:"complete"}},Math:{Clamp:(currentZoomValue,minimumZoomValue,maximumZoomValue)=>Math.min(maximumZoomValue,Math.max(minimumZoomValue,currentZoomValue))},Scene:class {time={now:0};},GameObjects:{Image:class {static [Symbol.hasInstance](renderedObjectValue){return renderedObjectValue.type==="Image";}}},Geom:{Point:class {constructor(x,y){this.x=x;this.y=y;}}}};'}));
 }}]});
const {MainScene,ACTOR_IDLE_TEXTURES,DEFAULT_HUMAN_WALK_ASSET,drawGuardCenterSprite}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);


function createIdleTextureDouble() {
 const currentTextureRegistry=new Map([...ACTOR_IDLE_TEXTURES,DEFAULT_HUMAN_WALK_ASSET].map(currentIdleAsset=>{
  const registeredTextureFrames=new Set();
  return [currentIdleAsset.key, {
   getSourceImage:()=>({width:currentIdleAsset.animation.data.sheet.width,height:currentIdleAsset.animation.data.sheet.height}),
   has:idleFrameIdentifier=>registeredTextureFrames.has(idleFrameIdentifier),
   add(idleFrameIdentifier){registeredTextureFrames.add(idleFrameIdentifier);return {};},
  }];
 }));
 return {
  exists:currentTextureKey=>currentTextureRegistry.has(currentTextureKey),
  get:currentTextureKey=>{
   assert.ok(currentTextureRegistry.has(currentTextureKey),`등록되지 않은 테스트 텍스처: ${currentTextureKey}`);
   return currentTextureRegistry.get(currentTextureKey);
  },
 };
}

function setupActorCanvas(t){
 const originalDocumentDescriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
 const canvasContext=new Proxy({}, {get:(_,currentKey)=>currentKey==='getImageData'?()=>({data:new Uint8Array(4)}):()=>{}});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>canvasContext,toDataURL:()=>''})}});
 t.after(()=>{
  if(originalDocumentDescriptor)Object.defineProperty(globalThis,'document',originalDocumentDescriptor);
  else delete globalThis.document;
 });
}

test('실제 씬에서 카메라 밖 개체의 몸체·그림자·이름표와 이동 참조를 함께 해제한다',t=>{
 setupActorCanvas(t);
 const scene=new MainScene(()=>{},()=>{},()=>{}),created=[];
 scene.children={list:[]};scene.events=new EventEmitter();scene.textures=createIdleTextureDouble();
 const make=(x=0,y=0)=>{
  const target={scene,x,y,displayOriginY:1,scaleY:1,depth:0,width:1024,height:1024,texture:{key:"idle-human"},frame:{name:""},data:{get(key){return this[key];}},postFX:{addGlow(){}},events:new EventEmitter(),destroyed:false};
  const proxy=new Proxy(target,{get(o,key){if(key in o)return o[key];return (...args)=>{
   if(key==='setData'){if(typeof args[0]==='object')Object.assign(o.data,args[0]);else o.data[args[0]]=args[1];}
   if(key==='getData')return o.data[args[0]];
   if(key==='setTexture'){o.texture={key:args[0]};o.frame={name:args[1],cutWidth:1,cutHeight:1,source:{image:{}}};}
   if(key==='setOrigin'){o.originX=args[0];o.originY=args[1];}
   if(key==='setPosition'){o.x=args[0];o.y=args[1];}
   if(key==='setDepth')o.depth=args[0];
   if(key==='once')o.events.once(...args);
   if(key==='destroy'){
    assert.equal(o.destroyed,false);o.events.emit('destroy');o.destroyed=true;o.scene=null;
    scene.children.list=scene.children.list.filter(item=>item!==proxy);
   }
   return proxy;
  };}});scene.children.list.push(proxy);created.push(proxy);return proxy;
 };
 scene.add={graphics:()=>make(),image:(x,y)=>{const actorImageDouble=make(x,y);actorImageDouble.type="Image";return actorImageDouble;},text:(x,y)=>make(x,y)};
 scene.project=p=>({x:p.column,y:p.row});scene.depth=()=>100;
 scene.viewSurface={columns:4000,rows:1000};
 scene.state={location:{kind:"FIELD"},battle:null,map:scene.viewSurface,me:{id:"hero"}};
 scene.cameras={main:{scrollX:0,scrollY:0,width:200,height:200,zoom:1}};
 scene.queueSceneActor('near',{position: {column:50,row:50}, color: 0xffffff, label: '주변', active: true, completed: false, motionKey: 'member:near'});
 scene.queueSceneActor('far',{position: {column:3000,row:50}, color: 0xffffff, label: '먼 곳', active: true, completed: false, motionKey: 'member:far'});
 scene.rebuildActorViewport();
 // 몸체·접지 그림자·이름표만 생성하고 외곽선 복제 이미지는 만들지 않는다.
 assert.equal(created.length,3);assert.equal(scene.movingObjects.length,3);
 assert.ok(scene.movingObjects.every(item=>item.key==='member:near'));
 const initial=[...created];scene.cameras.main.scrollX=2900;scene.update();
 assert.ok(initial.every(item=>item.destroyed));assert.equal(scene.events.listenerCount("postupdate"),0);assert.equal(scene.children.list.length,3);
 assert.ok(scene.movingObjects.every(item=>item.key==='member:far'&&!item.object.destroyed));
 scene.cameras.main.scrollX=0;scene.update();
 assert.equal(scene.children.list.length,3);
 assert.ok(scene.movingObjects.every(item=>item.key==='member:near'&&!item.object.destroyed));
 scene.actorCache.clear();assert.equal(scene.children.list.length,0);assert.equal(scene.movingObjects.length,0);assert.equal(scene.events.listenerCount("postupdate"),0);
});

test('실제 씬의 필드 생성·카메라 이동·축소에서 지형 수명과 표시를 갱신한다',t=>{
 setupActorCanvas(t);
 const scene=new MainScene(()=>{},()=>{},()=>{}),created=[];
 const object=(x=0,y=0)=>{
  const target={x,y,data:{},width:1024,height:1024,visible:true,destroyed:false,events:new EventEmitter()};
  const proxy=new Proxy(target,{get(o,key){if(key in o)return o[key];return (...args)=>{
   if(key==='once')o.events.once(...args);
   if(key==='destroy'){assert.equal(o.destroyed,false);o.events.emit('destroy');o.destroyed=true;}
   if(key==='setVisible')o.visible=args[0];
   if(key==='setData')o.data[args[0]]=args[1];
   if(key==='getData')return o.data[args[0]];
   if(key==='setTexture'){o.texture={key:args[0]};o.frame={name:args[1]};}
   if(key==='setOrigin'){o.originX=args[0];o.originY=args[1];}
   if(key==='setPosition'){o.x=args[0];o.y=args[1];}
   if(key==='setScale'){o.displayWidth=o.width*args[0];o.displayHeight=o.height*args[0];}
   return proxy;
  };}});created.push(proxy);return proxy;
 };
 scene.add={graphics:()=>object(),image:(x,y)=>object(x,y),mesh:(x,y)=>object(x,y)};
 scene.events=new EventEmitter();scene.events.setMaxListeners(0);scene.scale={displayScale:{x:1}};
 scene.children={list:[]};scene.sys={isActive:()=>false};scene.textures={exists:()=>true,get:key=>({getSourceImage:()=>({src:key})})};
 scene.cameras={main:{scrollX:700,scrollY:15000,width:800,height:600,zoom:1,setBounds(){},removeBounds(){}}};
 const state={me:{id:'hero',position:{column:2,row:2}},location:{id:'map:meadow'},monsters:[],members:[],map:{id:'meadow',columns:1000,rows:1000,startPoint:{column:2,row:2},safeRadius:3,connections:[],blocked:[]},battle:null};
 scene.setState(state);scene.updateTerrain(state,true);
 const first=new Set(scene.terrainObjects);assert.ok(first.size>0&&first.size<6000);
 scene.updateTerrain(structuredClone(state),true);assert.deepEqual(new Set(scene.terrainObjects),first);
 const source=scene.terrainPlan.source;
 for(let turn=1;turn<=4;turn++){
  const before=[...scene.terrainObjects];
  scene.rotation=turn%4;scene.setState(state);scene.updateTerrain(state,true);
  assert.equal(scene.terrainPlan.source,source,'고도 원본은 회전마다 재할당하지 않는다');
  assert.ok(before.every(object=>object.destroyed),'이전 방향의 화면 타일은 모두 교체한다');
  assert.ok(scene.terrainObjects.size>0);
  const current=new Set(scene.terrainObjects);scene.updateTerrain(state,true);
  assert.deepEqual(new Set(scene.terrainObjects),current,'같은 방향·지형은 표시 객체를 유지한다');
 }

 scene.cameras.main.scrollY+=4000;scene.update();
 assert.ok([...first].every(o=>o.destroyed));assert.ok(scene.terrainObjects.size>0&&scene.terrainObjects.size<6000);
 const normal=scene.terrainObjects.size;
 scene.cameras.main.zoom=0.5;scene.update();assert.ok(scene.terrainObjects.size>normal);
 assert.ok([...scene.terrainObjects].every(o=>!o.destroyed&&o.visible));
 scene.updateTerrain(state,false);assert.ok([...scene.terrainObjects].every(o=>!o.visible));
 scene.updateTerrain(state,true);assert.ok([...scene.terrainObjects].every(o=>o.visible));

 // 큰 전장도 지형 불변 재표시에서는 전체 셀 색인을 다시 만들지 않는다.
 let indexed=0;
 const cells=Array.from({length:40000},(_,i)=>({column:i%200,row:Math.floor(i/200),terrain:'grass'}));
 cells.map=function(callback,...args){indexed++;return Array.prototype.map.call(this,callback,...args);};
 const battleState={...state,battle:{field:{columns:200,rows:200,cells},blocked:[],log:[],units:[]}};
 scene.cameras.main.scrollY=0;scene.cameras.main.zoom=1;
 scene.setState(battleState);scene.updateTerrain(battleState,true);assert.equal(indexed,1);
 for(let repeat=0;repeat<20;repeat++)scene.updateTerrain(battleState,true);
 assert.equal(indexed,1,'같은 지형의 반복 표시가 전체 셀 순회를 추가하지 않는다');
 scene.rotation=1;scene.setState(battleState);scene.updateTerrain(battleState,true);assert.equal(indexed,2);
 cells[0].terrain='water';scene.setState(battleState);scene.updateTerrain(battleState,true);assert.equal(indexed,3);
 scene.terrainCache.clear();assert.equal(scene.terrainObjects.size,0);
});

test('실제 씬은 필드 몸체·그림자·이름표를 함께 이동하고 논리 선택 좌표를 유지한다',t=>{
 setupActorCanvas(t);
 const scene=new MainScene(()=>{},()=>{},()=>{});
 scene.children={list:[]};scene.events=new EventEmitter();scene.textures=createIdleTextureDouble();
 const make=(x=0,y=0)=>{
  const object={scene,x,y,displayOriginY:1,scaleY:1,depth:0,width:1024,height:1024,texture:{key:"idle-human"},frame:{name:""},data:{},postFX:{addGlow(){}}};
  const proxy=new Proxy(object,{get(o,key){if(key in o)return o[key];return (...args)=>{
   if(key==='setData'){if(typeof args[0]==='object')Object.assign(o.data,args[0]);else o.data[args[0]]=args[1];}
   if(key==='getData')return o.data[args[0]];
   if(key==='setTexture'){o.texture={key:args[0]};o.frame={name:args[1],cutWidth:1,cutHeight:1,source:{image:{}}};}
   if(key==='setOrigin'){o.originX=args[0];o.originY=args[1];}
   if(key==='setPosition'){o.x=args[0];o.y=args[1];}
   if(key==='setDepth')o.depth=args[0];
   return proxy;
  };}});scene.children.list.push(proxy);return proxy;
 };
 scene.add={graphics:()=>make(),image:(x,y)=>{const actorImageDouble=make(x,y);actorImageDouble.type="Image";return actorImageDouble;},text:(x,y)=>make(x,y)};
 scene.cameras={main:{zoom:2}};
 scene.project=()=>({x:164,y:82});scene.depth=()=>30030;
 scene.viewSurface={columns:4000,rows:1000};
 scene.state={location:{kind:"FIELD"},battle:null,map:scene.viewSurface,me:{id:"hero"}};
 scene.selected={column:3,row:2};
 const now=performance.now();
 scene.fieldMotion.sync('map',[{id:'monster:s',cell:{column:2,row:2},point:{x:100,y:50,depth:30020}}],now);
 scene.fieldMotion.sync('map',[{id:'monster:s',cell:{column:3,row:2},point:{x:164,y:82,depth:30030}}],now);
 scene.drawSceneActor({position: {column:3,row:2}, color: 0xff0000, label: '슬라임', active: false, completed: false, motionKey: 'monster:s'});
 assert.equal(scene.movingObjects.length,3);
 scene.animateFieldActors();
 scene.events.emit('postupdate');
 const currentCharacterImage=scene.children.list.find(currentChild=>currentChild.data.actorIdleKind);
 assert.deepEqual(currentCharacterImage.data.actorSelectionPosition,scene.selected);
 assert.equal(scene.children.list.filter(currentChild=>currentChild.type==='Image').length,1);
 const first=scene.movingObjects[0],offset=first.object.x-first.x;
 assert.ok(offset<0&&offset>=-64);
 for(const item of scene.movingObjects){
  assert.ok(Math.abs(item.object.x-item.x-offset)<.001);
  assert.ok(Math.abs(item.object.y-item.y-offset/2)<.001);
 }
 // 도착 타일이 더 앞쪽이므로 이동 중에도 몸체가 해당 바닥 위에 남는다.
 assert.equal(first.object.depth,first.depth);
 for(const item of scene.movingObjects.filter(item=>item.depth>=scene.annotationDepth()))assert.equal(item.object.depth,item.depth);
 assert.ok(scene.annotationDepth()>30030);
 assert.deepEqual(scene.selected,{column:3,row:2});
 // 같은 실제 장면에서 이미지 재생성 이후에도 이동 트래커의 프레임을 따른다.
 // 가람은 1번 셀에서 걷기를 시작한다. 6fps에서 310ms에는 다음 셀인 2번을 표시한다.
 const continuedMovementTimestamp=performance.now();
 const originalClock=Object.getOwnPropertyDescriptor(globalThis,'performance');
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>continuedMovementTimestamp+310}});
 t.after(()=>Object.defineProperty(globalThis,'performance',originalClock));
 scene.fieldMotion.sync('redrawn',[{id:'monster:s',cell:{column:1,row:2},point:{x:36,y:18,depth:30010}}],continuedMovementTimestamp);
 scene.fieldMotion.sync('redrawn',[{id:'monster:s',cell:{column:2,row:2},point:{x:100,y:50,depth:30020}}],continuedMovementTimestamp);
 scene.fieldMotion.sync('redrawn',[{id:'monster:s',cell:{column:3,row:2},point:{x:164,y:82,depth:30030}}],continuedMovementTimestamp);
 scene.animateFieldActors();
 const originalCharacterImage=scene.movingObjects.find(currentRenderObject=>currentRenderObject.object.type==='Image').object;
 assert.equal(originalCharacterImage.texture.key,DEFAULT_HUMAN_WALK_ASSET.key);
 assert.match(originalCharacterImage.frame.name, /down_right\.2$/);
 scene.drawSceneActor({position: {column:3,row:2}, color: 0xff0000, label: '슬라임', active: false, completed: false, motionKey: 'monster:s'});
 scene.animateFieldActors();
 const currentCharacterImages=scene.movingObjects.filter(currentRenderObject=>currentRenderObject.object.type==='Image');
 assert.equal(currentCharacterImages.length,2);
 assert.equal(currentCharacterImages[1].object.frame.name,originalCharacterImage.frame.name);
});

test('뒤쪽 전투 유닛의 발밑 표시는 앞쪽 유닛의 몸체에 가려진다',t=>{
 setupActorCanvas(t);
 const scene=new MainScene(()=>{},()=>{},()=>{});
 scene.children={list:[]};scene.events=new EventEmitter();scene.textures=createIdleTextureDouble();
 const make=(x=0,y=0)=>{
  const object={scene,x,y,displayOriginY:1,scaleY:1,depth:0,width:1024,height:1024,texture:{key:'idle-human'},frame:{name:''},data:{},postFX:{addGlow(){}}};
  const proxy=new Proxy(object,{get(currentObject,currentKey){if(currentKey in currentObject)return currentObject[currentKey];return (...currentArguments)=>{
   if(currentKey==='setData')currentObject.data[currentArguments[0]]=currentArguments[1];
   if(currentKey==='getData')return currentObject.data[currentArguments[0]];
   if(currentKey==='setTexture'){currentObject.texture={key:currentArguments[0]};currentObject.frame={name:currentArguments[1],cutWidth:1,cutHeight:1,source:{image:{}}};}
   if(currentKey==='setOrigin'){currentObject.originX=currentArguments[0];currentObject.originY=currentArguments[1];}
   if(currentKey==='setDepth')currentObject.depth=currentArguments[0];
   return proxy;
  };}});scene.children.list.push(proxy);return proxy;
 };
 scene.add={graphics:()=>make(),image:(x,y)=>{const currentImage=make(x,y);currentImage.type='Image';return currentImage;},text:(x,y)=>make(x,y)};
 scene.textures.addCanvas=()=>{};
 scene.project=currentPosition=>({x:0,y:currentPosition.row*40});
 scene.depth=currentPosition=>100+currentPosition.row*100;
 scene.cameras={main:{zoom:1}};
 scene.viewSurface={columns:10,rows:10};scene.state={location:{kind:"BATTLE"},battle:{field:scene.viewSurface},map:scene.viewSurface,me:{id:'hero'}};
 scene.drawSceneActor({position: {column:1,row:1}, color: 0xffffff, active: true, rank: 1, completed: false, motionKey: 'battle:rear'});
 scene.drawSceneActor({position: {column:1,row:2}, color: 0xffffff, active: false, rank: 3, completed: false, motionKey: 'battle:front'});
 const activeTurnRings=scene.children.list.filter(currentObject=>currentObject.data.activeTurnRing===true);
 assert.equal(activeTurnRings.length,1);
 const currentCharacterImages=scene.children.list.filter(currentObject=>currentObject.data.actorIdleKind);
 assert.equal(currentCharacterImages.length,2);
 assert.ok(scene.depth({column:1,row:1})<activeTurnRings[0].depth);
 assert.ok(activeTurnRings[0].depth<currentCharacterImages[0].depth,'금색 링은 행동 유닛의 발 아래에 표시한다');
 assert.ok(activeTurnRings[0].depth<currentCharacterImages[1].depth,'뒤쪽 링이 앞쪽 몸체 위에 그려지면 안 된다');
});

test('바위 위 X는 이동 중인 경계조의 얼굴을 피하고 빈 칸이 되면 중앙에 복귀한다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const lines=[];
 scene.add={graphics:()=>({
  setDepth(depth){this.depth=depth;return this;},
  setPosition(x,y){this.x=x;this.y=y;return this;},
  setScale(scale){this.scale=scale;return this;},
  setVisible(visible){this.visible=visible;return this;},
  lineStyle(){return this;},
  lineBetween(...points){lines.push(points);return this;},
 })};
 scene.annotationDepth=()=>10000;
 Object.defineProperty(scene,'currentTileDimensions',{value:{width:160,height:80}});
 const mark=scene.drawBlockedMark({x:120,y:80});
 assert.equal(lines.length,4);
 assert.equal(mark.depth,9999);
 scene.state={battle:{}};
 const guard=x=>({key:'battle:guard',x,y:240,object:{visible:true,getData:key=>key==='actorDisplayHeight'?180:undefined}});
 scene.movingObjects=[guard(280)];
 scene.battleMotion.offset=(_,now)=>({x:now===0?-160:0,y:0});
 assert.deepEqual(scene.placeBlockedMarks(scene.battleBodies(0)),[mark]);
 assert.ok(Math.abs(mark.x-120)>180*0.14+24*mark.scale);
 assert.ok(Math.abs(mark.x-120)/160+0.30*mark.scale<0.5);
 const other=guard(mark.x);
 scene.movingObjects=[guard(120),other];
 scene.placeBlockedMarks(scene.battleBodies(1));
 assert.ok((mark.x-120)*(other.x-120)<0);
 scene.movingObjects.push(guard(mark.x));
 assert.deepEqual(scene.placeBlockedMarks(scene.battleBodies(1)),[]);
 assert.equal(mark.visible,false);
 scene.movingObjects=[guard(280)];
 assert.deepEqual(scene.placeBlockedMarks(scene.battleBodies(1)),[mark]);
 assert.deepEqual([mark.x,mark.y,mark.scale],[120,80,1]);
});

test('필드에서 자기 캐릭터가 보간 이동하면 카메라도 현재 화면 위치를 따라간다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{}),recordedCenters=[];
 scene.state={battle:null,me:{id:'hero',position:{column:3,row:2}}};
 scene.cameras={main:{centerOn:(horizontalPosition,verticalPosition)=>recordedCenters.push({horizontalPosition,verticalPosition})}};
 scene.calculateActorPlacement=()=>({x:164,y:82,depth:0});
 const currentTimestamp=performance.now();
 scene.fieldMotion.sync('map',[{id:'member:hero',cell:{column:2,row:2},point:{x:100,y:50,depth:0}}],currentTimestamp);
 scene.fieldMotion.sync('map',[{id:'member:hero',cell:{column:3,row:2},point:{x:164,y:82,depth:0}}],currentTimestamp);
 scene.followMovingPlayer();
 assert.equal(recordedCenters.length,1);
 assert.ok(recordedCenters[0].horizontalPosition<164);
 assert.ok(recordedCenters[0].verticalPosition<82);
 scene.panStart={};scene.followMovingPlayer();
 assert.equal(recordedCenters.length,1,'드래그 중에는 자동 추적하지 않는다');
});





test('전투 이동은 필드 좌표 대신 본인 유닛의 보간 좌표를 추종한다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const position={column:6,row:4};
 scene.state={me:{id:'hero',position:{column:1,row:1}},battle:{units:[{id:'hero',position}]}};
 scene.battleMotion.isMovementActive=id=>id==='hero';
 scene.battleMotion.offset=()=>({x:-12,y:-4});
 scene.calculateActorPlacement=cell=>{assert.deepEqual(cell,position);return {x:100,y:60};};
 const centers=[];
 scene.cameras={main:{scrollX:-100,scrollY:-50,width:200,height:100,centerOn:(x,y)=>centers.push([x,y])}};
 scene.followMovingPlayer(0);
 scene.followMovingPlayer(240);
 assert.deepEqual(centers,[[0,0],[88,16]]);
});

test('프레임 지연으로 이동이 끝나도 카메라를 최종 좌표에 한 번 동기화한다',()=>{
 const currentSceneInstance=new MainScene(()=>{},()=>{},()=>{});
 const recordedCameraCenters=[];
 currentSceneInstance.state={battle:null,me:{id:'hero',position:{column:3,row:2}}};
 currentSceneInstance.cameras={main:{centerOn:(x,y)=>recordedCameraCenters.push({x,y})}};
 currentSceneInstance.calculateActorPlacement=()=>({x:164,y:82,depth:0});
 const expiredMotionTimestamp=performance.now()-1500;
 currentSceneInstance.fieldMotion.sync('map',[{id:'member:hero',cell:{column:2,row:2},point:{x:100,y:50,depth:0}}],expiredMotionTimestamp);
 currentSceneInstance.fieldMotion.sync('map',[{id:'member:hero',cell:{column:3,row:2},point:{x:164,y:82,depth:0}}],expiredMotionTimestamp);
 currentSceneInstance.cameraFollowPending=true;
 currentSceneInstance.followMovingPlayer();
 currentSceneInstance.followMovingPlayer();
 assert.deepEqual(recordedCameraCenters,[{x:164,y:42}]);
});

test('이동 카메라를 적용한 뒤 지형과 개체 표시 범위를 계산한다',()=>{
 const currentSceneInstance=new MainScene(()=>{},()=>{},()=>{});
 const recordedRenderStages=[];
 currentSceneInstance.cameras={main:{zoom:0}};
 currentSceneInstance.children={list:[]};
 for(const currentMethodName of ['followMovingPlayer','syncTerrainViewport','syncActorViewport','animateFieldActors'])
  currentSceneInstance[currentMethodName]=()=>recordedRenderStages.push(currentMethodName);
 currentSceneInstance.update();
 assert.deepEqual(recordedRenderStages,['followMovingPlayer','syncTerrainViewport','syncActorViewport','animateFieldActors']);
});


test('도시별 경비센터 외형을 발급 접점 옆에 표시하고 미등록 도시는 거절한다',()=>{
 const currentCreatedImages=[];
 const currentSceneDouble={textures:{exists:()=>true},add:{image(currentScreenX,currentScreenY,currentTextureKey){
  const currentImageRecord={width:1200,x:currentScreenX,y:currentScreenY,key:currentTextureKey,setOrigin(){return this},setScale(currentScaleValue){this.scale=currentScaleValue;return this}};
  currentCreatedImages.push(currentImageRecord);return currentImageRecord;
 }}};
 for(const currentCityName of ['iseulon','reedhaven','stonewarm','grainstead','saltford','waterknot','potpass']){
  const currentGuardImage=drawGuardCenterSprite(currentSceneDouble,currentCityName,{x:100,y:200});
  assert.equal(currentGuardImage.key,`guard-center-${currentCityName}`);
  assert.equal(currentGuardImage.x,100);
  assert.ok(currentGuardImage.scale>0);
 }
 assert.equal(currentCreatedImages.length,7);
 const terrainCodes={R:'road',G:'grass'};
 for(const [gate,terrainRows,center] of [
  [{column:1,row:0},['RRR','GGG','GGG'],{column:0.5,row:1.5}],
  [{column:2,row:1},['GGR','GGR','GGR'],{column:0.5,row:0.5}],
 ]){
  const placement=resolveGuardDisplayPlacement(gate,{columns:3,rows:3,terrainCodes,terrainRows});
  assert.deepEqual(placement.position,center);
  assert.equal(placement.cells.length,4);
  assert.ok(placement.cells.every(({column,row})=>terrainRows[row]?.[column]==='G'));
  assert.deepEqual(projectGuardDisplayCenter(placement,({column,row})=>({x:column*80,y:row*40})),
   {x:center.column*80,y:center.row*40});
 }
 assert.throws(()=>drawGuardCenterSprite(currentSceneDouble,'unknown-city',{x:0,y:0}),/미등록/);
});


test('마을·야외·전투의 진입과 시점 복귀는 작은 화면에서도 1배이며 수동 확대가 가능하다',()=>{
 for(const currentFieldKind of ['town','outdoor','battle']) {
  const currentSceneInstance=new MainScene(()=>{},()=>{},()=>{});
  const currentCameraState={width:1280,height:960,zoom:1,setZoom(currentZoomValue){this.zoom=currentZoomValue;},centerOn(){}};
  currentSceneInstance.children={list:[]};
  currentSceneInstance.cameras={main:currentCameraState};
  currentSceneInstance.state={map:{safeTown:currentFieldKind==='town'},me:{position:{column:1,row:1}},
   battle:currentFieldKind==='battle'?{field:{columns:20,rows:20},units:[]}:null};
  currentSceneInstance.project=()=>({x:80,y:40});
  currentSceneInstance.syncActorViewport=()=>{};
  currentSceneInstance.animateFieldActors=()=>{};
  currentSceneInstance.scale={displayScale:{x:2}};
  currentSceneInstance.updateBufferScale();
  currentSceneInstance.cameraFollowPending=true;
  currentSceneInstance.battleFollow={id:'previous',x:0,y:0,started:0};
  currentSceneInstance.focus();
  assert.equal(currentSceneInstance.cameraFollowPending,false);
  assert.equal(currentSceneInstance.battleFollow,undefined);
  assert.equal(currentCameraState.zoom / 2,1,currentFieldKind);
  currentSceneInstance.adjustZoom(0.1);
  assert.ok(currentCameraState.zoom / 2>1,'확대 버튼이 기본 배율보다 작게 되돌리지 않는다');
  const manualZoom = currentCameraState.zoom / 2;
  for (const width of [521, 1280, 640]) {
   currentSceneInstance.scale.displayScale.x=1280/width;
   currentSceneInstance.updateBufferScale();
   assert.ok(Math.abs(currentCameraState.zoom * width / 1280 - manualZoom)<1e-10);
  }
  currentSceneInstance.adjustZoom(-0.5);
  assert.ok(currentCameraState.zoom / 2<1);
  currentSceneInstance.resetCameraView();
  assert.equal(currentCameraState.zoom / 2,1);
 }
});

test('결정타 대기와 재생 중 표시 폭이 변해도 무대 배율을 유지하고 종료 후 수동 줌을 복원한다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const camera={zoom:1.25,setZoom(value){this.zoom=value;}};
 scene.cameras={main:camera};
 scene.scale={displayScale:{x:2}};
 scene.updateBufferScale();
 let busy=true;
 scene.battleActionPresentation={isPresentationActive:()=>busy,updateActionPresentation(){}};
 for(const width of [114,650,800]){
  scene.scale.displayScale.x=1280/width;
  scene.updateBufferScale();
  assert.equal(camera.zoom,2.5);
 }
 busy=false;
 scene.children={list:[]};
 scene.update();
 assert.equal(camera.zoom,2);
 assert.equal(scene.pendingBufferScale,false);
});

test('내 캐릭터 찾기는 정지 상태에서도 현재 배율로 필드와 전투의 본인 위치를 중심에 둔다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const centers=[];
 scene.cameras={main:{zoom:1.5,centerOn:(x,y)=>centers.push([x,y])}};
 scene.calculateActorPlacement=({column,row})=>({x:column*10,y:row*10});
 scene.state={me:{id:'hero',position:{column:2,row:3}},battle:null};
 scene.focusPlayer();
 scene.state.battle={units:[{id:'enemy',position:{column:1,row:1}},{id:'hero',position:{column:5,row:6}}]};
 scene.focusPlayer();
 assert.deepEqual(centers,[[20,-10],[50,20]]);
 assert.equal(scene.cameras.main.zoom,1.5);
});

test('선택 파문 실패 후에도 필수 맵 로딩 실패를 한 번 보고하고 완료 시 감시를 해제한다', t => {
 const failures=[];
 const scene=new MainScene(()=>{},()=>{},(...args)=>failures.push(args));
 scene.load=new EventEmitter();
 const warning=t.mock.method(console,'warn',()=>{});
 t.mock.method(console,'error',()=>{});
 scene.watchPreloadFailures();
 scene.load.emit('loaderror',{key:'field-selection-ripple',type:'spritesheet',xhrLoader:{status:503}});
 assert.match(warning.mock.calls[0].arguments[0],/field-selection-ripple.*status=503/);
 assert.equal(scene.loadFailed,false);
 assert.equal(failures.length,0);
 scene.load.emit('loaderror',{key:'meadow-terrain',type:'image'});
 scene.load.emit('loaderror',{key:'another-terrain',type:'image'});
 assert.equal(scene.loadFailed,true);
 assert.equal(failures.length,1);
 assert.equal(failures[0][1].stage,'asset-load');
 scene.load.emit('complete');
 assert.equal(scene.load.listenerCount('loaderror'),0);
});

test('맵 모서리에서도 축소된 화면의 중앙에 캐릭터 몸이 들어온다',()=>{
 const currentSceneInstance=new MainScene(()=>{},()=>{},()=>{});
 const currentCameraState={width:640,height:480,zoom:0.5,
  setBounds(x,y,width,height){this.bounds={x,y,width,height};},
  centerOn(x,y){
   const {x:left,y:top,width,height}=this.bounds;
   const horizontalViewRadius=this.width/this.zoom/2, verticalViewRadius=this.height/this.zoom/2;
   this.center=[Math.max(left+horizontalViewRadius,Math.min(x,left+width-horizontalViewRadius)),
    Math.max(top+verticalViewRadius,Math.min(y,top+height-verticalViewRadius))];
  }};
 currentSceneInstance.cameras={main:currentCameraState};
 currentSceneInstance.backdropLayer={visible:true,x:0,y:0,displayWidth:900,displayHeight:700};
 currentSceneInstance.state={me:{id:'hero',position:{column:0,row:0}},battle:null};
 currentSceneInstance.storyCameraEnabled=true;
 currentSceneInstance.calculateActorPlacement=()=>({x:410,y:-290});
 currentSceneInstance.focusPlayer();
 assert.deepEqual(currentCameraState.center,[410,-330]);
 assert.equal(currentCameraState.zoom,0.5);
 assert.equal(currentSceneInstance.storyCameraEnabled,false);
});

test('스토리 자동 열기는 본인 이동이 끝난 렌더 이후 한 번만 실행하며 취소할 수 있다',()=>{
 const currentFieldScene=new MainScene(()=>{},()=>{},()=>{});
 const currentGameEvents=new EventEmitter();
 currentFieldScene.game={events:currentGameEvents};
 currentFieldScene.state={me:{id:'hero'},battle:null};
 let currentPlayerMoving=true;
 currentFieldScene.fieldMotion.isMovementActive=id=>id==='member:hero'?currentPlayerMoving:true;
 let storyOpeningCount=0;
 const openStoryPanel=()=>{storyOpeningCount++;};
 const cancelPendingOpening=currentFieldScene.afterPlayerMovement(openStoryPanel);
 cancelPendingOpening();
 currentFieldScene.afterPlayerMovement(openStoryPanel);
 currentGameEvents.emit('postrender');
 assert.equal(storyOpeningCount,0);
 currentPlayerMoving=false;
 currentGameEvents.emit('postrender');
 currentGameEvents.emit('postrender');
 assert.equal(storyOpeningCount,1);
 assert.equal(currentGameEvents.listenerCount('postrender'),0);
});

for (const side of ['ally','enemy']) test(`전투 ${side} 이동 시작 시 스크롤하고 도착 후 카메라를 놓는다`,()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const position={column:4,row:2};
 scene.state={me:{id:'hero'},battle:{units:[{id:'hero'},{id:'walker',position,side}]}};
 scene.battleMotion.isMovementActive=(id,time)=>id==='walker' && time<600;
 scene.battleMotion.offset=(_,time)=>({x:Math.min(time,600)-600,y:0});
 scene.calculateActorPlacement=cell=>{assert.equal(cell,position);return {x:700,y:100};};
 const centers=[];
 scene.cameras={main:{scrollX:-100,scrollY:-50,width:200,height:100,centerOn:(x,y)=>centers.push([x,y])}};
 for (const time of [0,120,240,600,700]) scene.followMovingPlayer(time);
 assert.deepEqual(centers,[[0,0],[110,30],[340,60],[700,60]]);
});

test('전투 연출 종료 뒤 마지막 버퍼만 적용하고 월드 중심과 동일 크기 버퍼를 유지한다',()=>{
 const scene=new MainScene(()=>{},()=>{},()=>{});
 const sizes=[], centers=[];
 scene.scale={width:1280,height:960,setGameSize(width,height){
  sizes.push([width,height]);
  Object.assign(this,{width,height});
 }};
 scene.cameras={main:{width:1280,height:960,scrollX:12,scrollY:-20,centerOn:(x,y)=>centers.push([x,y])}};
 let active=true;
 scene.battleActionPresentation={isPresentationActive:()=>active};
 scene.requestMapBuffer({width:640,height:480});
 scene.resizeMapBuffer();
 assert.equal(sizes.length,0);
 scene.requestMapBuffer({width:832,height:624});
 active=false;
 scene.resizeMapBuffer();
 scene.requestMapBuffer({width:832,height:624});
 scene.resizeMapBuffer();
 assert.deepEqual(sizes,[[832,624]]);
 assert.deepEqual(centers,[[652,460]]);
});

test('한 프레임 안에 같은 위치로 돌아오면 마지막 장면만 준비를 알리고 종료 후에는 알리지 않는다', () => {
  const notifiedLocationIds = [];
  const currentWorldScene = new MainScene(() => {}, currentLocationId => notifiedLocationIds.push(currentLocationId), () => {});
  currentWorldScene.events = new EventEmitter();
  currentWorldScene.game = {events: new EventEmitter()};
  function scheduleSceneLocation(currentLocationId) {
    currentWorldScene.state = {location: {id: currentLocationId}};
    currentWorldScene.scheduleLocationReady(currentLocationId);
  }
  for (const sceneEndEvent of ['shutdown', 'destroy']) {
    currentWorldScene.registerSceneCleanup(() => currentWorldScene.cancelLocationReady());
    scheduleSceneLocation('field');
    scheduleSceneLocation('battle');
    scheduleSceneLocation('field');
    assert.equal(currentWorldScene.game.events.listenerCount('postrender'), 1);
    currentWorldScene.game.events.emit('postrender');
    assert.deepEqual(notifiedLocationIds.splice(0), ['field']);
    scheduleSceneLocation('battle');
    currentWorldScene.events.emit(sceneEndEvent);
    assert.equal(currentWorldScene.game.events.listenerCount('postrender'), 0);
    currentWorldScene.game.events.emit('postrender');
    assert.deepEqual(notifiedLocationIds, []);
    assert.equal(currentWorldScene.events.listenerCount('destroy') + currentWorldScene.events.listenerCount('shutdown'), 0);
  }
});

test('장면에 플레이어가 없으면 전투 이동 경로의 발자국을 그리지 않는다', () => {
  const currentWorldScene = new MainScene(() => {}, () => {}, () => {});
  const currentGameState = {me: {id: 'player'}, battle: {units: []}};
  const currentOverlaySelection = {selectedBattlePath: [{column: 1, row: 2}], playerBattlePosition: undefined};
  assert.doesNotThrow(() => currentWorldScene.drawSelectedRoute(currentGameState, currentOverlaySelection, false));
});
