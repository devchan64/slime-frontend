import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  stdin:{contents:`
    export * from './src/game/terrain/exitLabelPick';
    export * from './src/game/terrain/cityEntrancePick';
    export {guideLabelOutline} from '@slime/engine/town';
    export {updateMapPointerGesture} from '@slime/engine/camera/mapPointerGesture';
  `, resolveDir:process.cwd()}, bundle:true, format:'esm', platform:'node', write:false,
});
export const helpers = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const {RenderedExitLabels, registerExitLabel, guideLabelOutline, EXIT_CONNECTION_DATA_KEY} = helpers;

export function fixture(x=0,y=0,scale=1,id='east') {
  const visible = {visible:true, alpha:1, active:true};
  const marker = {...visible, data:{get:key => key === EXIT_CONNECTION_DATA_KEY ? id : undefined}};
  const container = {...visible,parentContainer:marker};
  const matrix = {a:scale,b:0,c:0,d:scale,tx:x,ty:y,
    applyInverse:(px,py) => ({x:(px-x)/scale,y:(py-y)/scale})};
  const plate = {...visible,parentContainer:container,getWorldTransformMatrix:()=>matrix};
  registerExitLabel(plate,container,guideLabelOutline(92,24,5));
  const camera = {width:320,height:240,getWorldPoint:(x,y)=>({x,y}),...visible,renderList:[plate],zoomX:1,zoomY:1,scrollX:0,scrollY:0};
  const labels = new RenderedExitLabels();
  return {labels,camera,plate,marker,container,matrix};
}

test('렌더 완료 뒤 명패 내부만 선택하고 시점·지도·가시성이 변하면 이전 위치를 폐기한다',()=>{
  const {labels,camera,plate,container,marker,matrix} = fixture();
  const exits = [{id:'east',column:31,row:15}];
  const pick = (x=0,y=0,map='starwell',rotation=0) => labels.pick(camera,{map:{id:map,connections:exits}},rotation,{x,y});
  const capture = () => labels.capture(camera,{map:{id:'starwell',connections:exits}},0);
  assert.equal(pick(),undefined);
  capture();
  assert.equal(pick().id,'east');
  assert.ok(pick(44,0));
  assert.equal(pick(45,11.9),undefined);
  assert.equal(pick(47,0),undefined);
  assert.equal(pick(0,0,'ridge'),null);
  assert.equal(pick(0,0,'starwell',1),null);
  for (const object of [plate,container,marker,camera]) {
    object.visible=false;
    assert.equal(pick(),null);
    object.visible=true;
  }
  for (const key of ['zoomX','scrollY']) {
    camera[key]++;
    assert.equal(pick(),null);
    capture();
    assert.ok(pick());
  }
  matrix.tx++;
  assert.equal(pick(),null);
  camera.renderList.push(fixture().plate);
  capture();
  assert.equal(pick(),null);
  camera.renderList=[];
  capture();
  assert.equal(pick(),undefined);
});

test('다른 손가락과 조작창에 가린 해제 위치는 야외 선택에 사용하지 않는다',()=>{
  const canvas={ownerDocument:{elementFromPoint:x=>x===10?canvas:null}};
  const release=event=>helpers.releasedOnCanvas({identifier:17,event},canvas);
  const valid={identifier:17,clientX:10,clientY:20};
  const other={identifier:6,clientX:0,clientY:10};
  assert.equal(release({changedTouches:[other,valid]}),true);
  assert.equal(release({changedTouches:[{...valid,identifier:6},{...other,identifier:17}]}),false);
  assert.equal(release({changedTouches:[{...valid,identifier:6}]}),false);
  for(const event of [undefined,null,{}, {changedTouches:[]}, {changedTouches:null}, other]){
    assert.equal(release(event),false);
  }
  assert.equal(release(valid),true);
});

