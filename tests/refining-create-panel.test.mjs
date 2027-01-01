import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBuildResult=await build({stdin:{resolveDir:process.cwd(),contents:"export {RefiningCreatePanel} from './src/ui/RefiningCreatePanel'; export {ApiError} from './src/client/response';"},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'refining-hooks',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImport=>({path:currentImport.path,namespace:'refining-test'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'refining-test'},currentImport=>({loader:'js',contents:currentImport.path==='preact/hooks'?`export const useState=(value)=>globalThis.refiningCreateHarness.useState(value);export const useRef=(value)=>globalThis.refiningCreateHarness.useRef(value);export const useEffect=(callback)=>globalThis.refiningCreateHarness.effects.push(callback);`:`export const useTranslation=()=>({locale:'ko',t:(key,params)=>params?.name!==undefined?key+params.name:params?.count!==undefined?key+params.count:key});`}));
}}]});
const {RefiningCreatePanel,ApiError}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);

function findQuantityInput(node) {
 if (node?.type === 'input' && node.props.type === 'number') return node;
 for (const child of [node?.props?.children].flat(Infinity)) {
  if (!child?.props) continue;
  const input = findQuantityInput(child);
  if (input) return input;
 }
}
function findRefiningButton(currentNodeValue,currentButtonText){
 if(!currentNodeValue||typeof currentNodeValue!=='object')return null;
 if(currentNodeValue.type==='button'&&currentNodeValue.props.children===currentButtonText)return currentNodeValue;
 for(const currentChildNode of [currentNodeValue.props?.children].flat(Infinity)){const currentFoundNode=findRefiningButton(currentChildNode,currentButtonText);if(currentFoundNode)return currentFoundNode;}return null;
}
for(const scenario of ['submit','conflict','retry','short','noDelivery','unverified'])test('가공 의뢰 수량 조정과 접수: '+scenario,async()=>{
 const currentFirstSubmissionFails = scenario === 'retry';
 const short = !['submit','conflict','retry'].includes(scenario);
 const owned = short ? 28 : 2;
 const currentStateSlots=[],currentReferenceSlots=[],currentEffects=[];let currentStateCursor=0,currentReferenceCursor=0;
 const currentRecipeEntry={collectionId:'hide',grade:'low',outputQuantity:1,inputQuantity:2,costP:1,durationSeconds:30,outputMaterial:{materialId:'leather-low',name:'하급 가죽',englishName:'Low leather'}};
 const currentRequestCalls=[];
 const currentClientState={generation:1,epoch:1,map:{id:'city'},location:{id:'city'},me:{id:'player',mode:'FIELD',battleId:null,position:{column:1,row:1},version:1}};
 let currentServerTime=70;
 if(currentFirstSubmissionFails){
  currentClientState.serverTime=currentServerTime;
  Object.assign(currentClientState.me,{openWorldOnly:true,worldSeason:{endsAt:100},
   citizenshipSummary:{records:[{cityId:'city',status:'VALID',startsAt:1,expiresAt:200}]}});
 }
 let currentAcceptedCount=0,currentCreatedNotifications=0;
 const currentClientMock={readServerTimestamp:()=>currentServerTime,tokens:{user_id:'owner'},state:currentClientState,accept:()=>{currentAcceptedCount++;},request:async(currentPath,currentBody)=>{
  if (currentPath === '/v1/game/main-events') {
   if (currentFirstSubmissionFails || scenario === 'unverified') throw new Error('offline');
   if (scenario === 'noDelivery') return {serverTime:4,playerVersion:1,entries:[]};
   const npc = {id:'npc',name:'NPC',cityId:'town',facilityId:'town-bookshop'};
   return {serverTime:4,playerVersion:1,entries:[{eventId:'test',title:'Delivery',acceptedAt:1,
    completedAt:null,moneyP:5,status:'ACCEPTED',materialsSufficient:true,giver:{...npc,id:'giver'},receiver:npc,
    items:[{itemId:'hide',required:2,owned,nameTranslations:{ko:'가죽',en:'Hide'}}]}]};
  }
  currentRequestCalls.push({currentPath,currentBody});
  if(currentBody){
   if(scenario==='conflict')throw new ApiError('VERSION_CONFLICT','version changed',409);
   if(currentFirstSubmissionFails&&currentRequestCalls.filter(currentRequestCall=>currentRequestCall.currentBody).length===1)throw new TypeError('network');
   return {state:currentClientState};
  }
  if(currentPath.includes('catalog'))return {facilityId:'workshop',available:true,unavailableReason:null,grades:['low'],entries:[currentRecipeEntry]};
  return {quote:{...currentRecipeEntry,ownedQuantity:owned,outputQuantity:short?15:1,inputQuantity:short?30:2},quoteToken:'a'.repeat(64),playerVersion:1,ownedCoins:10};
 }};
 const previousTestHarness=globalThis.refiningCreateHarness;
 globalThis.refiningCreateHarness={effects:currentEffects,useState:currentInitialValue=>{
  const currentSlotIndex=currentStateCursor++;if(!(currentSlotIndex in currentStateSlots))currentStateSlots[currentSlotIndex]=currentInitialValue;
  return [currentStateSlots[currentSlotIndex],currentNextValue=>{currentStateSlots[currentSlotIndex]=currentNextValue;}];
 },useRef:currentInitialValue=>{const currentSlotIndex=currentReferenceCursor++;return currentReferenceSlots[currentSlotIndex]??=( {current:currentInitialValue});}};
 function renderRefiningPanel(){currentStateCursor=0;currentReferenceCursor=0;return RefiningCreatePanel({gameSessionClient:currentClientMock,currentFacilityIdentifier:'workshop',actionsAreDisabled:false,onRefiningCreated:()=>{currentCreatedNotifications++;}});}
 try{
  let currentPanelTree=renderRefiningPanel();currentEffects[0]();
  findRefiningButton(currentPanelTree,'workshop.refiningBrowse').props.onClick();await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  if (short) findQuantityInput(renderRefiningPanel()).props.onInput({currentTarget:{value:'15'}});
  currentPanelTree=renderRefiningPanel();findRefiningButton(currentPanelTree,'workshop.refiningQuote').props.onClick();await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  currentPanelTree=renderRefiningPanel();const currentSubmitButton=findRefiningButton(currentPanelTree,'workshop.refiningSubmit');assert.ok(currentSubmitButton);
  assert.ok(findRefiningButton(currentPanelTree,'workshop.closeQuote'));
  currentClientState.me.version=2;
  assert.match(JSON.stringify(renderRefiningPanel()),/workshop.refreshRefiningQuote/);
  currentClientState.me.version=1;
  assert.doesNotMatch(JSON.stringify(renderRefiningPanel()),/workshop.refreshRefiningQuote/);
  if (short) {
   assert.equal(currentSubmitButton.props.disabled,true);
   assert.match(JSON.stringify(currentPanelTree),/workshop.refiningShortfall2/);
   if (scenario === 'unverified') {
    assert.match(JSON.stringify(currentPanelTree),/workshop.deliveryUnknown/);
    assert.doesNotMatch(JSON.stringify(currentPanelTree),/workshop.keepDelivery|workshop.useAvailable/);
    return;
   }
   if (scenario === 'short') assert.match(JSON.stringify(currentPanelTree),/workshop.refiningNamedSummary가죽/);
   const adjustment = scenario === 'short' ? 'workshop.keepDelivery13' : 'workshop.useAvailable14';
   findRefiningButton(currentPanelTree,adjustment).props.onClick();
   assert.equal(findQuantityInput(renderRefiningPanel()).props.value,scenario === 'short' ? '13' : '14');
   assert.equal(findRefiningButton(renderRefiningPanel(),'workshop.refiningSubmit'),null);
   assert.equal(currentRequestCalls.filter(call=>call.currentBody).length,0);
   return;
  }
  assert.match(JSON.stringify(currentPanelTree),currentFirstSubmissionFails
    ? /workshop.refiningSummary/ : /workshop.refiningNamedSummary가죽/);
  assert.match(JSON.stringify(currentPanelTree),/workshop.refiningRemaining0/);
  assert.match(JSON.stringify(currentPanelTree),/workshop.balanceAfter/);
  assert.match(JSON.stringify(currentPanelTree),currentFirstSubmissionFails ? /workshop.deliveryUnknown/ : /workshop.deliveryRisk/);
  assert.doesNotMatch(JSON.stringify(currentPanelTree),/workshop.keepDelivery/);
  if(currentFirstSubmissionFails){
   assert.match(JSON.stringify(currentPanelTree),/workshop.seasonSettlement/);
   currentServerTime=100;
   assert.equal(findRefiningButton(renderRefiningPanel(),'workshop.refiningSubmit').props.disabled,true);
   currentSubmitButton.props.onClick();
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(currentRequestCalls.length,2);
   currentServerTime=70;
  }
  // 실제 이동 응답 뒤 상태 재조회는 좌표 객체의 필드 순서를 바꿀 수 있다.
  currentClientMock.state.epoch++;
  currentSubmitButton.props.onClick();
  await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  assert.equal(currentRequestCalls.length,2);
  currentClientMock.state.epoch--;
  currentClientMock.state.me.position={row:1,column:1};
  currentSubmitButton.props.onClick();currentSubmitButton.props.onClick();await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  if(scenario==='conflict'){
   assert.deepEqual(currentRequestCalls.map(call=>!!call.currentBody),[false,false,true,false]);
   assert.match(JSON.stringify(renderRefiningPanel()),/workshop.refiningQuoteUpdated/);
   assert.equal(currentAcceptedCount,0);
   return;
  }
  if(currentFirstSubmissionFails){
   currentServerTime=100;
   assert.match(JSON.stringify(renderRefiningPanel()),/workshop.seasonReceipt/);
   assert.equal(findRefiningButton(renderRefiningPanel(),'workshop.refiningSubmit').props.disabled,false);
   const retryPanel=renderRefiningPanel();
   assert.equal(findRefiningButton(retryPanel,'workshop.closeQuote'),null);
   assert.ok(findRefiningButton(retryPanel,'workshop.refiningQuote').props.disabled);
   assert.ok(findRefiningButton(retryPanel,'workshop.refiningBrowse').props.disabled);
   assert.match(JSON.stringify(retryPanel),/workshop.uncertain/);
   assert.equal(currentCreatedNotifications,0);assert.equal(currentAcceptedCount,0);
   findRefiningButton(renderRefiningPanel(),'workshop.refiningSubmit').props.onClick();
   await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
   assert.deepEqual(currentRequestCalls[2].currentBody,currentRequestCalls[3].currentBody);
  }
  assert.equal(currentRequestCalls.filter(currentRequestCall=>currentRequestCall.currentBody).length,currentFirstSubmissionFails?2:1);assert.equal(currentAcceptedCount,1);assert.equal(currentCreatedNotifications,1);
  assert.equal(currentRequestCalls[2].currentBody.quantity,1);assert.equal(currentRequestCalls[2].currentBody.quoteToken,'a'.repeat(64));
  currentClientMock.tokens.user_id='other';findRefiningButton(renderRefiningPanel(),'workshop.refiningBrowse').props.onClick();await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));assert.equal(currentRequestCalls.length,currentFirstSubmissionFails?4:3);
 }finally{globalThis.refiningCreateHarness=previousTestHarness;}
});

