import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {build} from 'esbuild';

// 실제 연출·타임라인·배치·설정 코드를 실행하고 그래픽 장치와 에셋 로더만 격리한다.
const currentModuleStubs={
 '../animation/idleActors':`
 const currentAnimationData={animationId:'fixture',version:'v1',sheet:{width:10,height:10},frames:[{frameId:'body',rect:{x:0,y:0,width:10,height:10},anchor:{x:3,y:9}}],clips:[{clipId:'idle',action:'idle',get frames(){return globalThis.__battleFixtureIdleFrames??[{durationMs:100},{durationMs:100}];}}]};
 const animation={data:currentAnimationData,sample:()=>({frame:currentAnimationData.frames[0]})};
 export const ACTOR_IDLE_ASSETS=Object.fromEntries(['human','beast'].map(currentActorKind=>[currentActorKind,{key:currentActorKind,url:'fixture.png',animation}]));
 export const BOARD_IDLE_ASSETS=ACTOR_IDLE_ASSETS;
 export function createActorIdleImage(currentRenderScene,currentActorKind,currentActorPosition,currentDisplayHeight){return currentRenderScene.add.image(currentActorPosition.x,currentActorPosition.y,currentActorKind).setScale(currentDisplayHeight/10);}
 export function updateActorIdleFrame(currentRenderImage){currentRenderImage.setOrigin(.3,.9);}
 `,
 '../animation/facing':`export function resolveActorArtworkDirection(){return 'down_left';}`,
 '../terrain/sizes':`export function actorSize(currentUnitRecord){return {scale:currentUnitRecord?.sizeScale??1};}`,
 '../mapViewportRendering':`export function readMapViewportStatus(){return 'active';}`,
 './actionEffects':`export const BATTLE_BACKGROUND_TEXTURE_KEY='forest-background'; export const BATTLE_HEALING_TEXTURE_KEY='healing',BATTLE_IMPACT_TEXTURE_KEY='impact';`,
 '../animation/humanSlash':`export const HUMAN_SLASH_BODY_HEIGHT=80; export const humanAttackHeight=()=>80; export const HUMAN_HURT_ASSET={key:'player-hurt-main',clip:{frames:[]}}; export const HUMAN_PARRY_ASSET={key:'parry',animation:{data:{clips:[]}}}; export const HUMAN_STRONG_STRIKE_ASSET={key:'strong-strike',animation:{data:{clips:[]}}}; export const HUMAN_THRUST_ASSET={key:'thrust',animation:{data:{clips:[]}}}; export const HUMAN_RISING_SLASH_ASSET={key:'rising-slash',animation:{data:{clips:[]}}}; export const HUMAN_HEAVY_SLASH_ASSET={key:'heavy-slash',animation:{data:{clips:[]}}}; export const HUMAN_PUSH_KICK_ASSET={key:'push-kick',animation:{data:{clips:[]}}}; export const HUMAN_SLASH_ASSET={key:'slash',animation:{data:{clips:[]}}};`,
 '../animation/humanReady':`
 const frame={frameId:'body',rect:{x:0,y:0,width:10,height:10},anchor:{x:3,y:9}};
 const data={animationId:'fixture',version:'v1',sheet:{width:10,height:10},frames:[frame],clips:[{clipId:'idle',action:'idle',frames:[{frameId:'body',durationMs:100},{frameId:'body',durationMs:100}]}]};
 export const HUMAN_READY_BODY_HEIGHT=10; export const HUMAN_READY_ASSET={key:'human',url:'ready.png',animation:{data,sample:()=>({frame})}};`,
 '../animation/monsterAttack':`export const MONSTER_ATTACK_ASSETS={}, MONSTER_HURT_ASSETS={}, MONSTER_READY_ASSETS={}; export function getMonsterAttackClip(){} export function getMonsterHurtDuration(){return 0} export function updateMonsterActionFrame(){return false}`,
 '../animation/monsterBattleAssets':`export function battleMonsterKind(kind){return kind}`,
 './battleShadow':`export function resolveBattleSpriteShadow(){return {width:.48,height:.1,opacity:.45}}`,
 '../../i18n':`export function t(key){return {'battle.resultMiss':'빗나감','battle.resultImmune':'무효'}[key]??key}`,
 phaser:'export default {};',
};
const {outputFiles:currentRendererBundle}=await build({stdin:{contents:"export {storyActorHeight} from './src/game/story-actors.ts'; export {companionBattleSheets} from './src/game/animation/companionBattle.ts'; export {BattleActionPresentation} from './src/game/battle/actionPresentation.ts'; export {saveBattleActionSettings,resumeBattleActions,skipPendingBattleActions,readBattleActionSettings} from './src/game/battle/actionSettings.ts';",resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'esm',define:{'import.meta.url':'"file:///game/module.js"'},plugins:[{
 name:'isolated-render-device',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/.*/},currentImportRecord=>Object.hasOwn(currentModuleStubs,currentImportRecord.path)?{path:currentImportRecord.path,namespace:'renderer-stub'}:undefined);
 currentBuildContext.onLoad({filter:/.*/,namespace:'renderer-stub'},currentModuleRecord=>({contents:currentModuleStubs[currentModuleRecord.path],loader:'ts'}));
 currentBuildContext.onResolve({filter:/\.yaml\?raw$/},currentImportRecord=>({path:resolve(currentImportRecord.resolveDir,currentImportRecord.path.replace('?raw','')),namespace:'yaml-text'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'yaml-text'},async currentModuleRecord=>({contents:await readFile(currentModuleRecord.path,'utf8'),loader:'text'}));
 }}]});
