import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export {AccountRewardsPanel} from './src/ui/AccountRewardsPanel'; export {PlayerSaveSlots} from './src/ui/PlayerSaveSlots';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'reward-panel-hooks',setup(buildContextValue){
  buildContextValue.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},importPathData=>({path:importPathData.path,namespace:'reward-test-hooks'}));
  buildContextValue.onLoad({filter:/.*/,namespace:'reward-test-hooks'},importPathData=>({contents:importPathData.path==='preact/hooks'?`
    export const useState=(initialValue)=>globalThis.rewardPanelHarness.useState(initialValue);
    export const useRef=(initialValue)=>globalThis.rewardPanelHarness.useRef(initialValue);
    export const useEffect=(callback)=>globalThis.rewardPanelHarness.useEffect(callback);
    export const useLayoutEffect=useEffect;
  `:`export const useTranslation=()=>({t:(messageKey)=>messageKey,locale:'ko'});`,loader:'js'}));
}}]});
const {AccountRewardsPanel,PlayerSaveSlots}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
function createPanelHarness(gameSessionClient, renderCurrentPanel = () => AccountRewardsPanel({gameSessionClient,actionsAreDisabled:false})){
  const savedHookValues=[];const queuedEffectCalls=[];const effectCleanupCalls=[];let currentHookIndex=0;
  const previousPanelHarness=globalThis.rewardPanelHarness;
  globalThis.rewardPanelHarness={
    useState(initialHookValue){const savedHookIndex=currentHookIndex++;if(!(savedHookIndex in savedHookValues))savedHookValues[savedHookIndex]=initialHookValue;return [savedHookValues[savedHookIndex],updatedHookValue=>{savedHookValues[savedHookIndex]=typeof updatedHookValue==='function'?updatedHookValue(savedHookValues[savedHookIndex]):updatedHookValue;}];},
    useRef(initialHookValue){const savedHookIndex=currentHookIndex++;return savedHookValues[savedHookIndex]??=( {current:initialHookValue});},
    useEffect(effectCallbackValue){const savedHookIndex=currentHookIndex++;if(!savedHookValues[savedHookIndex]){savedHookValues[savedHookIndex]=true;queuedEffectCalls.push(effectCallbackValue);}}
  };
  return {
    renderAccountPanel(){currentHookIndex=0;const renderedRewardTree=renderCurrentPanel();for(const effectCallbackValue of queuedEffectCalls.splice(0))effectCleanupCalls.push(effectCallbackValue());return renderedRewardTree;},
    closeAccountPanel(){for(const effectCleanupValue of effectCleanupCalls)effectCleanupValue?.();globalThis.rewardPanelHarness=previousPanelHarness;}
  };
}
function findPanelButtons(renderedRewardTree){
  if(Array.isArray(renderedRewardTree))return renderedRewardTree.flatMap(findPanelButtons);
  if(!renderedRewardTree||typeof renderedRewardTree!=='object')return [];
  return [...(renderedRewardTree.type==='button'?[renderedRewardTree]:[]),...findPanelButtons(renderedRewardTree.props?.children)];
}
const finishPendingPromises=()=>new Promise(resolvePendingWork=>setImmediate(resolvePendingWork));
function sampleRewardPage(expirationSecondsValue=1000){return {serverTime:100,nextCursor:null,entries:[{id:'reward-one',storedAt:50,expiresAt:expirationSecondsValue,materials:[{materialId:'jelly',quantity:3,nameTranslations:{ko:'젤리',en:'Jelly'}}]}]};}
test('보관함의 연속 수령 클릭은 한 번만 요청하며 성공 후 가방 상태를 갱신한다',async()=>{
  const observedRequestPaths=[];let finishClaimRequest;const receivedPlayerStates=[];
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async requestPathValue=>{
    observedRequestPaths.push(requestPathValue);
    if(requestPathValue.endsWith('/claim'))return new Promise(resolveClaimRequest=>{finishClaimRequest=resolveClaimRequest;});
    return requestPathValue==='/v1/game/state'?{generation:1,me:{materials:{jelly:3}}}:sampleRewardPage();
  },accept:receivedPlayerState=>receivedPlayerStates.push(receivedPlayerState)};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    const claimRewardButton=findPanelButtons(currentPanelHarness.renderAccountPanel()).find(rewardButtonNode=>rewardButtonNode.props.children==='rewards.claim');
    claimRewardButton.props.onClick();claimRewardButton.props.onClick();
    assert.equal(observedRequestPaths.filter(requestPathValue=>requestPathValue.endsWith('/claim')).length,1);
    finishClaimRequest({id:'reward-one',status:'CLAIMED',claimedAt:101});await finishPendingPromises();
    assert.equal(receivedPlayerStates.length,1);
    assert.equal(findPanelButtons(currentPanelHarness.renderAccountPanel()).some(rewardButtonNode=>rewardButtonNode.props.children==='rewards.claim'),false);
  }finally{currentPanelHarness.closeAccountPanel();}
});
test('만료된 보상은 수령 버튼을 잠근다',async()=>{
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async()=>sampleRewardPage(100),accept:()=>assert.fail('만료 보상의 상태를 적용했습니다.')};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    const claimRewardButton=findPanelButtons(currentPanelHarness.renderAccountPanel()).find(rewardButtonNode=>rewardButtonNode.props.children==='rewards.claim');
    assert.equal(claimRewardButton.props.disabled,true);
  }finally{currentPanelHarness.closeAccountPanel();}
});

