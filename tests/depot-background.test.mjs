import {test} from 'node:test';
import assert from 'node:assert/strict';
import {depotRoom} from '../src/game/battle/battleBackgroundSelection.mjs';

test('창고 전투에만 통로별 배경을 지정한다',()=>{
  assert.equal(depotRoom('CS-GARAM-SC0009'),'passage');
  assert.equal(depotRoom('CS-GARAM-SC0011'),'corridor');
  for(const id of [undefined,'CS-GARAM-SC0010','CS-GARAM-SC0021','CS-OTHER-SC0009']){
    assert.equal(depotRoom(id),null);
  }
});

test('창고 전술판은 근접 삽화와 별도이며 회전한 직사각형 격자에 맞춰 두 벽이 이어진다',async()=>{
  const {build}=await import('esbuild');
  const output=await build({entryPoints:['src/game/battle/depot.ts'],bundle:true,write:false,format:'esm',
    loader:{'.yaml':'empty'},define:{'import.meta.url':JSON.stringify(import.meta.url)},logLevel:'silent'});
  const {depotTerrain,depotBackdrop}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].contents).toString('base64'));
  const textures=new Map();
  const scene={textures:{
    exists:key=>textures.has(key),
    get:()=>({getSourceImage:()=>({width:60,height:50})}),
    createCanvas(key,width,height){
      const transforms=[];
      textures.set(key,{width,height,transforms});
      const context=new Proxy({
        transform:(...matrix)=>transforms.push(matrix),
        createRadialGradient:()=>({addColorStop(){}}),
      },{get:(target,name)=>target[name]??(()=>{})});
      return {context,refresh(){}};
    },
  }};
  for(const room of ['passage','corridor']){
    for(const [columns,rows] of [[8,10],[10,8]]){
      const key=depotTerrain(scene,room,columns,rows);
      assert.notEqual(key,depotBackdrop(room));
      const {width,height,transforms}=textures.get(key);
      const originX=width/2-48*(columns-rows)/2;
      const originY=height/2-24*(columns+rows)/2;
      assert.deepEqual(transforms,[[48,24,-48,24,originX,originY],
        [-1,.5,0,1,originX,originY-48],[1,.5,0,1,originX,originY-48]]);
    }
  }
  assert.equal(textures.size,4);
});

test('창고 경비전만 실내 통로와 공격 배경을 공유한다', () => {
  const scene = 'CS-GARAM-SC0246';
  const field = 'dry-creek-field-3';
  assert.equal(depotRoom(scene, field), 'passage');
  assert.equal(depotRoom(scene, 'dry-creek-field-1'), null);
  assert.equal(depotRoom(scene, 'dry-creek-field-4'), null);
  assert.equal(depotRoom(undefined, field), null);
  assert.equal(depotRoom('CS-GARAM-SC0245', field), null);
});

test('재울 수문 옆 적재실에만 창고 회랑 전술판과 액션 배경을 적용한다', () => {
  const scene = 'CS-GARAM-SC0261';
  const field = 'crystal-cut-field-4';
  assert.equal(depotRoom(scene, field), 'corridor');
  assert.equal(depotRoom('CS-GARAM-SC0262', field), null);
  assert.equal(depotRoom(scene, 'crystal-cut-field-1'), null);
  assert.equal(depotRoom(undefined, field), null);
});