const {storyActorHeight,companionBattleSheets,BattleActionPresentation,saveBattleActionSettings,resumeBattleActions,skipPendingBattleActions,readBattleActionSettings}=await import(`data:text/javascript;base64,${Buffer.from(currentRendererBundle[0].text).toString('base64')}`);
const currentOpaquePixels=new Uint8ClampedArray(400).fill(255);
globalThis.document={hidden:false,createElement:()=>({width:10,height:10,getContext:()=>({drawImage(){},getImageData(){return {data:currentOpaquePixels};}})})};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:false})};

function createRendererFixture(currentFixtureOptions={}){
 const companion=companionBattleSheets(currentFixtureOptions.companion);
 const targetCompanionSheets=companionBattleSheets(currentFixtureOptions.targetCompanion);
 const sheets=new Map([...Object.values(companion??{}),...Object.values(targetCompanionSheets??{})].map(sheet=>[sheet.key,sheet.animation.data.sheet]));
 const currentSceneRecord={children:{list:[]},game:{canvas:{dataset:{}}},cameras:{main:{width:currentFixtureOptions.viewportWidth??800,height:currentFixtureOptions.viewportHeight??600,zoom:currentFixtureOptions.cameraZoom??1,getWorldPoint(x=0,y=0){return {x:x/this.zoom,y:y/this.zoom}}}},textures:{exists:key=>key==='human'||key==='beast'||(key==='slash'&&currentFixtureOptions.loadPlayerSlash)||sheets.has(key),get:key=>({getSourceImage:()=>sheets.get(key)??({width:10,height:10}),has:()=>false,add:()=>true})}};
 function createRenderObject(currentObjectKind,currentPositionX=0,currentPositionY=0,currentTextureKey=''){
  const currentObjectRecord={scene:currentSceneRecord,kind:currentObjectKind,x:currentPositionX,y:currentPositionY,texture:currentTextureKey,visible:true,scaleX:1,scaleY:1,rotation:0,flipX:false,originX:.3,originY:.9,frame:{name:'cell:fixture@1:body'},data:{},text:'',alpha:1,
   setCrop(currentCropX,currentCropY,currentCropWidth,currentCropHeight){this.crop={x:currentCropX,y:currentCropY,width:currentCropWidth,height:currentCropHeight};return this;},setResolution(currentTextResolution){this.resolution=currentTextResolution;return this;},setDepth(){return this;},setOrigin(currentOriginX,currentOriginY=currentOriginX){this.originX=currentOriginX;this.originY=currentOriginY;return this;},
   setVisible(currentNextVisible){this.visible=currentNextVisible;return this;},setFlipX(currentNextFlip){this.flipX=currentNextFlip;return this;},
   setScale(currentNextScale){this.scaleX=currentNextScale;this.scaleY=currentNextScale;return this;},setData(currentDataKey,currentDataValue){this.data[currentDataKey]=currentDataValue;return this;},getData(currentDataKey){return this.data[currentDataKey];},
   setX(currentNextPosition){this.x=currentNextPosition;return this;},setPosition(currentNextX,currentNextY){this.x=currentNextX;this.y=currentNextY;return this;},
   children:[],width:20,height:20,add(child){this.children.push(child);child.parentContainer=this;return this;},setTexture(key,name){this.texture=key;this.frame.name=name;return this;},setText(currentNextText){this.text=currentNextText;return this;},setAlpha(currentNextAlpha){this.alpha=currentNextAlpha;return this;},setDisplaySize(){return this;},clear(){this.shield=null;return this;},fillPoints(){return this;},strokePoints(points){this.shield=points;return this;},fillStyle(){return this;},fillEllipse(){return this;},fillRoundedRect(){return this;},lineStyle(){return this;},strokeRoundedRect(){return this;},addAt(child,index){this.children.splice(index,0,child);child.parentContainer=this;return this;},
   destroy(){for(const child of this.children)child.destroy();currentSceneRecord.children.list=currentSceneRecord.children.list.filter(currentChildObject=>currentChildObject!==this);this.scene=null;},
  };
  currentSceneRecord.children.list.push(currentObjectRecord);return currentObjectRecord;
 }
 currentSceneRecord.add={rectangle:(...currentArguments)=>createRenderObject('rectangle',...currentArguments),image:(...currentArguments)=>createRenderObject('image',...currentArguments),text:(currentPositionX,currentPositionY,currentLabelText,currentLabelStyle)=>Object.assign(createRenderObject('text',currentPositionX,currentPositionY),{text:currentLabelText,style:currentLabelStyle}),container:()=>createRenderObject('container'),graphics:()=>createRenderObject('graphics')};
 const currentOriginalObject=createRenderObject('original');
 const currentHiddenObject=createRenderObject('hidden').setVisible(false);
 const currentRendererInstance=new BattleActionPresentation(currentSceneRecord,()=> 'forest-background',()=> 'hero');
 const currentBaseBattle={id:'fixture',status:'ACTIVE',units:[{id:'hero',name:'test',storyCompanion:currentFixtureOptions.companion,automaticPlay:currentFixtureOptions.automaticPlay??false,side:currentFixtureOptions.actorSide??'ally',appearance:currentFixtureOptions.actorAppearance,hp:10,sizeScale:1},{id:'enemy',name:'beast',side:currentFixtureOptions.targetSide??'enemy',appearance:currentFixtureOptions.targetCompanion?'human':'beast',storyCompanion:currentFixtureOptions.targetCompanion,hp:10,sizeScale:currentFixtureOptions.sizeScale??.5}],log:[]};
 currentRendererInstance.synchronizePresentationState(currentBaseBattle,'local-test');
 const currentActionBattle={...currentBaseBattle,log:[{action:'ATTACK',unitId:'hero',targetId:'enemy',damage:2,...currentFixtureOptions.resultOverrides}]};
 currentRendererInstance.synchronizePresentationState(currentActionBattle,'local-test');
 currentRendererInstance.updateActionPresentation(0,false,currentFixtureOptions.settling);
 return {currentSceneRecord,currentOriginalObject,currentHiddenObject,currentRendererInstance,currentActionBattle};
}
function assertRendererRestored(currentTestFixture){
 assert.equal(currentTestFixture.currentRendererInstance.isPresentationActive(),false);
 assert.equal(currentTestFixture.currentSceneRecord.children.list.length,2);
 assert.equal(currentTestFixture.currentOriginalObject.visible,true);
 assert.equal(currentTestFixture.currentHiddenObject.visible,false);
 assert.deepEqual(currentTestFixture.currentSceneRecord.game.canvas.dataset,{});
 currentTestFixture.currentRendererInstance.destroyActionPresentation();
}
test('긴 대기 시트의 자가 회복도 실제 연출에서 효과를 표시하고 화면을 복원한다',()=>{
 globalThis.__battleFixtureIdleFrames=Array.from({length:26},()=>({durationMs:166}));
 try{
  const fixture=createRendererFixture({resultOverrides:{action:'SKILL',targetId:'hero',presentationMotion:'support',healing:5,damage:undefined}});
  assert.equal(fixture.currentOriginalObject.visible,false);
  fixture.currentRendererInstance.updateActionPresentation(140);
  assert.equal(fixture.currentSceneRecord.game.canvas.dataset.battleEffect,'healing');
  fixture.currentRendererInstance.updateActionPresentation(4900);
  assertRendererRestored(fixture);
 }finally{delete globalThis.__battleFixtureIdleFrames;}
});
test('지연된 타격도 실제 렌더러에서 효과·반동을 재생하고 전장 객체만 복원한다',()=>{
 const currentTestFixture=createRendererFixture();
 assert.equal(currentTestFixture.currentOriginalObject.visible,false);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1000);
 const currentImpactImage=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.texture==='impact');
 assert.equal(currentImpactImage.visible,true);assert.equal(currentImpactImage.alpha,1);
 assert.equal(currentTestFixture.currentSceneRecord.game.canvas.dataset.battleEffect,'impact');
 const currentDamageLabel=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.text==='−2');
 const currentTargetImage=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.texture==='beast');
 assert.ok(currentDamageLabel.parentContainer.y+currentDamageLabel.y*currentDamageLabel.parentContainer.scaleY<currentTargetImage.y-9*currentTargetImage.scaleY);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1260);
 assert.equal(currentTestFixture.currentRendererInstance.isPresentationActive(),true);
 currentTestFixture.currentRendererInstance.updateActionPresentation(2050);
 assertRendererRestored(currentTestFixture);
});
test('건너뛰기·크기 변경·전투 종료·숨김·시간 초과는 실제 객체와 표시 상태를 복원한다',()=>{
 for(const currentTerminationReason of ['skip','resize','battle-end','hidden','timeout']){
  const currentTestFixture=createRendererFixture();
  if(currentTerminationReason==='skip')currentTestFixture.currentRendererInstance.skipActionPresentation();
  if(currentTerminationReason==='resize'){currentTestFixture.currentSceneRecord.cameras.main.width=700;currentTestFixture.currentRendererInstance.updateActionPresentation(20);}
  if(currentTerminationReason==='battle-end')currentTestFixture.currentRendererInstance.synchronizePresentationState({...currentTestFixture.currentActionBattle,status:'FINISHED'},'local-test');
  if(currentTerminationReason==='hidden'){document.hidden=true;currentTestFixture.currentRendererInstance.updateActionPresentation(20);document.hidden=false;}
  if(currentTerminationReason==='timeout')currentTestFixture.currentRendererInstance.updateActionPresentation(5001);
  assertRendererRestored(currentTestFixture);
 }
});

