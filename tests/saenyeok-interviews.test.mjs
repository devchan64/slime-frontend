import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parse} from 'yaml';
import {formatMessage} from '../src/i18n/catalog.mjs';

const bundle = await build({entryPoints:['src/client/saenyeokInterviews.ts'],bundle:true,write:false,format:'esm'});
const {interviewScreen,firstNightSchedule} = await import('data:text/javascript;base64,' +
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const orders = ['샘불별','샘별불','불샘별','불별샘','별샘불','별불샘'];
const options = Object.fromEntries(orders.map((label,index)=>['select:'+index,label]));
const screen = {options,optionOrder:Object.keys(options)};
const step = {characterStory:'saenyeok',sceneId:'01.18'};

for (const locale of ['ko','en']) {
  test(locale+' · 면담 여섯 순서의 선택 키와 날짜, 첫째 밤 일정이 일치한다',()=>{
    const pack = parse(readFileSync('src/i18n/locales/'+locale+'/journal.yaml','utf8'));
    const t = (key,values)=>formatMessage(pack[key.split('.')[1]],values??{});
    const places = locale==='ko' ? {샘:'샘터',불:'유리 공방',별:'관측 옥상'} :
      {샘:'Spring',불:'Glass workshop',별:'Observation rooftop'};
    const result = interviewScreen(step,screen,t);
    assert.deepEqual(Object.keys(result.options),screen.optionOrder);
    assert.equal(result.optionOrder,screen.optionOrder);
    assert.equal(result.question,pack.interviewQuestion);
    for(const [id,order] of Object.entries(options)){
      const names = Array.from(order,s=>places[s]);
      assert.equal(result.options[id],names.join(' → '));
      const current = {...step,traceJourney:{choices:[order]}};
      for(const sceneId of ['05.01','05.13']){
        const schedule = firstNightSchedule({...current,sceneId},t);
        for(const text of [schedule,result.optionDescriptions[id]]){
          const positions = names.map(name=>text.indexOf(name));
          assert.ok(positions[0]>=0 && positions[0]<positions[1] && positions[1]<positions[2]);
        }
      }
      assert.equal(firstNightSchedule({...current,sceneId:'06.01'},t),undefined);
    }
    assert.deepEqual(Object.values(screen.options),orders);
  });
}
test('다른 편과 알 수 없는 저장값은 변환하지 않는다',()=>{
  assert.equal(interviewScreen({...step,characterStory:'trace'},screen,assert.fail),screen);
  assert.equal(firstNightSchedule({...step,sceneId:'05.02',traceJourney:{choices:['샘샘별']}},assert.fail),undefined);
});
