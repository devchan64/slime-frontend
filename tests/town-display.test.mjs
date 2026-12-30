import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { HUMAN_BODY_HEIGHT } from '@slime/engine/core';

const result = await build({
  entryPoints: ['packages/field-renderer/town-display.ts'],
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const { placeBuildingLabel, buildingLabelY, placeExitLabel, exitLabelLift, waypointLabelBottom, sharpenBuildingPixels } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64')
);

test('연결점과 건물 라벨 하단은 플레이어 머리 위에 놓인다', () => {
  for (const offset of Object.values(waypointLabelBottom)) assert.ok(offset < -HUMAN_BODY_HEIGHT);
});

function sample() {
  const data = new Uint8ClampedArray(36).fill(255);
  data.set([200, 180, 160], 16);
  return { data, width: 3, height: 3 };
}

test('건물 내부 윤곽은 대비를 높이고 채널별 보정량을 제한한다', () => {
  const image = sample();
  sharpenBuildingPixels(image);
  assert.deepEqual([...image.data.slice(16, 20)], [172, 152, 132, 255]);
});

test('반투명 경계 주변에 새 테두리를 만들지 않는다', () => {
  const image = sample();
  image.data[15] = 90;
  const before = image.data.slice();
  sharpenBuildingPixels(image);
  assert.deepEqual(image.data, before);
});

test('접근 중에는 표지판을 올리고 도착하거나 옆으로 벗어나면 원위치한다', () => {
  assert.equal(exitLabelLift(30, -48, 80, 22), 48);
  assert.equal(exitLabelLift(0, 0, 80, 22), 0);
  assert.equal(exitLabelLift(100, -48, 80, 22), 0);
  assert.equal(exitLabelLift(0, -140, 80, 22), 0);
});

const sign = {width: 84, height: 24};
const narrow = {left: -125, right: 125, top: -96, bottom: 96};
const gate = {x: 0, y: 0};

test('좁은 연결점의 명패는 상단 안쪽에서 얼굴을 피하고 축소하면 제자리로 돌아온다', () => {
  const placed = placeExitLabel(gate, gate, sign, narrow);
  assert.ok(placed.y - sign.height / 2 >= narrow.top + 6);
  assert.ok(placed.x - sign.width / 2 > HUMAN_BODY_HEIGHT / 3);
  assert.ok(placed.x + sign.width / 2 <= narrow.right - 6);
  assert.deepEqual(placeExitLabel(gate, gate, sign, {...narrow, top: -160}), {x: 0, y: -106, scale: 1});
});

test('긴 목적지 이름은 이동 중 넓은 쪽에 맞추며 화면 밖 연결점은 따라오지 않는다', () => {
  const player = {x: 20, y: -30};
  const placed = placeExitLabel(gate, player, {width: 180, height: 24}, narrow);
  assert.ok(placed.y - 12 * placed.scale > player.y || placed.x + 90 * placed.scale < player.x - HUMAN_BODY_HEIGHT / 3);
  assert.ok(placed.x - 90 * placed.scale >= narrow.left);
  assert.equal(placeExitLabel({x: 0, y: -120}, undefined, sign, narrow).y, -106);
});

test('최대 확대에서 머리 위와 발 아래 공간이 없어도 연결점 이름은 화면 안에서 읽을 수 있다', () => {
  for (const zoom of [3.4, 4, 5.6]) {
    const view = {left: -120 / zoom, right: 120 / zoom, top: -150 / zoom, bottom: 25 / zoom};
    const placed = placeExitLabel(gate, gate, sign, view, zoom);
    assert.ok(placed.scale * zoom >= 0.89);
    assert.ok((Math.abs(placed.x) + 42 * placed.scale) * zoom <= 114.01);
    assert.ok((placed.y - 12 * placed.scale) * zoom >= -144.01);
  }
});

test('도시 출구 명패는 경비센터 지붕과 동행자를 함께 피하고 진입 고리는 옮기지 않는다',()=>{
  const gate={x:320,y:360};
  const view={left:0,top:0,right:640,bottom:480};
  const sign={width:92,height:24};
  const party={x:320,halfWidth:22,top:280,bottom:360};
  for(const zoom of [0.62,0.83,1,1.5])for(const offset of [-80,0,80]){
    const guard={x:gate.x+offset,halfWidth:80,top:170,bottom:324};
    const boxes=[party,guard];
    const p=placeExitLabel(gate,gate,sign,view,zoom,boxes);
    const x=gate.x+p.x,y=gate.y+p.y,w=sign.width*p.scale/2,h=sign.height*p.scale/2;
    assert.ok(x-w>=view.left && x+w<=view.right && y-h>=view.top && y+h<=view.bottom);
    for(const box of boxes){
      assert.ok(Math.abs(x-box.x)>=w+box.halfWidth || y+h<=box.top || y-h>=box.bottom);
    }
    assert.deepEqual(gate,{x:320,y:360});
  }
});

test('출구에 접근하고 되돌아갈 때 동행자와 이름표를 함께 피한다',()=>{
  const gate={x:150,y:200};
  const sign={width:84,height:24};
  for(const zoom of [0.8,1,1.5,2])for(const top of [0,67])for(let dx=-80;dx<=80;dx++){
    const view={left:0,top,right:300,bottom:330};
    const boxes=[{x:150,halfWidth:16,top:120,bottom:200},
      {x:150+dx,halfWidth:16,top:80,bottom:160},
      {x:150+dx,halfWidth:22,top:60,bottom:78}];
    const p=placeExitLabel(gate,gate,sign,view,zoom,boxes);
    const x=gate.x+p.x,y=gate.y+p.y,w=42*p.scale,h=12*p.scale;
    assert.ok(x-w>=0 && x+w<=300 && y-h>=top && y+h<=330);
    for(const box of boxes) assert.ok(Math.abs(box.x-x)>=box.halfWidth+w ||
      y+h<=box.top || y-h>=box.bottom);
  }
});

test('초소 출구 명패는 이동칸 대신 지붕 중앙에 놓고 좁은 화면에서 안쪽으로 맞춘다',()=>{
  const gate={x:160,y:250}, roof={x:230,halfWidth:60,top:100,bottom:260};
  for(const right of [260,400]) for(const zoom of [1,2]){
    const p=placeExitLabel(gate,undefined,{width:80,height:24},{left:0,top:0,right,bottom:340},zoom,[],roof);
    assert.equal(gate.x+p.x,Math.min(230,right-46/zoom));
    assert.equal(gate.y+p.y,100-18/zoom);
  }
});

test('화면 밖 초소는 숨기고 지붕만 잘리면 초소 바로 아래에 표시한다',()=>{
  const gate={x:430,y:250}, label={width:80,height:24}, view={left:0,top:0,right:320,bottom:300};
  const guard={x:380,halfWidth:50,top:100,bottom:250};
  const player={x:160,halfWidth:20,top:100,bottom:180};
  assert.equal(placeExitLabel(gate,undefined,label,view,1,[player],guard),null);
  assert.equal(placeExitLabel(gate,undefined,label,view,1,[],{...guard,x:210,top:10}).y,18);
  assert.equal(placeExitLabel(gate,undefined,label,view,1,[],{...guard,x:210}).x,-220);
});

test('초원 북문 기본 시점에서 지붕 여백만 좁으면 이슬온 명패를 유지한다',()=>{
  const roof={x:190,halfWidth:80,top:32,bottom:190};
  const p=placeExitLabel({x:270,y:205},undefined,{width:66,height:24},{left:0,top:0,right:540,bottom:405},1,[],roof);
  assert.equal(p.y+205,16);
  assert.equal(p.x+270,190);
});

test('길드 접근 중에는 머리 위로 이름만 올리고 입구 도착과 통과 시 기준 높이로 복원한다',()=>{
  const gate={x:200,y:200};
  const label={width:130,height:24};
  const base=waypointLabelBottom.building-label.height/2;
  assert.equal(buildingLabelY(gate,label),base);
  for (const dy of [-48,-24,-12.5,0]) {
    const player={x:gate.x+48,y:gate.y+dy};
    const y=buildingLabelY(gate,label,player);
    assert.equal(y,base+dy);
    assert.ok(gate.y+y+label.height/2 < player.y-HUMAN_BODY_HEIGHT);
  }
  for(const player of [{x:200,y:240},{x:200,y:50},{x:320,y:176}]) {
    assert.equal(buildingLabelY(gate,label,player),base);
  }
});

test('시장 명패는 확대율에 관계없이 카메라 버튼 위에 남고 화면 밖에서는 숨는다', () => {
  const label = {width:60, height:24};
  const view = {left:0, top:0, right:530, bottom:400};
  const entrance = {x:150, y:370-buildingLabelY({x:150,y:0},label)};
  for (const zoom of [0.5,1,2]) {
    const position = placeBuildingLabel(entrance,label,undefined,view,zoom);
    assert.equal(position.x,0);
    assert.equal((view.bottom-entrance.y-position.y-label.height/2)*zoom,56);
  }
  assert.equal(placeBuildingLabel({...entrance,y:entrance.y+40},label,undefined,view,1),null);
  assert.equal(placeBuildingLabel({...entrance,x:5},label,undefined,view,1).x,25);
});

test('안개 호수 (29,14)에서 출구 명패가 선택한 돌껍질게의 이름과 몸통을 피한다',()=>{
  const gate={x:200,y:240};
  const view={left:0,top:0,right:400,bottom:400};
  const sign={width:92,height:24};
  const name={x:200,halfWidth:60,top:92,bottom:120};
  const crab={x:200,halfWidth:32,top:120,bottom:160};
  for(const zoom of [0.8,1,1.5,2]){
    const p=placeExitLabel(gate,undefined,sign,view,zoom,[name,crab]);
    const x=gate.x+p.x,y=gate.y+p.y;
    for(const box of [name,crab]) assert.ok(Math.abs(box.x-x)>=box.halfWidth+sign.width*p.scale/2 ||
      y+sign.height*p.scale/2<=box.top || y-sign.height*p.scale/2>=box.bottom);
  }
});

test('하단 조작부와 겹치는 출구만 버튼 위로 옮기고 화면 밖 명패는 그대로 둔다', () => {
  const view = {left:0, top:0, right:560, bottom:420};
  const dock = () => ({x:280, halfWidth:130, top:376, bottom:420});
  const sign = {width:72, height:24};
  const place = (x,y,controls) => placeExitLabel({x,y},undefined,sign,view,1,[],undefined,controls);
  const y = 390-place(240,500).y;
  assert.equal(y+place(240,y,dock).y+12,370);
  assert.deepEqual(place(70,y,dock),place(70,y));
  assert.deepEqual(place(240,y+60,dock),place(240,y+60));
});