test('수령 요청 중 화면을 닫으면 늦은 응답으로 현재 세션을 갱신하지 않는다',async()=>{
  const observedRequestPaths=[];let finishClaimRequest;
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async requestPathValue=>{
    observedRequestPaths.push(requestPathValue);
    if(requestPathValue.endsWith('/claim'))return new Promise(resolveClaimRequest=>{finishClaimRequest=resolveClaimRequest;});
    return sampleRewardPage();
  },accept:()=>assert.fail('닫힌 화면의 응답을 적용했습니다.')};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  currentPanelHarness.renderAccountPanel();await finishPendingPromises();
  const claimRewardButton=findPanelButtons(currentPanelHarness.renderAccountPanel()).find(rewardButtonNode=>rewardButtonNode.props.children==='rewards.claim');
  claimRewardButton.props.onClick();currentPanelHarness.closeAccountPanel();
  finishClaimRequest({id:'reward-one',status:'CLAIMED',claimedAt:101});await finishPendingPromises();
  assert.equal(observedRequestPaths.includes('/v1/game/state'),false);
});

test('빈 대여 보상 목록은 페이지 이동 없이 새로고침을 제공한다', async () => {
  const panel = createPanelHarness({
    tokens:{user_id:'owner'}, state:{generation:1,epoch:1,me:{id:'hero'}},
    request:async () => ({...sampleRewardPage(), entries:[], nextCursor:null}),
  });
  try {
    panel.renderAccountPanel();
    await finishPendingPromises();
    const view = panel.renderAccountPanel();
    const labels = findPanelButtons(view).map(button => button.props.children);
    assert.ok(labels.includes('rewards.refresh'));
    assert.ok(!labels.includes('rewards.claimAll'));
    assert.ok(!labels.includes('rewards.next'));
    assert.ok(!labels.includes('rewards.previous'));
    assert.match(JSON.stringify(view), /rewards\.empty/);
  } finally {
    panel.closeAccountPanel();
  }
});

test('모두 수령은 추가 페이지를 펼치지 않고 전체 수령 API를 한 번 호출한다',async()=>{
  const observedRequestPaths=[];let finishClaimRequest;const receivedPlayerStates=[];
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async requestPathValue=>{
    observedRequestPaths.push(requestPathValue);
    if(requestPathValue.endsWith('/claim-all'))return new Promise(resolveClaimRequest=>{finishClaimRequest=resolveClaimRequest;});
    return requestPathValue==='/v1/game/state'?{generation:1,me:{materials:{jelly:303}}}:{...sampleRewardPage(),nextCursor:'more-rewards'};
  },accept:receivedPlayerState=>receivedPlayerStates.push(receivedPlayerState)};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    const claimRewardButton=findPanelButtons(currentPanelHarness.renderAccountPanel()).find(rewardButtonNode=>rewardButtonNode.props.children==='rewards.claimAll');
    assert.equal(claimRewardButton.props.disabled,false);
    claimRewardButton.props.onClick();claimRewardButton.props.onClick();
    assert.equal(observedRequestPaths.filter(requestPathValue=>requestPathValue.endsWith('/claim-all')).length,1);
    finishClaimRequest({claimedCount:101,materials:[{materialId:'jelly',quantity:303}]});await finishPendingPromises();
    assert.equal(receivedPlayerStates.length,1);
    assert.equal(observedRequestPaths.filter(requestPathValue=>requestPathValue==='/v1/accounts/me/rewards').length,2);
    assert.equal(observedRequestPaths.some(requestPathValue=>requestPathValue.includes('?after=')),false);
  }finally{currentPanelHarness.closeAccountPanel();}
});

