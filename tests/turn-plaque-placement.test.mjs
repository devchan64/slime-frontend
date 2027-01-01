import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['@slime/engine/battle/turnPlaquePlacement'],bundle:true,write:false,platform:'node',format:'esm'});
const {resolveTurnPlaquePosition} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

test('차단 표시와 다른 번호를 동시에 피하며 필요 없을 때 원래 위치를 유지한다',()=>{
  const place=(placed,marks)=>resolveTurnPlaquePosition(100,100,5,10,1,placed,marks,3,2);
  assert.equal(place([],[]),100);
  assert.equal(place([],[{x:100,y:94}]),92);
  assert.equal(place([{x:92,y:100,halfWidth:5}],[{x:100,y:94}]),108);
  assert.equal(place([],[{x:100,y:120}]),100);
});

test('차단 표시가 커지면 새로 겹치는 순번을 피한다',()=>{
  const currentBlockedMarks=[{x:111,y:94}];
  const currentPlaquePosition=(currentMarkHalfWidth)=>resolveTurnPlaquePosition(100,100,5,10,1,[],currentBlockedMarks,currentMarkHalfWidth,3);
  assert.equal(currentPlaquePosition(3),100);
  assert.ok(currentPlaquePosition(7)<100);
});

test('밀집도가 바뀌어도 순번은 머리 위 같은 높이에서 본인 너비 안에 머문다',async()=>{
  const bundle=await build({entryPoints:['src/game/battle/turnBadge.ts'],bundle:true,write:false,format:'esm'});
  const {placeTurnBadge}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  for (const x of [100,105,124,75,100]) {
    const result=placeTurnBadge(100,80,8,(y,badgesOnly)=>{assert.equal(y,80);return badgesOnly?100:x;});
    assert.deepEqual(result,{x:x===105?105:100,y:80});
  }
  const occupied=[{x:100,y:80,halfWidth:8}];
  const shifted=placeTurnBadge(100,80,8,y=>resolveTurnPlaquePosition(100,y,8,16,1,occupied,[],0,0));
  assert.equal(shifted.y,80);
  assert.equal(Math.abs(shifted.x-100),17);
});

test('새녘 아군 번호는 뒤 아군을 가릴 때만 이동하고 회전·확대 후에도 소유자를 유지한다', async () => {
  const bundle = await build({entryPoints:['src/game/battle/turnBadge.ts'], bundle:true, write:false, format:'esm'});
  const {clearRearAlly} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const allies = new Set(['새녘', '마엘', '여울', '키란']);
  for (const rear of ['마엘', '여울']) {
    for (const pixel of [1, 0.8]) {
      const badge = {key:'새녘', x:206, y:125, halfWidth:8.5 * pixel};
      const owner = {key:badge.key, x:206, top:133, bottom:205, halfWidth:10};
      const placed = [badge, {key:'키란', x:168, y:111, halfWidth:badge.halfWidth},
        {key:rear, x:206, y:93, halfWidth:badge.halfWidth}];
      const body = {key:rear, x:206, top:96, bottom:164, halfWidth:9};
      const place = (other, current = badge, left = 0, right = 420) =>
        clearRearAlly(current, placed, [owner, other], allies, 18 * pixel, pixel, {left, right}, [], 0, 0);
      assert.ok(Math.abs(place(body) - badge.x) >= badge.halfWidth + body.halfWidth);
      for (const dx of [-70, 70, 0]) {
        const dy = dx === 0 ? 82 : 41;
        assert.equal(place({...body, x:body.x + dx, top:body.top + dy, bottom:body.bottom + dy}), badge.x);
      }
      assert.equal(place(body, badge, 196, 216), badge.x);
      assert.equal(place({...body, key:'적4'}), badge.x);
      assert.equal(place(body, {...badge, key:'적5'}), badge.x);
      assert.deepEqual(placed.map(item => item.key), ['새녘', '키란', rear]);
    }
  }
});
