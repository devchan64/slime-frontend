import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBuildResult=await build({entryPoints:['src/ui/RefiningContractsPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'refining-hooks',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImport=>({path:currentImport.path,namespace:'refining-test'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'refining-test'},currentImport=>({loader:'js',contents:currentImport.path==='preact/hooks'?`export const useState=(value)=>globalThis.refiningHarness.useState(value);export const useRef=(value)=>({current:value});export const useEffect=(callback)=>globalThis.refiningHarness.effects.push(callback);`:`export const useTranslation=()=>({locale:'ko',t:key=>key});`}));
}}]});
const {RefiningContractsPanel}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);
function findClaimButton(currentNodeValue){
 if(!currentNodeValue||typeof currentNodeValue!=='object')return null;
 if(currentNodeValue.type==='button'&&currentNodeValue.props.children==='workshop.claim')return currentNodeValue;
 for(const currentChildNode of [currentNodeValue.props?.children].flat(Infinity)){const currentResultNode=findClaimButton(currentChildNode);if(currentResultNode)return currentResultNode;}
 return null;
}
test('정제 수령은 원래 세션에서 한 번 요청하고 상태·목록을 갱신한다',async()=>{
 for(const currentSessionChange of ['unchanged','owner','epoch','map','encounter']){
  const changeSessionBeforeClick=currentSessionChange!=='unchanged';
  const currentRequestCalls=[];let currentStateIndex=0;let currentAcceptedCount=0;
  const currentPanelPage={serverTime:150,playerVersion:1,nextCursor:null,entries:[{contractId:'one',facilityId:'workshop',startedAt:100,readyAt:130,claimedAt:null,status:'READY',quote:{grade:'low',outputQuantity:1,inputQuantity:2,costP:1,durationSeconds:30,outputMaterial:{materialId:'leather',name:'가죽',englishName:'Leather'}}}]};
  const currentClientState={generation:1,epoch:1,map:{id:'city'},location:{id:'city'},me:{id:'player',mode:'FIELD',battleId:null,position:{column:1,row:1},version:1}};
  const currentClientMock={tokens:{user_id:'owner'},state:currentClientState,request:async(currentPath,currentBody)=>{currentRequestCalls.push({currentPath,currentBody});return currentBody?{state:currentClientState}:currentPanelPage;},accept:()=>{currentAcceptedCount++;}};
  const previousTestHarness=globalThis.refiningHarness;
  globalThis.refiningHarness={effects:[],useState:currentInitialValue=>[currentStateIndex++===0?currentPanelPage:currentInitialValue,()=>{}]};
  let currentCleanupCallbacks=[];
  try{
   const currentPanelTree=RefiningContractsPanel({gameSessionClient:currentClientMock,currentFacilityIdentifier:'workshop',actionsAreDisabled:false});
   currentCleanupCallbacks=globalThis.refiningHarness.effects.map(currentEffect=>currentEffect());
   if(currentSessionChange==='owner')currentClientMock.tokens.user_id='other';
   if(currentSessionChange==='epoch')currentClientState.epoch++;
   if(currentSessionChange==='map')currentClientState.map.id='other';
   if(currentSessionChange==='encounter')currentClientState.reservation={monsterId:'wolf'};
   const currentClaimButton=findClaimButton(currentPanelTree);assert.ok(currentClaimButton);
   currentClaimButton.props.onClick();currentClaimButton.props.onClick();
   await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
   assert.equal(currentRequestCalls.length,changeSessionBeforeClick?0:2);
   assert.equal(currentAcceptedCount,changeSessionBeforeClick?0:1);
   if(!changeSessionBeforeClick)assert.deepEqual(currentRequestCalls[0].currentBody,{expectedVersion:1});
  }finally{currentCleanupCallbacks.forEach(currentCleanup=>currentCleanup?.());globalThis.refiningHarness=previousTestHarness;}
 }
});

