import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
function findFacilityButton(currentTreeNode){
 if(!currentTreeNode||typeof currentTreeNode!=='object')return null;
 if(currentTreeNode.type==='button'&&currentTreeNode.props.onClick)return currentTreeNode;
 for(const currentChildNode of [currentTreeNode.props?.children].flat(Infinity)){const currentFoundButton=findFacilityButton(currentChildNode);if(currentFoundButton)return currentFoundButton;}return null;
}
for(const currentPanelName of ['CitizenshipPricePanel','GuildRecruitmentPanel','PartyFormationPanel']){
 const currentBuildResult=await build({entryPoints:['src/ui/'+currentPanelName+'.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'facility-context-hooks',setup(currentBuildContext){
  currentBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},currentImportValue=>({path:currentImportValue.path,namespace:'facility-context-test'}));
  currentBuildContext.onLoad({filter:/.*/,namespace:'facility-context-test'},currentImportValue=>({loader:'js',contents:currentImportValue.path==='preact/hooks'?`export const useId=()=>"confirm";export const useState=value=>[value===null && globalThis.recruitmentPage ? globalThis.recruitmentPage : value,()=>{}];export const useRef=value=>({current:value});export const useEffect=callback=>globalThis.facilityContextEffects.push(callback);`:`export const useTranslation=()=>({t:key=>key,locale:'ko'});`}));
 }}]});
 const currentPanelModule=await import(`data:text/javascript;base64,${Buffer.from(currentBuildResult.outputFiles[0].text).toString('base64')}`);
 if (currentPanelName === 'GuildRecruitmentPanel') {
  test('현지 시민권 만료 시 후보 등록만 제한하고 기존 등록 해제는 허용한다', () => {
   const previous = globalThis.facilityContextEffects;
   globalThis.facilityContextEffects = [];
   try {
    for (const [cityId,serverTime,registered,blocked] of [
     ['city',19,false,false], ['other',19,false,true], ['city',20,false,true], ['city',20,true,false],
    ]) {
     const record = {cityId, startsAt:10, expiresAt:20, status:'VALID'};
     const state = {serverTime, map:{id:'city'}, me:{id:'hero',mode:'FIELD',
       position:{column:1,row:2}, citizenshipSummary:{records:[record]}}};
     globalThis.recruitmentPage = {entries:registered ? [{cityId:'city'}] : []};
     const panel = currentPanelModule.GuildRecruitmentPanel({gameSessionClient:{state},actionsAreDisabled:false});
     const content = panel.props.children[1];
     const confirmation = content.props.children.find(child => child?.props?.onConfirm);
     assert.equal(confirmation.props.disabled, blocked);
     assert.equal(confirmation.props.description,registered ? 'guild.confirmUnregister' : 'guild.confirmRegister');
     assert.equal(confirmation.props.label,registered ? 'guild.unregister' : 'guild.register');
     assert.equal(confirmation.props.onClick,undefined);
     assert.equal(JSON.stringify(content).includes('guild.registrationCitizenship'), blocked);
    }
   } finally {
    delete globalThis.recruitmentPage;
    globalThis.facilityContextEffects = previous;
   }
  });
 }
 if (currentPanelName === 'CitizenshipPricePanel') {
  test('유효한 현지 시민권이 있으면 가격 요청과 중복 발급 버튼을 제공하지 않는다', () => {
   const previous = globalThis.facilityContextEffects;
   globalThis.facilityContextEffects = [];
   try {
    const record = {cityId:'city', startsAt:10, expiresAt:20, status:'VALID'};
    const state = {serverTime:15, generation:1, epoch:1, location:{id:'one'}, map:{id:'city'},
      me:{id:'hero', mode:'FIELD', position:{column:1,row:2}, citizenshipSummary:{records:[record]}}};
    let calls = 0;
    const client = {state, request:async()=>{calls++;}};
    const panel = currentPanelModule.CitizenshipPricePanel({gameSessionClient:client,
      currentFacilityIdentifier:'city-guild', embeddedPanelEnabled:true});
    const cleanup = globalThis.facilityContextEffects.map(effect=>effect());
    assert.equal(panel.props.children, 'guild.citizenshipActive');
    assert.equal(findFacilityButton(panel), null);
    assert.equal(calls, 0);
    cleanup.forEach(dispose=>dispose?.());
   } finally { globalThis.facilityContextEffects = previous; }
  });
 }
 test(currentPanelName+'는 같은 맵·좌표의 다른 채널에서 이전 화면 요청을 차단한다',async()=>{
  const currentMutationKinds=['unchanged','epoch','location'];
  currentMutationKinds.push('encounter');
  if(currentPanelName==='PartyFormationPanel')currentMutationKinds.push('afterCandidates');
  for(const currentMutationKind of currentMutationKinds){
   const previousEffectHooks=globalThis.facilityContextEffects;globalThis.facilityContextEffects=[];
   let currentRequestCount=0;
   const currentSessionClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,location:{id:'channel-one'},map:{id:'city'},me:{id:'hero',mode:'FIELD',position:{column:1,row:2}}},request:async currentRequestPath=>{
     currentRequestCount++;
     if(currentMutationKind==='afterCandidates' && currentRequestPath==='/v2/game/guilds/city-guild/party-candidates'){
       currentSessionClient.state.epoch++;
       return {cityId:'city',playerVersion:1,serverTime:100,entries:[],nextCursor:null};
     }
     throw new Error('검사 응답 종료');
   }};
   let currentCleanupCallbacks=[];
   try{
    const currentPanelTree=currentPanelModule[currentPanelName]({gameSessionClient:currentSessionClient,currentFacilityIdentifier:'city-guild',actionsAreDisabled:false});
    currentCleanupCallbacks=globalThis.facilityContextEffects.map(currentEffectCallback=>currentEffectCallback());
    if(currentMutationKind==='encounter')currentSessionClient.state.reservation={monsterId:'wolf'};
    if(currentMutationKind==='epoch')currentSessionClient.state.epoch++;
    if(currentMutationKind==='location')currentSessionClient.state.location.id='channel-two';
    const currentButtonNode=findFacilityButton(currentPanelTree);assert.ok(currentButtonNode);currentButtonNode.props.onClick();
    await new Promise(currentResolveCallback=>setImmediate(currentResolveCallback));
    assert.equal(currentRequestCount,['unchanged','afterCandidates'].includes(currentMutationKind)?1:0);
   }finally{currentCleanupCallbacks.forEach(currentCleanupCallback=>currentCleanupCallback?.());globalThis.facilityContextEffects=previousEffectHooks;}
  }
 });
}
