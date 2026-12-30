import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/ui/GuildTradePanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'guild-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/\.css$/},currentImportValue=>({path:currentImportValue.path,namespace:'guild-css-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'guild-css-test'},()=>({contents:'',loader:'js'}));
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'guild-panel-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'guild-panel-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>globalThis.guildPanelHarness.useState(value);
    export const useRef=value=>globalThis.guildPanelHarness.useRef(value);
    export const useEffect=callback=>globalThis.guildPanelHarness.useEffect(callback);
  `:`export const useTranslation=()=>({t:(key,values)=>key==='guild.saleBalance'?key+values.before+'-'+values.after:key==='guild.afterSale'?key+values.count:key,locale:'ko'});`}));
}}]});
const {GuildTradePanel}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function findPanelButton(currentTreeNode,currentButtonLabel){
  if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
  if(currentTreeNode.type==='button'&&currentTreeNode.props.children===currentButtonLabel)return currentTreeNode;
  for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentButtonNode=findPanelButton(currentChildNode,currentButtonLabel);if(currentButtonNode)return currentButtonNode;}
  return null;
}
async function inspectGuildPanelSession(currentSessionMutation,embeddedPanelEnabled=false){
  const currentHookValues=[];const currentEffectCallbacks=[];let currentHookIndex=0;let currentStateWrites=0;let currentRequestCount=0;let resolvePendingRequest;
  const previousHarnessValue=globalThis.guildPanelHarness;
  globalThis.guildPanelHarness={useState(currentInitialValue){currentHookIndex++;return [currentInitialValue,()=>{currentStateWrites++;}];},useRef(currentInitialValue){const currentHookSlot=currentHookIndex++;return currentHookValues[currentHookSlot]={current:currentInitialValue};},useEffect(currentCallbackValue){currentEffectCallbacks.push(currentCallbackValue);}};
  const currentSessionClient={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'source-channel'},me:{id:'owner',version:1,mode:'FIELD',battleId:null,position:{column:31,row:16}},map:{id:'moss-clearing'}},request:()=>{currentRequestCount++;return new Promise(currentResolveValue=>{resolvePendingRequest=currentResolveValue;});}};
  try{
    const currentPanelTree=GuildTradePanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false,embeddedPanelEnabled});
    const currentCleanupCallbacks=currentEffectCallbacks.map(currentCallbackValue=>currentCallbackValue());
    if(embeddedPanelEnabled)assert.equal(currentRequestCount,1);
    const currentQuoteButton=findPanelButton(currentPanelTree,embeddedPanelEnabled?'journal.refresh':'guild.title');
    currentQuoteButton.props.onClick();currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    currentSessionMutation(currentSessionClient,currentCleanupCallbacks);
    currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    const previousStateWrites=currentStateWrites;
    resolvePendingRequest({playerVersion:1,policyVersion:1,maximumQuantity:100,items:[]});
    await new Promise(currentResolveValue=>setImmediate(currentResolveValue));
    return currentStateWrites-previousStateWrites;
  }finally{globalThis.guildPanelHarness=previousHarnessValue;}
}
test('길드 판매창의 중복 조회와 세션·맵·조우 변경 뒤 늦은 목록 반영을 차단한다',async()=>{
  for(const embeddedPanelEnabled of [false,true]){
  for(const currentSessionMutation of [
    currentSessionClient=>{currentSessionClient.tokens.user_id='another';},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.epoch++;},
    currentSessionClient=>{currentSessionClient.state.map.id='other-map';},
    currentSessionClient=>{currentSessionClient.state.reservation={id:'reserved'};},
    currentSessionClient=>{currentSessionClient.state.battle={id:'battle'};},
    currentSessionClient=>{currentSessionClient.state.location.id='other-channel';},
    currentSessionClient=>{currentSessionClient.state.me.id='another';},
    currentSessionClient=>{currentSessionClient.state.me.position={column:1,row:1};},
    currentSessionClient=>{currentSessionClient.state.me.battleId='battle';},
    (_,currentCleanupCallbacks)=>{currentCleanupCallbacks.forEach(currentCallbackValue=>currentCallbackValue?.());},
  ])assert.equal(await inspectGuildPanelSession(currentSessionMutation,embeddedPanelEnabled),0);
  assert.ok(await inspectGuildPanelSession(()=>{},embeddedPanelEnabled)>0);
  }
});

test('판매 영수증이 확인되면 이전 재료를 숨기고 새로고침으로 상태 조회부터 이어간다', async () => {
  const currentRequestPaths = [];
  const appliedPlayerStates = [];
  const materialCatalogPath = '/v1/game/guilds/iseulon-guild/materials';
  const materialSalesPath = '/v1/game/guilds/iseulon-guild/material-sales';
  const playerSnapshotPath = '/v1/game/state';
  let originalSaleRequest;
  let snapshotRequestCount = 0;
  const currentSessionClient = {
    tokens:{user_id:'owner'},state:{generation:1,epoch:1,map:{id:'iseulon'},me:{id:'hero',version:3,coins:30,mode:'FIELD',position:{column:1,row:1}}},
    async request(currentRequestPath, currentRequestBody) {
      currentRequestPaths.push(currentRequestPath);
      if (currentRequestPath === materialCatalogPath) return {playerVersion:this.state.me.version,policyVersion:1,maximumQuantity:5,
        items:[{materialId:'herb',quantity:3,unitPriceP:2,nameTranslations:{ko:'약초',en:'Herb'}}]};
      if (currentRequestPath.endsWith('/material-quote?materialId=herb&quantity=1')) return {
        playerVersion:3, policyVersion:1,maximumQuantity:5,materialId:'herb',quantity:1,unitPriceP:2,totalPriceP:2,
      };
      if (currentRequestPath === materialSalesPath) {
        originalSaleRequest = currentRequestBody;
        throw new TypeError('응답 유실');
      }
      if (currentRequestPath === '/v1/game/guild-sales/'+originalSaleRequest.requestId) {
        return {...originalSaleRequest,facilityId:'iseulon-guild',completedAt:100,totalPriceP:2,saleId:'11111111-1111-4111-8111-111111111111'};
      }
      assert.equal(currentRequestPath,playerSnapshotPath);
      snapshotRequestCount++;
      if (snapshotRequestCount === 1) throw new Error('상태 조회 실패');
      return {...this.state,me:{...this.state.me,version:snapshotRequestCount === 2 ? 3 : 4}};
    },
    accept(nextPlayerState) {this.state=nextPlayerState;appliedPlayerStates.push(nextPlayerState.me.version);},
  };
  const previousPanelHarness = globalThis.guildPanelHarness;
  const savedHookValues = [];
  const pendingPanelEffects = [];
  let currentHookIndex = 0;
  globalThis.guildPanelHarness = {
    useState(initialHookValue) {
      const currentHookSlot = currentHookIndex++;
      if (!(currentHookSlot in savedHookValues)) savedHookValues[currentHookSlot] = initialHookValue;
      return [savedHookValues[currentHookSlot], nextHookValue => {savedHookValues[currentHookSlot]=nextHookValue;}];
    },
    useRef(initialHookValue) {return savedHookValues[currentHookIndex++] ??= {current:initialHookValue};},
    useEffect(currentPanelEffect) {const currentHookSlot = currentHookIndex++; if (!(currentHookSlot in savedHookValues)) {savedHookValues[currentHookSlot]=true;pendingPanelEffects.push(currentPanelEffect);}},
  };
  function renderTradePanel() {
    currentHookIndex = 0;
    return GuildTradePanel({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false,embeddedPanelEnabled:true});
  }
  function findTradeSelection(currentTreeNode) {
    if (currentTreeNode?.type === 'select') return currentTreeNode;
    return [currentTreeNode?.props?.children].flat(Infinity).filter(currentChildNode=>currentChildNode?.props)
      .map(findTradeSelection).find(Boolean);
  }
  const finishPendingRequests = () => new Promise(resolvePendingRequests=>setImmediate(resolvePendingRequests));
  async function clickTradeButton(currentButtonLabel) {
    const selectedTradeButton = findPanelButton(renderTradePanel(), currentButtonLabel);
    assert.ok(selectedTradeButton && !selectedTradeButton.props.disabled,currentButtonLabel);
    selectedTradeButton.props.onClick();
    await finishPendingRequests();
  }
  try {
    renderTradePanel();
    for (const currentPanelEffect of pendingPanelEffects) currentPanelEffect();
    await finishPendingRequests();
    findTradeSelection(renderTradePanel()).props.onChange({currentTarget:{value:'herb'}});
    await clickTradeButton('guild.quote');
    assert.match(JSON.stringify(renderTradePanel()), /약초|Herb/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.afterSale2/);
    assert.match(JSON.stringify(renderTradePanel()), /guild.saleBalance30-32/);
    await clickTradeButton('journal.refresh');
    assert.equal(findTradeSelection(renderTradePanel()).props.value,'herb');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.confirm'));
    assert.equal(currentRequestPaths.includes(materialSalesPath),false);
    await clickTradeButton('guild.quote');
    currentSessionClient.state.me.version++;
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleBalance/);
    currentSessionClient.state.me.version--;
    await clickTradeButton('guild.closeQuote');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.confirm'));
    assert.equal(currentRequestPaths.includes(materialSalesPath),false);
    await clickTradeButton('guild.quote');
    await clickTradeButton('guild.confirm');
    assert.ok(!findPanelButton(renderTradePanel(),'guild.closeQuote'));
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.afterSale/);
    assert.doesNotMatch(JSON.stringify(renderTradePanel()), /guild.saleBalance/);
    await clickTradeButton('guild.retry');
    assert.equal(findTradeSelection(renderTradePanel()), undefined);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, []);
    await clickTradeButton('journal.refresh');
    assert.deepEqual(appliedPlayerStates, [4]);
    assert.equal(currentRequestPaths.filter(currentRequestPath=>currentRequestPath===materialSalesPath).length,1);
    assert.deepEqual(currentRequestPaths.slice(-4),[playerSnapshotPath,playerSnapshotPath,playerSnapshotPath,materialCatalogPath]);
    assert.equal(findTradeSelection(renderTradePanel()).props.value,'');
  } finally {globalThis.guildPanelHarness=previousPanelHarness;}
});
