import {OWNED_COSTUMES_PATH, EQUIP_COSTUME_PATH} from '../client/account-inventory-paths.mjs';
import {isCommandOutcomeUncertain} from '../client/response';
import {PLAYER_GAME_MODE} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {COSTUME_ACQUISITION_SOURCE} from '../client/costume-inventory-validation.mjs';
import {matchesCostumeEquipResult,parseCostumeInventory,type CostumeEquipRequest,type CostumeInventoryPage} from '../client/costumeInventory';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';

export function CostumeInventoryPanel({gameSessionClient,actionsAreDisabled,showPanelHeading=true}:{gameSessionClient:Client;actionsAreDisabled:boolean;showPanelHeading?:boolean}){
 const {t:translateCostumeText,locale:currentCostumeLocale}=useTranslation();
 const [currentInventoryPage,setCurrentInventoryPage]=useState<CostumeInventoryPage|null>(null);
 const [currentInventoryNotice,setCurrentInventoryNotice]=useState<Notice>('');
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [currentEquipUncertain,setCurrentEquipUncertain]=useState(false);
 const currentEquipRequest=useRef<CostumeEquipRequest|null>(null);
 const currentActiveReference=useRef(false),currentPendingReference=useRef(false);
 const currentSessionReference=useRef({owner:gameSessionClient.tokens?.user_id,playerId:gameSessionClient.state?.me.id,generation:gameSessionClient.state?.generation,epoch:gameSessionClient.state?.epoch,mode:gameSessionClient.state?.me.mode});
 function costumeInventorySessionMatches(){return currentActiveReference.current&&gameSessionClient.tokens?.user_id===currentSessionReference.current.owner&&gameSessionClient.state?.me.id===currentSessionReference.current.playerId&&gameSessionClient.state?.generation===currentSessionReference.current.generation&&gameSessionClient.state?.epoch===currentSessionReference.current.epoch&&gameSessionClient.state?.me.mode===currentSessionReference.current.mode;}
 async function loadCostumeInventory(){
  if(actionsAreDisabled||currentPendingReference.current||currentEquipRequest.current||!costumeInventorySessionMatches())return;
  currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentInventoryNotice('');setCurrentInventoryPage(null);
  try{
   const currentResponseRecord=parseCostumeInventory(await gameSessionClient.request(OWNED_COSTUMES_PATH));
   if(costumeInventorySessionMatches())setCurrentInventoryPage(currentResponseRecord);
  }catch(currentRequestError){if(costumeInventorySessionMatches())setCurrentInventoryNotice(currentRequestError as Error);}
  finally{currentPendingReference.current=false;if(costumeInventorySessionMatches())setCurrentRequestPending(false);}
 }
 function costumeChangeAvailable(){
  const playerState=gameSessionClient.state;
  if(!playerState || playerState.me.battleId || playerState.battle)return false;
  return playerState.me.mode===PLAYER_GAME_MODE.lobby || playerState.me.mode===FIELD_MODE;
 }
 async function equipSelectedCostume(currentCostumeIdentifier?:string){
  if(actionsAreDisabled||currentPendingReference.current||!costumeInventorySessionMatches()||!costumeChangeAvailable()||!currentInventoryPage)return;
  const currentPlayerState=gameSessionClient.state;
  if(!currentPlayerState)return;
  // 재확인 버튼만 보관 중인 요청을 전송한다. 이전 목록의 클릭은 새 요청을 만들 수 없다.
  let currentRequestRecord=currentEquipRequest.current;
  if(currentCostumeIdentifier!==undefined){
   if(currentRequestRecord)return;
   currentRequestRecord={requestId:crypto.randomUUID(),expectedVersion:currentPlayerState.me.version,costumeId:currentCostumeIdentifier};
  }
  if(!currentRequestRecord)return;
  currentEquipRequest.current=currentRequestRecord;currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentInventoryNotice('');
  try{
   const currentResponseRecord=await gameSessionClient.request(EQUIP_COSTUME_PATH,currentRequestRecord);
   if(!costumeInventorySessionMatches())return;
   if(!costumeChangeAvailable()){
    setCurrentEquipUncertain(true);
    return;
   }
   if(!matchesCostumeEquipResult(currentResponseRecord,currentRequestRecord,currentSessionReference.current)){
    throw new Error(translateCostumeText('wardrobe.invalidResponse'));
   }
   gameSessionClient.accept(currentResponseRecord.state);
   currentEquipRequest.current=null;setCurrentEquipUncertain(false);setCurrentInventoryNotice({key:'wardrobe.equipped'});
  }catch(currentRequestError){if(costumeInventorySessionMatches()){
   const currentOutcomeUncertain=isCommandOutcomeUncertain(currentRequestError);
   setCurrentEquipUncertain(currentOutcomeUncertain);
   if(!currentOutcomeUncertain)currentEquipRequest.current=null;
   setCurrentInventoryNotice(currentRequestError as Error);
  }}finally{currentPendingReference.current=false;if(costumeInventorySessionMatches())setCurrentRequestPending(false);}
 }
 useEffect(()=>{currentActiveReference.current=true;return()=>{currentActiveReference.current=false;};},[]);
 return <section class={`card ${showPanelHeading?'':'panel-content-only'}`} aria-label={translateCostumeText('wardrobe.title')}>
  {showPanelHeading&&<h2>{translateCostumeText('wardrobe.title')}</h2>}<p>{translateCostumeText('wardrobe.help')}</p>
  <button class="secondary" disabled={actionsAreDisabled||currentRequestPending||currentEquipUncertain} onClick={()=>void loadCostumeInventory()}>{translateCostumeText('wardrobe.refresh')}</button>
  {currentInventoryPage&&<button class="secondary" disabled={actionsAreDisabled||currentRequestPending||currentEquipUncertain||!costumeChangeAvailable()} onClick={()=>void equipSelectedCostume(currentInventoryPage.defaultCostumeId)}>{translateCostumeText('wardrobe.default')}</button>}
  {currentEquipUncertain&&<><p>{translateCostumeText('wardrobe.uncertain')}</p><button disabled={actionsAreDisabled||currentRequestPending||!costumeChangeAvailable()} onClick={()=>void equipSelectedCostume()}>{translateCostumeText('wardrobe.retry')}</button></>}
  {!costumeChangeAvailable()&&<p>{translateCostumeText('wardrobe.unavailable')}</p>}
  {currentRequestPending&&<p role="status">{translateCostumeText('wardrobe.loading')}</p>}
  {currentInventoryNotice&&<p role="alert">{noticeText(currentInventoryNotice,currentCostumeLocale,translateCostumeText)}</p>}
  {currentInventoryPage?.entries.length===0&&<p>{translateCostumeText('wardrobe.empty')}</p>}
  {currentInventoryPage?.entries.map(currentOwnedEntry=><article key={currentOwnedEntry.costumeId}>
   <h3>{currentOwnedEntry.nameTranslations[currentCostumeLocale]}</h3>
   <p>{currentOwnedEntry.descriptionTranslations[currentCostumeLocale]}</p>
   <button disabled={actionsAreDisabled||currentRequestPending||currentEquipUncertain||!costumeChangeAvailable()} onClick={()=>void equipSelectedCostume(currentOwnedEntry.costumeId)}>{translateCostumeText('wardrobe.equip')}</button>
   <p>{translateCostumeText(currentOwnedEntry.source===COSTUME_ACQUISITION_SOURCE.shop?'wardrobe.purchased':'wardrobe.received',{time:new Date(currentOwnedEntry.acquiredAt*1000).toLocaleString(currentCostumeLocale)})}</p>
  </article>)}
 </section>;
}
