import {lockedAnimation} from './ledger-fixtures.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadMapResourceImages} from '../packages/field-renderer/map-resource-loader.mjs';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parse} from 'yaml';
import {buildAssetListModule,buildMaterialFrameModule} from '../scripts/asset-list-module.mjs';

test('지형 타일과 수호탑의 소비자 경로는 채택한 v1 원본을 가리킨다',async()=>{
 const maps=parse(await readFile('map-assets.lock.yaml','utf8')).files;
 const sprites=parse(await readFile('sprite-assets.lock.yaml','utf8')).files;
 for(const [files,source,paths] of [
  [maps,'tiles/terrain/road/granite-slab-road-v1.png',['terrain/roads/stone-slab-road-v1.png','terrain/stonewarm-granite-paving.png']],
  [maps,'tiles/terrain/road/marble-circular-road-v1.png',['world/stonewarm/terrain/marble-paving-v1.png']],
  [maps,'tiles/terrain/blocked/ramp-earth-stone-wall-v1.png',['terrain/ramp-earth-stone-wall-v1.png']],
  [sprites,'buildings/ward-tower-v1.png',['structures/ward-tower-v1.png']],
 ]){
  for(const path of paths){
   const matches=files.filter(row=>row.path==='assets/'+path);
   assert.equal(matches.length,1,path);
   assert.equal(matches[0].source_path,'assets/'+source);
  }
 }
});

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
 const {collectMapResourceKeys,addGroundTextureSourceAliases}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
 const garden={id:'waterknot',terrainRows:['d'],terrainCodes:{d:'dry-soil-branches'},objects:[]};
 assert.ok(collectMapResourceKeys(garden,'town').includes('terrain-source-tilled-furrows-v1'));
 assert.ok(!collectMapResourceKeys({...garden,id:'potpass'},'town').includes('terrain-source-tilled-furrows-v1'));
 const currentFieldRecord={id:'old-orchard',terrainRows:['gg'],terrainCodes:{g:'grass',w:'water'},objects:[{kind:'billboard',textureKey:'orchard-tree'}]};
 const currentFieldKeys=collectMapResourceKeys(currentFieldRecord,'field');assert.ok(currentFieldKeys.includes('orchard-tree'));assert.ok(!currentFieldKeys.includes('terrain-source-water'));assert.ok(!currentFieldKeys.includes('waypoint-guide-v1'));
 const cloverKeys=collectMapResourceKeys({
  id:'clover-bank',terrainRows:['gfE'],terrainCodes:{g:'grass',f:'flowers',E:'tilled-furrows'},objects:[],
  groundOverrides:[{position:{column:0,row:0},textureKey:'meadow-dew-grass-main'}],
 },'field');
 assert.ok(cloverKeys.includes('meadow-dew-grass-main'));
 assert.ok(cloverKeys.includes('terrain-source-tilled-furrows-v1'));
 const windrowKeys=collectMapResourceKeys({
  id:'windrow-road',terrainRows:['gHg'],terrainCodes:{g:'grass',H:'dirt-road'},objects:[],
  groundOverrides:[{position:{column:0,row:0},textureKey:'meadow-dew-grass-main'},
                   {position:{column:2,row:0},textureKey:'golden-grain-field-main'}],
 },'field');
 assert.ok(windrowKeys.includes('meadow-dew-grass-main'));
 assert.ok(windrowKeys.includes('golden-grain-field-main'));
 const currentGrasslessFieldKeys=collectMapResourceKeys({id:'lantern-wood',terrainRows:['a'],terrainCodes:{a:'upland-grass-earth'}},'field');assert.ok(currentGrasslessFieldKeys.includes('terrain-source-grass'));
 const currentBridgeKeys=collectMapResourceKeys({...currentFieldRecord,bridges:[{material:'timber'},{material:'stone'}]},'field');
 assert.deepEqual(currentBridgeKeys.filter(key=>key.startsWith('bridge-timber-components-')),['bridge-timber-components-v1']);
 assert.ok(currentBridgeKeys.includes('bridge-stone-components-v1'));assert.ok(currentBridgeKeys.includes('bridge-connection-details-v1'));assert.ok(!currentFieldKeys.includes('bridge-connection-details-v1'));assert.ok(!currentFieldKeys.some(key=>key.startsWith('bridge-timber-components-')));
 const currentTownKeys=collectMapResourceKeys({...currentFieldRecord,id:'iseulon',objects:[],buildings:[],connections:[{}]},'town');assert.ok(currentTownKeys.includes('terrain-source-iseulon-grass-mud-frame'));assert.ok(currentTownKeys.includes('waypoint-guide-v1'));assert.ok(!currentTownKeys.includes('orchard-tree'));
 const currentSaltfordKeys=collectMapResourceKeys({id:'saltford',terrainRows:['spw'],terrainCodes:{s:'stone',p:'paving',w:'water'}},'town');
 for(const currentRequiredTexture of ['saltford-ashlar-wall-v1','terrain-source-salt-flat-crust-v2','terrain-source-saltford-cream-paving-v1','terrain-source-salt-flat-calm-brine-v1'])assert.ok(currentSaltfordKeys.includes(currentRequiredTexture),currentRequiredTexture);
 const currentSpriteKeys=collectMapResourceKeys({...currentFieldRecord,id:'iseulon',objects:[],buildings:[{id:'iseulon-guild',facilityKind:'guild',sprite:{textureKey:'town-iseulon-guild-v1'}}]},'town');assert.ok(currentSpriteKeys.includes('town-iseulon-guild-v1'));assert.ok(!currentSpriteKeys.some(currentTextureKey=>/building-wall|wood-wall|stonewarm/.test(currentTextureKey)));assert.ok(!currentSpriteKeys.includes('town-reedhaven-guild-v1'));
 const currentBattleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'grass',column:0,row:0},{terrain:'rock',column:1,row:0}]},'battle');assert.ok(currentBattleKeys.includes('terrain-source-battle-rock-b'));assert.ok(!currentBattleKeys.includes('orchard-tree'));
 const currentObstacleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'rock',column:0,row:0},{terrain:'thicket',column:1,row:0}],blocked:[{column:0,row:0},{column:1,row:0}]},'battle');
 assert.ok(!currentObstacleKeys.includes('quarry-weathered-boulders-v1'));assert.ok(!currentObstacleKeys.includes('bramble-variant-1-v1'));
 const currentCinderCells=Array.from({length:12},(_,column)=>({column,row:0,terrain:'boulder'}));
 const currentCinderKeys=collectMapResourceKeys({id:'cinder-path-field-1',sourceMapId:'cinder-path',cells:currentCinderCells,blocked:currentCinderCells},'battle');
 assert.ok(!currentCinderKeys.includes('cinder-path-cooled-rocks-v1'));
 const currentExplicitBattleKeys=collectMapResourceKeys({id:'explicit-field',obstacleLayout:'explicit',cells:currentCinderCells,blocked:currentCinderCells,objects:[{kind:'decoration',textureKey:'cinder-path-cooled-rocks-v1'}]},'battle');
 assert.ok(currentExplicitBattleKeys.includes('cinder-path-cooled-rocks-v1'));
 assert.ok(!currentExplicitBattleKeys.includes('quarry-weathered-boulders-v1'));
 assert.ok(!collectMapResourceKeys({id:'other-field',sourceMapId:'grove',cells:currentCinderCells,blocked:currentCinderCells},'battle').includes('cinder-path-cooled-rocks-v1'));
 const currentSharedBattleKeys=collectMapResourceKeys({id:'battle',cells:[{terrain:'upland-grass-earth',column:0,row:0}],objects:[{kind:'billboard',textureKey:'orchard-tree'}],groundOverrides:[{textureKey:'orchard-floor'}]},'battle');
 assert.ok(currentSharedBattleKeys.includes('terrain-source-upland-grass-earth-v1'));
 assert.ok(currentSharedBattleKeys.includes('orchard-tree'));assert.ok(currentSharedBattleKeys.includes('orchard-floor'));
 const currentGroundBattleKeys=collectMapResourceKeys({id:'salt-flat-field-1',obstacleLayout:'explicit',cells:[{terrain:'gravel',column:0,row:0}],groundOverrides:[{textureKey:'salt-flat-crust-v2'}]},'battle');
 const currentGroundSources={'terrain-source-salt-flat-crust-v2':'/salt.png','existing':'/other.png'};
 addGroundTextureSourceAliases(currentGroundSources);
 assert.ok(currentGroundBattleKeys.includes('salt-flat-crust-v2'));
 assert.equal(currentGroundSources['salt-flat-crust-v2'],'/salt.png');
 assert.equal(currentGroundSources.existing,'/other.png');
 const currentMixedSaltKeys=collectMapResourceKeys({id:'brine-bank-field-1',cells:[{terrain:'gravel',column:0,row:0}],groundOverrides:[{textureKey:'salt-flat-mixed-soil-v1'}]},'battle');
 const currentMixedSaltSources={'terrain-source-salt-flat-mixed-soil-v1':'/mixed-salt.png'};
 addGroundTextureSourceAliases(currentMixedSaltSources);
 assert.ok(currentMixedSaltKeys.includes('salt-flat-mixed-soil-v1'));
 assert.equal(currentMixedSaltSources['salt-flat-mixed-soil-v1'],'/mixed-salt.png');
 const currentAshBattleKeys=collectMapResourceKeys({id:'cinder-path-field-3',obstacleLayout:'explicit',cells:[{terrain:'gravel',column:0,row:0}],groundOverrides:[{textureKey:'ash'}]},'battle');
 const currentAshTextureSources={'terrain-source-ash':'/ash.png'};
 addGroundTextureSourceAliases(currentAshTextureSources);
 assert.ok(currentAshBattleKeys.includes('ash'));
 assert.equal(currentAshTextureSources.ash,'/ash.png');
 assert.ok(!currentSharedBattleKeys.includes('terrain-source-upland-grass-earth'));
 assert.throws(()=>collectMapResourceKeys({id:'battle',cells:[{terrain:'unknown-material',column:0,row:0}]},'battle'),/재질 코드/);
 assert.throws(()=>collectMapResourceKeys({...currentFieldRecord,terrainRows:['x']},'field'),/지형 코드/);
});

