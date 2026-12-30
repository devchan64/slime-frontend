import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {build} from 'vite';

async function bundle(entry) {
  const [{output}] = await build({configFile:false, logLevel:'error', build:{
    write:false, minify:false, lib:{entry,formats:['es']},
  }});
  return import('data:text/javascript;base64,'+Buffer.from(output[0].code).toString('base64'));
}

const {parseGuardCenterCatalog} = await bundle('src/game/terrain/guardCenterCatalog.ts');
const style = path => ({path,anchorX:.5,anchorY:.8,displayWidth:96,offsetX:0,offsetY:0});
function catalog() {
  return {
    schema_version:1,
    cities:{iseulon:'iseulon',grainstead:'wood'},
    styles:{
      iseulon:style('assets/buildings/guard-center-iseulon-main.png'),
      wood:style('assets/buildings/guard-center-wood-v1.png'),
    },
  };
}
test('도시 전용 건물과 전환 전 공용 건물을 함께 읽는다',()=>{
  const expected=catalog();
  assert.deepEqual(parseGuardCenterCatalog(JSON.stringify(expected)),expected);
});
test('다른 도시 경비센터의 외형 ID와 경로를 거부한다',()=>{
  const otherCity=catalog();
  otherCity.cities.grainstead='iseulon';
  assert.throws(()=>parseGuardCenterCatalog(JSON.stringify(otherCity)),/소유 도시/);
  const otherPath=catalog();
  otherPath.styles.iseulon.path='assets/buildings/guard-center-grainstead-main.png';
  assert.throws(()=>parseGuardCenterCatalog(JSON.stringify(otherPath)),/외형 필드/);
});
test('실제 카탈로그의 등록 건물마다 이미지 URL을 한 번씩 준비한다',async()=>{
  const {preloadGuardCenterSprites}=await bundle('src/game/terrain/guardCenters.ts');
  const textures=new Map();
  preloadGuardCenterSprites({load:{image(key,url){
    assert.match(url,/^data:image\/png;base64,/);
    assert.ok(!textures.has(key));
    textures.set(key,url);
  }}});
  const root=new URL('../../slime-assets/',import.meta.url);
  const {styles}=parseGuardCenterCatalog(readFileSync(new URL('assets/ui/guard-centers.yaml',root),'utf8'));
  assert.equal(textures.size,Object.keys(styles).length);
  for(const [name,record] of Object.entries(styles)){
    const image=readFileSync(new URL(record.path,root));
    assert.equal(textures.get('guard-center-'+name),'data:image/png;base64,'+image.toString('base64'));
  }
});

test('채석장 돌온재 출구만 길 왼쪽 기단과 오른쪽 문을 사용한다', async () => {
  const {guardApproach} = await bundle('src/game/terrain/guardApproach.ts');
  const map = {id:'broken-quarry', columns:20, rows:32, terrainCodes:{e:'dry-soil-branches',I:'stone-road',K:'angular-quarry-scree'},
    blocked:[], terrainRows:Array(29).fill('e'.repeat(20)).concat(['eeeeeeeeeeeeeeIIIKKK','eeeeeeeeeeeeeeIIIKKK','eeeeeeeeeeeeeeKIIIKK'])};
  const gate={connectionId:'broken-quarry-to-stonewarm',position:{column:16,row:31}};
  const display=guardApproach(map,gate);
  assert.equal(display.flipX,true);
  assert.deepEqual(display.placement.position,{column:12.5,row:30.5});
  assert.deepEqual(gate.position,{column:16,row:31});
  const normal=guardApproach(map,{...gate,connectionId:'other'});
  assert.equal(normal.flipX,false);
  assert.deepEqual(guardApproach({...map,id:'other'},gate),normal);
  map.blocked.push({column:12,row:30});
  assert.deepEqual(guardApproach(map,gate),normal);
});
