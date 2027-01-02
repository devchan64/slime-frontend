import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBuildResult=await build({entryPoints:['src/ui/NpcDialogue.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'npc-hooks',setup(currentBuildContext){
 currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'npc-test'}));
 currentBuildContext.onLoad({filter:/.*/,namespace:'npc-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`export const useId=()=>'panel';export const useState=value=>globalThis.npcDeliveryHarness.useState(value);export const useRef=value=>globalThis.npcDeliveryHarness.useRef(value);export const useEffect=callback=>globalThis.npcDeliveryHarness.effects.push(callback);`:`export const getLocale=()=>globalThis.npcDeliveryHarness.locale??'ko';export const useTranslation=()=>({locale:getLocale(),t:(key,values)=>values?key+JSON.stringify(values):key});`}));
}}]});
const {NpcDialogue,timedQuestCount,deliveryCitizenshipLabel,canPreviewGiver,questGiverEntrance,citizenshipGuildGuidance}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);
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
  const cancel=findDeliveryButton(currentPanelTree,'npc.deliveryCancel');
  const focus=[];
  const cancelNode={focus:()=>focus.push('cancel')};
  cancel.ref(cancelNode);
  cancel.ref(cancelNode);
  findDeliveryButton(currentPanelTree,'npc.complete').ref.current={focus:()=>focus.push('trigger')};
  if(currentChangeKind==='none'){
    const review=currentPanelTree.props.children.find(node=>node?.type==="div").props.children.flat(Infinity).find(node=>node?.props?.['aria-label']==='npc.deliveryReview');
    review.props.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){}});
  }else cancel.props.onClick();
  assert.deepEqual(focus,['cancel','trigger']);
  assert.equal(findDeliveryButton(renderDeliveryPanel(),'npc.deliveryConfirm'),null);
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

function deliveryRows(node) {
  if (Array.isArray(node)) return node.flatMap(deliveryRows);
  if (!node?.props) return [];
  if (node.type === 'li') return [node];
  return deliveryRows(node.props.children);
}

