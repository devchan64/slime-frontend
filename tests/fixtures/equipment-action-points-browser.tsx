import {PlayerSettings} from '../../src/ui/PlayerSettings';
import {render} from 'preact';
import {EquipmentPanel} from '../../src/ui/EquipmentPanel';
import {setLocale,t} from '../../src/i18n';
const currentRootElement=document.getElementById('root')!;
const currentAssertions:string[]=[];
function assertEquipmentBrowser(currentCondition:unknown,currentMessage:string){if(!currentCondition)throw new Error(currentMessage);currentAssertions.push(currentMessage);}
(async()=>{try{
 setLocale(location.hash==='#en'?'en':'ko');
 const currentInstanceIdentifier='11111111-1111-4111-8111-111111111111';
 const currentItemRecord={instanceId:currentInstanceIdentifier,definitionId:'iron-longsword',definitionVersion:2,stateVersion:1,nameTranslations:{ko:'중량 검사 롱소드',en:'Weight test longsword'},description:'롱소드',slot:'main_hand',equippedSlot:null,reserved:false,currentDurability:80,maxDurability:80,weightG:40000,statBonus:{attackFlat:2,defenseFlat:0}};
 const currentBaseSummary={policyVersion:1,totalWeightG:0,baseMaxAp:4,penaltyAp:0,effectiveMaxAp:4};
 const currentHeavySummary={policyVersion:1,totalWeightG:40000,baseMaxAp:4,penaltyAp:4,effectiveMaxAp:0};
 let currentInventoryPage:any={serverTime:100,playerVersion:1,items:[currentItemRecord],slots:{},knownEquipmentWeightG:40000,nextCursor:null,actionPoints:currentBaseSummary,equipActionPoints:{[currentInstanceIdentifier]:currentHeavySummary},unequipActionPoints:{}};
 let currentMutationCount=0;
 const currentGameClient:any={tokens:{user_id:'hero'},state:{generation:1,epoch:1,me:{id:'hero'}},request:async(currentRequestPath:string,currentRequestBody:any)=>{
  if(currentRequestBody)currentMutationCount++;
  if(currentRequestPath!=='/v1/game/equipment')throw new Error('예기치 않은 요청');
  return structuredClone(currentInventoryPage);
 }};
 const renderEquipmentPanel=()=>render(<EquipmentPanel gameSessionClient={currentGameClient} actionsAreDisabled={false} playerStateVersion={currentInventoryPage.playerVersion}/>,currentRootElement);
 // 성장 직후 장비 탭을 처음 열 때 재접속이나 수동 새로고침을 요구하지 않는다.
 const growthClient:any={tokens:{user_id:'hero'},state:{generation:1,epoch:1},request:async(path:string)=>{
   if(path!=='/v1/game/equipment') throw new Error(path);
   growthReads++;
   return {serverTime:100,playerVersion:2,items:[],slots:{},knownEquipmentWeightG:0,nextCursor:null,
     actionPoints:{...currentBaseSummary,baseMaxAp:10,effectiveMaxAp:10},equipActionPoints:{},unequipActionPoints:{}};
 }};
 let growthReads=0;
 const showGrowth=async(body:number)=>{
   const me={id:'hero',name:'Test',mode:'FIELD',version:body-2,coins:0,cp:9,sp:0,
     attributes:{body,intellect:1,spirit:3},skills:{physical_activity:2},citizenshipSummary:{records:[]}};
   growthClient.state.me=me;
   render(<PlayerSettings me={growthClient.state.me} gameSessionClient={growthClient} command={()=>{}} expanded disabled={false}/>,currentRootElement);
   await new Promise(resolve=>setTimeout(resolve,200));
 };
 await showGrowth(3);
 await showGrowth(4);
 assertEquipmentBrowser(growthReads===1,'성장 직후 장비 정보 갱신');
 [...document.querySelectorAll<HTMLButtonElement>('.growth-categories button')].find(button=>button.textContent===t('equipment.title'))!.click();
 await new Promise(resolve=>setTimeout(resolve,200));
 assertEquipmentBrowser(growthReads===1&&document.body.textContent!.includes(t('equipment.actionPoints',{base:10,weight:0,penalty:0,maximum:10})),'갱신된 AP 표시와 중복 조회 방지');
 render(null,currentRootElement);
 renderEquipmentPanel();await new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,250));
 const displayedSlotLabels=Array.from(document.querySelectorAll('.equipment-slots button strong'),currentSlotLabel=>currentSlotLabel.textContent);
 const expectedSlotLabels=[t('equipment.mainHand'),t('equipment.body'),...[1,2,3,4].map(number=>t('equipment.accessory',{number}))];
 assertEquipmentBrowser(displayedSlotLabels.length===expectedSlotLabels.length&&expectedSlotLabels.every(currentSlotLabel=>displayedSlotLabels.includes(currentSlotLabel)),'주무기·방어구와 액세서리 네 칸 표시');
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.actionPoints',{base:4,weight:0,penalty:0,maximum:4})),'미장착 무게 제외 요약');
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.equipAp',{maximum:0})),'장착 전 최대 AP 0 안내');
 currentInventoryPage={...currentInventoryPage,playerVersion:2,items:[{...currentItemRecord,equippedSlot:'main_hand'}],slots:{main_hand:{...currentItemRecord,equippedSlot:'main_hand'}},actionPoints:currentHeavySummary,unequipActionPoints:{main_hand:currentBaseSummary}};
 renderEquipmentPanel();await new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,250));
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.actionPoints',{base:4,weight:40000,penalty:4,maximum:0})),'장착 후 AP 요약');
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.zeroActionPoints')),'행동 불가 및 해소 안내');
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.unequipAp',{maximum:4})),'해제 후 최대 AP 복구 안내');
 assertEquipmentBrowser(currentMutationCount===0,'미리보기는 장비 변경 명령 없음');
 const nextEquipmentIdentifier='22222222-2222-4222-8222-222222222222';
 currentGameClient.request=async(currentRequestPath:string)=>({...structuredClone(currentInventoryPage),items:[{...currentItemRecord,instanceId:currentRequestPath.includes('?after=')?nextEquipmentIdentifier:currentInstanceIdentifier}],equipActionPoints:{[currentRequestPath.includes('?after=')?nextEquipmentIdentifier:currentInstanceIdentifier]:currentHeavySummary},nextCursor:currentRequestPath.includes('?after=')?null:currentInstanceIdentifier});
 const clickEquipmentPage=async(currentMessageKey:string)=>{
  const currentPageButton=[...document.querySelectorAll('button')].find(currentButtonEntry=>currentButtonEntry.textContent===t(currentMessageKey))!;
  assertEquipmentBrowser(currentPageButton&&!currentPageButton.disabled,'페이지 버튼 사용 가능: '+currentMessageKey);
  currentPageButton.click();await new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,100));
 };
 await clickEquipmentPage('equipment.refresh');
 await clickEquipmentPage('equipment.nextPage');
 assertEquipmentBrowser(document.querySelectorAll('.equipment-inventory>li').length===1&&document.body.textContent!.includes(t('equipment.historyPage',{page:2})),'다음 장비 페이지는 누적하지 않고 교체');
 await clickEquipmentPage('equipment.previousPage');
 assertEquipmentBrowser(document.body.textContent!.includes(t('equipment.historyPage',{page:1})),'장비 이전 페이지 복귀');
 let resolveOldEquipmentPage:(currentPageValue:unknown)=>void=()=>{};
 currentGameClient.request=()=>new Promise(currentResolveCallback=>{resolveOldEquipmentPage=currentResolveCallback;});
 await clickEquipmentPage('equipment.refresh');
 currentGameClient.state.epoch=2;
 resolveOldEquipmentPage({...currentInventoryPage,knownEquipmentWeightG:123456});
 await new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,100));
 assertEquipmentBrowser(!document.body.textContent!.includes('123456'),'세대 변경 뒤 이전 장비 응답 미표시');
 document.body.dataset.result=JSON.stringify({status:'PASS',assertions:currentAssertions});
}catch(currentFailure){document.body.dataset.result=JSON.stringify({status:'FAIL',error:String(currentFailure),assertions:currentAssertions});}})();