test('실제 객체의 소형·중형·대형 배율과 같은 진영 지원 배치를 유지한다',()=>{
 for(const currentSizeScale of [.5,1,1.5]){
  const currentTestFixture=createRendererFixture({sizeScale:currentSizeScale});
  const currentActorImages=currentTestFixture.currentSceneRecord.children.list.filter(currentRenderObject=>['human','beast'].includes(currentRenderObject.texture));
  assert.ok(currentActorImages[0].x<currentActorImages[1].x);
  assert.equal(currentActorImages[0].y,currentActorImages[1].y);
  assert.equal(currentActorImages[0].flipX,true);assert.equal(currentActorImages[1].flipX,false);
  assert.ok(Math.abs(currentActorImages[1].scaleX/currentActorImages[0].scaleX-currentSizeScale)<1e-9);
  currentTestFixture.currentRendererInstance.skipActionPresentation();assertRendererRestored(currentTestFixture);
 }
 const currentTestFixture=createRendererFixture({sizeScale:1.5,actorSide:'enemy',actorAppearance:'beast',targetSide:'enemy',resultOverrides:{action:'SKILL',presentationMotion:'support',healing:3,damage:undefined}});
 const currentActorImages=currentTestFixture.currentSceneRecord.children.list.filter(currentRenderObject=>currentRenderObject.texture==='beast');
 assert.ok(currentActorImages.every(currentRenderObject=>currentRenderObject.x>400));
 currentTestFixture.currentRendererInstance.updateActionPresentation(240);
 assert.equal(currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.texture==='healing').visible,true);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1180);
 assertRendererRestored(currentTestFixture);
});
test('한 렌더 프레임에 소비한 복수 타격의 수치는 한 번씩 보존한다',()=>{
 const currentTestFixture=createRendererFixture({resultOverrides:{presentationHitTimesMs:[0,50,50],presentationHits:[{damage:1},{damage:2},{damage:3}]}});
 currentTestFixture.currentRendererInstance.updateActionPresentation(500);
 const currentResultObjects=currentTestFixture.currentSceneRecord.children.list.filter(currentRenderObject=>['−1','−2','−3'].includes(currentRenderObject.text));
 assert.equal(currentResultObjects.length,3);
 const currentResultRows=currentResultObjects.map(currentRenderObject=>currentRenderObject.parentContainer);
 assert.ok(currentResultRows.every(currentRenderObject=>currentRenderObject.alpha===0));
 currentTestFixture.currentRendererInstance.updateActionPresentation(501);
 const currentInitialPositions=currentResultRows.map(currentRenderObject=>currentRenderObject.y);
 assert.equal(new Set(currentInitialPositions).size,3);
 currentTestFixture.currentRendererInstance.updateActionPresentation(600);
 assert.ok(currentResultRows.every(currentRenderObject=>currentRenderObject.alpha===1));
 currentTestFixture.currentRendererInstance.updateActionPresentation(1450);
 assert.ok(currentResultRows.every((currentRenderObject,currentResultIndex)=>currentRenderObject.alpha>0&&currentRenderObject.alpha<1&&currentRenderObject.y<currentInitialPositions[currentResultIndex]));
 currentTestFixture.currentRendererInstance.updateActionPresentation(1550);
 assertRendererRestored(currentTestFixture);
});

