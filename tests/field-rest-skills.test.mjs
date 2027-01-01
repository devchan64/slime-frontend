import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {formatMessage, parsePack} from '../src/i18n/catalog.mjs';

const bundle = await build({
  stdin: {resolveDir:process.cwd(), contents:`
    export {FieldExploration} from './src/ui/FieldExploration';
    export {FieldScouting} from './src/ui/FieldScouting';
    export {setTranslation} from './src/i18n';
  `},
  bundle:true, write:false, platform:'node', format:'esm', jsx:'automatic', jsxImportSource:'preact',
  plugins:[{name:'field-skill-controls', setup(builder) {
    builder.onResolve({filter:/^(preact\/hooks|.*\/i18n)$/}, ({path})=>({path:path.endsWith('/i18n')?'i18n':path,namespace:'fixture'}));
    builder.onLoad({filter:/.*/,namespace:'fixture'}, ({path})=>({contents:path==='preact/hooks'
      ? 'export const useRef=current=>({current}), useState=value=>[globalThis.observation??value,next=>{globalThis.observation=next}], useEffect=()=>{};'
      : 'let translation; export const setTranslation=value=>{translation=value}, useTranslation=()=>translation;'
    }));
  }}],
});
const {FieldExploration,FieldScouting,setTranslation} = await import(
  'data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

function descendants(node) {
  if (Array.isArray(node)) return node.flatMap(descendants);
  return node == null ? [] : [node,...descendants(node.props?.children)];
}

for (const locale of ['ko','en']) test(locale+' 휴식 전 버튼도 최신 상태를 확인하고 휴식 종료 후 탐색·정찰을 재개한다', async()=>{
  const catalog=parsePack(await readFile('src/i18n/locales/'+locale+'/field.yaml','utf8'),'field.yaml');
  setTranslation({locale,t:(key,values)=>formatMessage(catalog[key.slice(6)],values)});
  const client={};
  const requests=[];
  const submit=(path,body)=>{requests.push([path,body])};
  const position={column:3,row:3};
  const option={range:4,successPercent:60,skillAvailable:true};
  function render(active, fp=15, skills={literacy:3,scouting:3}) {
    const state=client.state={
      location:{id:'field'},map:{startPoint:{column:0,row:0},safeRadius:1},
      me:{id:'player',mode:'FIELD',position,fieldRest:{active},fp,skills,
        exploration:{fpCost:2,literacyRequired:2,options:{mineral:option,treasure:option}},
        scouting:{minimumUseLevel:1,literacyRequired:2,range:5,fpCost:1}},
    };
    const props={currentGameState:state,currentGameClient:client,currentActionsDisabled:false};
    const nodes=descendants([
      FieldExploration({...props,currentTargetPosition:position,submitExplorationCommand:submit}),
      FieldScouting({...props,currentTargetMonster:{id:'target',state:'AVAILABLE',position},
        currentServerTime:10,submitScoutCommand:submit}),
    ]);
    return {nodes,buttons:nodes.filter(node=>node.type==='button').map(node=>node.props)};
  }
  const before=render(false);
  assert.deepEqual(before.buttons.map(b=>b.disabled),[false,false,false]);
  const resting=render(true);
  assert.deepEqual(resting.buttons.map(b=>b.disabled),[true,true,true]);
  for (const message of [catalog.stopRestToExplore,catalog.stopRestToScout]) {
    assert.equal(resting.nodes.filter(node=>node===message).length,1);
  }
  for (const button of [...before.buttons,...resting.buttons]) button.onClick();
  assert.deepEqual(requests,[]);
  const untrained=render(true,15,{literacy:3});
  assert.ok(!untrained.nodes.includes(catalog.stopRestToScout));
  assert.ok(untrained.nodes.includes(catalog.stopRestToExplore));
  const exhausted=render(true,0);
  assert.ok(!exhausted.nodes.includes(catalog.stopRestToScout));
  assert.ok(!exhausted.nodes.includes(catalog.stopRestToExplore));
  const limited=render(true,1);
  assert.ok(limited.nodes.includes(catalog.stopRestToScout));
  assert.ok(!limited.nodes.includes(catalog.stopRestToExplore));
  const resumed=render(false);
  assert.deepEqual(resumed.buttons.map(b=>b.disabled),[false,false,false]);
  for (const button of resumed.buttons) {button.onClick(); await Promise.resolve()}
  assert.deepEqual(requests,[
    ['/v1/game/skills/explore',{position,resourceKind:'mineral'}],
    ['/v1/game/skills/explore',{position,resourceKind:'treasure'}],
    ['/v1/game/skills/scout',{monsterId:'target'}],
  ]);
  assert.deepEqual(render(false,1).buttons.map(b=>b.disabled),[true,true,false]);
});

for(const locale of ['ko','en'])test(locale+' 정찰 당시 관측은 회복 후 유지하고 만료·다른 종은 숨긴다',async()=>{
  const catalog=parsePack(await readFile('src/i18n/locales/'+locale+'/field.yaml','utf8'),'field.yaml');
  setTranslation({locale,t:(key,values)=>formatMessage(catalog[key.slice(6)],values)});
  const position={column:3,row:3};
  const state={generation:1,epoch:1,location:{id:'field'},map:{id:'meadow',startPoint:{column:0,row:0},safeRadius:1},
    me:{id:'player',mode:'FIELD',position,fp:12,skills:{literacy:3,scouting:3},
      scouting:{minimumUseLevel:1,literacyRequired:2,range:5,fpCost:1}}};
  function render(now,species){
    return descendants(FieldScouting({
      currentGameState:state,currentGameClient:{state},currentActionsDisabled:false,currentServerTime:now,
      currentTargetMonster:{id:'target',state:'AVAILABLE',position,monsterTypeId:species},
      submitScoutCommand:(_path,_body,receive)=>receive({scouting:{monsterId:'target',mapId:'meadow',
        observedAt:100,expiresAt:160,succeeded:true,fpCost:1,countBand:{minimumCount:1,maximumCount:1}}}),
    }));
  }
  try{
    render(100,'slime').find(n=>n.type==='button').props.onClick();
    state.me.fp++;
    assert.ok(render(159,'slime').includes(catalog.scoutAtObservation));
    assert.ok(!render(159,'stone-crab').includes(catalog.scoutAtObservation));
    assert.ok(!render(160,'slime').includes(catalog.scoutAtObservation));
  }finally{delete globalThis.observation;}
});
