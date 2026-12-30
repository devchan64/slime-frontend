import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const result = await build({entryPoints:['src/ui/journalReceiver.ts'],bundle:true,write:false,format:'esm'});
const {journalReceiverName} = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
const receiver = {cityId:'port',name:'서린'};
const records = [{cityId:'town',cityName:'마을'},{cityId:'port',cityName:'나루',status:'EXPIRED'}];

test('이야기 의뢰는 일치하는 증서의 도시명만 덧붙이고 자격은 추정하지 않는다', () => {
  for (const me of [{citizenshipSummary:{records}}, {travelerPermitSummary:{records}}]) {
    assert.equal(journalReceiverName(me, receiver),'서린 · 나루');
    assert.equal(journalReceiverName({...me,openWorldOnly:true}, receiver),'서린');
    assert.equal(journalReceiverName(me, {...receiver,cityId:'unknown'}),'서린');
  }
  assert.equal(journalReceiverName(undefined, receiver),'서린');
});
