import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parse} from 'yaml';
import {formatMessage} from '../src/i18n/catalog.mjs';

const bundle = await build({entryPoints:['src/client/saenyeokJourney.ts'],bundle:true,write:false,format:'esm'});
const {journeyLocation} = await import('data:text/javascript;base64,' +
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

for (const locale of ['ko','en']) {
  test(locale+' · 샘터 조사는 도착한 세 장면의 여정 기록에만 표시된다',()=>{
    const pack = parse(readFileSync('src/i18n/locales/'+locale+'/journal.yaml','utf8'));
    const t = (key,values)=>formatMessage(pack[key.split('.')[1]],values??{});
    const place = '기록실 (23, 5)';
    const step = Object.freeze({characterStory:'saenyeok',sceneId:'51.05',tracePlace:place,
      traceTravel:false,traceLines:[{text:'지문'}]});
    for (const sceneId of ['51.05','51.06','51.07']) {
      assert.deepEqual(journeyLocation({...step,sceneId},t),{
        summary:locale==='ko'?'샘터 현장 조사':'Investigation at the spring',
        field:(locale==='ko'?'필드 위치':'Field location')+' · '+place,
      });
    }
    for (const change of [{sceneId:'51.04'},{sceneId:'51.08'},{characterStory:'garam'},
      {traceTravel:true},{traceTravel:undefined},{traceLines:[]}]) {
      assert.deepEqual(journeyLocation({...step,...change},t),{summary:place,field:place});
    }
  });
}