test('수령 직전 만료된 0건 응답에는 지급 성공 대신 수령할 보상 없음을 안내한다',async()=>{
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async currentRequestPath=>{
    if(currentRequestPath.endsWith('/claim-all'))return {claimedCount:0,materials:[]};
    if(currentRequestPath==='/v1/game/state')return {generation:1};
    return sampleRewardPage();
  },accept:()=>{}};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  function collectPanelText(currentPanelNode){
    if(Array.isArray(currentPanelNode))return currentPanelNode.map(collectPanelText).join(' ');
    if(currentPanelNode&&typeof currentPanelNode==='object')return collectPanelText(currentPanelNode.props?.children);
    return typeof currentPanelNode==='string'?currentPanelNode:'';
  }
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode=>currentButtonNode.props.children==='rewards.claimAll').props.onClick();
    await finishPendingPromises();
    const currentPanelText=collectPanelText(currentPanelHarness.renderAccountPanel());
    assert.match(currentPanelText,/rewards.nothingClaimed/);
    assert.doesNotMatch(currentPanelText,/rewards.claimed|rewards.claimSummary/);
  }finally{currentPanelHarness.closeAccountPanel();}
});

test('잘못된 개별 영수증은 목록·상태를 보존하고 같은 보상으로 다시 확인한다',async()=>{
  for(const currentInvalidReceipt of [{id:'other',status:'CLAIMED',claimedAt:101},{id:'reward-one',status:'STORED',claimedAt:101},{id:'reward-one',status:'CLAIMED',claimedAt:null}]){
    const currentRequestedPaths=[];let currentClaimAttempts=0;let currentAcceptedStates=0;
    const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async currentRequestPath=>{
      currentRequestedPaths.push(currentRequestPath);
      if(currentRequestPath.endsWith('/claim'))return ++currentClaimAttempts===1?currentInvalidReceipt:{id:'reward-one',status:'CLAIMED',claimedAt:101};
      return currentRequestPath==='/v1/game/state'?{generation:1}:sampleRewardPage();
    },accept:()=>{currentAcceptedStates++;}};
    const currentPanelHarness=createPanelHarness(currentSessionClient);
    try{
      currentPanelHarness.renderAccountPanel();await finishPendingPromises();
      findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode=>currentButtonNode.props.children==='rewards.claim').props.onClick();
      await finishPendingPromises();
      assert.equal(currentAcceptedStates,0);
      assert.equal(currentRequestedPaths.includes('/v1/game/state'),false);
      const currentRetryButton=findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode=>currentButtonNode.props.children==='rewards.claim');
      assert.ok(currentRetryButton);assert.equal(currentRetryButton.props.disabled,false);
      currentRetryButton.props.onClick();await finishPendingPromises();
      assert.equal(currentAcceptedStates,1);
      assert.deepEqual(currentRequestedPaths.filter(currentRequestPath=>currentRequestPath.endsWith('/claim')),
        ['/v1/accounts/me/rewards/reward-one/claim','/v1/accounts/me/rewards/reward-one/claim']);
      assert.equal(findPanelButtons(currentPanelHarness.renderAccountPanel()).some(currentButtonNode=>currentButtonNode.props.children==='rewards.claim'),false);
    }finally{currentPanelHarness.closeAccountPanel();}
  }
});

