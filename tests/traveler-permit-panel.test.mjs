import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/ui/TravelerPermitPanel.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'permit-panel-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'permit-panel-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'permit-panel-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`
    export const useState=value=>globalThis.permitPanelHarness.useState(value);
    export const useRef=value=>globalThis.permitPanelHarness.useRef(value);
    export const useEffect=callback=>globalThis.permitPanelHarness.useEffect(callback);
  `:`export const useTranslation=()=>({t:key=>key,locale:'ko'});`}));
}}]});
const {TravelerPermitPanel}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
const currentGuardDefinition={id:'guard-one',cityId:'iseulon',mapId:'moss-clearing',connectionId:'gate-one',name:'경비센터',position:{column:31,row:16}};
function findPanelButton(currentTreeNode,currentButtonLabel){
  if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
  if(currentTreeNode.type==='button'&&currentTreeNode.props.children===currentButtonLabel)return currentTreeNode;
  for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentButtonNode=findPanelButton(currentChildNode,currentButtonLabel);if(currentButtonNode)return currentButtonNode;}
  return null;
}
async function inspectPermitPanelSession(currentSessionMutation){
  const currentHookValues=[];const currentEffectCallbacks=[];let currentHookIndex=0;let currentStateWrites=0;let currentRequestCount=0;let resolvePendingRequest;
  const previousHarnessValue=globalThis.permitPanelHarness;
  globalThis.permitPanelHarness={useState(currentInitialValue){currentHookIndex++;return [currentInitialValue,()=>{currentStateWrites++;}];},useRef(currentInitialValue){const currentHookSlot=currentHookIndex++;return currentHookValues[currentHookSlot]={current:currentInitialValue};},useEffect(currentCallbackValue){currentEffectCallbacks.push(currentCallbackValue);}};
  const currentSessionClient={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'source-channel'},me:{id:'owner',coins:5,version:1,mode:'FIELD',battleId:null,position:{column:31,row:16}},map:{id:'moss-clearing'}},request:()=>{currentRequestCount++;return new Promise(currentResolveValue=>{resolvePendingRequest=currentResolveValue;});}};
  try{
    const currentPanelTree=TravelerPermitPanel({gameSessionClient:currentSessionClient,currentGuardDefinition,actionsAreDisabled:false});
    const currentCleanupCallbacks=currentEffectCallbacks.map(currentCallbackValue=>currentCallbackValue());
    const currentQuoteButton=findPanelButton(currentPanelTree,'citizenship.permitPrice');
    currentQuoteButton.props.onClick();currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    const previousStateWrites=currentStateWrites;
    currentSessionMutation(currentSessionClient,currentCleanupCallbacks);
    if(!currentSessionClient.state){
      currentHookIndex=0;
      assert.equal(TravelerPermitPanel({gameSessionClient:currentSessionClient,currentGuardDefinition,actionsAreDisabled:false}),null);
    }
    currentQuoteButton.props.onClick();assert.equal(currentRequestCount,1);
    resolvePendingRequest({guardCenterId:'guard-one',cityId:'iseulon',priceP:5,validitySeconds:604800,policyVersion:1,serverTime:100,expiresAt:160});
    await new Promise(currentResolveValue=>setImmediate(currentResolveValue));
    return currentStateWrites-previousStateWrites;
  }finally{globalThis.permitPanelHarness=previousHarnessValue;}
}
test('발급 창구의 중복 클릭과 계정·플레이어·채널·위치·전투·화면 종료 뒤 늦은 응답을 차단한다',async()=>{
  for(const currentSessionMutation of [
    currentSessionClient=>{currentSessionClient.state=null;currentSessionClient.tokens=null;},
    currentSessionClient=>{currentSessionClient.tokens.user_id='another';},
    currentSessionClient=>{currentSessionClient.state.generation++;},
    currentSessionClient=>{currentSessionClient.state.epoch++;},
    currentSessionClient=>{currentSessionClient.state.location.id='other-channel';},
    currentSessionClient=>{currentSessionClient.state.me.id='another';},
    currentSessionClient=>{currentSessionClient.state.me.position={column:1,row:1};},
    currentSessionClient=>{currentSessionClient.state.me.battleId='battle';},
    (_,currentCleanupCallbacks)=>{currentCleanupCallbacks.forEach(currentCallbackValue=>currentCallbackValue?.());},
  ])assert.equal(await inspectPermitPanelSession(currentSessionMutation),0);
  assert.ok(await inspectPermitPanelSession(()=>{})>0);
});

test('증명서 재료 납부는 현재 의뢰와 수량이 일치할 때만 부족 여부를 안내한다',async context=>{
  const previous=globalThis.permitPanelHarness;
  context.after(()=>{globalThis.permitPanelHarness=previous;});
  const slots=[];
  let index=0,effects=[],reads=0;
  globalThis.permitPanelHarness={
    useState(initial){
      const slot=index++;
      if (!(slot in slots)) slots[slot]=initial;
      return [slots[slot],value=>slots[slot]=value];
    },
    useRef(initial){return slots[index++]??={current:initial};},
    useEffect(effect){effects.push(effect);},
  };
  const npc={id:'npc',name:'NPC',cityId:'other',facilityId:'other-bookshop'};
  const item={itemId:'reed',required:2,owned:4,nameTranslations:{ko:'갈대',en:'Reed'}};
  const entry={eventId:'test',title:'Delivery',acceptedAt:1,completedAt:null,moneyP:6,status:'ACCEPTED',
    materialsSufficient:true,giver:{...npc,id:'giver',cityId:'iseulon'},receiver:npc,items:[item]};
  const me={id:'owner',coins:5,version:1,mode:'FIELD',battleId:null,position:{column:31,row:16},
    travelerPayment:{guardCenterId:'guard-one',priceP:5,materials:[{id:'reed',quantity:4,unitValueP:1,nameTranslations:item.nameTranslations}]}};
  const client={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'channel'},me,map:{id:'moss-clearing'}},
    async request(path){
      reads++;
      assert.equal(path,'/v1/game/main-events');
      if(me.version===3)throw new Error('offline');
      return {serverTime:4,playerVersion:1,entries:[entry]};
    }};
  function nodes(node){
    if(!node?.props)return [];
    return [node,...[node.props.children].flat(Infinity).flatMap(nodes)];
  }
  function render(){
    index=0;effects=[];
    return nodes(TravelerPermitPanel({gameSessionClient:client,currentGuardDefinition,actionsAreDisabled:false}));
  }
  async function refresh(){
    render();
    for(const effect of effects)effect();
    await new Promise(resolve=>setImmediate(resolve));
  }
  await refresh();
  assert.equal(reads,0);
  render().find(node=>node.props.value==='materials').props.onChange();
  await refresh();
  const select=count=>render().find(node=>node.key==='reed'&&node.props.onChange).props.onChange(count);
  select('4');
  assert.match(JSON.stringify(render()),/citizenship.deliveryShort/);
  select('2');
  assert.match(JSON.stringify(render()),/citizenship.deliveryEnough/);
  assert.equal(reads,1);
  for(me.version of [2,3]){
    await refresh();
    assert.match(JSON.stringify(render()),/citizenship.deliveryUnknown/);
    assert.doesNotMatch(JSON.stringify(render()),/citizenship.deliveryEnough/);
  }
});
