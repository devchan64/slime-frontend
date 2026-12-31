import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/ui/FieldFirstAid.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{
 name:'first-aid-locale',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'first-aid-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'first-aid-test'},()=>({contents:'export const useTranslation=()=>({t:key=>key});',loader:'js'}));
 }
}]});
const {FieldFirstAid}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
test('응급처치는 올림된 HP 표시가 아닌 실제 완충 상태를 사용한다',()=>{
 const currentGameState={me:{mode:'FIELD',hp:10,maxHp:10,healthFull:false,fp:1,position:{column:5,row:5},
  firstAid:{consumableId:'clean-bandage',consumedOnSuccess:1,minimumUseLevel:1,literacyRequired:1,restorationHp:1},
  bag:{items:[{id:'clean-bandage',kind:'consumable',quantity:1}]},skills:{first_aid:1,literacy:1}},
  map:{startPoint:{column:0,row:0},safeRadius:1}};
 const currentRenderButton=()=>FieldFirstAid({currentGameState,actionsAreDisabled:false,submitFirstAidCommand:()=>{}});
 assert.equal(currentRenderButton().props.disabled,false);
 currentGameState.me.healthFull=true;
 assert.equal(currentRenderButton().props.disabled,true);
});
test('생산 붕대 버튼은 선택 배치만 전송하고 구형 재고 부족과 분리한다',()=>{
 const currentSentBatches=[];
 const currentGameState={me:{mode:'FIELD',hp:1,maxHp:10,fp:1,position:{column:5,row:5},
  firstAid:{consumableId:'clean-bandage',consumedOnSuccess:1,minimumUseLevel:1,literacyRequired:1,restorationHp:5},
  bag:{items:[{id:'production-batch:a',batchId:'a',definitionId:'clean-bandage',kind:'consumable',quantity:1,itemLevel:2}]},skills:{first_aid:1,literacy:1}},map:{startPoint:{column:0,row:0},safeRadius:1}};
 const currentRender=()=>FieldFirstAid({currentGameState,actionsAreDisabled:false,submitFirstAidCommand:currentBatchId=>currentSentBatches.push(currentBatchId)});
 const currentButtons=currentRender().props.children;
 assert.equal(currentButtons[0].props.disabled,true);
 assert.equal(currentButtons[1][0].props.disabled,false);
 currentButtons[1][0].props.onClick();assert.deepEqual(currentSentBatches,['a']);
 currentGameState.me.bag.items=[];assert.equal(currentRender().props.disabled,true);
});

test('도시와 휴식 중에는 안전 반경 밖이어도 일반 붕대와 생산 붕대를 사용할 수 없다',()=>{
 const state={me:{mode:'FIELD',hp:1,maxHp:10,fp:0,position:{column:4,row:3},
  skills:{first_aid:1,literacy:2},fieldRest:{active:false},
  firstAid:{consumableId:'clean-bandage',consumedOnSuccess:1,minimumUseLevel:1,literacyRequired:2,restorationHp:5},
  bag:{items:[{id:'clean-bandage',kind:'consumable',quantity:1},
    {id:'production-batch:a',batchId:'a',definitionId:'clean-bandage',kind:'consumable',quantity:1,itemLevel:2}]}},
  map:{startPoint:{column:0,row:0},safeRadius:1,safeTown:false}};
 function check(disabled){
  const tree=FieldFirstAid({currentGameState:state,actionsAreDisabled:false,submitFirstAidCommand(){}});
  assert.deepEqual(tree.props.children.flat().map(button=>button.props.disabled),[disabled,disabled]);
 }
 check(false);
 state.map.safeTown=true;
 check(true);
 state.map.safeTown=false;
 state.me.fieldRest.active=true;
 check(true);
});
