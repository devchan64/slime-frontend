import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/terrain/cityDetails.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const details=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const port={id:'waterknot',terrainCodes:{h:'shallow-water',w:'water',q:'deep-water',g:'grass',r:'reed-bed'}};
const pass={id:'potpass',elevations:[[0,4,0],[1,3,2],[2,2,2]]};
const cell=(column,row)=>({column,row});

test('수심 혼합은 수면에 한정하고 원래 지형 코드를 보존한다',()=>{
  assert.deepEqual(details.waterSurface(port).terrainCodes,{h:'shallow-water',w:'water',q:'deep-water'});
  assert.equal(port.terrainCodes.r,'reed-bed');
  assert.equal(details.waterSurface(pass),undefined);
});
test('두 텃밭의 흙에만 두둑을 두고 남서쪽 가운데 통로를 비운다',()=>{
  const bed=(x,y)=>details.gardenBed(port,cell(x,y),'dry-soil-branches');
  assert.ok(bed(7,16) && bed(4,24) && bed(8,25));
  assert.equal(bed(6,24),undefined);
  assert.equal(details.gardenBed(port,cell(7,16),'paving'),undefined);
});
test('남북 경사면의 방향을 구분하고 절벽과 비포장면을 제외한다',()=>{
  assert.equal(details.stairDirection(pass,cell(0,1),'paving'),1);
  assert.equal(details.stairDirection(pass,cell(1,1),'stone'),-1);
  assert.equal(details.stairDirection(pass,cell(2,1),'stone'),0);
  assert.equal(details.stairDirection(pass,cell(0,1),'grass'),0);
});
test('서로 어긋난 두 담이 모두 존재할 때만 마감돌을 그린다',()=>{
  for(const [row,direction] of [[11,1],[14,-1]]){
    const walls=[cell(20,row-direction),cell(23,row)].map(position=>({position,textureKey:'field-dry-wall-v1'}));
    assert.equal(details.wallReturn(pass,cell(23,row),walls),direction);
    assert.equal(details.wallReturn(pass,cell(23,row),walls.slice(1)),0);
  }
});

