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
  assert.equal(saenyeokIdleSheet.clip.frames.length,1);
  assert.match(resolvePlayerPortraitSheet('trace').url,/\/trace\//);
});

test('기본 플레이어와 동행자 ID에는 가람의 기존 대기 애니메이션을 유지한다',()=>{
  const defaultIdleSheet = resolvePlayerPortraitSheet('initial');
  assert.match(defaultIdleSheet.url,/\/garam\//);
  assert.ok(defaultIdleSheet.clip.frames.length>1);
  assert.equal(resolvePlayerPortraitSheet(),defaultIdleSheet);
  assert.equal(resolvePlayerPortraitSheet('kiran'),defaultIdleSheet);
});