for(const currentMismatchKind of ['facility','collection','grade','quantity','sync','stillBehind','moved','older'])test('가공 견적의 요청 조건과 상태 동기화 검증: '+currentMismatchKind,async()=>{
 const currentStateSlots=[],currentReferenceSlots=[],currentEffects=[],currentRequestCalls=[];
 let currentStateCursor=0,currentReferenceCursor=0;
 const currentRecipeEntry={collectionId:'hide',grade:'low',outputQuantity:1,inputQuantity:2,costP:1,durationSeconds:30,outputMaterial:{materialId:'leather-low',name:'하급 가죽',englishName:'Low leather'}};
 let refreshes=0;
 const newer=['sync','stillBehind','moved'].includes(currentMismatchKind);
 const currentClientMock={refreshFieldPoints:async before=>{
  refreshes++;
  assert.equal(before,currentClientMock.state);
  if(currentMismatchKind!=='stillBehind')before.me.version=2;
  if(currentMismatchKind==='moved')before.me.position.column++;
 },tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'city'},location:{id:'city'},me:{id:'player',mode:'FIELD',battleId:null,position:{column:1,row:1},version:currentMismatchKind==='older'?2:1}},request:async(currentRequestPath,currentRequestBody)=>{
  currentRequestCalls.push({currentRequestPath,currentRequestBody});
  if(currentRequestPath.includes('catalog'))return {facilityId:currentMismatchKind==='facility'?'other':'workshop',available:true,unavailableReason:null,grades:['low'],entries:[currentRecipeEntry]};
  return {quote:{...currentRecipeEntry,ownedQuantity:10,collectionId:currentMismatchKind==='collection'?'iron-ore':'hide',grade:currentMismatchKind==='grade'?'high':'low',outputQuantity:currentMismatchKind==='quantity'?2:1},quoteToken:'a'.repeat(64),playerVersion:newer?2:1,ownedCoins:10};
 }};
 const previousTestHarness=globalThis.refiningCreateHarness;
 globalThis.refiningCreateHarness={effects:currentEffects,useState:currentInitialValue=>{
  const currentSlotIndex=currentStateCursor++;if(!(currentSlotIndex in currentStateSlots))currentStateSlots[currentSlotIndex]=currentInitialValue;
  return [currentStateSlots[currentSlotIndex],currentNextValue=>{currentStateSlots[currentSlotIndex]=currentNextValue;}];
 },useRef:currentInitialValue=>{const currentSlotIndex=currentReferenceCursor++;return currentReferenceSlots[currentSlotIndex]??={current:currentInitialValue};}};
 function renderRefiningMismatchPanel(){currentStateCursor=0;currentReferenceCursor=0;return RefiningCreatePanel({gameSessionClient:currentClientMock,currentFacilityIdentifier:'workshop',actionsAreDisabled:false});}
 try{
  let currentPanelTree=renderRefiningMismatchPanel();currentEffects[0]();
  findRefiningButton(currentPanelTree,'workshop.refiningBrowse').props.onClick();
  await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
  currentPanelTree=renderRefiningMismatchPanel();
  if(currentMismatchKind==='facility')assert.equal(findRefiningButton(currentPanelTree,'workshop.refiningQuote'),null);
  else{
   findRefiningButton(currentPanelTree,'workshop.refiningQuote').props.onClick();
   await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
   currentPanelTree=renderRefiningMismatchPanel();
  }
  assert.equal(refreshes,newer?1:0);
  assert.equal(!!findRefiningButton(currentPanelTree,'workshop.refiningSubmit'),currentMismatchKind==='sync');
  assert.equal(currentRequestCalls.filter(currentRequestCall=>currentRequestCall.currentRequestBody).length,0);
  if(currentMismatchKind==='facility')assert.match(currentStateSlots[4].message,/일치하지/);
  else if(['older','stillBehind'].includes(currentMismatchKind))assert.equal(currentStateSlots[4].key,'workshop.refiningStateChanged');
  else if(!newer)assert.equal(currentStateSlots[4].key,'workshop.refiningRecipeMismatch');
 }finally{globalThis.refiningCreateHarness=previousTestHarness;}
});