test('대여 보상 페이지는 교체 표시하고 조회 실패 시 현재 페이지와 이전 이동을 보존한다',async()=>{
  const observedRequestPaths=[];let shouldRejectNextPage=true;
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async requestPathValue=>{
    observedRequestPaths.push(requestPathValue);
    if(requestPathValue.includes('?after=')){
      if(shouldRejectNextPage)throw new Error('다음 페이지 조회 실패');
      return {...sampleRewardPage(),entries:sampleRewardPage().entries.map(currentRewardEntry=>({...currentRewardEntry,id:'reward-two'}))};
    }
    return {...sampleRewardPage(),nextCursor:'reward-one'};
  },accept:()=>assert.fail('페이지 이동은 캐릭터 상태를 변경하지 않습니다.')};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  function collectRewardIdentifiers(currentRenderNode){
    if(Array.isArray(currentRenderNode))return currentRenderNode.flatMap(collectRewardIdentifiers);
    if(!currentRenderNode||typeof currentRenderNode!=='object')return [];
    return [...(currentRenderNode.type==='li'?[currentRenderNode.key]:[]),...collectRewardIdentifiers(currentRenderNode.props?.children)];
  }
  function findPaginationButton(currentButtonKey){return findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode=>currentButtonNode.props.children===currentButtonKey);}
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    assert.equal(findPaginationButton('rewards.previous').props.disabled,true);
    findPaginationButton('rewards.next').props.onClick();await finishPendingPromises();
    assert.deepEqual(collectRewardIdentifiers(currentPanelHarness.renderAccountPanel()),['reward-one']);
    assert.equal(findPaginationButton('rewards.previous').props.disabled,true);
    shouldRejectNextPage=false;
    findPaginationButton('rewards.next').props.onClick();await finishPendingPromises();
    assert.deepEqual(collectRewardIdentifiers(currentPanelHarness.renderAccountPanel()),['reward-two']);
    assert.equal(findPaginationButton('rewards.next').props.disabled,true);
    assert.equal(findPaginationButton('rewards.previous').props.disabled,false);
    findPaginationButton('rewards.previous').props.onClick();await finishPendingPromises();
    assert.deepEqual(collectRewardIdentifiers(currentPanelHarness.renderAccountPanel()),['reward-one']);
    assert.equal(findPaginationButton('rewards.previous').props.disabled,true);
    assert.deepEqual(observedRequestPaths,['/v1/accounts/me/rewards','/v1/accounts/me/rewards?after=reward-one','/v1/accounts/me/rewards?after=reward-one','/v1/accounts/me/rewards']);
  }finally{currentPanelHarness.closeAccountPanel();}
});

test('수령 확정 후 상태 동기화 실패는 새로고침에서 조회만 재시도한다',async()=>{
  const observedRequestPaths=[];
  let shouldFailSnapshot=true;
  const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,me:{id:'hero'}},
    async request(currentRequestPath){
      observedRequestPaths.push(currentRequestPath);
      if(currentRequestPath.endsWith('/claim-all'))return {claimedCount:1,materials:[{materialId:'jelly',quantity:3}]};
      if(currentRequestPath==='/v1/game/state'){
        if(shouldFailSnapshot)throw new Error('연결 중단');
        return {generation:1,me:{id:'hero'}};
      }
      return sampleRewardPage();
    },accept(){}};
  const currentPanelHarness=createPanelHarness(currentSessionClient);
  function findRewardAction(currentButtonKey){
    return findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode=>currentButtonNode.props.children===currentButtonKey);
  }
  try{
    currentPanelHarness.renderAccountPanel();await finishPendingPromises();
    findRewardAction('rewards.claimAll').props.onClick();await finishPendingPromises();
    assert.equal(findRewardAction('rewards.claimAll').props.disabled,true);
    shouldFailSnapshot=false;
    findRewardAction('rewards.refresh').props.onClick();await finishPendingPromises();
    assert.deepEqual(observedRequestPaths,['/v1/accounts/me/rewards','/v1/accounts/me/rewards/claim-all',
      '/v1/game/state','/v1/game/state','/v1/accounts/me/rewards']);
  }finally{currentPanelHarness.closeAccountPanel();}
});

const saveSlotsPath = '/v2/players/me/save-slots';

async function openSaveSlots(requestSlotData, worldSeason) {
  const currentSessionClient = {tokens:{user_id:'owner'}, state:{generation:1, me:{id:'hero',worldSeason}}, request:requestSlotData};
  const currentPanelHarness = createPanelHarness(currentSessionClient, () => PlayerSaveSlots({client:currentSessionClient}));
  currentPanelHarness.renderAccountPanel();
  await finishPendingPromises();
  function findSlotButton(currentButtonLabel) {
    return findPanelButtons(currentPanelHarness.renderAccountPanel()).find(currentButtonNode => currentButtonNode.props.children === currentButtonLabel);
  }
  return {...currentPanelHarness, currentSessionClient, findSlotButton};
}

