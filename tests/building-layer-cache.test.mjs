import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadTerrainTestScene} from './fixtures/terrain-test-scene.mjs';

const {MainScene}=await loadTerrainTestScene([{name:'building-layer-cache',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/citySpriteRendering$/},()=>({path:'buildings',namespace:'building-mock'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'building-mock'},()=>({contents:`export function drawCityBuildingSprite(scene,building){const object={destroy(){scene.disposedCount++;scene.children.list=scene.children.list.filter(value=>value!==object);}};scene.createdCount++;scene.children.list.push(object);return {id:building.id};}`}));
}}]);

test('동일 건물은 상태 갱신에서 재사용하고 지형 변경·전투 진입에서 해제한다',()=>{
 const originalWindowDescriptor=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:false})}});
 try {
  const currentTestScene=new MainScene(()=>{},()=>{},()=>{});
  currentTestScene.children={list:[]};currentTestScene.createdCount=0;currentTestScene.disposedCount=0;
  currentTestScene.surface=()=>({});currentTestScene.annotationDepth=()=>100;currentTestScene.selected=null;
  const currentSceneState={map:{id:'town',buildings:[{id:'guild',origin:{column:2,row:1},width:2,height:2,entrance:{column:2,row:3}}]},battle:null};
  currentTestScene.syncBuildingRenderLayer(currentSceneState);
  currentTestScene.selected={column:2,row:3};
  currentTestScene.syncBuildingRenderLayer(currentSceneState);
  currentTestScene.selected=null;
  for(let updateSequenceIndex=0;updateSequenceIndex<60;updateSequenceIndex++)currentTestScene.syncBuildingRenderLayer(structuredClone(currentSceneState));
  assert.equal(currentTestScene.createdCount,1);assert.equal(currentTestScene.disposedCount,0);
  currentTestScene.terrainSignature='rotation-changed';currentTestScene.syncBuildingRenderLayer(currentSceneState);
  assert.equal(currentTestScene.createdCount,2);assert.equal(currentTestScene.disposedCount,1);
  currentTestScene.syncBuildingRenderLayer({...currentSceneState,battle:{}});
  assert.equal(currentTestScene.disposedCount,2);assert.equal(currentTestScene.children.list.length,0);
 } finally {if(originalWindowDescriptor)Object.defineProperty(globalThis,'window',originalWindowDescriptor);else delete globalThis.window;}
});

test('도시 출구 표식은 FP와 시간 갱신에서 유지하고 위치와 출구 구성이 바뀌면 폐기한다',()=>{
 const originalWindowDescriptor=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:false})}});
 try {
  const currentTestScene=new MainScene(()=>{},()=>{},()=>{});
  const currentExitMarker={active:true};
  const currentCityState={location:{id:1},map:{safeTown:true,connections:[{id:1,column:3,row:4}]},me:{id:2,position:{column:2,row:4},fp:3}};
  currentTestScene.prepareCityExits(currentCityState);
  currentTestScene.cityExitMarkers.set(1,currentExitMarker);
  const initialExitRevision=currentTestScene.cityExitRevision;
  currentTestScene.prepareCityExits({...structuredClone(currentCityState),serverTime:20,me:{...currentCityState.me,fp:4}});
  assert.equal(currentTestScene.cityExitMarkers.get(1),currentExitMarker);
  assert.equal(currentTestScene.cityExitRevision,initialExitRevision);
  for(const changeCityState of [
   ()=>currentCityState.me.position.row++,
   ()=>currentCityState.map.connections[0].column++,
   ()=>currentCityState.epoch=2,
   ()=>currentCityState.battle={}
  ]){
   currentTestScene.cityExitMarkers.set(1,currentExitMarker);
   changeCityState();
   currentTestScene.prepareCityExits(currentCityState);
   assert.equal(currentTestScene.cityExitMarkers.size,0);
  }
 } finally {if(originalWindowDescriptor)Object.defineProperty(globalThis,'window',originalWindowDescriptor);else delete globalThis.window;}
});