test('재생 시작 중 데이터 오류가 나도 부분 생성 객체와 입력 잠금을 정리한다',()=>{
 const currentTestFixture=createRendererFixture({resultOverrides:{presentationHitTimesMs:[999]}});
 assertRendererRestored(currentTestFixture);
});
test('같은 전투의 연속 액션에서 객체가 누적되지 않고 서버 스냅샷·카메라를 바꾸지 않는다',()=>{
 const currentTestFixture=createRendererFixture();
 const currentOriginalSnapshot=JSON.stringify(currentTestFixture.currentActionBattle);
 currentTestFixture.currentRendererInstance.updateActionPresentation(240);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1550);
 for(let currentActionIndex=1;currentActionIndex<=20;currentActionIndex++){
  const currentExtendedBattle={...currentTestFixture.currentActionBattle,log:Array.from({length:currentActionIndex+1},()=>({...currentTestFixture.currentActionBattle.log[0]}))};
  currentTestFixture.currentRendererInstance.synchronizePresentationState(currentExtendedBattle,'local-test');
  currentTestFixture.currentRendererInstance.updateActionPresentation(currentActionIndex*2000);
  currentTestFixture.currentRendererInstance.updateActionPresentation(currentActionIndex*2000+240);
  currentTestFixture.currentRendererInstance.updateActionPresentation(currentActionIndex*2000+1550);
  assert.equal(currentTestFixture.currentSceneRecord.children.list.length,2);
 }
 assert.equal(JSON.stringify(currentTestFixture.currentActionBattle),currentOriginalSnapshot);
 assert.equal(currentTestFixture.currentSceneRecord.cameras.main.zoom,1);
 assertRendererRestored(currentTestFixture);
});

test('설정 OFF는 재생·대기열을 해제하고 ON 복귀 시 지난 결과를 재생하지 않는다',()=>{
 const currentTestFixture=createRendererFixture();
 assert.equal(readBattleActionSettings().busy,true);
 const currentQueuedBattle={...currentTestFixture.currentActionBattle,log:[...currentTestFixture.currentActionBattle.log,...currentTestFixture.currentActionBattle.log]};
 currentTestFixture.currentRendererInstance.synchronizePresentationState(currentQueuedBattle,'local-test');
 saveBattleActionSettings(false);
 assert.equal(readBattleActionSettings().busy,false);
 assert.equal(currentTestFixture.currentSceneRecord.children.list.length,2);
 currentTestFixture.currentRendererInstance.synchronizePresentationState(currentQueuedBattle,'local-test');
 saveBattleActionSettings(true);
 currentTestFixture.currentRendererInstance.synchronizePresentationState(currentQueuedBattle,'local-test');
 currentTestFixture.currentRendererInstance.updateActionPresentation(1000);
 assertRendererRestored(currentTestFixture);
});
test('세션 변경은 연출을 정리하고 수신한 현재 전투를 새 기준으로 삼는다',()=>{
 const currentTestFixture=createRendererFixture();
 currentTestFixture.currentRendererInstance.synchronizePresentationState(currentTestFixture.currentActionBattle,'reconnected-session');
 currentTestFixture.currentRendererInstance.updateActionPresentation(1000);
 assertRendererRestored(currentTestFixture);
});