test('같은 캐릭터로 다음 시즌에 들어가면 이전 시즌의 저장 확인을 무시한다', async () => {
  const requests = [];
  const panel = await openSaveSlots(async path => {
    requests.push(path);
    return {slots:[], requests:[]};
  }, {startsAt:100,policyVersion:1});
  try {
    panel.findSlotButton('app.snapshotSave').props.onClick({currentTarget:{}});
    const confirm = panel.findSlotButton('battle.acknowledge');
    panel.currentSessionClient.state.me.worldSeason.startsAt = 200;
    confirm.props.onClick();
    await finishPendingPromises();
    assert.deepEqual(requests, [saveSlotsPath]);
  } finally { panel.closeAccountPanel(); }
});

test('수동저장 확인을 연속 입력해도 한 번만 쓰고 계정 전환 후에는 목록을 요청하지 않는다', async () => {
  const observedSlotRequests = [];
  let finishPendingSave;
  const currentSlotPanel = await openSaveSlots(async (...currentRequestArguments) => {
    observedSlotRequests.push(currentRequestArguments);
    if (currentRequestArguments[0] === saveSlotsPath) return {slots:[], requests:[]};
    return new Promise(resolveSaveRequest => {finishPendingSave = resolveSaveRequest;});
  });
  try {
    currentSlotPanel.findSlotButton('app.snapshotSave').props.onClick({currentTarget:{}});
    const confirmSlotButton = currentSlotPanel.findSlotButton('battle.acknowledge');
    confirmSlotButton.props.onClick();
    confirmSlotButton.props.onClick();
    currentSlotPanel.currentSessionClient.tokens.user_id = 'other';
    finishPendingSave({ok:true});
    await finishPendingPromises();
    assert.deepEqual(observedSlotRequests, [[saveSlotsPath], [saveSlotsPath+'/manual1',{expectedRevision:null},'PUT']]);
  } finally { currentSlotPanel.closeAccountPanel(); }
});

test('저장 취소는 초점을 돌려주며 확정 후 조회만 실패하면 저장 성공을 알린다', async () => {
  const observedSlotRequests = [];
  const currentSlotPanel = await openSaveSlots(async currentSlotPath => {
    observedSlotRequests.push(currentSlotPath);
    if (observedSlotRequests.length === 1) return {slots:[], requests:[]};
    if (currentSlotPath === saveSlotsPath) throw new Error('connection failed');
    return {ok:true};
  });
  try {
    let restoredTriggerFocus = false;
    const currentTriggerEvent = {currentTarget:{focus(){restoredTriggerFocus = true;}}};
    currentSlotPanel.findSlotButton('app.snapshotSave').props.onClick(currentTriggerEvent);
    currentSlotPanel.renderAccountPanel().props.onKeyDown({key:'Escape', stopPropagation(){}});
    assert.equal(restoredTriggerFocus, true);
    assert.equal(currentSlotPanel.findSlotButton('battle.acknowledge'), undefined);
    assert.deepEqual(observedSlotRequests, [saveSlotsPath]);
    currentSlotPanel.findSlotButton('app.snapshotSave').props.onClick(currentTriggerEvent);
    currentSlotPanel.findSlotButton('battle.acknowledge').props.onClick();
    await finishPendingPromises();
    const currentPanelNotice = currentSlotPanel.renderAccountPanel().props.children.find(currentPanelNode => currentPanelNode?.props?.role === 'alert');
    assert.equal(currentPanelNotice.props.children, 'app.snapshotRefreshFailed');
    assert.deepEqual(observedSlotRequests, [saveSlotsPath,saveSlotsPath+'/manual1',saveSlotsPath]);
  } finally { currentSlotPanel.closeAccountPanel(); }
});

const savedSlotFixture = {
  slot:'manual2', revision:'11111111-1111-4111-8111-111111111111', savedAt:10,
  player:{name:'hero', cp:1, sp:1, coins:3, hp:5, fp:2, position:{column:2,row:3}, lastMapId:'home',
    attributes:{}, skills:{}, materials:null},
  equipment:[], storedRewards:0,
};