test('웨이포인트와 슬라임 대기 잠금 경로가 v1 애니메이션을 복원한다',async()=>{
 const spriteLockRecords=parse(await readFile('sprite-assets.lock.yaml','utf8')).files;
 for(const [logicalAnimationPath,originalAnimationPath,expectedAnimationId] of [
  ['assets/structures/waypoint-guide-v1.animation.json','assets/sprites/effects/waypoint/waypoint-guide-v1.animation.json','scenery.waypoint.guide'],
  ['assets/monsters/standing-v1/slime-idle-v1.animation.json','assets/sprites/monsters/standing-v1/down-left-v1/slime-idle-v1.animation.json','monster.slime.idle'],
 ]){
  const matchingAnimationLocks=spriteLockRecords.filter(currentLockEntry=>currentLockEntry.path===logicalAnimationPath);
  assert.deepEqual(matchingAnimationLocks.map(currentLockEntry=>currentLockEntry.source_path),[originalAnimationPath]);
  const currentAnimationData=lockedAnimation(originalAnimationPath);
  assert.equal(currentAnimationData.animationId,expectedAnimationId);
  assert.equal(currentAnimationData.version,'v1');
  assert.equal(currentAnimationData.frames.length,8);
  if(expectedAnimationId==='monster.slime.idle')assert.equal(currentAnimationData.fps,6);
 }
});