for (const locale of ['ko','en']) test('타 도시 납품 목록은 현재 페이지의 버튼과 납품 가능 수량만 연결한다 '+locale,async t=>{
  const slots = [], refs = [], effects = [];
  let cursor = 0, ref = 0, requests = 0;
  const previous = globalThis.npcDeliveryHarness;
  t.after(()=>{globalThis.npcDeliveryHarness=previous;});
  globalThis.npcDeliveryHarness = {
    locale,effects,
    useState(initial) {
      const i=cursor++;
      if (!(i in slots)) slots[i]=initial;
      return [slots[i],value=>{slots[i]=value;}];
    },
    useRef(initial) {return refs[ref++]??={current:initial};},
  };
  const longName='ExtraLongUnbrokenMaterialName'.repeat(5);
  const destination={npcId:'reader',name:'서기',cityId:'port',facilityId:'shop',cityNameTranslations:{ko:'항구',en:'Port'}};
  const entry={
    eventId:'first',title:'첫 의뢰',status:'AVAILABLE',action:'accept',canExecute:true,blockedReasons:[],
    giverNpcId:'seller',receiverNpcId:'reader',destination,dialogue:'전해주세요.',moneyP:5,
    items:[
      {itemId:'cloth',nameTranslations:{ko:'천',en:longName},owned:0,required:2},
      {itemId:'ink',nameTranslations:{ko:'먹',en:'Ink'},owned:1,required:1},
    ],
  };
  const legacy={...entry,eventId:'legacy',title:'이전 기록'};
  delete legacy.destination;
  const page={serverTime:100,playerVersion:2,acceptedCount:1,maximumAcceptedCount:5,
    npc:{id:'seller',name:'상인',cityId:'home',facilityId:'market'},
    entries:[entry,legacy,
      {...entry,eventId:'local',title:'근처',destination:{...destination,cityId:'home'}},
      {...entry,eventId:'done',title:'완료',status:'COMPLETED',action:null,canExecute:false},
      {...entry,eventId:'locked',title:'잠김',status:'LOCKED',canExecute:false,blockedReasons:['PREREQUISITE_REQUIRED']},
      {...entry,eventId:'last',title:'진행',status:'ACCEPTED',action:'complete',canExecute:false,
        blockedReasons:['RECEIVER_REQUIRED'],items:[{...entry.items[0],owned:2}]}]};
  const state={generation:1,epoch:1,location:{id:'home'},map:{id:'home'},
    me:{id:'player',mode:'FIELD',openWorldOnly:true,version:2,position:{column:1,row:1}}};
  const previews=[];
  const client={state,request:async()=>{requests++;return page;}};
  function render() {
    cursor=ref=0;
    return NpcDialogue({onShowGiver:position=>previews.push(position),gameSessionClient:client,currentNpcIdentifier:'seller',currentNpcName:'상인',
      actionsAreDisabled:false,currentPlayerVersion:state.me.version,embeddedPanelEnabled:true});
  }
  render();
  effects[0]();
  effects[1]();
  await new Promise(resolve=>setImmediate(resolve));
  function checkPage(title,quantity,count) {
    const rows=deliveryRows(render());
    const described=rows.filter(row=>row.props.children[0].props['aria-describedby']);
    assert.equal(described.length,1);
    const row=described[0];
    const [button,,description]=row.props.children;
    assert.equal(button.props['aria-label'],title+' · '+button.props.children.at(-1).props.children);
    assert.equal(button.props['aria-describedby'],description.props.id);
    assert.equal(button.props.disabled,false);
    assert.equal(row.props.style.minWidth,0);
    assert.equal(row.props.style.overflowWrap,'anywhere');
    const labels=description.props.children[0].map(item=>item.props.children.props.children);
    assert.equal(labels.length,count);
    assert.ok(labels[0].includes(locale==='en'?longName:'천'));
    assert.ok(labels[0].includes('"owned":'+quantity));
    assert.ok(description.props.children[1].props.children.includes(locale==='en'?'Port':'항구'));
    return description.props.id;
  }
  const locked=page.entries.find(item=>item.eventId==='locked');
  assert.ok(findDeliveryButton(render(),'잠김 · npc.locked'));
  locked.giverNpcId='librarian';
  locked.blockedReasons=['GIVER_REQUIRED'];
  assert.ok(findDeliveryButton(render(),'잠김 · npc.locked'));
  state.map.buildings=[{facilityId:'books',npcs:[{id:'librarian',name:'서린'}],entrance:{column:17,row:12}}];
  assert.ok(findDeliveryButton(render(),'잠김 · npc.acceptFrom{"name":"서린"}'));
  locked.blockedReasons.push('PREREQUISITE_REQUIRED');
  assert.ok(findDeliveryButton(render(),'잠김 · npc.locked'));
  const first=checkPage('첫 의뢰',0,2);
  findDeliveryButton(render(),'npc.nextPage').props.onClick();
  assert.notEqual(checkPage('진행',2,1),first);
  findDeliveryButton(render(),'npc.previousPage').props.onClick();
  assert.equal(checkPage('첫 의뢰',0,2),first);
  state.me.openWorldOnly=false;
  assert.doesNotMatch(JSON.stringify(render()),/npc.deliveryQuantity/);
  assert.doesNotMatch(JSON.stringify(render()),/npc.destination/);
  findDeliveryButton(render(),'npc.nextPage').props.onClick();
  const [storyButton,storyDestination]=deliveryRows(render())[0].props.children;
  assert.equal(storyButton.props['aria-describedby'],storyDestination.props.id);
  assert.ok(storyDestination.props.children.includes(locale==='en'?'Port':'항구'));
  assert.ok(storyDestination.props.children.includes('서기'));
  assert.doesNotMatch(JSON.stringify(render()),/npc.deliveryQuantity|npc.deliveryCondition/);
  Object.assign(state.map,{safeTown:true,name:'마을',columns:20,rows:20,
    buildings:[{facilityId:'shop',name:'상점',npcs:[{id:'reader',name:'서기'}],entrance:{column:5,row:7}}]});
  storyButton.props.onClick();
  assert.equal(findDeliveryButton(render(),'npc.showGiver'),null);
  page.entries.at(-1).destination={...destination,cityId:'home'};
  const preview=findDeliveryButton(render(),'npc.showGiver');
  assert.equal(preview.props.children,'npc.showGiver{"name":"서기"}');
  preview.props.onClick();
  assert.deepEqual(previews,[{column:5,row:7}]);
  state.me.position={column:5,row:7};
  assert.equal(findDeliveryButton(render(),'npc.showGiver'),null);
  state.me.position={column:1,row:1};
  findDeliveryButton(render(),'npc.backToList').props.onClick();
  state.me.version++;
  assert.doesNotMatch(JSON.stringify(render()),/npc.destination/);
  state.me.openWorldOnly=true;
  assert.doesNotMatch(JSON.stringify(render()),/npc.deliveryQuantity/);
  assert.equal(requests,1);
});

