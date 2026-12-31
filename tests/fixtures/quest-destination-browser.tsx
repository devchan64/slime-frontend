import {render} from 'preact';
import {PartyFormationPanel} from '../../src/ui/PartyFormationPanel';
import {CityFacilityGuide} from '../../src/ui/CityFacilityGuide';
import type {State, Position} from '../../src/client/types';
import {MainEventJournal} from '../../src/ui/MainEventJournal';
import {WorldMapPanel} from '../../src/ui/WorldMapPanel';
import type {Client} from '../../src/client/api';
import {t,setLocale} from '../../src/i18n';
const currentAssertionLabels:string[]=[];
const currentRequestPaths:string[]=[];
const currentJournalNpc={id:'receiver',name:'서린',cityId:'reedhaven',facilityId:'reedhaven-market'};
const currentFixtureClient={tokens:{user_id:'owner'},state:{generation:1,me:{id:'hero'}},async request(currentRequestPath:string,currentRequestBody?:unknown){
 if(currentRequestBody)throw new Error('목적지 조회는 명령을 보내면 안 됩니다.');currentRequestPaths.push(currentRequestPath);
 if(currentRequestPath==='/v2/maps/world')return {version:3,maps:[
  {id:'iseulon',thumbnailId:'image.ui.world-map.iseulon',name:'이슬온',nameTranslations:{ko:'이슬온',en:'Iseulon'},safeTown:true,column:0,row:0,connections:[{id:'east-gate',targetWaypointId:'west-gate',target:'reedhaven',direction:'east'}]},
  {id:'reedhaven',thumbnailId:'image.ui.world-map.reedhaven',name:'갈대나루',nameTranslations:{ko:'갈대나루',en:'Reedhaven'},safeTown:true,column:1,row:0,connections:[{id:'west-gate',targetWaypointId:'east-gate',target:'iseulon',direction:'west'}]},
 ]};
 return {serverTime:30,playerVersion:2,entries:[{eventId:'second',title:'물길 너머의 생활',acceptedAt:10,completedAt:null,moneyP:5,status:'ACCEPTED',materialsSufficient:false,giver:currentJournalNpc,receiver:currentJournalNpc,items:[{itemId:'protein-jelly',required:2,owned:0,nameTranslations:{ko:'단백질젤리',en:'Protein jelly'}}]}]};
}};
const waitRenderCycle=()=>new Promise(currentWaitResolver=>setTimeout(currentWaitResolver,120));
function verifyDestinationCondition(currentConditionValue:unknown,currentAssertionLabel:string){if(!currentConditionValue)throw new Error(currentAssertionLabel);currentAssertionLabels.push(currentAssertionLabel);}
function showDestinationCity(currentCityIdentifier:string){render(<WorldMapPanel gameSessionClient={currentFixtureClient as unknown as Client} currentMapIdentifier="iseulon" initialSelectedMapIdentifier={currentCityIdentifier}/>,document.getElementById('root')!);}
(async()=>{try{
 setLocale(location.hash==='#en'?'en':'ko');
 render(<MainEventJournal gameSessionClient={currentFixtureClient as unknown as Client} actionsAreDisabled={false} onShowDestinationCity={showDestinationCity}/>,document.getElementById('root')!);
 await waitRenderCycle();await waitRenderCycle();
 const currentDestinationButton=[...document.querySelectorAll('button')].find(currentButtonElement=>currentButtonElement.textContent===t('journal.showDestination'));
 verifyDestinationCondition(currentDestinationButton&&!currentDestinationButton.disabled,'진행 의뢰 목적지 버튼');currentDestinationButton!.click();await waitRenderCycle();await waitRenderCycle();
 verifyDestinationCondition(document.querySelectorAll('.world-map-node[aria-current="location"]').length===1,'현재 위치는 한 곳만 표시');
 verifyDestinationCondition(document.querySelector('.world-map-node.is-current[aria-current="location"]')?.getAttribute('aria-pressed')==='false','현재 위치와 선택한 목적지를 구분');
 const currentSelectedNode=document.querySelector('.world-map-node[aria-pressed="true"]');
 verifyDestinationCondition(currentSelectedNode?.textContent?.includes(location.hash==='#en'?'Reedhaven':'갈대나루'),'전달 도시가 선택됨');
 verifyDestinationCondition(document.querySelector('.world-map-node.is-current')?.textContent?.includes(location.hash==='#en'?'Iseulon':'이슬온'),'실제 현재 도시는 유지');
 verifyDestinationCondition(currentRequestPaths.length===2&&currentRequestPaths[1]==='/v2/maps/world','의뢰와 월드맵 조회만 실행');
 render(null,document.getElementById('root')!);showDestinationCity('unpublished');await waitRenderCycle();await waitRenderCycle();
 verifyDestinationCondition(document.body.textContent?.includes(t('journal.destinationUnavailable')),'미공개 목적지 안내');
 verifyDestinationCondition(!document.querySelector('.world-map-node[aria-pressed="true"]'),'미공개 도시를 다른 도시로 대체하지 않음');
 const fieldExit = {id:'east-gate', target:'reedhaven', column:7, row:3};
 let selectedExit:Position | undefined;
 let cleared=0;
 render(null,document.getElementById('root')!);
 render(<WorldMapPanel gameSessionClient={currentFixtureClient as unknown as Client} currentMapIdentifier="iseulon"
   previewDestination="reedhaven" onClearPreview={()=>{cleared++;}} focusInitialExit initialSelectedMapIdentifier="reedhaven" fieldConnections={[fieldExit]} onSelectExit={exit => {selectedExit=exit;}}/>,document.getElementById('root')!);
 await waitRenderCycle();await waitRenderCycle();
 const exitLabel=t('app.worldMapSelectExit',{place:location.hash==='#en'?'Reedhaven':'갈대나루'});
 const showExit=[...document.querySelectorAll('button')].find(button=>button.textContent===exitLabel);
 verifyDestinationCondition(showExit && !selectedExit,'출구 표시는 플레이어 입력을 기다림');
 verifyDestinationCondition(document.activeElement===showExit,'스토리에서 경로를 열면 출구 표시 버튼에 초점');
 verifyDestinationCondition(showExit!.closest('.world-map-detail-heading') && !document.querySelector('.world-map-route-label'),'직행은 목적지 옆에 출구를 표시하고 경유지 배지를 생략');
 showExit!.click();
 verifyDestinationCondition(selectedExit===fieldExit,'첫 경유지의 실제 필드 출구 전달');
 const clearButton=[...document.querySelectorAll('button')].find(button=>button.textContent===t('app.clearDestination'));
 verifyDestinationCondition(clearButton && !cleared,'지정 해제는 직접 입력을 기다림');
 clearButton!.click();
 await waitRenderCycle();
 verifyDestinationCondition(cleared===1 && document.activeElement===document.querySelector('.world-map-scroll'),'해제 후 지도에 초점 복귀');
 verifyDestinationCondition(!document.querySelector('.world-map-destination-label'),'해제 후 현재 지역 표시');
 const selectedFacilityEntrances:Position[]=[];
 const currentGuideMap={name:'이슬온',buildings:[{id:'guild',name:'길드',facilityKind:'guild',entrance:{column:2,row:4}}]} as State['map'];
 render(<CityFacilityGuide currentGameState={{map:currentGuideMap,me:{mode:'FIELD',position:{column:0,row:0}}} as State} onSelectFacilityEntrance={currentEntrancePosition=>selectedFacilityEntrances.push(currentEntrancePosition)}/>,document.getElementById('root')!);
 const currentEntranceActions=document.querySelectorAll<HTMLButtonElement>('details button');
 verifyDestinationCondition(currentEntranceActions.length===1,'배치된 시설에만 지도 동작 표시');
 document.querySelector('details summary')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 currentEntranceActions[0].click();
 verifyDestinationCondition(selectedFacilityEntrances[0]?.column===2&&selectedFacilityEntrances[0]?.row===4,'선택한 시설의 실제 입구 좌표 전달');
 const currentPartyClient={tokens:{user_id:'owner'},state:{generation:1,epoch:1,location:{id:'town'},map:{id:'iseulon'},me:{id:'owner',name:'하나',mode:'FIELD',position:{column:2,row:4}}},request:async()=>({serverTime:30,entries:[],nextCursor:null})};
 render(<PartyFormationPanel gameSessionClient={currentPartyClient as unknown as Client} actionsAreDisabled={false} embeddedPanelEnabled/>,document.getElementById('root')!);
 await waitRenderCycle();await waitRenderCycle();
 verifyDestinationCondition(document.querySelector('li strong')?.textContent===t('formation.partyOwnerName',{name:'하나'}),'솔로 편성에도 본인 이름과 파티장 역할 표시');
 document.body.dataset.result=JSON.stringify({status:'PASS',assertions:currentAssertionLabels});
}catch(currentFailureError){document.body.dataset.result=JSON.stringify({status:'FAIL',error:String(currentFailureError),assertions:currentAssertionLabels});}})();
