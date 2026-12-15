import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadMapResourceImages} from '../packages/field-renderer/map-resource-loader.mjs';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {buildAssetListModule,buildMaterialFrameModule} from '../scripts/asset-list-module.mjs';
import {parse} from 'yaml';

test('같은 URL을 한 번만 로드하고 키 충돌은 요청 전에 거절한다',async()=>{
 const currentRequestedUrls=[];
 const currentLoadedImages=await loadMapResourceImages([{key:'grass',url:'/grass.png'},{key:'underlay',url:'/grass.png'}],{loadImage:async currentResourceUrl=>{currentRequestedUrls.push(currentResourceUrl);return {url:currentResourceUrl};}});
 assert.deepEqual(currentRequestedUrls,['/grass.png']);assert.equal(currentLoadedImages.grass,currentLoadedImages.underlay);
 await assert.rejects(loadMapResourceImages([{key:'grass',url:'/a'},{key:'grass',url:'/b'}]),/키 충돌/);
});
test('취소된 맵은 이미지 요청과 완료 보고를 하지 않는다',async()=>{
 const currentAbortController=new AbortController();currentAbortController.abort();let currentRequestedCount=0;
 await assert.rejects(loadMapResourceImages([{key:'grass',url:'/grass.png'}],{signal:currentAbortController.signal,loadImage:async()=>{currentRequestedCount++;return {};}}));assert.equal(currentRequestedCount,0);
});
test('일부 리소스 실패는 나머지 진행 중 로딩도 취소한다',async()=>{
 let currentSiblingAborted=false;
 await assert.rejects(loadMapResourceImages([{key:'a',url:'/a'},{key:'b',url:'/b'}],{loadImage:async(currentResourceUrl,currentAbortSignal)=>{
 if(currentResourceUrl==='/a')throw Error('원본 없음');
 return new Promise((resolveLoadResult,rejectLoadResult)=>currentAbortSignal.addEventListener('abort',()=>{currentSiblingAborted=true;rejectLoadResult(Error('취소'));},{once:true}));
 }}),/원본 없음/);assert.equal(currentSiblingAborted,true);
});
test('야외·마을·전장은 실제 사용 지형과 해당 오브젝트만 계획한다',async()=>{
 const {outputFiles}=await build({entryPoints:['packages/field-renderer/map-resource-plan.ts'],bundle:true,write:false,platform:'browser',format:'esm',loader:{'.png':'empty','.webp':'empty','.yaml':'text'},plugins:[{name:'resource-plan-test',setup(currentBuildContext){
 currentBuildContext.onLoad({filter:/field-material-frames\.yaml$/},async currentModuleArguments=>({contents:buildMaterialFrameModule(await readFile(currentModuleArguments.path,'utf8')),loader:'js'}));
 currentBuildContext.onLoad({filter:/\.asset-list\.yaml$/},async currentModuleArguments=>({contents:buildAssetListModule(await readFile(currentModuleArguments.path,'utf8'),resolve('../slime-assets')),loader:'js'}));
 }}]});
 const {collectMapResourceKeys}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
 const currentFieldRecord={id:'old-orchard',terrainRows:['gg'],terrainCodes:{g:'grass',w:'water'},objects:[{kind:'billboard',textureKey:'orchard-tree'}]};
 const currentFieldKeys=collectMapResourceKeys(currentFieldRecord,'field');assert.ok(currentFieldKeys.includes('orchard-tree'));assert.ok(!currentFieldKeys.includes('terrain-source-water'));assert.ok(!currentFieldKeys.includes('waypoint-guide-v1'));
 const currentGrasslessFieldKeys=collectMapResourceKeys({id:'lantern-wood',terrainRows:['a'],terrainCodes:{a:'upland-grass-earth'}},'field');assert.ok(currentGrasslessFieldKeys.includes('terrain-source-grass'));
 const currentBridgeKeys=collectMapResourceKeys({...currentFieldRecord,bridges:[{material:'timber'},{material:'stone'}]},'field');assert.ok(currentBridgeKeys.includes('bridge-timber-components-v2'));assert.ok(currentBridgeKeys.includes('bridge-stone-components-v1'));assert.ok(currentBridgeKeys.includes('bridge-connection-details-v1'));assert.ok(!currentFieldKeys.includes('bridge-connection-details-v1'));assert.ok(!currentFieldKeys.includes('bridge-timber-components-v2'));
 const currentTownKeys=collectMapResourceKeys({...currentFieldRecord,id:'iseulon',objects:[],buildings:[],connections:[{}]},'town');assert.ok(currentTownKeys.includes('terrain-source-iseulon-grass-mud-frame'));assert.ok(currentTownKeys.includes('waypoint-guide-v1'));assert.ok(!currentTownKeys.includes('orchard-tree'));
 const currentSaltfordKeys=collectMapResourceKeys({id:'saltford',terrainRows:['spw'],terrainCodes:{s:'stone',p:'paving',w:'water'}},'town');
 for(const currentRequiredTexture of ['saltford-ashlar-wall-v1','terrain-source-salt-flat-crust-v2','terrain-source-saltford-cream-paving-v1','terrain-source-salt-flat-calm-brine-v1'])assert.ok(currentSaltfordKeys.includes(currentRequiredTexture),currentRequiredTexture);
 const currentSpriteKeys=collectMapResourceKeys({...currentFieldRecord,id:'iseulon',objects:[],buildings:[{id:'iseulon-guild',facilityKind:'guild',sprite:{textureKey:'town-iseulon-guild-v1'}}]},'town');assert.ok(currentSpriteKeys.includes('town-iseulon-guild-v1'));assert.ok(!currentSpriteKeys.some(currentTextureKey=>/building-wall|wood-wall|stonewarm/.test(currentTextureKey)));assert.ok(!currentSpriteKeys.includes('town-reedhaven-guild-v1'));
 const currentBattleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'grass',column:0,row:0},{terrain:'rock',column:1,row:0}]},'battle');assert.ok(currentBattleKeys.includes('terrain-source-battle-rock-b'));assert.ok(!currentBattleKeys.includes('orchard-tree'));
 const currentObstacleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'rock',column:0,row:0},{terrain:'thicket',column:1,row:0},{terrain:'water',column:2,row:0}],blocked:[{column:0,row:0},{column:1,row:0},{column:2,row:0}]},'battle');
 assert.ok(currentObstacleKeys.includes('quarry-weathered-boulders-v1'));assert.ok(currentObstacleKeys.includes('bramble-variant-1-v1'));
 const currentUnblockedKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'rock',column:0,row:0}],blocked:[]},'battle');assert.ok(!currentUnblockedKeys.includes('quarry-weathered-boulders-v1'));
 const currentTreeBaseKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'tree-base',column:0,row:0}],blocked:[{column:0,row:0}]},'battle');
 assert.ok(currentTreeBaseKeys.includes('terrain-source-grass'));assert.ok(currentTreeBaseKeys.includes('old-stump-v1'));
 const currentCactusKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'cactus',column:0,row:0}],blocked:[{column:0,row:0}]},'battle');
 assert.ok(currentCactusKeys.includes('quarry-weathered-boulders-v1'));
 const currentCinderCells=Array.from({length:12},(_,column)=>({column,row:0,terrain:'boulder'}));
 const currentCinderKeys=collectMapResourceKeys({id:'cinder-path-field-1',sourceMapId:'cinder-path',cells:currentCinderCells,blocked:currentCinderCells},'battle');
 assert.ok(!currentCinderKeys.includes('cinder-path-cooled-rocks-v1'));
 assert.ok(!collectMapResourceKeys({id:'other-field',sourceMapId:'grove',cells:currentCinderCells,blocked:currentCinderCells},'battle').includes('cinder-path-cooled-rocks-v1'));
 const currentSharedBattleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'upland-grass-earth',column:0,row:0}],objects:[{kind:'billboard',textureKey:'orchard-tree'}],groundOverrides:[{textureKey:'orchard-floor'}]},'battle');
 assert.ok(currentSharedBattleKeys.includes('terrain-source-upland-grass-earth-v1'));
 assert.ok(currentSharedBattleKeys.includes('orchard-tree'));assert.ok(currentSharedBattleKeys.includes('orchard-floor'));
 assert.ok(!currentSharedBattleKeys.includes('terrain-source-upland-grass-earth'));
 assert.throws(()=>collectMapResourceKeys({id:'battle',cells:[{terrain:'unknown-material',column:0,row:0}]},'battle'),/재질 코드/);
 assert.throws(()=>collectMapResourceKeys({...currentFieldRecord,terrainRows:['x']},'field'),/지형 코드/);
});

