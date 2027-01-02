import {PLAYER_RECORD_PATHS} from '../../src/client/player-record-paths.mjs';
import {render} from 'preact';
import {GuardCenterDialog} from '../../src/ui/GuardCenterDialog';
import {t,setLocale} from '../../src/i18n';
const currentAssertionsList:string[]=[];
const TRAVELER_TEST_EXPIRY_ADVANCE_MS=2000;
const currentNativeClock=performance.now.bind(performance);
let currentTestClockOffset=0;
performance.now=()=>currentNativeClock()+currentTestClockOffset;
async function advanceQuoteExpiryDisplay(){
 currentTestClockOffset+=TRAVELER_TEST_EXPIRY_ADVANCE_MS;
 for(let currentWaitAttempt=0;currentWaitAttempt<20;currentWaitAttempt++){
  await currentWaitRender();
  if(document.body.textContent?.includes(t('citizenship.permitExpired')))return;
 }
 throw new Error('견적 만료 화면 갱신 대기 시간 초과');
}

window.addEventListener('error',currentErrorEvent=>{document.body.dataset.runtimeError=currentErrorEvent.message;});
const currentWaitRender=()=>new Promise(currentResolveCallback=>setTimeout(currentResolveCallback,150));
function assertBarterBrowser(currentCondition:unknown,currentMessage:string){if(!currentCondition)throw new Error(currentMessage+' '+JSON.stringify(document.body.dataset)+' '+document.body.textContent);currentAssertionsList.push(currentMessage);}
const currentGuardRecord={id:'guard-one',cityId:'iseulon',mapId:'field',connectionId:'gate',name:'경비센터',position:{column:1,row:1}};
let currentSavedRequest:any;
let currentPaymentRecord:any;
let currentPurchaseAttempts=0;
let currentQuoteDuration=60;
let admitted=false;
let travels=0;
const currentClientStub:any={tokens:{user_id:'account'},state:{generation:1,epoch:1,location:{id:'field-channel'},map:{id:'field'},me:{id:'hero',coins:2,version:1,mode:'FIELD',battleId:null,position:{column:1,row:1},bag:{items:[{id:'protein-jelly',kind:'material',quantity:4,unitValueP:1,nameTranslations:{ko:'단백질젤리',en:'Protein Jelly'}}]}}},
 request:async(currentRequestPath:string,currentRequestBody:any)=>{
  if(currentRequestPath===PLAYER_RECORD_PATHS.journal)return {serverTime:100,playerVersion:currentClientStub.state.me.version,entries:[]};
  if(currentRequestPath.endsWith('barter-quote')){
   assertBarterBrowser(currentRequestBody.cashP===2&&currentRequestBody.materials['protein-jelly']===4,'선택한 현금과 재료 전송');
   currentPaymentRecord={...currentRequestBody};
   return {guardCenterId:'guard-one',cityId:'iseulon',policyVersion:1,priceP:5,validitySeconds:604800,serverTime:100,expiresAt:100+currentQuoteDuration,payment:currentPaymentRecord};
  }
  currentPurchaseAttempts++;
  if(currentPurchaseAttempts===1){currentSavedRequest=structuredClone(currentRequestBody);throw new TypeError('response lost');}
  assertBarterBrowser(JSON.stringify(currentSavedRequest)===JSON.stringify(currentRequestBody),'응답 유실 후 같은 요청 재전송');
  const {expectedVersion:originalPlayerVersion,...currentReceiptFields}=currentRequestBody;
  const updatedPlayerState = structuredClone(currentClientStub.state);
  updatedPlayerState.me.version = originalPlayerVersion + 1;
  return {receipt:{...currentReceiptFields,guardCenterId:'guard-one',permit:{instanceId:'00000000-0000-4000-8000-000000000001',itemId:'city-traveler-permit',playerId:'hero',cityId:'iseulon',issuerId:'guard-one',issuedAt:100,expiresAt:604900}},state:updatedPlayerState};
 },accept:()=>{admitted=true;renderBarterPanel();}};
