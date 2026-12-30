import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBuildResult=await build({entryPoints:['src/ui/NpcDialogue.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'npc-hooks',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'npc-test'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'npc-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`export const useState=value=>globalThis.npcDeliveryHarness.useState(value);export const useRef=value=>globalThis.npcDeliveryHarness.useRef(value);export const useEffect=callback=>globalThis.npcDeliveryHarness.effects.push(callback);`:`export const getLocale=()=>'ko';export const useTranslation=()=>({locale:'ko',t:(key,values)=>values?key+JSON.stringify(values):key});`}));
}}]});
const {NpcDialogue,canPreviewGiver,questGiverEntrance,citizenshipGuildGuidance}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);
function findDeliveryButton(currentNodeValue,currentButtonText){
 if(!currentNodeValue||typeof currentNodeValue!=='object')return null;
 if(currentNodeValue.type==='button'&&(currentNodeValue.props['aria-label']===currentButtonText||String(currentNodeValue.props.children).startsWith(currentButtonText)))return currentNodeValue;
 for(const currentChildNode of [currentNodeValue.props?.children].flat(Infinity)){const currentFoundNode=findDeliveryButton(currentChildNode,currentButtonText);if(currentFoundNode)return currentFoundNode;}return null;
}
for(const currentChangeKind of ['none','version','epoch','location'])test('전달 확인·취소·중복 클릭·상태 변경: '+currentChangeKind,async()=>{
 const currentStateSlots=[],currentReferenceSlots=[],currentEffectCallbacks=[],currentRequestCalls=[];
 let currentStateCursor=0,currentReferenceCursor=0,currentAcceptedCount=0;
 const currentClientState={generation:1,epoch:1,location:{id:'city'},me:{id:'player',name:'여행자',version:2,mode:'FIELD',position:{column:1,row:1}}};
 const currentDialoguePage={serverTime:30,playerVersion:2,npc:{id:'npc',name:'모라',cityId:'iseulon',facilityId:'iseulon-market'},acceptedCount:1,maximumAcceptedCount:5,entries:[{eventId:'first',title:'첫 납품',status:'ACCEPTED',dialogue:'전달해 주세요.',items:[{itemId:'protein-jelly',required:2,owned:3,nameTranslations:{ko:'단백질젤리',en:'Protein jelly'}}],moneyP:4,action:'complete',canExecute:true,blockedReasons:[],giverNpcId:'npc',receiverNpcId:'npc'}]};
 const currentClientMock={tokens:{user_id:'owner'},state:currentClientState,accept:()=>{currentAcceptedCount++;},request:async(currentRequestPath,currentRequestBody)=>{currentRequestCalls.push({currentRequestPath,currentRequestBody});return currentRequestBody?{state:currentClientState}:currentRequestPath==='/v1/game/state'?currentClientState:currentDialoguePage;}};
 const previousTestHarness=globalThis.npcDeliveryHarness;
 globalThis.npcDeliveryHarness={effects:currentEffectCallbacks,useState:currentInitialValue=>{const currentSlotIndex=currentStateCursor++;if(!(currentSlotIndex in currentStateSlots))currentStateSlots[currentSlotIndex]=currentInitialValue;return [currentStateSlots[currentSlotIndex],currentNextValue=>{currentStateSlots[currentSlotIndex]=currentNextValue;}];},useRef:currentInitialValue=>{const currentSlotIndex=currentReferenceCursor++;return currentReferenceSlots[currentSlotIndex]??={current:currentInitialValue};}};
 function renderDeliveryPanel(){currentStateCursor=0;currentReferenceCursor=0;return NpcDialogue({gameSessionClient:currentClientMock,currentNpcIdentifier:'npc',currentNpcName:'모라',actionsAreDisabled:false,currentPlayerVersion:currentClientState.me.version});}
 async function settleDeliveryWork(){await new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));}
 try{
  let currentPanelTree=renderDeliveryPanel();currentEffectCallbacks[0]();findDeliveryButton(currentPanelTree,'npc.talk').props.onClick();
  currentPanelTree=renderDeliveryPanel();findDeliveryButton(currentPanelTree,'journal.refresh').props.onClick();await settleDeliveryWork();
  currentPanelTree=renderDeliveryPanel();assert.equal(findDeliveryButton(currentPanelTree,'npc.complete'),null);
  findDeliveryButton(currentPanelTree,'첫 납품 · npc.accepted').props.onClick();
  currentPanelTree=renderDeliveryPanel();findDeliveryButton(currentPanelTree,'npc.complete').props.onClick();
  currentPanelTree=renderDeliveryPanel();assert.match(JSON.stringify(currentPanelTree),/여행자/);assert.match(JSON.stringify(currentPanelTree),/단백질젤리/);assert.match(JSON.stringify(currentPanelTree),/quantity\\?":2/);
  assert.match(JSON.stringify(currentPanelTree),/remaining\\?":1/);
  assert.equal(currentRequestCalls.filter(currentRequestCall=>currentRequestCall.currentRequestBody).length,0);
  findDeliveryButton(currentPanelTree,'npc.deliveryCancel').props.onClick();assert.equal(findDeliveryButton(renderDeliveryPanel(),'npc.deliveryConfirm'),null);
  findDeliveryButton(renderDeliveryPanel(),'npc.complete').props.onClick();
  const currentConfirmButton=findDeliveryButton(renderDeliveryPanel(),'npc.deliveryConfirm');
  if(currentChangeKind==='version')currentClientState.me.version++;
  if(currentChangeKind==='epoch')currentClientState.epoch++;
  if(currentChangeKind==='location')currentClientState.location.id='other';
  currentConfirmButton.props.onClick();currentConfirmButton.props.onClick();await settleDeliveryWork();
  const currentPostedRequests=currentRequestCalls.filter(currentRequestCall=>currentRequestCall.currentRequestBody);
  assert.equal(currentPostedRequests.length,currentChangeKind==='none'?1:0);assert.equal(currentAcceptedCount,currentChangeKind==='none'?2:1);
  if(currentChangeKind==='none')assert.deepEqual(currentPostedRequests[0],{currentRequestPath:'/v1/game/main-events/first/complete',currentRequestBody:{npcId:'npc',expectedVersion:2}});
 }finally{globalThis.npcDeliveryHarness=previousTestHarness;}
});

