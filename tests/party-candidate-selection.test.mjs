import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints:['src/ui/PartyFormationPanel.tsx'], bundle:true, write:false, platform:'node',
  format:'esm', jsx:'automatic', jsxImportSource:'preact',
  plugins:[{name:'formation-view',setup(builder){
    builder.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},args=>({path:args.path,namespace:'view'}));
    builder.onLoad({filter:/.*/,namespace:'view'},()=>({contents:`
      export const useEffect=()=>{}, useRef=current=>({current}), useTranslation=()=>({t:key=>key});
      export const useState=initial=>globalThis.formationState(initial);
    `}));
  }}],
});
const {PartyFormationPanel} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

test('후보 선택 취소는 계약 요청 없이 편성 확인을 닫고 CP 제한 후보는 선택할 수 없다',()=>{
  const candidate = {candidateId:'guild:novice',source:'GUILD',status:'AVAILABLE'};
  const slots = [true,{playerVersion:1,entries:[candidate]}];
  let cursor;
  const gameSessionClient = {state:{map:{id:'city'},me:{version:1,position:{column:1,row:2}}},request:()=>assert.fail()};
  globalThis.formationState = initial=>{
    const i=cursor++;
    if (!(i in slots)) slots[i]=initial;
    return [slots[i],value=>{slots[i]=value}];
  };
  function render(){
    cursor=0;
    const tree=PartyFormationPanel({gameSessionClient,currentFacilityIdentifier:'guild',actionsAreDisabled:false});
    const buttons={};
    function visit(node){
      if(!node?.props)return;
      if(node.type==='input')buttons.availableCandidateFilter=node.props;
      if(node.type==='button')buttons[node.props.children]=node.props;
      [node.props.children].flat(Infinity).forEach(visit);
    }
    visit(tree);
    return buttons;
  }
  try {
    render()['formation.choose'].onClick();
    const selected=render();
    assert.equal(selected['formation.choose']['aria-pressed'],true);
    assert.ok(selected['formation.add']);
    selected['formation.cancelSelection'].onClick();
    assert.equal(render()['formation.add'],undefined);
    candidate.status='CP_OUT_OF_RANGE';
    assert.equal(render()['formation.choose'].disabled,true);
    render().availableCandidateFilter.onChange({currentTarget:{checked:true}});
    assert.equal(render()['formation.choose'],undefined);
    candidate.status='AVAILABLE';
    assert.equal(render()['formation.choose'].disabled,false);
    assert.equal(render()['formation.add'],undefined);
  } finally {delete globalThis.formationState;}
});
