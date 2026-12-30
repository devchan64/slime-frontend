import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/client/worldTracks.ts'],bundle:true,write:false,format:'esm'});
const {visibleTracks} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('흔적 상태는 서버의 30초·90초 경계에서 바뀌고 만료 정각에 사라진다',()=>{
  const offers = [{freshUntil:130,clearUntil:190,expiresAt:280,preciseCost:2}];
  assert.equal(visibleTracks(offers,129.9)[0].freshness,'field.trackFresh');
  assert.equal(visibleTracks(offers,130)[0].freshness,'field.trackClear');
  assert.equal(visibleTracks(offers,190)[0].freshness,'field.trackFaint');
  assert.equal(visibleTracks(offers,279.5)[0].seconds,1);
  assert.equal(visibleTracks(offers,279.5)[0].preciseCost,2);
  assert.deepEqual(visibleTracks(offers,280),[]);
  assert.deepEqual(visibleTracks(undefined,100),[]);
  assert.deepEqual(visibleTracks([{...offers[0],expiresAt:110}],110),[]);
});
