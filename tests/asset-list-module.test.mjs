import {assetCatalog} from '../scripts/asset-catalog.mjs';
import {parse} from 'yaml';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAssetListModule,buildMaterialFrameModule} from '../scripts/asset-list-module.mjs';
test('타일 목록을 정적 import로 변환하고 중복 경로 별칭을 유지한다',()=>{
 const currentModuleText=buildAssetListModule('firstTileSource: assets/tiles/terrain/non-road/a.png\nsecondTileSource: assets/tiles/terrain/non-road/a.png','/asset-root');
 assert.equal((currentModuleText.match(/import registeredTileAsset/g)||[]).length,2);
 assert.match(currentModuleText,/"firstTileSource": registeredTileAsset0/);
 assert.match(currentModuleText,/"secondTileSource": registeredTileAsset1/);
});
test('중복 키·경로 이탈·자료형 오류·빈 목록을 거절한다',()=>{
 for(const currentInvalidYaml of ['tile: assets/tiles/a.png\ntile: assets/tiles/b.png','tile: ../secret.png','tile: 12','- assets/tiles/a.png','{}'])assert.throws(()=>buildAssetListModule(currentInvalidYaml,'/asset-root'));
});
test('현재 지형 목록의 전체 경로가 로더 계약을 충족한다',()=>{
 const currentYamlText=readFileSync(new URL('../src/game/terrain/terrain.asset-list.yaml',import.meta.url),'utf8');
 const moduleText=buildAssetListModule(currentYamlText,'/asset-root');
 const root=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
 const active=new Set(assetCatalog(root).assets.filter(entry=>entry.source.lifecycle_status!=='retired').map(entry=>entry.path));
 for(const path of Object.values(parse(currentYamlText))){
  assert.ok(active.has(path),path);
  assert.ok(moduleText.includes(JSON.stringify('/asset-root/'+path)),path);
 }
});

test('공통 재질 매핑은 중복 코드·프레임과 잘못된 YAML을 거절한다',async()=>{
 for(const currentInvalidYaml of ['grass: grass\ngrass: flowers','grass: same\nflowers: same','grass: 12','[]','{}'])assert.throws(()=>buildMaterialFrameModule(currentInvalidYaml));
 const currentModuleText=buildMaterialFrameModule('grass: grass\nflowers: flowers');
 const currentLoadedModule=await import('data:text/javascript;base64,'+Buffer.from(currentModuleText).toString('base64'));
 assert.deepEqual(currentLoadedModule.default,{grass:'grass',flowers:'flowers'});
});


test('월드맵 썸네일은 정적 import로 만들고 중복·경로 이탈·잘못된 규격을 거절한다',async()=>{
 const {buildWorldThumbnailModule}=await import('../scripts/asset-list-module.mjs');
 const currentValidDocument={schema_version:1,maps:{meadow:{managementId:'image.ui.world-map.meadow',version:'v1',path:'assets/ui/world-map/thumbnails/meadow-v1.png',sha256:'a'.repeat(64),width:256,height:256}}};
 assert.match(buildWorldThumbnailModule(JSON.stringify(currentValidDocument),'/assets'),/import worldThumbnailImage0/);
 for(const currentInvalidValues of [{path:'../escape.png'},{width:128},{managementId:'image.ui.world-map.other'},{unexpected:true}]){
  const currentInvalidDocument=structuredClone(currentValidDocument);Object.assign(currentInvalidDocument.maps.meadow,currentInvalidValues);
  assert.throws(()=>buildWorldThumbnailModule(JSON.stringify(currentInvalidDocument),'/assets'));
 }
 assert.throws(()=>buildWorldThumbnailModule('schema_version: 1\nschema_version: 1\nmaps: {}','/assets'));
});

test('지형지물 목록과 스프라이트 잠금은 폐기본을 제외하고 동일한 빌보드 원본을 사용한다',()=>{
 const assetRepositoryRoot=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
 const scenerySourceText=readFileSync(new URL('../src/game/terrain/scenery.asset-list.yaml',import.meta.url),'utf8');
 const sceneryAssetPaths=parse(scenerySourceText);
 const spriteLockEntries=parse(readFileSync(new URL('../sprite-assets.lock.yaml',import.meta.url),'utf8')).files;
 const activeAssetRecords=new Map(assetCatalog(assetRepositoryRoot).assets
  .filter(currentAssetRecord=>currentAssetRecord.source.lifecycle_status!=='retired')
  .map(currentAssetRecord=>[currentAssetRecord.path,currentAssetRecord]));
 buildAssetListModule(scenerySourceText,assetRepositoryRoot);
 for(const currentLockEntry of spriteLockEntries){
  assert.equal(activeAssetRecords.get(currentLockEntry.source_path)?.sha256,currentLockEntry.sha256,currentLockEntry.path);
 }
 for(const [currentTextureName,currentSourcePath] of Object.entries(sceneryAssetPaths)){
  const activeAssetRecord=activeAssetRecords.get(currentSourcePath);
  assert.ok(activeAssetRecord,currentSourcePath);
  if(!currentSourcePath.startsWith('assets/billboards/'))continue;
  const logicalSpritePath='assets/structures/'+currentTextureName.replaceAll('_','-')+'.png';
  assert.deepEqual(spriteLockEntries.filter(currentLockEntry=>currentLockEntry.path===logicalSpritePath),
   [{path:logicalSpritePath,source_path:currentSourcePath,sha256:activeAssetRecord.sha256}]);
 }
 const activeDryingBed=activeAssetRecords.get(sceneryAssetPaths.town_saltford_shallow_drying_bed_v1);
 assert.equal(activeDryingBed?.managementId,'image.scenery.town-saltford-shallow-drying-bed-v1');
 assert.equal(activeDryingBed.version,'v1');
});
