import {render} from 'preact';
import {act} from 'preact/test-utils';
import {StartMenu} from '../../src/ui/StartMenu';
import {SkillCardPanel} from '../../src/ui/SkillCardPanel';
import {setLocale,t} from '../../src/i18n';
const currentAssertionsList:string[]=[];
const waitBookPanelRender=()=>new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,120));
function assertBookCommandResult(currentConditionValue:unknown,currentMessageText:string){
 if(!currentConditionValue)throw new Error(currentMessageText);
 currentAssertionsList.push(currentMessageText);
}
async function clickBookPanelButton(currentButtonText:string){
 const currentTargetButton=[...document.querySelectorAll('button')].find(currentButtonEntry=>{
  const currentButtonCopy=currentButtonEntry.cloneNode(true) as HTMLButtonElement;
  currentButtonCopy.querySelectorAll('[aria-hidden="true"]').forEach(currentHiddenElement=>currentHiddenElement.remove());
  return currentButtonCopy.textContent===currentButtonText;
 });
 assertBookCommandResult(currentTargetButton&&!currentTargetButton.disabled,'사용 가능한 버튼 '+currentButtonText);
 currentTargetButton!.click();await waitBookPanelRender();
}
(async()=>{try{
 setLocale(location.hash==='#en'?'en':'ko');
 await verifySkillCardFlow();
 await verifyTrace();
 document.body.dataset.result=JSON.stringify({status:'PASS',assertions:currentAssertionsList});
}catch(currentTestError){document.body.dataset.result=JSON.stringify({status:'FAIL',error:String(currentTestError),assertions:currentAssertionsList});}})();

async function verifySkillCardFlow(){
 const currentCardDefinition={cardId:'monster-dissection-card',definitionVersion:1,priceP:100,literacyRequired:1,grantsSkill:'monster_dissection',nameTranslations:{ko:'몬스터 해부 지식 카드',en:'Monster Dissection Skill Card'},learned:false};
 let currentStoredCard:any=null;
 let currentPurchaseReceipt:any=null;
 let currentUseReceipt:any=null;
 let currentPurchaseAttempts=0;
 let currentUseAttempts=0;
 let currentInventoryFailurePending=false;
 const currentCardRequests:any[]=[];
 const currentCardClient:any={tokens:{user_id:'owner'},state:{protocolVersion:2,generation:1,epoch:1,cursor:1,map:{id:'iseulon'},location:{id:'city-channel'},me:{id:'hero',position:{column:1,row:1},mode:'FIELD',version:2,coins:500,skills:{literacy:0},battleId:null}},
  accept:(currentReturnedState:any)=>{currentCardClient.state=currentReturnedState;},
  request:async(currentRequestPath:string,currentRequestBody:any)=>{
   if(!currentRequestBody&&currentInventoryFailurePending){currentInventoryFailurePending=false;throw new Error('목록 재조회 실패');}
   if(!currentRequestBody)return {playerVersion:currentCardClient.state.me.version,cards:currentStoredCard?[{...currentStoredCard,currentLiteracy:currentCardClient.state.me.skills.literacy}]:[],
    ...(currentRequestPath.includes('/bookshops/')?{catalog:[{...currentCardDefinition,owned:!!currentStoredCard,learned:'monster_dissection' in currentCardClient.state.me.skills}]}:{})};
   currentCardRequests.push({path:currentRequestPath,body:structuredClone(currentRequestBody)});
   const currentReturnedState=structuredClone(currentCardClient.state);currentReturnedState.me.version++;currentReturnedState.cursor++;
   if(currentRequestPath.endsWith('/skill-card-purchases')){
    currentPurchaseAttempts++;
    currentStoredCard={...currentCardDefinition,currentLiteracy:0,source:'purchase',storage:'ACCOUNT',expiresAt:null,acquiredAt:100};
    currentPurchaseReceipt??={requestId:currentRequestBody.requestId,completedAt:100,command:{kind:'purchase',cardId:currentCardDefinition.cardId,facilityId:'iseulon-bookshop',definitionVersion:1,priceP:100},
     result:{cardId:currentCardDefinition.cardId,priceP:100,storage:'ACCOUNT',expiresAt:null}};
    if(currentPurchaseAttempts===1)throw new TypeError('응답 유실');
    currentReturnedState.me.coins=400;currentInventoryFailurePending=true;
    return {receipt:currentPurchaseReceipt,state:currentReturnedState};
   }
   currentUseAttempts++;
   currentUseReceipt??={requestId:currentRequestBody.requestId,completedAt:101,command:{kind:'use',cardId:currentCardDefinition.cardId},result:{cardId:currentCardDefinition.cardId,skillId:'monster_dissection',level:0}};
   currentStoredCard=null;
   if(currentUseAttempts===1)throw new TypeError('응답 유실');
   currentReturnedState.me.skills.monster_dissection=0;
   return {receipt:currentUseReceipt,state:currentReturnedState};
  }};
 render(null,document.getElementById('root')!);
 await act(()=>{render(<SkillCardPanel gameSessionClient={currentCardClient} currentFacilityIdentifier="iseulon-bookshop" actionsAreDisabled={false}/>,document.getElementById('root')!);});
 await waitBookPanelRender();
 await clickBookPanelButton(t('cards.buy',{price:100}));
 assertBookCommandResult(!('monster_dissection' in currentCardClient.state.me.skills),'문해 부족 상태에서도 구매 가능하며 자동 습득하지 않음');
 assertBookCommandResult([...document.querySelectorAll('button')].some(currentButtonEntry=>currentButtonEntry.textContent===t('cards.refresh')&&currentButtonEntry.disabled),'구매 결과 불명일 때 새 목록으로 요청을 덮어쓰지 않음');
 await clickBookPanelButton(t('cards.retry'));
 assertBookCommandResult(JSON.stringify(currentCardRequests[0])===JSON.stringify(currentCardRequests[1]),'구매 응답 유실 후 동일 요청 복구');
 assertBookCommandResult(document.body.textContent!.includes(t('cards.refreshFailed'))&&!document.body.textContent!.includes(t('cards.purchased')),'구매 후 조회 오류를 성공 문구로 덮지 않음');
 assertBookCommandResult(![...document.querySelectorAll('button')].some(currentButtonEntry=>currentButtonEntry.textContent===t('cards.buy',{price:100})),'구매 후 낡은 재구매 버튼 제거');
 assertBookCommandResult(!document.body.textContent!.includes(t('cards.uncertain')),'확정 구매의 조회 실패를 명령 결과 불명과 구분');
 await clickBookPanelButton(t('cards.refresh'));
 assertBookCommandResult(currentCardRequests.length===2,'목록 복구는 구매 명령을 재전송하지 않음');
 assertBookCommandResult(document.body.textContent!.includes(t('cards.owned')),'구매 카드를 보관함으로 안내');
 render(null,document.getElementById('root')!);
 await act(()=>{render(<SkillCardPanel gameSessionClient={currentCardClient} actionsAreDisabled={false}/>,document.getElementById('root')!);});
 await waitBookPanelRender();
 assertBookCommandResult([...document.querySelectorAll('button')].some(currentButtonEntry=>currentButtonEntry.textContent===t('cards.use')&&currentButtonEntry.disabled),'문해 부족 카드 사용 비활성');
 currentCardClient.state.me.skills.literacy=1;
 await clickBookPanelButton(t('cards.refresh'));
 await clickBookPanelButton(t('cards.use'));
 assertBookCommandResult(currentCardRequests.length===2&&document.body.textContent!.includes(t('cards.confirm',{name:currentCardDefinition.nameTranslations[location.hash==='#en'?'en':'ko']})),'소모·습득 확인 전 사용 명령을 전송하지 않음');
 await clickBookPanelButton(t('cards.confirmUse'));
 await clickBookPanelButton(t('cards.retry'));
 assertBookCommandResult(JSON.stringify(currentCardRequests[2])===JSON.stringify(currentCardRequests[3]),'사용 응답 유실 후 동일 요청 복구');
 assertBookCommandResult(currentCardClient.state.me.skills.monster_dissection===0&&document.body.textContent!.includes(t('cards.empty')),'카드 소비 후 지식 레벨 0 및 빈 보관함 표시');
}

