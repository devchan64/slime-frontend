import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/terrain/cityDetails.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const details=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const port={id:'waterknot',terrainCodes:{h:'shallow-water',w:'water',q:'deep-water',g:'grass',r:'reed-bed'}};
const pass={id:'potpass',elevations:[[0,4,0],[1,3,2],[2,2,2]]};
const cell=(column,row)=>({column,row});

test('수심 혼합은 물매듭의 수면에 한정하고 원래 지형 코드를 보존한다',()=>{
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
const {wallPoint}=await import('data:text/javascript;base64,'+Buffer.from(wallBundle.outputFiles[0].text).toString('base64'));
test('곡선 담은 직선 담에서 안으로 돌아 출입구를 비우고 회전 시 캔버스 안에 남는다',()=>{
  for(const d of [1,-1]){
    const row=p=>p.y/40-p.x/80;
    assert.ok(Math.abs(row(wallPoint(d,0,0,1.4))+.2+d)<1e-6);
    assert.ok(Math.abs(row(wallPoint(d,0,1,1.4))+.2-.4*d)<1e-6);
    for(let r=0;r<4;r++)for(const radius of [.94,1.86])for(let i=0;i<=12;i++){
      const {x,y}=wallPoint(d,r,i/12,radius);
      assert.ok(Math.abs(x)<111 && y-27> -111 && y<111);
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