const gardenBundle=await build({entryPoints:['src/game/terrain/gardenTexture.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {gardenTexture}=await import('data:text/javascript;base64,'+Buffer.from(gardenBundle.outputFiles[0].text).toString('base64'));

test('물매듭 16칸의 흙과 새싹 96포기를 한 지면에 합성하고 네 시점별로 재사용한다',()=>{
  const cache=new Set();
  const soil={};
  let plants=0, tiles=0;
  const context=new Proxy({
    drawImage(image){assert.equal(image,soil);tiles++;},
    createLinearGradient:()=>({addColorStop(){}}),
    ellipse(x,y,rx){if(rx===17)plants++;},
  },{get:(target,key)=>target[key]??(()=>{})});
  const scene={textures:{
    exists:key=>key==='furrows'||cache.has(key),
    get:()=>({getSourceImage:()=>soil}),
    createCanvas:key=>({context,refresh:()=>cache.add(key)}),
  }};
  for(let rotation=0;rotation<4;rotation++){
    let planted=0;
    for(let x=0;x<30;x++)for(let y=0;y<30;y++){
      if(!details.gardenBed(port,cell(x,y),'dry-soil-branches'))continue;
      const key=gardenTexture(scene,'furrows',cell(x,y),rotation);
      assert.ok(cache.has(key));
      planted++;
    }
    assert.equal(planted,16);
    assert.equal(cache.size,(rotation+1)*4);
    assert.equal(plants,tiles*6);
  }
});
test('합성 실패 시 불완전한 텍스처를 폐기한다',()=>{
  let created,removed;
  const textures={
    exists:key=>key==='furrows',get:()=>({getSourceImage:()=>({})}),
    createCanvas(key){created=key;return {context:{save(){throw Error('실패');}}};},
    remove(key){removed=key;},
  };
  assert.throws(()=>gardenTexture({textures},'furrows',cell(7,16),0),/실패/);
  assert.ok(created && created===removed);
});

const wallBundle=await build({entryPoints:['src/game/terrain/courtyardWall.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const wall=await import('data:text/javascript;base64,'+Buffer.from(wallBundle.outputFiles[0].text).toString('base64'));
const {wallPoint}=wall;
test('곡선 담은 직선 담에서 안으로 돌아 출입구를 비우고 회전 시 캔버스 안에 남는다',()=>{
  for(const d of [1,-1]){
    const row=p=>p.y/40-p.x/80;
    assert.ok(Math.abs(row(wallPoint(d,0,0,1.4))+d)<1e-6);
    assert.ok(Math.abs(row(wallPoint(d,0,1,1.4))-.4*d)<1e-6);
    for(let r=0;r<4;r++)for(const radius of [.94,1.86])for(let i=0;i<=12;i++){
      const {x,y}=wallPoint(d,r,i/12,radius);
      assert.ok(Math.abs(x)<119 && y-31> -119 && y<119);
    }
  }
});

test('솥고개 계단은 지면 바로 위에 세 단을 그리고 일반 지면은 건드리지 않는다',()=>{
  const strips=[];
  const graphic={
    setDepth(value){this.depth=value;return this;},
    fillStyle(){return this;},
    fillPoints(points){strips.push(points);},
  };
  const scene={add:{graphics:()=>graphic}};
  const draw=(x,rotation)=>details.drawCityDetails(scene,pass,cell(x,1),'stone',
    {x:0,y:0},{width:80,height:40},rotation,50);
  assert.equal(draw(2,0),undefined);
  assert.equal(strips.length,0);
  for(const x of [0,1])for(let rotation=0;rotation<4;rotation++){
    strips.length=0;
    assert.equal(draw(x,rotation).depth,51);
    assert.equal(strips.length,1+3*4);
    assert.ok(strips.flat().every(p=>Math.abs(p.x)<=40 && Math.abs(p.y)<=20));
  }
});

test('물매듭의 두 줄 장식만 양쪽 가장자리로 옮기고 원래 좌표와 통로를 보존한다',()=>{
  const terrainRows=Array(26).fill('ggggddgddgg');
  const map={...port,terrainRows,terrainCodes:{d:'dry-soil-branches'}};
  const accent=(x,y,r=0,textureKey='town-herb-planter-v1')=>{
    const position=Object.freeze(cell(x,y));
    return details.gardenAccent(map,{position,textureKey},r,{width:80,height:40});
  };
  for(let r=0;r<4;r++){
    const a=accent(4,24,r),b=accent(5,25,r);
    assert.equal(a.x,-b.x);
    assert.equal(a.y,-b.y);
    assert.ok(a.scale<1 && a.scale>0 && a.x!==0);
  }
  assert.equal(accent(6,24),undefined);
  assert.equal(accent(4,24,0,'town-low-fence-v1'),undefined);
  assert.equal(accent(4,20),undefined);
  map.id='potpass';
  assert.equal(accent(4,24),undefined);
});

test('곡선 담은 각 회전에서 원래 돌담의 윗면과 측면을 캔버스에 합성한다',()=>{
  const source={width:384};
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    drawImage(image,x,y,w,h){
      assert.equal(image,source);
      assert.ok(x>=0 && y>=0 && x+w<=384 && y+h<=384);
      samples.add(y);
    },
  },{get:(o,k)=>o[k]??(()=>{})});
  const samples=new Set();
  for(const d of [1,-1])for(let r=0;r<4;r++){
    samples.clear();
    wall.paintWall(ctx,d,r,source);
    assert.ok(Math.min(...samples)<160 && Math.max(...samples)>200);
  }
});

test('물매듭 기본 시점에서만 14번 집의 표시 크기를 줄이고 출입구와 점유 영역을 유지한다',()=>{
  const house={id:'waterknot-house-14',origin:cell(9,25),entrance:cell(10,28),width:3,height:3,
    sprite:{anchorX:.5,anchorY:.91,displayHeightAdjustment:0}};
  const display=details.gardenHouseDisplay(port,house,0,80);
  assert.deepEqual({...display,sprite:house.sprite},house);
  const original=240*1.04/.92349;
  const ratio=(original+display.sprite.displayWidthAdjustment)/original;
  assert.ok(ratio>.75 && ratio<.85);
  assert.equal(display.sprite.displayHeightAdjustment,display.sprite.displayWidthAdjustment);
  assert.equal(display.sprite.anchorY,house.sprite.anchorY);
  assert.equal(house.sprite.displayHeightAdjustment,0);
  for(const rotation of [1,2,3])assert.equal(details.gardenHouseDisplay(port,house,rotation,80),house);
  assert.equal(details.gardenHouseDisplay(pass,house,0,80),house);
  const neighbor={...house,id:'waterknot-house-15'};
  assert.equal(details.gardenHouseDisplay(port,neighbor,0,80),neighbor);
});

test('솥고개 북쪽 끝돌에만 두 단의 이끼 표본과 명암을 덧입힌다',()=>{
  for(const direction of [1,-1])for(let rotation=0;rotation<4;rotation++){
    const patches=[];
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      drawImage(_,x,y){if(x===242 || x===15)patches.push(y);},
    },{get:(o,k)=>o[k]??(()=>{})});
    wall.paintWall(ctx,direction,rotation,{width:384});
    if(direction===1){
      assert.equal(patches.filter(y=>y===156).length,2);
      assert.ok(patches.includes(146));
    }else assert.deepEqual(patches,[]);
  }
});

test('돌온재와 소금여울은 경사진 포장길만 계단으로 그린다',()=>{
  for(const id of ['stonewarm','saltford']){
    const map={...pass,id};
    assert.equal(details.stairDirection(map,cell(1,1),'paving'),-1);
    assert.equal(details.stairDirection(map,cell(1,1),'stone'),0);
    assert.equal(details.stairDirection(map,cell(2,1),'paving'),0);
  }
  assert.deepEqual(details.waterSurface({...port,id:'saltford'}).terrainCodes,{h:'shallow-water',w:'water',q:'deep-water'});
});

test('돌온재 광장 문양은 네 방향에서 타일 경계를 벗어나지 않는다',()=>{
  const points=[];
  const graphics={setDepth(){return this},fillStyle(){return this},fillPoints(ps){points.push(...ps)}};
  for(let rotation=0;rotation<4;rotation++){
    for(let x=13;x<=17;x++)for(let y=14;y<=18;y++){
      details.drawCityDetails({add:{graphics:()=>graphics}},{id:'stonewarm'},cell(x,y),'paving',
        {x:0,y:0},{width:160,height:80},rotation,0);
    }
  }
  assert.ok(points.length>0);
  for(const p of points)assert.ok(Math.abs(p.x)/80+Math.abs(p.y)/40<=1.000001);
});

test('소금여울은 네 방향에서 물과 육지가 만나는 변 안쪽에만 포말을 그린다',()=>{
  const sea={...port,id:'saltford',terrainRows:['hhh','hwq','www']};
  const points=[];
  const graphic={setDepth(){return this},fillStyle(){return this},fillPoints(ps){points.push(...ps)}};
  const draw=(map,x,y,rotation,kind='water')=>details.drawCityDetails({add:{graphics:()=>graphic}},
    map,cell(x,y),kind,{x:0,y:0},{width:160,height:80},rotation,0);
  assert.equal(draw(sea,1,1,0),undefined);
  assert.equal(draw(sea,0,0,0,'shallow-water'),undefined);
  const coast={...sea,terrainRows:['hgh','hwq','www']};
  assert.equal(draw({...coast,id:'waterknot'},1,1,0),undefined);
  assert.equal(draw(coast,1,0,0,'grass'),undefined);
  for(let rotation=0;rotation<4;rotation++){
    points.length=0;
    assert.equal(draw(coast,1,1,rotation),graphic);
    assert.ok(points.length>0);
    for(const p of points)assert.ok(Math.abs(p.x)/80+Math.abs(p.y)/40<=1.000001);
    if(rotation===0)assert.ok(points.every(p=>p.y/80-p.x/160<0));
  }
});

test('고저차가 있는 소금여울에서 인접한 수심 재질을 섞고 혼합 폭별로 캐시를 분리한다',async()=>{
  const bundle=await build({entryPoints:['src/game/terrain/fieldTransitions.ts'],bundle:true,write:false,platform:'node',format:'esm'});
  const {fieldTransition}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const map={...port,id:'saltford',columns:3,rows:3,terrainRows:['ggg','hww','wqq'],elevations:[[1,1,1],[0,0,0],[0,0,0]]};
  const scene={textures:{exists:()=>true}};
  const blend=width=>fieldTransition(scene,details.waterSurface(map),cell(1,1),0,(_,kind)=>kind,width);
  const sea=blend(details.WATER_BLEND_WIDTH);
  assert.equal(sea.blends(0,-1),false);
  assert.equal(sea.blends(0,1),true);
  assert.equal(sea.blends(-1,0),true);
  assert.notEqual(sea.ground,blend().ground);
});

test('소금여울 암초만 얕은 물 쪽으로 옮겨 표시하고 원본 점유 위치를 보존한다',()=>{
  const reef={textureKey:'town-saltford-reef-main',position:cell(1,0)};
  const tools={textureKey:'town-saltford-harvest-tools-v1',position:cell(0,0)};
  const coast={...port,id:'saltford',terrainRows:['gggg','gggg','gghh']};
  const objects=[reef,tools];
  const sprites=details.coastalScenery(coast,objects);
  assert.deepEqual(sprites[0].position,cell(1,1));
  assert.deepEqual(reef.position,cell(1,0));
  assert.equal(sprites[1],tools);
  assert.deepEqual(details.reefCenters(coast,objects),[cell(1.5,1.5)]);
  assert.equal(details.coastalScenery(port,objects),objects);
  assert.equal(details.coastalScenery({...coast,terrainRows:['gggg','gggg','gggg']},objects)[0],reef);
});

test('암초 앞의 포말은 빈 해안보다 넓고 네 방향 모두 물 타일 안에 남는다',()=>{
  const coast={...port,id:'saltford',terrainRows:['ggg','hhh','www']};
  function foam(reefs,rotation){
    const points=[];
    const graphic={setDepth(){return this},fillStyle(){return this},fillPoints(ps){points.push(...ps)}};
    details.drawCityDetails({add:{graphics:()=>graphic}},coast,cell(1,1),'shallow-water',
      {x:0,y:0},{width:160,height:80},rotation,0,reefs);
    return points;
  }
  const plain=foam([],0);
  assert.deepEqual(foam([cell(10,10)],0),plain);
  const distance=points=>Math.max(...points.map(p=>p.y/80-p.x/160+.5));
  assert.ok(distance(foam([cell(1,.5)],0))>distance(plain));
  for(let rotation=0;rotation<4;rotation++){
    const points=foam([cell(1,.5)],rotation);
    assert.ok(points.length>plain.length);
    for(const p of points)assert.ok(Math.abs(p.x)/80+Math.abs(p.y)/40<=1.000001);
  }
});

test('소금여울 서쪽 안쪽 암초의 표시와 포말 중심만 같은 방향으로 옮긴다',()=>{
  const map={...port,id:'saltford',terrainRows:Array(31).fill('g'.repeat(32)).concat('h'.repeat(32))};
  const reefs=[3,7,22,27].map(x=>({id:'saltford-reef-'+x+'-29',textureKey:'town-saltford-reef-main',
    position:cell(x,29),displayHeight:296}));
  const centers=details.reefCenters(map,reefs);
  const expected=[[-16,14],[-28,-8],[16,-14],[28,8]];
  for(const [i,reef] of reefs.entries()){
    const inner=i===1;
    assert.deepEqual(centers[i],inner ? cell(7.65,31.05) : cell(reef.position.column+.5,30.5));
    for(let r=0;r<4;r++){
      const {visual,anchor}=details.gardenDecorationDisplay(map,reef,r,{width:80,height:40},{x:0,y:0});
      assert.equal(visual,reef);
      const [x,y]=inner ? expected[r] : [0,0];
      assert.ok(Math.hypot(anchor.x-x,anchor.y-y)<1e-6);
    }
    assert.equal(reef.position.row,29);
  }
});

test('앞돌에 맞춘 곡선형 포말은 수면 쪽에서만 보이고 다른 소품에 생기지 않는다',()=>{
  const map={id:'saltford'};
  const reef={textureKey:'town-saltford-reef-main',position:cell(7,30)};
  const points=[];
  const foam={setDepth(){return this},fillStyle(){return this},fillPoints(ps){points.push(...ps)}};
  const draw=(r,object=reef)=>details.drawReefWash({add:{graphics:()=>foam}},map,object,r,{x:256,y:512},512,40);
  assert.equal(draw(0,{...reef,textureKey:'town-saltford-pans-main'}),undefined);
  assert.equal(draw(1),undefined);
  assert.equal(draw(2),undefined);
  for(const r of [0,3]){
    points.length=0;
    assert.equal(draw(r),foam);
    const mid=points.filter(p=>Math.abs(p.x-242)<5);
    const sides=points.filter(p=>Math.abs(p.x-242)>55);
    assert.ok(mid.length && sides.length);
    assert.ok(Math.max(...mid.map(p=>p.y))>Math.max(...sides.map(p=>p.y))+10);
    assert.ok(points.every(p=>p.x>150 && p.x<334 && p.y>360 && p.y<430));
  }
});

test('양쪽 모서리의 접지 윤곽은 네 시점에서 아래 다섯 돌을 감싸고 직선 담과 겹친다',()=>{
  const center={x:120,y:70},size={width:80,height:40};
  for(const d of [1,-1]) for(let rotation=0;rotation<4;rotation++){
    const layers=wall.wallShadowLayers(d,rotation,center,size,{shadowOpacity:.4,shadowScaleY:.88});
    assert.deepEqual(wall.wallShadowLayers(d,rotation,center,size,{shadowOpacity:0}),[]);
    for(let i=0;i<5;i++){
      const {points,alpha}=layers[i];
      assert.ok(alpha>0);
      for(const [j,t,r] of [[0,i/5,i===0 ? .93 : .8],[1,i/5,i===0 ? 1.87 : 2],[2,(i+1)/5,2],[3,(i+1)/5,.8]]){
        const p=wallPoint(d,rotation,t,r);
        assert.ok(Math.hypot(points[j].x-center.x-p.x,points[j].y-center.y-p.y)<1e-6);
      }
    }
    const start=wallPoint(d,0,0,1.4);
    assert.ok(start.y/40+start.x/80 < -.5);
  }
});