for (const locale of ['ko','en']) for (const [owned,status,expected] of [
  [1,'AVAILABLE','materialAlreadyShort'],[2,'AVAILABLE','materialShortAfter'],
  [1,'ACCEPTED','materialAlreadyShort'],[2,'ACCEPTED','materialShortAfter'],
  [3,'ACCEPTED',null],[2,'COMPLETED',null],[2,'LOCKED',null],[3,'multiple','materialAlreadyShort'],[4,'multiple','materialShortAfter'],
]) test('같은 NPC의 전달 확인과 재선택 '+[locale,owned,status].join(' '),async t=>{
  const slots = [], refs = [], effects = [];
  let cursor = 0, ref = 0, requests = 0;
  const previous = globalThis.npcDeliveryHarness;
  t.after(()=>{globalThis.npcDeliveryHarness=previous;});
  globalThis.npcDeliveryHarness = {
    locale,effects,
    useState(initial) {
      const i=cursor++;
      if (!(i in slots)) slots[i]=initial;
      return [slots[i],value=>{slots[i]=value;}];
    },
    useRef(initial) {return refs[ref++]??={current:initial};},
  };
  const item={itemId:'sample',nameTranslations:{ko:'표본',en:'Sample'},required:1,owned};
  const lesson={eventId:'lesson',title:'수업',dialogue:'전달',moneyP:1,items:[item],status:'ACCEPTED',
    giverNpcId:'seller',receiverNpcId:'seller',action:'complete',canExecute:true,blockedReasons:[]};
  const active=status==='ACCEPTED'||status==='multiple';
  const other={...lesson,eventId:'delivery',title:'납품',receiverNpcId:'recipient',
    items:[{...item,required:2}],status:active?'ACCEPTED':status,canExecute:status==='AVAILABLE',
    action:active?'complete':status==='COMPLETED'?null:'accept',
    blockedReasons:active?['RECEIVER_REQUIRED']:status==='LOCKED'?['PREREQUISITE_REQUIRED']:[]};
  const entries=[lesson,other];
  if(status==='multiple')entries.push({...other,eventId:'extra',title:'추가'});
  const page={serverTime:100,playerVersion:2,acceptedCount:active?entries.length:1,maximumAcceptedCount:5,
    npc:{id:'seller',name:'상인',cityId:'home',facilityId:'market'},entries};
  const state={generation:1,epoch:1,location:{id:'home'},map:{id:'home'},
    me:{id:'player',mode:'FIELD',openWorldOnly:true,version:2,position:{column:1,row:1}}};
  const client={state,request:async()=>{requests++;return page;}};
  function render() {
    cursor=ref=0;
    return NpcDialogue({gameSessionClient:client,currentNpcIdentifier:'seller',currentNpcName:'상인',
      actionsAreDisabled:false,currentPlayerVersion:state.me.version,embeddedPanelEnabled:true});
  }
  render();
  effects[0]();
  effects[1]();
  await new Promise(resolve=>setImmediate(resolve));
  findDeliveryButton(render(),'수업 · npc.accepted').props.onClick();
  for(let attempt=0;attempt<2;attempt++){
    findDeliveryButton(render(),'npc.complete').props.onClick();
    const tree=render();
    const text=JSON.stringify(tree);
    assert.equal(text.includes('npc.materialShortAfter'),expected==='materialShortAfter');
    assert.equal(text.includes('npc.materialAlreadyShort'),expected==='materialAlreadyShort');
    if(expected){
      assert.ok(text.includes(active?'npc.activeMaterial':'npc.optionalMaterial'));
      assert.ok(text.includes(item.nameTranslations[locale]));
      assert.ok(text.includes('remaining\\":'+(owned-1)));
      assert.ok(text.includes('required\\":'+(status==='multiple'?4:2)));
    }
    assert.equal(findDeliveryButton(tree,'npc.deliveryConfirm').props.disabled,false);
    findDeliveryButton(tree,'npc.deliveryCancel').props.onClick();
    assert.doesNotMatch(JSON.stringify(render()),/npc\.(optionalMaterial|activeMaterial)/);
  }
  findDeliveryButton(render(),'npc.complete').props.onClick();
  state.me.version++;
  assert.equal(findDeliveryButton(render(),'npc.deliveryConfirm'),null);
  assert.doesNotMatch(JSON.stringify(render()),/npc\.(optionalMaterial|activeMaterial)/);
  assert.equal(requests,1);
  page.playerVersion=state.me.version;
  for (const entry of entries) entry.items[0].owned=5;
  for (const effect of effects.slice(-2)) effect();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests,2);
  assert.equal(findDeliveryButton(render(),'npc.deliveryConfirm'),null);
  findDeliveryButton(render(),'npc.complete').props.onClick();
  assert.ok(findDeliveryButton(render(),'npc.deliveryConfirm'));
  if (status==='AVAILABLE') {
    findDeliveryButton(render(),'npc.deliveryCancel').props.onClick();
    Object.assign(lesson,{status:'COMPLETED',action:null,canExecute:false});
    for (const effect of effects.slice(-2)) effect();
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(JSON.stringify(render()),/npc.nextOffer/);
    findDeliveryButton(render(),'납품').props.onClick();
    assert.ok(findDeliveryButton(render(),'npc.accept'));
    assert.equal(requests,3);
  }
  assert.doesNotMatch(JSON.stringify(render()),/npc\.(optionalMaterial|activeMaterial)/);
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

test('납품 도시 시민권은 대화와 같은 버전에서 유효할 때만 확인으로 표시한다',()=>{
 const record={cityId:'reedhaven',status:'VALID',startsAt:50,expiresAt:120};
 const me={version:4,citizenshipSummary:{records:[record]}};
 const state={me,serverTime:90};
 const page={playerVersion:4,serverTime:100};
 const fallback='npc.destinationCitizenship';
 assert.equal(deliveryCitizenshipLabel(state,page,'reedhaven',[]),'npc.citizenshipConfirmed');
 assert.equal(deliveryCitizenshipLabel(state,page,'iseulon',[]),fallback);
 assert.equal(deliveryCitizenshipLabel(state,page,'reedhaven',['CITIZENSHIP_REQUIRED']),fallback);
 assert.equal(deliveryCitizenshipLabel(state,{...page,serverTime:120},'reedhaven',[]),fallback);
 assert.equal(deliveryCitizenshipLabel(state,{...page,playerVersion:3},'reedhaven',[]),fallback);
 assert.equal(deliveryCitizenshipLabel({...state,me:{version:4}},page,'reedhaven',[]),fallback);
});

test('기간 의뢰는 수락 가능과 진행 중만 합산하고 일부 목록과 만료 경계에서는 건수를 숨긴다',()=>{
  const page={nextOffset:null,entries:[{status:'AVAILABLE',canExecute:true,acceptanceEndsAt:30},
    {status:'ACCEPTED',canExecute:false,deliveryDeadline:40},{status:'LOCKED'},{status:'COMPLETED'},
    {status:'EXPIRED'},{status:'AVAILABLE',canExecute:false}]};
  assert.equal(timedQuestCount(page,29),2);
  assert.equal(timedQuestCount(page,30),null);
  assert.equal(timedQuestCount({...page,nextOffset:50},29),null);
  assert.equal(timedQuestCount({...page,entries:[]},29),0);
});
