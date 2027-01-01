import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/game/battle/namePlacement.ts'],bundle:true,write:false,format:'esm'});
const {monsterNameAnchorY,placeBattleName,placeFieldName,placeSpectatorName}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const view={left:0,right:520,top:0,bottom:390};
const raon={x:260,y:150,width:34,height:20};

test('전투 이름은 밀집해도 순번 위 한 줄을 유지하며 화면 밖에서는 숨긴다',()=>{
  for (const width of [34, 240]) {
    const name=placeBattleName({...raon,width},view,3);
    assert.equal(name.x,raon.x);
    assert.equal(name.bottom,raon.y-3);
    assert.equal(placeBattleName({...raon,width,x:5},view,3).x,width/2);
  }
  assert.equal(placeBattleName({...raon,x:-10},view,3),null);
  assert.equal(placeBattleName({...raon,y:22},view,3),null);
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

test('관전 근접 공격에서 긴 이름은 같은 줄이 비좁을 때 다음 줄로 이동한다',()=>{
  const canvas={left:0,right:600,top:280,bottom:340};
  const actor={x:300,y:284,width:240,height:20};
  const first=placeSpectatorName(actor,[],canvas,4);
  const second=placeSpectatorName(actor,[first],canvas,4);
  assert.ok(second.top>=first.bottom+4);
  assert.ok(second.bottom<=canvas.bottom);
});

test('미레 이름과 앞줄 순번이 겹칠 때 높이를 유지하고 순번 옆으로만 비킨다',()=>{
  const badge={x:160,halfWidth:8,top:118,bottom:134};
  const mire={x:160,y:146,width:28,height:16};
  const name=placeBattleName(mire,view,3,[badge]);
  assert.equal(name.bottom,143);
  assert.equal(Math.abs(name.x-badge.x),25);
  assert.equal(placeBattleName(mire,view,3,[{...badge,halfWidth:40}]).x,160);
});

test('같은 위치의 작은 몬스터 명패는 플레이어 위에 두고 발이 멀어지면 부드럽게 복원한다',()=>{
  const player={x:260,top:130,bottom:210,halfWidth:16};
  const label={x:260,y:160,width:106,height:24};
  const y=monsterNameAnchorY(label,player);
  assert.equal(y,130);
  assert.ok(placeFieldName({...label,y},view,1).bottom < player.top);
  assert.equal(monsterNameAnchorY({...label,x:220},player),130);
  assert.equal(monsterNameAnchorY({...label,x:337},player),145);
  assert.equal(monsterNameAnchorY({...label,x:345},player),160);
  assert.equal(monsterNameAnchorY({...label,y:210},player),210);
  assert.equal(monsterNameAnchorY({...label,y:80},player),80);
  assert.equal(monsterNameAnchorY(label),160);
});

test('아군 이름표는 회전으로 위아래가 바뀌어도 겹친 이름과 순번만 피한다',()=>{
  for (const pixel of [0.5,1,2]) {
    for (const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]) {
      const gap=3*pixel;
      const name={x:188,y:210,width:30*pixel,height:18*pixel};
      const first=placeBattleName(name,view,gap,[],true);
      const next={...name,x:name.x+dx*40*pixel,y:name.y+dy*10*pixel};
      const second=placeBattleName(next,view,gap,[first],true);
      assert.equal(second.bottom,next.y-gap);
      if (dx) assert.equal(second.x,next.x);
      else assert.ok(Math.abs(second.x-first.x)>=name.width+gap);
      const badge={x:name.x,top:first.top,bottom:first.bottom,halfWidth:10*pixel};
      const clear=placeBattleName(name,view,gap,[badge],true);
      assert.ok(Math.abs(clear.x-badge.x)>=badge.halfWidth+clear.halfWidth+2*gap);
    }
  }
});