test('FP만 갱신하면 명패 선택을 유지하고 세대·시점 변경은 이전 명패 안에서만 차단한다',()=>{
  const {labels,camera}=fixture(80,40);
  const gate={id:'east',column:31,row:15,target:'ridge'};
  const state={map:{id:'starwell',connections:[gate]},generation:1,epoch:1,me:{fp:0}};
  const at={x:80,y:40};
  labels.capture(camera,state,0);
  const updated={...state,me:{fp:1},serverTime:1};
  assert.equal(labels.pick(camera,updated,0,at).id,gate.id);
  for(const next of [{...updated,generation:2},{...updated,epoch:2},
    {...updated,map:{...state.map,connections:[{...gate,row:14}]}}]){
    assert.equal(labels.pick(camera,next,0,at),null);
    assert.equal(labels.pick(camera,next,0,{x:0,y:0}),undefined);
  }
  camera.scrollX=200;
  assert.equal(labels.pick(camera,updated,0,at),null);
  assert.equal(labels.pick(camera,updated,0,{x:0,y:0}),undefined);
});

test('도시 명패는 등록된 시설 입구에만 연결하고 재접속·전투 중 이전 판정을 폐기한다', () => {
  const {labels,camera,marker} = fixture(80,40);
  const sampleCityBuilding = {id:'market', facilityKind:'market', entrance:{column:21,row:16}};
  const sampleCityState = {
    map:{id:'town',safeTown:true,connections:[],buildings:[sampleCityBuilding]},generation:1,epoch:1,
  };
  marker.data.get = currentDataKey => currentDataKey === helpers.FACILITY_LABEL_OWNER ? sampleCityBuilding.id : undefined;
  const pickCityLabel = currentGameState => labels.pick(camera,currentGameState,0,{x:80,y:40});
  labels.capture(camera,sampleCityState,0);
  assert.deepEqual(pickCityLabel(sampleCityState), {
    id:'market',target:'market',column:21,row:16,mapId:'town',generation:1,epoch:1,
  });
  for (const changedCityMap of [
    {...sampleCityState.map,buildings:[]},
    {...sampleCityState.map,buildings:[{...sampleCityBuilding,facilityKind:'residence'}]},
    {...sampleCityState.map,connections:[{id:'gate',column:21,row:16}]},
  ]) assert.equal(pickCityLabel({...sampleCityState,map:changedCityMap}),null);
  const reconnectedCityState = {...sampleCityState,epoch:2};
  assert.equal(pickCityLabel(reconnectedCityState),null);
  labels.capture(camera,null,0);
  assert.equal(pickCityLabel(reconnectedCityState),undefined);
  labels.capture(camera,reconnectedCityState,0);
  assert.equal(pickCityLabel(reconnectedCityState).id,sampleCityBuilding.id);
});

test('시설 고리 위에 출구 판이 그려진 부분만 두 후보로 구분한다',()=>{
  const currentLabelFixture = fixture();
  const currentMapCamera = currentLabelFixture.camera;
  const currentFieldLabels = currentLabelFixture.labels;
  const currentBuildingOrigin = {column:2,row:2};
  const currentTownState = {map:{id:'town',safeTown:true,
    buildings:[{id:'shop',origin:currentBuildingOrigin,entrance:{column:3,row:2}}],
    connections:[{id:'east',target:'road',column:6,row:2}]}};
  const currentEntranceMarker = {visible:true,alpha:1,x:0,y:0};
  const currentCityContext = {
    regions:[{position:currentBuildingOrigin,entranceMarker:currentEntranceMarker}],
    project:()=>({x:100,y:100}),
  };
  const pickCoveredBuilding = screenPositionX => currentFieldLabels.pick(
    currentMapCamera,currentTownState,0,{x:screenPositionX,y:0},currentCityContext)?.coveredBuildingId;
  currentMapCamera.renderList=[currentEntranceMarker,currentLabelFixture.plate];
  currentFieldLabels.capture(currentMapCamera,currentTownState,0);
  assert.equal(pickCoveredBuilding(0),'shop');
  assert.equal(pickCoveredBuilding(40),undefined);
  currentMapCamera.renderList.reverse();
  currentFieldLabels.capture(currentMapCamera,currentTownState,0);
  assert.equal(pickCoveredBuilding(0),undefined);
});
