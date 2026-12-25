import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/client/developerSkillPoints.ts'],write:false,format:'esm'});
const {confirmedSpVersion}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const confirmed={playerId:'hero',version:4,balances:{SP:0}};

test('관리자 SP 조정 시 휴식 정산으로 바뀐 버전을 사용한다',()=>{
  assert.equal(confirmedSpVersion(confirmed,confirmed),4);
  assert.equal(confirmedSpVersion(confirmed,{...confirmed,version:5}),5);
});

test('잔액이나 대상이 달라지거나 최신 조회가 유효하지 않으면 SP를 지급하지 않는다',()=>{
  for(const change of [{balances:{SP:1}},{playerId:'other'},{version:3},{version:NaN},{balances:{}}]){
    assert.equal(confirmedSpVersion(confirmed,{...confirmed,version:5,...change}),null);
  }
});