test('다른 스토리·중복 슬롯·잘못된 리비전·깨진 요약에는 덮어쓰기와 복구를 제안하지 않는다', async () => {
  for (const invalidSlotPage of [
    {seasonId:'other', slots:[]}, {slots:[savedSlotFixture,savedSlotFixture]},
    {slots:[{...savedSlotFixture, revision:''}]}, {slots:[{...savedSlotFixture, player:null}]},
    {slots:[],requests:[{...savedSlotFixture, requestedAt:12,status:'OTHER'}]},
  ]) {
    const currentSlotPanel = await openSaveSlots(async () => ({requests:[], ...invalidSlotPage}));
    try {
      assert.equal(currentSlotPanel.findSlotButton('app.snapshotSave'), undefined);
      assert.equal(currentSlotPanel.findSlotButton('app.snapshotRequest'), undefined);
      assert.ok(currentSlotPanel.renderAccountPanel().props.children.some(currentPanelNode => currentPanelNode?.props?.role === 'alert'));
    } finally { currentSlotPanel.closeAccountPanel(); }
  }
});

test('이전 저장본의 복구 심사 이력이 있어도 새 리비전을 신청하고 같은 저장본은 다시 신청할 수 없다', async () => {
  const observedSlotRequests = [];
  const currentSlotPanel = await openSaveSlots(async (...currentRequestArguments) => {
    observedSlotRequests.push(currentRequestArguments);
    if (currentRequestArguments[0] !== saveSlotsPath) return {ok:true};
    const requestedSlotRevision = observedSlotRequests.length === 1 ? '22222222-2222-4222-8222-222222222222' : savedSlotFixture.revision;
    const previousSaveRecord = {...savedSlotFixture, player:{...savedSlotFixture.player,fp:null,position:null,skills:null,lastMapId:null}};
    return {slots:[previousSaveRecord], requests:[{slot:'manual2',revision:requestedSlotRevision,savedAt:10,requestedAt:12,status:'PENDING'}]};
  });
  try {
    const requestRestoreButton = currentSlotPanel.findSlotButton('app.snapshotRequest');
    assert.equal(requestRestoreButton.props.disabled, false);
    requestRestoreButton.props.onClick({currentTarget:{}});
    currentSlotPanel.findSlotButton('battle.acknowledge').props.onClick();
    await finishPendingPromises();
    assert.deepEqual(observedSlotRequests, [[saveSlotsPath],[saveSlotsPath+'/manual2/restore-requests',{expectedRevision:savedSlotFixture.revision},'POST'],[saveSlotsPath]]);
    assert.equal(currentSlotPanel.findSlotButton('app.snapshotRequest').props.disabled, true);
  } finally { currentSlotPanel.closeAccountPanel(); }
});

test('빈 대여 보상 새로고침 중이나 실패 시 이전 빈 상태를 숨긴다', async t=>{
  let fail=false;
  const panel=createPanelHarness({tokens:{user_id:'owner'},state:{generation:1,epoch:1,me:{id:'hero'}},
    request:async()=>{
      if(fail) throw new Error('조회 실패');
      return {...sampleRewardPage(),entries:[],nextCursor:null};
    }});
  t.after(()=>panel.closeAccountPanel());
  panel.renderAccountPanel();
  await finishPendingPromises();
  const view=()=>JSON.stringify(panel.renderAccountPanel());
  const refresh=()=>findPanelButtons(panel.renderAccountPanel()).find(button=>button.props.children==='rewards.refresh').props.onClick();
  assert.match(view(),/rewards\.empty/);
  fail=true;
  refresh();
  const busyButton=findPanelButtons(panel.renderAccountPanel()).find(button=>button.props.children==='rewards.refresh');
  assert.equal(busyButton.props.disabled,false);
  assert.equal(busyButton.props['aria-disabled'],true);
  assert.equal(busyButton.props['aria-busy'],true);
  assert.doesNotMatch(view(),/rewards\.empty/);
  await finishPendingPromises();
  assert.match(view(),/조회 실패/);
  assert.doesNotMatch(view(),/rewards\.empty/);
  fail=false;
  refresh();
  await finishPendingPromises();
  assert.match(view(),/rewards\.empty/);
});
