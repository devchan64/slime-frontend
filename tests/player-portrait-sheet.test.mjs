import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const portraitModuleBuild = await build({
  entryPoints:['src/game/animation/playerPortraitSheet.ts'], bundle:true, write:false,
  format:'esm', platform:'node', define:{'import.meta.url':JSON.stringify(import.meta.url)}
});
const {resolvePlayerPortraitSheet} = await import('data:text/javascript;base64,'+
  Buffer.from(portraitModuleBuild.outputFiles[0].contents).toString('base64'));

test('새녘과 트레이스 초상화는 각 주인공의 대기 시트를 사용한다',()=>{
  const saenyeokIdleSheet = resolvePlayerPortraitSheet('saenyeok');
  assert.match(saenyeokIdleSheet.url,/\/saenyeok\/animations\/idle\/idle-main.png$/);
  const traceIdleSheet = resolvePlayerPortraitSheet('trace');
  assert.match(traceIdleSheet.url,/\/trace\//);
  for (const {clip} of [saenyeokIdleSheet,traceIdleSheet]) {
    assert.equal(clip.action,'idle');
    assert.equal(clip.loop,true);
    assert.equal(clip.frames.length,12);
    assert.equal(clip.frames.reduce((sum,step)=>sum+step.durationMs,0),2000);
  }
});

test('기본 플레이어와 동행자 ID에는 가람의 기존 대기 애니메이션을 유지한다',()=>{
  const defaultIdleSheet = resolvePlayerPortraitSheet('initial');
  assert.match(defaultIdleSheet.url,/\/garam\//);
  assert.ok(defaultIdleSheet.clip.frames.length>1);
  assert.equal(resolvePlayerPortraitSheet(),defaultIdleSheet);
  assert.equal(resolvePlayerPortraitSheet('kiran'),defaultIdleSheet);
});

test('오픈월드의 초상화와 전투 외형은 선택한 캐릭터를 따르고 동행자 ID를 신뢰하지 않는다', async () => {
  const result = await build({
    stdin:{contents:`export {playerActorId} from './src/client/worldSeriesContract';
      export {battleCompanionId} from './src/game/battle/unitAppearance';`,resolveDir:process.cwd()},
    bundle:true, write:false, format:'esm', platform:'node'
  });
  const {playerActorId,battleCompanionId} = await import('data:text/javascript;base64,'+
    Buffer.from(result.outputFiles[0].contents).toString('base64'));
  for (const id of ['trace','saenyeok']) {
    const me = {achievementSeasonId:'initial',worldSourceStory:id};
    assert.equal(playerActorId(me),id);
    assert.equal(resolvePlayerPortraitSheet(playerActorId(me)),resolvePlayerPortraitSheet(id));
    assert.equal(battleCompanionId({worldSourceStory:id}),id);
    assert.equal(playerActorId({achievementSeasonId:id}),id);
  }
  assert.equal(playerActorId({worldSourceStory:'initial',achievementSeasonId:'trace'}),undefined);
  assert.equal(battleCompanionId({worldSourceStory:'kiran'}),undefined);
  assert.equal(battleCompanionId({storyCompanion:'kiran'}),'kiran');
});
