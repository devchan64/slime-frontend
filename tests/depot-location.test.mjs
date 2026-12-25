import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle = await build({
  stdin: {contents: "export * from './src/ui/depotLocation'; export * from './src/ui/TerrainLegend';", resolveDir:process.cwd()},
  bundle:true, write:false, format:'esm', jsx:'automatic', jsxImportSource:'preact',
  plugins:[{name:'translation-keys', setup(ctx) {
    ctx.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'locale'}));
    ctx.onLoad({filter:/.*/,namespace:'locale'},()=>({contents:'export const useTranslation=()=>({t:key=>key});'}));
  }}],
});
const {depotDestination,TerrainLegend} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

for (const [sceneId,key] of [['CS-GARAM-SC0009','app.depotPassage'],['CS-GARAM-SC0011','app.depotCorridor']]) {
  test(sceneId+' 전투 목적지와 실내 범례가 일치한다',()=>{
    const step = {sceneId,op:'battle',region:{}};
    assert.equal(depotDestination(step,false),key);
    assert.equal(depotDestination(step,true),null);
    const [room,help] = TerrainLegend({storySceneId:sceneId}).props.children;
    assert.equal(room.props.children,key);
    assert.equal(help.props.children,'battle.depotFloorHelp');
  });
}

test('창고의 야외 진입과 일반 전투에는 필드 정보를 유지한다',()=>{
  assert.equal(depotDestination({sceneId:'CS-GARAM-SC0009',stepId:'step-02',op:'arrive',region:{}},false),null);
  for (const storySceneId of [undefined,'CS-GARAM-SC0013']) {
    const [tiles,help] = TerrainLegend({storySceneId}).props.children;
    assert.equal(tiles.length,4);
    assert.equal(help.props.children,'field.guidance');
  }
});

test('실내 도착 후에만 심문실·감금실·출구 지점을 안내한다',()=>{
  for (const [sceneId,stepId,key] of [
    ['CS-GARAM-SC0010','step-04','journal.depotDetentionRoom'],
    ['CS-GARAM-SC0012','step-01','journal.depotInterviewRoom'],
    ['CS-GARAM-SC0012','step-02','journal.depotInterviewRoom'],
    ['CS-GARAM-SC0012','step-04','journal.depotCellFront'],
    ['CS-GARAM-SC0012','step-07','journal.depotCourtyardExit'],
  ]) {
    const step = {sceneId,stepId,region:{}};
    assert.equal(depotDestination(step,false),key);
    assert.equal(depotDestination(step,true),null);
    assert.equal(depotDestination({...step,eventMaze:{}},false),null);
  }
});

test('갈대 여울은 전장에 실제 존재하는 타일만 중복 없이 표시한다',()=>{
  const field = {cells:['reed-bed','shallow-water','mud','reed-bed'].map(terrain=>({terrain})),
    environment:{terrainPalette:['grass','flowers']}};
  const [tiles] = TerrainLegend({field,storySceneId:'CS-GARAM-SC0017'}).props.children;
  assert.deepEqual(tiles.map(tile=>tile.props.children[1]),['field.terrainReedBed','field.terrainShallowWater','field.terrainMud']);
  assert.equal(TerrainLegend({field,storySceneId:'CS-GARAM-SC0009'}).props.children[0].props.children,'app.depotPassage');
});

test('타일이 없으면 팔레트를 사용하고 알 수 없는 지형은 초원으로 바꾸지 않는다',()=>{
  const field = {cells:[],environment:{terrainPalette:['stone','stone','unknown','constructor']}};
  const [tiles] = TerrainLegend({field}).props.children;
  assert.deepEqual(tiles.map(tile=>tile.props.children[1]),['field.terrainStone']);
  assert.deepEqual(TerrainLegend({field:{}}).props.children[0],[]);
});