test('생성 배경 위에서 거리를 두고 시작하며 근접 공격만 간격을 좁힌다',()=>{
 for(const currentMotionKind of ['melee','ranged','support']){
  const currentTestFixture=createRendererFixture({resultOverrides:{presentationMotion:currentMotionKind,...(currentMotionKind==='support'?{healing:2,damage:undefined}:{})}});
  assert.ok(currentTestFixture.currentSceneRecord.children.list.some(currentRenderObject=>currentRenderObject.texture==='forest-background'));
  assert.equal(currentTestFixture.currentSceneRecord.children.list.some(currentRenderObject=>currentRenderObject.kind==='rectangle'),true);
  const currentActorImages=currentTestFixture.currentSceneRecord.children.list.filter(currentRenderObject=>['human','beast'].includes(currentRenderObject.texture));
  const currentInitialActorX=currentActorImages[0].x;
  const currentInitialTargetX=currentActorImages[1].x;
  const currentInitialBodyGap=(currentInitialTargetX-3*currentActorImages[1].scaleX)-(currentInitialActorX+3*currentActorImages[0].scaleX);
  assert.ok(currentInitialBodyGap>=800*.18-1);
  currentTestFixture.currentRendererInstance.updateActionPresentation(240);
  if(currentMotionKind==='melee')assert.ok(currentActorImages[0].x>currentInitialActorX+50);
  else assert.equal(currentActorImages[0].x,currentInitialActorX);
  assert.equal(currentActorImages[0].y,currentActorImages[1].y);
  currentTestFixture.currentRendererInstance.skipActionPresentation();assertRendererRestored(currentTestFixture);
 }
});

test('서로 다른 타격의 숫자는 이전 숫자의 수명과 고정 좌표를 갱신하지 않는다',()=>{
 const currentTestFixture=createRendererFixture({resultOverrides:{presentationHitTimesMs:[0,150],presentationHits:[{damage:4},{damage:7}]}});
 currentTestFixture.currentRendererInstance.updateActionPresentation(140);
 currentTestFixture.currentRendererInstance.updateActionPresentation(240);
 const currentFirstLabel=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.text==='−4').parentContainer;
 const currentFirstPosition=currentFirstLabel.x;
 currentTestFixture.currentRendererInstance.updateActionPresentation(290);
 const currentSecondLabel=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.text==='−7').parentContainer;
 assert.equal(currentFirstLabel.alpha,1);assert.equal(currentSecondLabel.alpha,0);
 assert.equal(currentFirstLabel.x,currentFirstPosition);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1190);
 assert.equal(currentFirstLabel.scene,null);
 assert.ok(currentSecondLabel.alpha>0);
 currentTestFixture.currentRendererInstance.updateActionPresentation(1550);
 assertRendererRestored(currentTestFixture);
});

test('화면 배율이 달라도 연출의 화면상 크기·피격점은 유지하고 카메라를 보존한다',()=>{
 const currentScreenMeasurements=[];
 for(const currentCameraZoom of [.5,1,2]){
  const currentTestFixture=createRendererFixture({cameraZoom:currentCameraZoom});
  currentTestFixture.currentRendererInstance.updateActionPresentation(240);
  currentTestFixture.currentRendererInstance.updateActionPresentation(241);
  const currentTargetImage=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.texture==='beast');
  const currentHitCoordinates=currentTestFixture.currentSceneRecord.game.canvas.dataset.battleHitPoint.split(',').map(Number);
  const currentDamageLabel=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.text==='−2');
  const currentScreenFontSize=parseFloat(currentDamageLabel.style.fontSize)*currentDamageLabel.parentContainer.scaleX*currentCameraZoom;
  assert.equal(currentScreenFontSize,24);
  assert.equal(currentDamageLabel.resolution,1);
  currentScreenMeasurements.push([currentTargetImage.x*currentCameraZoom,currentTargetImage.y*currentCameraZoom,currentTargetImage.scaleX*currentCameraZoom,...currentHitCoordinates.map(currentCoordinateValue=>currentCoordinateValue*currentCameraZoom)]);
  currentTestFixture.currentRendererInstance.skipActionPresentation();
  assert.equal(currentTestFixture.currentSceneRecord.cameras.main.zoom,currentCameraZoom);
  assertRendererRestored(currentTestFixture);
 }
 for(const currentMeasurements of currentScreenMeasurements)currentMeasurements.forEach((currentMeasurementValue,currentMeasurementIndex)=>assert.ok(Math.abs(currentMeasurementValue-currentScreenMeasurements[1][currentMeasurementIndex])<.02));
});

test('연출 대기열 초과는 원인을 기록하고 입력과 전장 표시를 회복한다',()=>{
 const currentTestFixture=createRendererFixture();
 const currentOverflowBattle={...currentTestFixture.currentActionBattle,log:Array.from({length:70},(_,currentResultIndex)=>({...currentTestFixture.currentActionBattle.log[0],executionId:'overflow:'+currentResultIndex}))};
 currentTestFixture.currentRendererInstance.synchronizePresentationState(currentOverflowBattle,'local-test');
 assertRendererRestored(currentTestFixture);
});