function renderBarterPanel(){render(<GuardCenterDialog admitted={admitted} travelBlocked={false} travel={()=>travels++} cityName={location.hash==='#en'?'Iseulon':'이슬온'} gameSessionClient={currentClientStub} currentGuardDefinition={currentGuardRecord} actionsAreDisabled={false}/>,document.getElementById('root')!);}
async function clickBarterButton(currentTranslationKey:string){const currentButton=[...document.querySelectorAll('button')].find(currentButtonEntry=>currentButtonEntry.textContent===t(currentTranslationKey));assertBarterBrowser(currentButton&&!currentButton.disabled,currentTranslationKey+' 사용 가능');currentButton!.click();for(let currentWaitAttempt=0;currentWaitAttempt<20;currentWaitAttempt++){await currentWaitRender();if(!document.body.textContent!.includes(t('guild.pending')))return;}throw new Error('응답 렌더 대기 시간 초과 '+JSON.stringify(document.body.dataset));}
(async()=>{try{
 setLocale(location.hash==='#en'?'en':'ko');renderBarterPanel();await currentWaitRender();
 assertBarterBrowser(document.querySelector('dialog')?.open,'관문 도착 시 대화상자 열기');
 await clickBarterButton('citizenship.cancelPermit');
 assertBarterBrowser(!document.querySelector('dialog') && document.activeElement?.textContent===t('field.openGuardCenter'),'취소 후 발급 버튼으로 초점 복귀');
 await clickBarterButton('field.openGuardCenter');
 assertBarterBrowser(document.body.textContent!.includes(t('citizenship.cashGap',{amount:3})),'현금 부족 시 재료 납부 가능 안내');
 await clickBarterButton('citizenship.fillGap');
 const currentNumberInputs=[...document.querySelectorAll<HTMLInputElement>('input[type=number]')];
 assertBarterBrowser(currentNumberInputs.map(input=>input.value).join(',')==='2,3','현금과 재료로 정확히 5P 자동 선택');
 const materialButtons=currentNumberInputs[1].parentElement!.querySelectorAll('button');
 materialButtons[1].click();await currentWaitRender();
 assertBarterBrowser(materialButtons[1].disabled && currentNumberInputs[1].value==='4','증가 버튼 보유량 제한');
 materialButtons[0].click();await currentWaitRender();
 assertBarterBrowser(!document.body.textContent!.includes(t('citizenship.overpayment',{amount:1})),'감소 시 초과액 안내 해제');
 currentNumberInputs[1].value='4';
 currentNumberInputs[1].dispatchEvent(new Event('input',{bubbles:true}));await currentWaitRender();
 await clickBarterButton('citizenship.permitPrice');
 assertBarterBrowser(document.body.textContent!.includes(t('citizenship.overpayment',{amount:1})),'선택한 납부 내용과 거스름돈 없음 표시');
 currentClientStub.state.me.version++;renderBarterPanel();await currentWaitRender();
 assertBarterBrowser(![...document.querySelectorAll('button')].some(button=>button.textContent===t('citizenship.permitPurchase')&&!button.disabled),'상태 변경 후 기존 견적 결제 차단');
 currentQuoteDuration=1;
 await clickBarterButton('citizenship.permitPrice');
 await advanceQuoteExpiryDisplay();
 assertBarterBrowser(document.body.textContent!.includes(t('citizenship.permitExpired')),'신규 견적 만료 안내');
 assertBarterBrowser(![...document.querySelectorAll('button')].some(currentButton=>currentButton.textContent===t('citizenship.permitPurchase')),'만료된 새 견적의 결제 버튼 제거');
 assertBarterBrowser(!document.querySelector('fieldset')!.disabled,'만료된 견적의 재료 선택 수정 가능');
 const form=document.querySelector('dialog')!;
 assertBarterBrowser(form.scrollWidth<=form.clientWidth,'발급 창구 가로 넘침 없음');
 await clickBarterButton('citizenship.permitPrice');
 await clickBarterButton('citizenship.permitPurchase');
 assertBarterBrowser(document.querySelector('fieldset')!.disabled,'불확정 구매 중 선택 고정');
 await advanceQuoteExpiryDisplay();
 assertBarterBrowser(document.body.textContent!.includes(t('citizenship.permitExpired')),'결과 불명 중 견적 만료 안내');
 await clickBarterButton('citizenship.permitRetry');
 assertBarterBrowser(document.body.textContent!.includes(t('citizenship.permitPurchased')),'혼합 납부 영수증 검증 후 완료 표시');
 assertBarterBrowser(currentPurchaseAttempts===2,'만료가 자동 결제나 재시도를 만들지 않음');
 const dialog=document.querySelector('dialog')!;
 assertBarterBrowser(dialog.querySelector('[role="status"]')?.textContent===t("citizenship.permitComplete"),"발급 완료 상태 표시");
 assertBarterBrowser(dialog.querySelector("time")?.dateTime===new Date(604900000).toISOString(),"영수증 입장 기한은 서버 만료 시각과 일치");
 assertBarterBrowser(dialog.open && dialog.innerText.includes(t('citizenship.barterCashValue',{cash:2})) && dialog.innerText.includes('× 4'),'입장 자격 갱신 후 영수증 유지');
 assertBarterBrowser(dialog.scrollWidth<=dialog.clientWidth,'영수증 가로 넘침 없음');
 dialog.querySelectorAll('button')[1].click();await currentWaitRender();
 assertBarterBrowser(travels===1 && !document.querySelector('dialog'),'영수증에서 도시 이동 한 번 실행');
 assertBarterBrowser(document.documentElement.scrollWidth<=window.innerWidth,'모바일 가로 넘침 없음');
 document.body.dataset.result=JSON.stringify({status:'PASS',assertions:currentAssertionsList});
}catch(currentError){document.body.dataset.result=JSON.stringify({status:'FAIL',error:String(currentError),assertions:currentAssertionsList});}})();