test('수령 담당자가 현재 지도 한 장소에만 있을 때 전달처와 구별해 안내한다',()=>{
 const guild={facilityId:'guild',npcs:[{id:'giver',name:'리네'}],entrance:{column:2,row:3}};
 const market={facilityId:'market',npcs:[{id:'receiver',name:'모라'}],entrance:{column:4,row:5}};
 assert.deepEqual(questGiverEntrance([market,guild],'giver'),{name:'리네',column:2,row:3});
 assert.equal(questGiverEntrance([market],'giver'),undefined);
 assert.equal(questGiverEntrance([guild,guild],'giver'),undefined);
 assert.equal(questGiverEntrance(undefined,'giver'),undefined);
});

test('시민권 차단 안내는 현지 길드가 하나일 때만 출입구를 표시한다',()=>{
 const guild={facilityKind:'guild',facilityId:'city-guild',entrance:{column:12,row:12}};
 const shop={facilityKind:'bookshop',facilityId:'shop',entrance:{column:17,row:12}};
 assert.deepEqual(citizenshipGuildGuidance([shop,guild]),{entrance:guild.entrance,showCoordinates:true});
 assert.equal(citizenshipGuildGuidance([shop]),undefined);
 assert.equal(citizenshipGuildGuidance([guild,guild]),undefined);
 assert.equal(citizenshipGuildGuidance(undefined),undefined);
});

test('표시된 납품 장소가 같은 길드일 때만 시민권 좌표를 생략한다',()=>{
 const guild={facilityKind:'guild',facilityId:'local',entrance:{column:12,row:12}};
 const shown={kind:'guild',column:12,row:12};
 assert.deepEqual(citizenshipGuildGuidance([guild],shown),{entrance:guild.entrance,showCoordinates:false});
 for(const other of [undefined,{...shown,kind:'market'},{...shown,row:13},{...shown,column:13}]){
   assert.deepEqual(citizenshipGuildGuidance([guild],other),{entrance:guild.entrance,showCoordinates:true});
 }
});

test('수령처는 현재 도시의 다른 입구만 선택하며 길드 안내와 같은 좌표는 반복하지 않는다',()=>{
 const town={safeTown:true,columns:32,rows:32};
 const shop={column:17,row:12};
 const guild={column:12,row:12};
 assert.equal(canPreviewGiver(shop,town,guild),true);
 assert.equal(canPreviewGiver(shop,town,{...shop}),false);
 assert.equal(canPreviewGiver(guild,town,shop,{...guild}),false);
 assert.equal(canPreviewGiver(shop,{...town,safeTown:false},guild),false);
 assert.equal(canPreviewGiver({...shop,column:32},town,guild),false);
 assert.equal(canPreviewGiver({...shop,row:-1},town,guild),false);
 assert.equal(canPreviewGiver(shop,undefined,guild),false);
});