test('빗나감과 무효는 접촉 효과 없이 확정 표식만 표시한다',()=>{
 for(const currentOutcomeValue of ['miss','immune']){
  const currentTestFixture=createRendererFixture({resultOverrides:{presentationVersion:1,presentationHits:[{id:'result:0',targetId:'enemy',outcome:currentOutcomeValue}]}});
  currentTestFixture.currentRendererInstance.updateActionPresentation(240);
  assert.equal(currentTestFixture.currentSceneRecord.game.canvas.dataset.battleEffect,undefined);
  const currentOutcomeLabel=currentTestFixture.currentSceneRecord.children.list.find(currentRenderObject=>currentRenderObject.text===(currentOutcomeValue==='miss'?'빗나감':'무효'));
  assert.ok(currentOutcomeLabel);
  currentTestFixture.currentRendererInstance.updateActionPresentation(340);
  assert.equal(currentOutcomeLabel.alpha,1);
  currentTestFixture.currentRendererInstance.updateActionPresentation(1550);
  assertRendererRestored(currentTestFixture);
 }
});

test('자동전투는 수동 연출과 같은 타격·복원 순서를 절반의 시간에 재생한다',()=>{
 for(const currentPlaybackSpeed of [1,2]){
  const currentTestFixture=createRendererFixture({automaticPlay:currentPlaybackSpeed===2});
  currentTestFixture.currentRendererInstance.updateActionPresentation(240/currentPlaybackSpeed);
  assert.equal(currentTestFixture.currentSceneRecord.game.canvas.dataset.battleEffect,'impact');
  currentTestFixture.currentRendererInstance.updateActionPresentation(1200/currentPlaybackSpeed);
  assert.equal(currentTestFixture.currentRendererInstance.isPresentationActive(),false);
  currentTestFixture.currentRendererInstance.updateActionPresentation(2000);
  assertRendererRestored(currentTestFixture);
 }
});

test('적대 사람과 아군 몬스터도 진영과 독립적으로 외형을 선택한다',()=>{
 for(const [actorSide,actorAppearance] of [['enemy','human'],['ally','beast']]){
  const fixture=createRendererFixture({actorSide,actorAppearance,targetSide:actorSide==='ally'?'enemy':'ally'});
  const images=fixture.currentSceneRecord.children.list.filter(object=>['human','beast'].includes(object.texture));
  assert.equal(images[0].texture,actorAppearance);
  fixture.currentRendererInstance.skipActionPresentation();
  assertRendererRestored(fixture);
 }
});

test('전투의 공격자와 피격자는 필드와 같은 키 비율을 한 번만 적용한다',()=>{
 for(const currentCompanionId of ['raon','mire']){
  const currentTestFixture=createRendererFixture({companion:currentCompanionId,targetCompanion:'doyun'});
  const currentSceneImages=currentTestFixture.currentSceneRecord.children.list;
  const currentAttackerSheets=companionBattleSheets(currentCompanionId);
  const currentDefenderSheets=companionBattleSheets('doyun');
  const currentAttackerImage=currentSceneImages.find(item=>item.texture===currentAttackerSheets.ready.key);
  const currentDefenderImage=currentSceneImages.find(item=>item.texture===currentDefenderSheets.ready.key);
  const expectedRelativeHeight=storyActorHeight(currentCompanionId,80)/storyActorHeight('doyun',80);
  const currentDefenderHeight=currentDefenderImage.scaleY*currentDefenderSheets.ready.bodyHeight;
  for(const currentActionTime of [0,400]){
   if(currentActionTime)currentTestFixture.currentRendererInstance.updateActionPresentation(currentActionTime);
   const currentAttackerSheet=currentActionTime?currentAttackerSheets.attack:currentAttackerSheets.ready;
   assert.equal(currentAttackerImage.texture,currentAttackerSheet.key);
   assert.ok(Math.abs(currentAttackerImage.scaleY*currentAttackerSheet.bodyHeight/currentDefenderHeight-expectedRelativeHeight)<1e-6);
   assert.equal(currentDefenderImage.getData('actorDisplayHeight'),currentDefenderHeight);
  }
  currentTestFixture.currentRendererInstance.skipActionPresentation();
  assertRendererRestored(currentTestFixture);
 }
});

test('라온과 미레는 전투 준비에서 전용 공격으로 전환할 때 신장과 발 위치를 유지한다',()=>{
 for(const companion of ['mire','raon','unknown']){
  const fixture=createRendererFixture({companion});
  const sheets=companionBattleSheets(companion);
  const image=fixture.currentSceneRecord.children.list.find(entry=>entry.texture===(sheets?.ready?.key??sheets?.idle.key??'human'));
  assert.ok(image);
  if(companion!=='unknown')assert.ok(sheets?.idle && sheets?.walk);
  if(sheets?.attack){
   const height=image.scaleX*sheets.ready.bodyHeight;
   const originalGroundPosition=image.y;
   fixture.currentRendererInstance.updateActionPresentation(400);
   assert.equal(image.texture,sheets.attack.key);
   assert.equal(image.y,originalGroundPosition);
   assert.ok(Math.abs(image.scaleX*sheets.attack.bodyHeight-height)<1e-6);
  }
  fixture.currentRendererInstance.skipActionPresentation();
  assertRendererRestored(fixture);
 }
});

test('동료 프로필의 원화 방향은 진영별 대기와 공격에 동일하게 적용된다',()=>{
  const {ready}=companionBattleSheets('mire');
  const original=ready.direction;
  try{
    for(const direction of ['down_left','down_right']){
      ready.direction=direction;
      for(const actorSide of ['ally','enemy']){
        const fixture=createRendererFixture({companion:'mire',actorSide,targetSide:actorSide==='ally'?'enemy':'ally'});
        const image=fixture.currentSceneRecord.children.list.find(entry=>entry.texture===ready.key);
        const mirror=(direction==='down_left')===(actorSide==='ally');
        assert.equal(image.flipX,mirror);
        fixture.currentRendererInstance.updateActionPresentation(400);
        assert.equal(image.flipX,mirror);
        fixture.currentRendererInstance.skipActionPresentation();
      }
    }
  }finally{ready.direction=original;}
});

