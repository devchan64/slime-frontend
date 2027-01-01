import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {parsePack} from '../src/i18n/catalog.mjs';

for(const locale of ['ko','en']){
  test(locale+' 탐색 버튼 밖에서 대상 거리와 성공률을 읽고 범위 밖에서는 제한을 확인한다',async()=>{
    const messages=parsePack(await readFile('src/i18n/locales/'+locale+'/field.yaml','utf8'),'field.yaml');
    const {outputFiles}=await build({
      entryPoints:['src/ui/FieldExploration.tsx'],bundle:true,write:false,format:'esm',jsx:'automatic',jsxImportSource:'preact',
      plugins:[{name:'exploration-view',setup(ctx){
        ctx.onResolve({filter:/^(preact\/hooks|\.\.\/i18n)$/},args=>({path:args.path,namespace:'fixture'}));
        ctx.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
          export const useEffect=()=>{},useState=value=>[value],useRef=current=>({current});
          const labels=${JSON.stringify(messages)};
          export const useTranslation=()=>({locale:'${locale}',t:(key,params)=>key==='journal.traceCards'?'storage':labels[key.slice(6)].replace(/{(\\w+)}/g,(_,id)=>params[id])});
        `}));
      }}],
    });
    const {FieldExploration}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
    const option={range:2,successPercent:65,skillAvailable:true};
    const me={position:{column:5,row:3},skills:{literacy:2},mode:'FIELD',fp:10,
      exploration:{literacyRequired:2,fpCost:2,options:{mineral:option,treasure:option}}};
    const currentGameState={me,map:{safeRadius:1,startPoint:{column:0,row:0}}};
    const render=column=>JSON.stringify(FieldExploration({currentGameState,currentTargetPosition:{column,row:3}}),
      (key,value)=>key==='title'?undefined:value);
    assert.match(render(7),/\(7, 3\)/);
    assert.match(render(7),/65%/);
    assert.doesNotMatch(render(8),/65%/);
    assert.match(render(8),/"disabled":true/);
    Object.assign(option,{skillAvailable:false,skillId:'mineral_exploration'});
    assert.match(render(7),/Lv\. 2.*Lv\. 0.*SP.*Lv\. 1/);
    me.skills.mineral_exploration=0;
    assert.ok(!render(7).includes(messages.skillCardPath));
  });
}