test('가공 생성 완료 알림은 첫 계약 페이지를 갱신하고 떠난 세션에서는 조회하지 않는다',async()=>{
 for(const changeSessionBeforeNotification of [false,true]){
  const currentRequestCalls=[],currentStoredPages=[];
  let currentStateIndex=0;
  const currentContractPage={serverTime:150,playerVersion:2,nextCursor:null,entries:[]};
  const currentClientMock={tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'city'},location:{id:'city'},me:{id:'player',mode:'FIELD',battleId:null,position:{column:1,row:1},version:2}},request:async(currentRequestPath)=>{currentRequestCalls.push(currentRequestPath);return currentContractPage;}};
  const previousTestHarness=globalThis.refiningHarness;
  globalThis.refiningHarness={effects:[],useState:currentInitialValue=>{const currentSlotIndex=currentStateIndex++;return [currentInitialValue,currentNextValue=>{if(currentSlotIndex===0)currentStoredPages.push(currentNextValue);}];}};
  let currentCleanupCallbacks=[];
  try{
   const currentPanelTree=RefiningContractsPanel({gameSessionClient:currentClientMock,currentFacilityIdentifier:'workshop',actionsAreDisabled:false});
   currentCleanupCallbacks=globalThis.refiningHarness.effects.map(currentEffect=>currentEffect());
   const currentCreatePanel=currentPanelTree.props.children[0];
   assert.equal(typeof currentCreatePanel.props.onRefiningCreated,'function');
   if(changeSessionBeforeNotification)currentClientMock.state.generation++;
   currentCreatePanel.props.onRefiningCreated();
   await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
   assert.deepEqual(currentRequestCalls,changeSessionBeforeNotification?[]:['/v1/game/workshops/workshop/refining-contracts']);
   assert.deepEqual(currentStoredPages,changeSessionBeforeNotification?[]:[currentContractPage]);
  }finally{currentCleanupCallbacks.forEach(currentCleanup=>currentCleanup?.());globalThis.refiningHarness=previousTestHarness;}
 }
});

test('다른 작업장의 가공 계약 응답은 표시하지 않는다',async()=>{
 const currentStoredPages=[],currentStoredNotices=[];let currentStateIndex=0;
 const currentContractPage={serverTime:150,playerVersion:1,nextCursor:null,entries:[{contractId:'one',facilityId:'other',startedAt:100,readyAt:130,claimedAt:null,status:'READY',quote:{grade:'low',outputQuantity:1,inputQuantity:2,costP:1,durationSeconds:30,outputMaterial:{materialId:'leather',name:'가죽',englishName:'Leather'}}}]};
 const currentClientMock={tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'city'},location:{id:'city'},me:{id:'player',mode:'FIELD',battleId:null,position:{column:1,row:1},version:1}},request:async()=>currentContractPage};
 const previousTestHarness=globalThis.refiningHarness;
 globalThis.refiningHarness={effects:[],useState:currentInitialValue=>{const currentSlotIndex=currentStateIndex++;return [currentInitialValue,currentNextValue=>{if(currentSlotIndex===0)currentStoredPages.push(currentNextValue);if(currentSlotIndex===1)currentStoredNotices.push(currentNextValue);}];}};
 let currentCleanupCallbacks=[];
 try{
  const currentPanelTree=RefiningContractsPanel({gameSessionClient:currentClientMock,currentFacilityIdentifier:'workshop',actionsAreDisabled:false});
  currentCleanupCallbacks=globalThis.refiningHarness.effects.map(currentEffect=>currentEffect());
  currentPanelTree.props.children[0].props.onRefiningCreated();
  await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  assert.deepEqual(currentStoredPages,[]);
  assert.match(currentStoredNotices.at(-1).message,/일치하지/);
 }finally{currentCleanupCallbacks.forEach(currentCleanup=>currentCleanup?.());globalThis.refiningHarness=previousTestHarness;}
});