async function verifyTrace(){
 const root=document.getElementById('root')!;
 render(null,root);
 const client:any={
  tokens:{user_id:'trace-player'},
  state:{protocolVersion:2,generation:2,epoch:1,cursor:0,me:{id:'trace-player',mode:'FIELD',version:1,skills:{physical_activity:1}}},
  request:async()=>({characters:[]}),
  switchStoryCharacter:async(season:string,mode:string,nickname:string)=>{
   assertBookCommandResult(season==='trace'&&mode==='SEASON'&&nickname==='Scout','트레이스 독립 생성');
   client.state.me.achievementSeasonId=season;
  },
 };
 const me:any={traceAvailable:true,achievementSeasonId:'initial'};
 render(<StartMenu client={client} me={me} disabled={false} settings={null}>Player</StartMenu>,root);
 await clickBookPanelButton(t('app.startStories'));
 await clickBookPanelButton(t('app.trace'));
 const input=root.querySelector('input')!;
 input.value='Scout';input.dispatchEvent(new Event('input',{bubbles:true}));
 await waitBookPanelRender();
 await clickBookPanelButton(t('app.playerCreate'));
 assertBookCommandResult(root.textContent?.includes('Player'),'생성 후 캐릭터 선택 화면');
 render(null,root);
 for(const [cardId,skill] of [['monster-lore-card','monster_lore'],['scouting-card','scouting']]){
  const card={cardId,grantsSkill:skill,nameTranslations:{ko:skill,en:skill},definitionVersion:2,
   currentLiteracy:0,literacyRequired:0,source:'trace_story',storage:'ACCOUNT',expiresAt:null,learned:false,acquiredAt:100};
  client.accept=(state:any)=>{client.state=state};
  client.request=async(path:string,body:any)=>{
   if(!body)return {playerVersion:client.state.me.version,cards:skill in client.state.me.skills?[]:[card]};
   const state=structuredClone(client.state);
   state.me.skills[skill]=1;state.me.version++;state.cursor++;
   return {state,receipt:{requestId:body.requestId,completedAt:101,command:{kind:'use',cardId},result:{cardId,skillId:skill,level:1}}};
  };
  await act(()=>{render(<SkillCardPanel gameSessionClient={client} actionsAreDisabled={false}/>,root)});
  await waitBookPanelRender();
  await clickBookPanelButton(t('cards.use'));
  assertBookCommandResult(root.textContent?.includes(t('cards.traceConfirm',{name:skill})),'문해 없는 1레벨 안내');
  await clickBookPanelButton(t('cards.confirmUse'));
  assertBookCommandResult(client.state.me.skills[skill]===1&&root.textContent?.includes(t('cards.empty')),skill+' 카드 소모');
  render(null,root);
 }
}