test('전장 장애물은 차단 칸에 나타나며 일반 장식이 차단 표시를 대체하지 않는다',async()=>{
 const {outputFiles:currentBundledFiles}=await build({entryPoints:['src/game/terrain/battleObstacles.ts'],bundle:true,write:false,platform:'browser',format:'esm',loader:{'.yaml':'text'}});
 const {createBattleObstacleRecords}=await import('data:text/javascript;base64,'+Buffer.from(currentBundledFiles[0].text).toString('base64'));
 const currentRegisteredProperties=parse(await readFile('../slime-assets/assets/maps/sprite-display-properties.yaml','utf8')).data;
 const currentFieldCells=[{column:0,row:0,terrain:'rock'},{column:1,row:0,terrain:'thicket'},{column:2,row:0,terrain:'water'},{column:3,row:0,terrain:'rock'},{column:4,row:0,terrain:'boulder'}];
 const currentBlockedPositions=[{column:0,row:0},{column:1,row:0},{column:2,row:0},{column:4,row:0}];
 const currentExistingObjects=[{id:'existing',kind:'decoration',position:{column:4,row:0},textureKey:'existing',displayHeight:100,anchorX:.5,anchorY:1}];
 const currentObstacleRecords=createBattleObstacleRecords(currentFieldCells,currentBlockedPositions,currentExistingObjects);
 assert.deepEqual(currentObstacleRecords.map(currentRecord=>currentRecord.position.column),[0,1,4]);
 const currentClusterCells=Array.from({length:4},(_,currentColumnIndex)=>({column:currentColumnIndex,row:0,terrain:'rock'}));
 const currentClusterObstacles=createBattleObstacleRecords(currentClusterCells,currentClusterCells);
 assert.equal(currentClusterObstacles.length,currentClusterCells.length);
 const currentBoundaryCells=[{column:0,row:4,terrain:'boulder'},{column:0,row:5,terrain:'boulder'}];
 const currentBoundaryRocks=createBattleObstacleRecords(currentBoundaryCells,currentBoundaryCells,[],'old-boundary-gate');
 const currentRoundedCluster=currentBoundaryRocks.filter(record=>record.textureKey==='pebble-shore-rounded-boulders-v1');
 assert.ok(currentRoundedCluster.length>0);
 assert.ok(currentRoundedCluster.every(record=>record.displayHeight===currentRegisteredProperties[record.textureKey].displayHeight));
 assert.equal(createBattleObstacleRecords([{column:1,row:1,terrain:'rock'}],[{column:1,row:1}]).length,1);
 assert.ok(createBattleObstacleRecords([{column:1,row:1,terrain:'tree-base'}],[{column:1,row:1}])[0].textureKey.includes('stump'));
 assert.ok(createBattleObstacleRecords([{column:1,row:1,terrain:'cactus'}],[{column:1,row:1}]).length);
 const currentScatteredCells=Array.from({length:12},(_,currentColumnIndex)=>({column:currentColumnIndex*2,row:0,terrain:'boulder'}));
 assert.ok(new Set(createBattleObstacleRecords(currentScatteredCells,currentScatteredCells).map(currentRecord=>currentRecord.textureKey)).size>1);
 const currentRoundedCell={column:0,row:4,terrain:'boulder'};
 const currentCinderRounded=createBattleObstacleRecords([currentRoundedCell],[currentRoundedCell],[],'cinder-path')[0];
 assert.equal(currentCinderRounded.textureKey,'pebble-shore-rounded-boulders-v1');
 assert.equal(currentCinderRounded?.displayHeight,currentRegisteredProperties[currentCinderRounded.textureKey].displayHeight);
 const currentIsolatedLimestoneCell={column:11,row:4,terrain:'boulder'};
 const currentIsolatedLimestone=createBattleObstacleRecords([currentIsolatedLimestoneCell],[currentIsolatedLimestoneCell])[0];
 assert.equal(currentIsolatedLimestone.textureKey,'quarry-fallen-limestone-v1');
 for(const currentRecord of [...currentObstacleRecords,...currentClusterObstacles,...currentBoundaryRocks,currentCinderRounded,currentIsolatedLimestone]){
  const currentExpectedProperties=currentRegisteredProperties[currentRecord.textureKey];
  assert.equal(currentRecord.billboardBlocksMovement,currentExpectedProperties.billboardBlocksMovement ?? false);
  if (['tile-bottom-center','tile-intersection'].includes(currentExpectedProperties.billboardAnchorMode))
   assert.equal(currentRecord.billboardPlacementAnchor,currentExpectedProperties.anchorY < 0.5 ? 'top' : 'bottom');
  for(const currentPropertyName of ['displayHeight','anchorX','anchorY','billboardAnchorMode','groundFootprintColumns','groundFootprintRows','shadowOffsetColumn','shadowOffsetRow','shadowScaleX','shadowScaleY'])
   assert.equal(currentRecord[currentPropertyName],currentExpectedProperties[currentPropertyName],`${currentRecord.textureKey}: ${currentPropertyName}`);
 }

});
