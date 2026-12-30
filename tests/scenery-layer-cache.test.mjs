import {depotRoom} from '../src/game/battle/battleBackgroundSelection.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {build} from 'esbuild';
import {parse} from 'yaml';
import ts from 'typescript';
// 캐시 검사에 쓰는 일반 소품도 도시 장식의 실제 분기와 배치 보정을 통과한다.
const decorations = await build({
 stdin:{contents:`export {drawCourtyardBend} from './src/game/terrain/cityDecorations';
  export {drawReefWash,coastalScenery,gardenDecorationDisplay} from './src/game/terrain/cityDetails';`,resolveDir:process.cwd()},
 plugins:[{name:'terrain-yaml',setup(builder){
  builder.onLoad({filter:/\.yaml$/},async ({path})=>({contents:JSON.stringify(parse(await readFile(path,'utf8'))),loader:'json'}));
 }}],bundle:true,write:false,platform:'node',format:'esm',
});
const cityDecorations = await import('data:text/javascript;base64,'+Buffer.from(decorations.outputFiles[0].contents).toString('base64'));
const currentSource=ts.createSourceFile('MainScene.ts',await readFile('src/game/scenes/MainScene.ts','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
const currentClass=currentSource.statements.find(currentNode=>ts.isClassDeclaration(currentNode)&&currentNode.name?.text==='MainScene');
const currentMethod=currentClass.members.find(currentNode=>ts.isMethodDeclaration(currentNode)&&currentNode.name.getText(currentSource)==='syncSceneryRenderLayer');
assert.ok(currentMethod);
const currentJavascript=ts.transpileModule('class CacheTest { '+currentMethod.getText(currentSource).replace('private ','')+' }; this.CacheTest=CacheTest;', {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const currentSignatureSource=await readFile('src/game/terrain/renderContentSignature.ts','utf8');
const currentSignatureJavascript=ts.transpileModule(currentSignatureSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const currentSignatureModule={exports:{}};
vm.runInNewContext(currentSignatureJavascript,currentSignatureModule);
test('이동 갱신은 소품·이펙트를 재사용하고 설정과 맵 변경은 다시 만든다',()=>{
 let currentMountCount=0,currentDestroyCount=0;
 const currentDrawnIdentifiers=[];
 const currentContext={...cityDecorations,depotRoom,WARD_TOWER_KIND:'ward-tower',GAME_TOWER_TEXTURE:'tower',GAME_EFFECT_KEYS:{},createRenderContentSignature:currentSignatureModule.exports.createRenderContentSignature,registeredEffectProfiles:{},resolveFieldSceneryPlacement:()=>({screen:{x:1,y:2}}),resolveFieldSceneryDepth:()=>1,resolveMapRenderOptions:()=>({}),drawFieldSceneryObject(currentScene,currentObject){currentDrawnIdentifiers.push(currentObject.id);currentScene.children.list.push({destroy(){currentDestroyCount++;}});},mountTerrainEffectLayer(currentScene,currentMap){if(currentMap.terrainEffects?.length){currentMountCount++;currentScene.children.list.push({destroy(){currentDestroyCount++;}});}}};
 vm.runInNewContext(currentJavascript,currentContext);const currentScene=new currentContext.CacheTest();
 Object.assign(currentScene,{terrainSignature:'map-a',sceneryLayerSignature:'',sceneryLayerObjects:new Set(),sceneryGroups:[],children:{list:[]},terrainPlan:{source:{}},viewPosition:p=>p,viewSurface:{},currentTileDimensions:{width:80,height:40},rotation:0,project:()=>({x:0,y:0})});
 const currentState={map:{objects:[{id:'a',position:{column:1,row:1}}],terrainEffects:[{id:'effect'}],effectProfiles:{a:1}},battle:null};
 currentScene.syncSceneryRenderLayer(currentState);assert.equal(currentMountCount,1);assert.equal(currentScene.sceneryLayerObjects.size,2);
 for(let currentIteration=0;currentIteration<20;currentIteration++)currentScene.syncSceneryRenderLayer(structuredClone(currentState));
 assert.equal(currentMountCount,1);assert.equal(currentDestroyCount,0);
 currentState.map.effectProfiles.a=2;currentScene.children.list=[];currentScene.syncSceneryRenderLayer(currentState);assert.equal(currentMountCount,2);assert.equal(currentDestroyCount,2);
 currentScene.terrainSignature='map-b';currentScene.children.list=[];currentScene.syncSceneryRenderLayer(currentState);assert.equal(currentMountCount,3);assert.equal(currentDestroyCount,4);
 currentState.battle={field:{objects:[{id:'battle-billboard',position:{column:2,row:2}}]}};
 currentScene.children.list=[];currentScene.syncSceneryRenderLayer(currentState);
 assert.equal(currentDrawnIdentifiers.at(-1),'battle-billboard');
 assert.equal(currentScene.sceneryLayerObjects.size,1);assert.equal(currentDestroyCount,6);
});

test('소품 그림자는 연출 중 본체와 함께 숨기되 독립적인 가림 판정에서 제외한다',()=>{
 const shadow={},back={},front={};
 const context={
  ...cityDecorations,depotRoom,WARD_TOWER_KIND:'ward-tower',GAME_TOWER_TEXTURE:'tower',GAME_EFFECT_KEYS:{},createRenderContentSignature:currentSignatureModule.exports.createRenderContentSignature,
  registeredEffectProfiles:{},resolveFieldSceneryPlacement:()=>({screen:{x:0,y:0}}),
  resolveFieldSceneryDepth:()=>1,resolveMapRenderOptions:()=>({}),mountTerrainEffectLayer(){},
  drawFieldSceneryObject(scene){
   scene.children.list.push(back,front,shadow);
   return [back,front];
  }
 };
 vm.runInNewContext(currentJavascript,context);
 const scene=Object.assign(new context.CacheTest(),{
  terrainSignature:'town',sceneryLayerObjects:new Set(),sceneryGroups:[],children:{list:[]},
  terrainPlan:{source:{}},viewPosition:p=>p,currentTileDimensions:{width:80,height:40},rotation:0,project:p=>p
 });
 scene.syncSceneryRenderLayer({map:{objects:[{kind:'billboard',position:{column:2,row:2}}]}});
 const [group]=scene.sceneryGroups;
 assert.deepEqual(group.sprites,[back,front]);
 assert.deepEqual(group.objects,[back,front,shadow]);
});

test('맵 전환 시 관리 도시 탑을 교체하고 배치 원본을 유지한다',()=>{
 const drawnTowerRecords=[];
 const towerTestContext={
  ...cityDecorations,
  depotRoom, WARD_TOWER_KIND:'ward-tower',GAME_TOWER_TEXTURE:'legacy',GAME_EFFECT_KEYS:{},
  createRenderContentSignature:currentSignatureModule.exports.createRenderContentSignature,
  registeredEffectProfiles:{},resolveFieldSceneryPlacement:()=>({screen:{x:0,y:0}}),
  resolveFieldSceneryDepth:()=>1,resolveMapRenderOptions:()=>({}),mountTerrainEffectLayer(){},
  resolveManagedTower:currentMapId=>currentMapId==='meadow'?{key:'iseulon',properties:{anchorY:0.8984375}}:undefined,
  drawFieldSceneryObject(currentGameScene,currentTowerRecord,currentScreenPosition,currentTowerDepth,currentTextureKey){
   drawnTowerRecords.push([currentTextureKey,currentTowerRecord.anchorY]);
  }
 };
 vm.runInNewContext(currentJavascript,towerTestContext);
 const currentGameScene=Object.assign(new towerTestContext.CacheTest(),{
  terrainSignature:'same',sceneryLayerObjects:new Set(),sceneryGroups:[],children:{list:[]},
  terrainPlan:{source:{}},viewPosition:p=>p,currentTileDimensions:{width:80,height:40},rotation:0,project:p=>p
 });
 const originalTowerRecord=Object.freeze({kind:'ward-tower',anchorY:0.8,position:{column:16,row:16}});
 for(const currentMapId of ['meadow','unknown','meadow']){
  currentGameScene.syncSceneryRenderLayer({map:{id:currentMapId,objects:[originalTowerRecord]}});
 }
 assert.deepEqual(drawnTowerRecords,[['iseulon',0.8984375],['legacy',0.8],['iseulon',0.8984375]]);
});
