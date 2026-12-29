import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/game/battle/namePlacement.ts'],bundle:true,write:false,format:'esm'});
const {placeBattleName,placeFieldName}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const view={left:0,right:520,top:0,bottom:390};
const raon={x:260,y:150,width:34,height:20};

test('가람 바로 뒤에 선 라온은 가람의 몸과 순번을 피하고 이동 후 다시 발밑에 표시된다',()=>{
  const hero={x:260,halfWidth:18,top:113,bottom:191};
  const badge={x:220,halfWidth:12,top:145,bottom:163};
  const label=placeBattleName(raon,[hero,badge],view,3);
  assert.ok(label.x-label.halfWidth>=hero.x+hero.halfWidth+3);
  assert.equal(label.top,153);
  assert.equal(placeBattleName(raon,[],view,3).x,raon.x);
});

test('화면 가장자리에서 다른 동행자 이름을 피하고 화면 밖 유닛은 표시하지 않는다',()=>{
  const actor={...raon,x:5};
  const first=placeBattleName(actor,[],view,3);
  const second=placeBattleName(actor,[first],view,3);
  assert.ok(first.x-first.halfWidth>=view.left);
  assert.ok(second.x-second.halfWidth>=first.x+first.halfWidth+3);
  assert.equal(placeBattleName({...actor,x:-10},[],view,3),null);
});

test('관전 근접 공격에서 긴 이름은 같은 줄이 비좁을 때 다음 줄로 이동한다',()=>{
  const canvas={left:0,right:600,top:280,bottom:340};
  const actor={x:300,y:284,width:240,height:20};
  const first=placeBattleName(actor,[],canvas,4);
  const second=placeBattleName(actor,[first],canvas,4);
  assert.ok(second.top>=first.bottom+4);
  assert.ok(second.bottom<=canvas.bottom);
});

test('몬스터 명패는 확대와 축소 중에도 화면 안에서 카메라 버튼 위에 남는다',()=>{
  for(const pixel of [0.5,1,2]){
    const view={left:0,top:0,right:320*pixel,bottom:240*pixel};
    for(const x of [1,160,319]) for(const y of [2,205,230]){
      const label=placeFieldName({x:x*pixel,y:y*pixel,width:94*pixel,height:24*pixel},view,pixel);
      assert.ok(label.top>=0 && label.bottom<=188*pixel);
      assert.ok(label.x>=label.halfWidth && label.x+label.halfWidth<=view.right);
    }
  }
});

test('밀짚허수아비와 동료의 이름표는 겹쳐도 각자 머리 중앙에 남는다',()=>{
  const monster = placeFieldName({x:270,y:182,width:106,height:24},view,1);
  const companion = placeFieldName({x:281,y:180,width:34,height:20},view,1);
  assert.equal(monster.x,270);
  assert.equal(monster.bottom,179);
  assert.equal(companion.x,281);
  assert.equal(companion.bottom,177);
});

test('밀집 대형에서 이름이 옆 동료까지 밀리면 더 가까운 발밑 다음 줄을 쓴다',()=>{
  const front={x:155,halfWidth:18,top:213,bottom:310};
  const ally={x:155,y:290,width:28,height:18};
  const label=placeBattleName(ally,[front],view,3);
  assert.equal(label.x,ally.x);
  assert.ok(label.top>=front.bottom+3);
  const blocked=placeBattleName(ally,[front,label],view,3);
  assert.ok(Math.abs(blocked.x-ally.x)>=front.halfWidth+ally.width/2+3);
});

test('발밑을 가린 앞 유닛 대신 본인 순번 위에 표시하고 화면 밖이면 기존 위치를 사용한다',()=>{
  const front={x:260,halfWidth:18,top:113,bottom:191};
  const badge={x:253,halfWidth:9,top:62,bottom:80};
  const label=placeBattleName(raon,[front,badge],view,3,badge);
  assert.equal(label.x,badge.x);
  assert.equal(label.bottom,badge.top-3);
  assert.equal(placeBattleName(raon,[front,badge],{...view,top:55},3,badge).top,153);
  assert.equal(placeBattleName(raon,[badge],view,3,badge).top,153);
});
