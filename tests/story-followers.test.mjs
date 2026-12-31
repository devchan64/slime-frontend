import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const source = await build({bundle:true,entryPoints:['src/game/terrain/storyFollowers.ts'],write:false,format:'esm'});
const {followParty,spreadFollowers} = await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
const pos=(column,row)=>({column,row});
const ids=['guard','scout'];
const open=()=>true;

test('선두와 동행자가 비운 칸을 차례로 따라가며 상태 재수신에도 자리를 유지한다',()=>{
  const first=followParty(pos(2,2),ids,[],open);
  const next=followParty(pos(3,2),ids,[],open,first);
  assert.deepEqual([...next.cells.values()],[pos(2,2),pos(1,2)]);
  assert.deepEqual(followParty(pos(3,2),ids,[],open,next),next);
  assert.equal(followParty(pos(3,2),[],[],open,next).cells.size,0);
});

test('통행 금지 경계와 점유 칸을 피하고 공간이 없을 때 중첩하지 않는다',()=>{
  const corridor=(_,to)=>to.row===1 && to.column>=0;
  const first=followParty(pos(0,1),ids,[pos(2,1)],corridor);
  assert.deepEqual([...first.cells.values()],[pos(1,1)]);
  const next=followParty(pos(1,1),ids,[pos(0,1)],corridor,first);
  assert.deepEqual([...next.cells.values()],[pos(2,1),pos(3,1)]);
  assert.equal(followParty(pos(1,1),ids,[],()=>false,next).cells.size,0);
});

const placement = await build({bundle:true,entryPoints:['src/game/battle/namePlacement.ts'],write:false,format:'esm'});
const {placeFieldName} = await import('data:text/javascript;base64,'+Buffer.from(placement.outputFiles[0].contents).toString('base64'));

test('회전과 이동 중 몸은 분리하고 필드 이름은 각 동료의 중심을 따른다',()=>{
  let prior=new Map();
  const view={left:0,top:0,right:400,bottom:400};
  for(let x=-40;x<=40;x++){
    const feet=[{id:'a',x:200+x,y:180},{id:'b',x:200-x,y:215}];
    const {bodies,shifts}=spreadFollowers({x:200,y:200},feet,80,prior);
    prior=shifts;
    const obstacles=bodies;
    for(const body of bodies.slice(1)){
      const label=placeFieldName({x:body.x,y:body.top,width:36,height:16},view,1);
      assert.ok(label);
      assert.equal(label.x,body.x);
    }
    for(const [i,a] of obstacles.entries())for(const b of obstacles.slice(i+1)){
      assert.ok(a.bottom<=b.top || b.bottom<=a.top || Math.abs(a.x-b.x)+1e-6>=a.halfWidth+b.halfWidth);
    }
  }
});

test('이미 떨어진 동행자는 본래 발 위치로 복귀한다',()=>{
  const {shifts}=spreadFollowers({x:0,y:0},[{id:'a',x:40,y:20},{id:'b',x:0,y:90}],80,new Map([['a',32]]));
  assert.deepEqual([...shifts.values()],[0,0]);
});
