import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/ui/facilityLabel.ts'],bundle:true,write:false,format:'esm'});
const {facilityLabel} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('시설 분류와 겹치는 명칭은 한 번만 표시하고 이동 중에도 같은 제목을 쓴다',()=>{
  for (const [title,name] of [['모험가 길드 회관','길드 회관'],["Adventurers' Guild",'Guild'],['서점','서점'],['서점','']]) {
    assert.deepEqual(facilityLabel(title,name),{title,destination:title});
  }
});

test('고유 이름과 단어 일부만 겹치는 이름은 보존한다',()=>{
  for (const [title,name] of [['서점','강가 서점'],['Bookshop','shop'],['길드 회관','남부 회관']]) {
    assert.deepEqual(facilityLabel(title,name),{title,detail:name,destination:name});
  }
});
