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

test('머리 위 순번은 옆으로 밀릴 때만 더 가까운 위쪽 자리를 쓴다',async()=>{
  const bundle=await build({entryPoints:['src/game/battle/turnBadge.ts'],bundle:true,write:false,format:'esm'});
  const {placeTurnBadge}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const place=resolve=>placeTurnBadge(100,80,8,18,resolve);
  assert.deepEqual(place(y=>y===80?124:100),{x:100,y:62});
  assert.deepEqual(place(y=>y===80?105:100),{x:105,y:80});
  assert.deepEqual(place(y=>y===80?124:140),{x:124,y:80});
});

test('미레 머리 위가 두 줄 모두 막히면 테사 위 대신 미레 발밑의 빈 중앙에 배치한다', async () => {
  const bundle=await build({entryPoints:['src/game/battle/turnBadge.ts'],bundle:true,write:false,format:'esm'});
  const {placeTurnBadge}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const bodies = [
    {key:'hero',x:147,top:202,bottom:282,halfWidth:18},
    {key:'tessa',x:110,top:218,bottom:297,halfWidth:18},
    {key:'raon',x:184,top:170,bottom:261,halfWidth:18},
  ];
  const resolve = y => resolveTurnPlaquePosition(147,y,8,16,1,[],[],0,0,bodies,'mire');
  assert.deepEqual(placeTurnBadge(147,229,8,18,resolve,332),{x:147,y:332});
  bodies.push({key:'front',x:147,top:300,bottom:380,halfWidth:18});
  assert.deepEqual(placeTurnBadge(147,229,8,18,resolve,332),placeTurnBadge(147,229,8,18,resolve));
});