for(const currentCompanionId of ['doyun','raon','mire']) test(currentCompanionId+'의 야외 대기는 유지하고 전투에서는 준비 동작 15장을 반복한다',()=>{
  const currentBattleSheets=companionBattleSheets(currentCompanionId);
  assert.equal(currentBattleSheets.idle.animation.data.animationId,'character.'+currentCompanionId+'.idle');
  const currentReadySheet=currentBattleSheets.ready;
  assert.equal(currentReadySheet.animation.data.animationId,'character.'+currentCompanionId+'.ready');
  assert.equal(currentReadySheet.clip.frames.length,15);
  assert.equal(currentReadySheet.clip.loop,true);
  assert.equal(currentReadySheet.clip.frames.reduce((sum,frame)=>sum+frame.durationMs,0),2500);
  const currentBattleFixture=createRendererFixture({companion:currentCompanionId});
  assert.ok(currentBattleFixture.currentSceneRecord.children.list.some(item=>item.texture===currentReadySheet.key));
  currentBattleFixture.currentRendererInstance.skipActionPresentation();
  assertRendererRestored(currentBattleFixture);
});

test('재접속 대기 중 타격 시간과 추가 공격을 보존하고 복구 후 한 번씩 표시한다',()=>{
 const currentTestFixture=createRendererFixture();
 const {currentRendererInstance,currentActionBattle,currentSceneRecord}=currentTestFixture;
 currentRendererInstance.updateActionPresentation(100,true);
 const nextBattleSnapshot={...currentActionBattle,log:[...currentActionBattle.log,{...currentActionBattle.log[0],executionId:'second'}]};
 currentRendererInstance.synchronizePresentationState(nextBattleSnapshot,'local-test');
 currentRendererInstance.updateActionPresentation(40100,true);
 assert.equal(currentSceneRecord.game.canvas.dataset.battleEffect,undefined);
 currentRendererInstance.updateActionPresentation(40100,false);
 currentRendererInstance.updateActionPresentation(41000);
 assert.equal(currentSceneRecord.game.canvas.dataset.battleEffect,'impact');
 currentRendererInstance.updateActionPresentation(41700);
 currentRendererInstance.synchronizePresentationState(nextBattleSnapshot,'local-test');
 currentRendererInstance.updateActionPresentation(41800);
 currentRendererInstance.updateActionPresentation(42800);
 assert.equal(currentSceneRecord.game.canvas.dataset.battleEffect,'impact');
 currentRendererInstance.updateActionPresentation(43850);
 assertRendererRestored(currentTestFixture);
});

test('걷기와 전용 공격이 없는 다미도 이름과 ID로 같은 대기 시트와 신장을 유지한다',()=>{
 const damiBattleSheets=companionBattleSheets('dami');
 assert.equal(companionBattleSheets('다미'),damiBattleSheets);
 assert.equal(damiBattleSheets.idle.animation.data.animationId,'character.dami.idle');
 for(const [companion,targetCompanion] of [['다미','저장고 포로'],['prisoner','dami']]){
  const fixture=createRendererFixture({companion,targetCompanion,loadPlayerSlash:true});
  const images=fixture.currentSceneRecord.children.list;
  const prisonerIdleSheet=companionBattleSheets('prisoner').idle;
  const damiActorImage=images.find(item=>item.texture===damiBattleSheets.idle.key);
  const prisonerActorImage=images.find(item=>item.texture===prisonerIdleSheet.key);
  let impactTimestamp;
  for(let time=0;time<=6000;time+=50){
   if(time)fixture.currentRendererInstance.updateActionPresentation(time);
   assert.ok(damiActorImage.scene && prisonerActorImage.scene);
   if(fixture.currentSceneRecord.game.canvas.dataset.battleEffect==='impact')impactTimestamp??=time;
   assert.equal(damiActorImage.texture,damiBattleSheets.idle.key);
   assert.equal(prisonerActorImage.texture,prisonerIdleSheet.key);
   const heightRatio=damiActorImage.scaleY*damiBattleSheets.idle.bodyHeight/(prisonerActorImage.scaleY*prisonerIdleSheet.bodyHeight);
   assert.ok(Math.abs(heightRatio-storyActorHeight('dami',80)/storyActorHeight('prisoner',80))<1e-6);
   if(impactTimestamp!==undefined && time>=impactTimestamp+100)break;
  }
  assert.notEqual(impactTimestamp,undefined);
  fixture.currentRendererInstance.skipActionPresentation();
  assertRendererRestored(fixture);
 }
});


test('방어 피격은 일반 폭발을 숨기고 방패와 실피해를 표시한 뒤 정리한다',()=>{
  const fixture=createRendererFixture({resultOverrides:{presentationHits:[{outcome:'guarded',damage:2}]}});
  const {currentRendererInstance:renderer,currentSceneRecord:scene}=fixture;
  renderer.updateActionPresentation(1000);
  assert.equal(scene.game.canvas.dataset.battleEffect,'guard');
  assert.equal(scene.children.list.find(item=>item.texture==='impact').visible,false);
  assert.ok(scene.children.list.some(item=>item.text==='−2'));
  const shield=scene.children.list.find(item=>item.shield);
  assert.equal(shield.shield.length,6);
  assert.ok(shield.shield.every(({x,y})=>Number.isFinite(x)&&Number.isFinite(y)));
  renderer.skipActionPresentation();
  assert.equal(shield.scene,null);
  assertRendererRestored(fixture);
});

test('이동 정착을 기다리는 동안 필드를 유지하고 도착 후 공격을 한 번만 시작한다',()=>{
 const fixture=createRendererFixture({settling:id=>id==='hero'});
 const renderer=fixture.currentRendererInstance;
 assert.equal(renderer.isPresentationActive(),true);
 assert.equal(renderer.isRenderingAction(),false);
 assert.equal(fixture.currentOriginalObject.visible,true);
 renderer.updateActionPresentation(2000,false,id=>id==='enemy');
 assert.equal(renderer.isRenderingAction(),false);
 renderer.updateActionPresentation(2100,false,()=>false);
 assert.equal(renderer.isRenderingAction(),true);
 renderer.updateActionPresentation(2340);
 renderer.updateActionPresentation(4000);
 assertRendererRestored(fixture);
});

test('자동전투 방패는 420ms 유지하고 피해 표시는 필드 복귀 전에 정리한다',()=>{
 const fixture=createRendererFixture({automaticPlay:true,resultOverrides:{presentationHits:[{outcome:'guarded',damage:5}]}});
 const {currentRendererInstance:renderer,currentSceneRecord:scene}=fixture;
 renderer.updateActionPresentation(120);
 renderer.updateActionPresentation(530);
 assert.equal(scene.game.canvas.dataset.battleEffect,'guard');
 renderer.updateActionPresentation(550);
 assert.equal(scene.game.canvas.dataset.battleEffect,undefined);
 assert.ok(scene.children.list.some(item=>item.text==='−5'));
 renderer.updateActionPresentation(700);
 assertRendererRestored(fixture);
});

test('이번 전투 생략 후 늦게 도착한 타격과 결정타는 재생하지 않고 다음 전투는 재생한다',()=>{
 const fixture=createRendererFixture({automaticPlay:true});
 const renderer=fixture.currentRendererInstance;
 const battle=fixture.currentActionBattle;
 const sync=state=>renderer.synchronizePresentationState(state,'local-test');
 try {
  skipPendingBattleActions(battle.id);
  assert.equal(renderer.isPresentationActive(),false);
  assert.equal(readBattleActionSettings().enabled,true);
  const log=[...battle.log];
  for(const executionId of ['late','final']){
   log.push({...battle.log[0],executionId});
   sync({...battle,log:[...log]});
   assert.equal(readBattleActionSettings().busy,false);
   assert.equal(renderer.isPresentationActive(),false);
  }
  const next={...battle,id:'next'};
  sync({...next,log:[]});
  sync(next);
  assert.equal(renderer.isPresentationActive(),true);
 } finally {
  resumeBattleActions(battle.id);
  renderer.destroyActionPresentation();
 }
});

test('재개하면 생략한 로그를 반복하지 않고 새 행동부터 재생한다',()=>{
 const fixture=createRendererFixture();
 const renderer=fixture.currentRendererInstance;
 const battle=fixture.currentActionBattle;
 const log=[...battle.log,{...battle.log[0],executionId:'skipped'}];
 try {
  skipPendingBattleActions(battle.id);
  renderer.synchronizePresentationState({...battle,log},'local-test');
  resumeBattleActions('other');
  assert.equal(readBattleActionSettings().skippedBattleId,battle.id);
  resumeBattleActions(battle.id);
  renderer.synchronizePresentationState({...battle,log},'local-test');
  assert.equal(renderer.isPresentationActive(),false);
  renderer.synchronizePresentationState({...battle,log:[...log,{...battle.log[0],executionId:'fresh'}]},'local-test');
  assert.equal(renderer.isPresentationActive(),true);
 } finally {
  resumeBattleActions(battle.id);
  renderer.destroyActionPresentation();
 }
});

test('연속 공격 사이에 필드가 한 프레임 드러나지 않는다',()=>{
 const fixture=createRendererFixture();
 const {currentRendererInstance:renderer,currentActionBattle:battle,currentSceneRecord:scene}=fixture;
 const first=scene.game.canvas.dataset.battleAction;
 renderer.synchronizePresentationState({...battle,log:[...battle.log,{...battle.log[0]}]},'local-test');
 renderer.updateActionPresentation(240);
 renderer.updateActionPresentation(1550);
 assert.equal(fixture.currentOriginalObject.visible,false);
 assert.ok(scene.game.canvas.dataset.battleAction);
 assert.notEqual(scene.game.canvas.dataset.battleAction,first);
 renderer.updateActionPresentation(1790);
 renderer.updateActionPresentation(3100);
 assertRendererRestored(fixture);
});

test('결정타 마지막 프레임부터 결과 공개까지 연출 또는 전장이 매 갱신마다 보인다',()=>{
 const fixture=createRendererFixture({resultOverrides:{targetHealthDepleted:true}});
 const {currentRendererInstance:renderer,currentSceneRecord:scene,currentOriginalObject:field}=fixture;
 for(let time=0; time<=2500; time+=16){
   renderer.updateActionPresentation(time);
   const stage=scene.children.list.some(item=>item.visible && item.texture==='forest-background');
   assert.ok(field.visible || stage, `${time}ms: 전장과 연출이 모두 숨겨짐`);
 }
 assertRendererRestored(fixture);
});
