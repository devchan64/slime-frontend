import {equipmentHistoryPath, equipmentInventoryPath, EQUIPMENT_LOADOUT_PATH} from '../src/client/equipment-paths.mjs';
import {formatEquipmentItemName, validateEquipmentLoadoutReceipt} from '../src/client/equipment-validation.mjs';
import {parseEquipmentHistory} from '../src/client/equipment-history-validation.mjs';
import {parseEquipmentInventory,LOADOUT_SLOT_NAMES,fitsEquipmentSlot,ACCESSORY_SLOTS} from '../src/client/equipment-validation.mjs';
import {PLAYER_FIELD_MODE} from './text-player-modes.mjs';
const EQUIPMENT_COMMAND_ACTION = Object.freeze({
  history: 'history',
  list: 'list',
  equip: 'equip',
  unequip: 'unequip',
});

const EQUIPMENT_HISTORY_LABELS={ACQUIRED:'획득',EQUIPPED:'장착',UNEQUIPPED:'해제',REPAIR_RESERVED:'수리 예약',REPAIRED:'수리 완료',WORN:'전투 마모',REVOKED:'개발자 회수'};
const EQUIPMENT_IDENTIFIER_PATTERN=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function captureEquipmentContext(currentTextClient){
 const currentGameState=currentTextClient.state;
 return JSON.stringify([currentTextClient.tokens?.user_id,currentGameState?.me.id,currentGameState?.generation,currentGameState?.epoch,currentGameState?.me.version]);
}
export async function executeEquipmentCommand(currentTextClient,currentCommandArguments){
 const [currentActionName,currentTargetIdentifier,currentBeforeVersionText]=currentCommandArguments;
 if(currentActionName===EQUIPMENT_COMMAND_ACTION.history){
  if(currentCommandArguments.length<2||currentCommandArguments.length>3||!EQUIPMENT_IDENTIFIER_PATTERN.test(currentTargetIdentifier)
   ||(currentBeforeVersionText!==undefined&&(!/^[1-9][0-9]*$/.test(currentBeforeVersionText)||!Number.isSafeInteger(Number(currentBeforeVersionText)))))throw new Error('equipment history 개체ID [이전버전]');
  const currentHistoryContext=captureEquipmentContext(currentTextClient);
  const currentHistoryOwner=currentTextClient.state?.me.id;
  const currentHistoryPage=parseEquipmentHistory(await currentTextClient.request(equipmentHistoryPath(currentTargetIdentifier,currentBeforeVersionText)),currentTargetIdentifier);
  if(captureEquipmentContext(currentTextClient)!==currentHistoryContext)throw new Error('장비 이력 조회 중 플레이어·세션·상태가 바뀌었습니다. 다시 조회하세요.');
  const currentHistoryLines=currentHistoryPage.items.map(currentHistoryRecord=>{
   if(currentHistoryRecord.after.ownerPlayerId!==currentHistoryOwner||(currentHistoryRecord.before!==null&&currentHistoryRecord.before.ownerPlayerId!==currentHistoryOwner)
    ||(currentBeforeVersionText&&currentHistoryRecord.after.stateVersion>=Number(currentBeforeVersionText)))throw new Error('장비 이력의 소유자 또는 페이지 범위가 일치하지 않습니다.');
   const currentHistoryDate=new Date(currentHistoryRecord.createdAt*1000);
   if(!Number.isFinite(currentHistoryDate.getTime())||currentHistoryRecord.createdAt<0)throw new Error('장비 이력 시각이 올바르지 않습니다.');
   return EQUIPMENT_HISTORY_LABELS[currentHistoryRecord.kind]+' · '+currentHistoryDate.toISOString()+' · v'+currentHistoryRecord.after.stateVersion+' · 내구도 '+(currentHistoryRecord.before?currentHistoryRecord.before.currentDurability+'/'+currentHistoryRecord.before.maxDurability+' → ':'')+currentHistoryRecord.after.currentDurability+'/'+currentHistoryRecord.after.maxDurability;
  });
  if(currentHistoryPage.nextBefore!==null){
   if(currentHistoryPage.nextBefore!==currentHistoryPage.items.at(-1)?.after.stateVersion)throw new Error('장비 이력의 다음 페이지 기준이 올바르지 않습니다.');
   currentHistoryLines.push('다음 이전버전: '+currentHistoryPage.nextBefore);
  }
  return currentHistoryLines.join('\n')||'보존된 장비 이력이 없습니다. 과거 기록을 추정해 복원하지 않습니다.';
 }
 if(!([EQUIPMENT_COMMAND_ACTION.list,EQUIPMENT_COMMAND_ACTION.equip,EQUIPMENT_COMMAND_ACTION.unequip].includes(currentActionName)&&currentCommandArguments.length<=(currentActionName===EQUIPMENT_COMMAND_ACTION.equip?3:2)
  &&(currentActionName===EQUIPMENT_COMMAND_ACTION.list?currentTargetIdentifier===undefined||EQUIPMENT_IDENTIFIER_PATTERN.test(currentTargetIdentifier):currentTargetIdentifier!==undefined)))throw new Error('equipment list [다음커서] / equip 개체ID [액세서리슬롯] / unequip 슬롯');
 const currentEquipmentContext=captureEquipmentContext(currentTextClient);
 if(currentActionName===EQUIPMENT_COMMAND_ACTION.list){
  currentTextClient.equipmentInventoryContext=null;
  const currentInventoryPage=parseEquipmentInventory(await currentTextClient.request(equipmentInventoryPath(currentTargetIdentifier)));
  if(captureEquipmentContext(currentTextClient)!==currentEquipmentContext||currentInventoryPage.playerVersion!==currentTextClient.state?.me.version)throw new Error('장비 조회 중 상태가 바뀌었습니다. state 후 다시 조회하세요.');
  currentTextClient.equipmentInventoryContext={context:currentEquipmentContext,page:currentInventoryPage};
  const currentEquipmentLines=currentInventoryPage.items.map(currentItemEntry=>formatEquipmentItemName(currentItemEntry,'ko').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ')+' ['+currentItemEntry.instanceId+'] '+currentItemEntry.slot+' · 내구도 '+currentItemEntry.currentDurability+'/'+currentItemEntry.maxDurability+' · '+(currentItemEntry.reserved?'예약 중':currentItemEntry.equippedSlot?'장착 중':'미장착'));
  currentEquipmentLines.push('장착 슬롯: '+LOADOUT_SLOT_NAMES.map(currentSlotName=>currentSlotName+'='+(currentInventoryPage.slots[currentSlotName]?.instanceId??'없음')).join(', '));
  if(currentInventoryPage.actionPoints){
   const currentApSummary=currentInventoryPage.actionPoints;
   currentEquipmentLines.push(`기본 최대 AP ${currentApSummary.baseMaxAp} · 장착 ${currentApSummary.totalWeightG} g · 중량 감소 ${currentApSummary.penaltyAp} AP · 최종 최대 AP ${currentApSummary.effectiveMaxAp}`);
   if(currentApSummary.effectiveMaxAp===0)currentEquipmentLines.push('최대 AP가 0입니다. AP가 필요한 행동을 하려면 전투 전에 장비를 가볍게 바꾸세요.');
   for(const [currentInstanceIdentifier,currentPreviewSummary] of Object.entries(currentInventoryPage.equipActionPoints))currentEquipmentLines.push(`장착 미리보기 ${currentInstanceIdentifier}: 최대 AP ${currentPreviewSummary.effectiveMaxAp}`);
   for (const [id, previews] of Object.entries(currentInventoryPage.accessoryActionPoints ?? {})) {
    currentEquipmentLines.push(id+' · 장착 후 최대 AP '+ACCESSORY_SLOTS.map(slot=>slot+'='+previews[slot].effectiveMaxAp).join(', '));
   }
   for(const [currentSlotIdentifier,currentPreviewSummary] of Object.entries(currentInventoryPage.unequipActionPoints))if(LOADOUT_SLOT_NAMES.includes(currentSlotIdentifier))currentEquipmentLines.push(`해제 미리보기 ${currentSlotIdentifier}: 최대 AP ${currentPreviewSummary.effectiveMaxAp}`);
  }
  if(currentInventoryPage.nextCursor)currentEquipmentLines.push('다음커서: '+currentInventoryPage.nextCursor);
  return currentEquipmentLines.join('\n');
 }
 const currentStoredInventory=currentTextClient.equipmentInventoryContext;
 if(!currentStoredInventory||currentStoredInventory.context!==currentEquipmentContext)throw new Error('현재 상태에서 equipment list로 장비를 먼저 조회하세요.');
 if(currentTextClient.state.me.mode!==PLAYER_FIELD_MODE||currentTextClient.state.battle||currentTextClient.state.reservation)throw new Error('전투·조우를 종료한 뒤 장비를 변경하세요.');
 let currentRequestedSlot,currentSelectedInstance;
 if(currentActionName===EQUIPMENT_COMMAND_ACTION.equip){
  if(!EQUIPMENT_IDENTIFIER_PATTERN.test(currentTargetIdentifier))throw new Error('조회한 장비 개체 ID를 입력하세요.');
  currentSelectedInstance=currentStoredInventory.page.items.find(currentItemEntry=>currentItemEntry.instanceId===currentTargetIdentifier);
  if(!currentSelectedInstance||currentSelectedInstance.reserved)throw new Error('조회한 장비 중 예약되지 않은 장비를 선택하세요.');
  currentRequestedSlot=currentCommandArguments[2] ?? currentSelectedInstance.slot;
  if (!fitsEquipmentSlot(currentSelectedInstance.slot,currentRequestedSlot))
   throw new Error('장착할 슬롯을 확인하세요. 액세서리 슬롯: '+ACCESSORY_SLOTS.join(', '));
 }else{
  currentRequestedSlot=currentTargetIdentifier;
 }
 if(!LOADOUT_SLOT_NAMES.includes(currentRequestedSlot))throw new Error('목록에 표시된 장비 슬롯을 입력하세요.');
 currentTextClient.equipmentInventoryContext=null;
 const originalPlayerState = currentTextClient.state;
 return currentTextClient.command(EQUIPMENT_LOADOUT_PATH, {
   slot: currentRequestedSlot,
   instanceId: currentSelectedInstance?.instanceId ?? null,
   expectedInstanceVersion: currentSelectedInstance?.stateVersion ?? null,
 }, () => '장비 변경 완료. equipment list로 최신 장비를 조회하세요.', {
   fetchStateAfterReceipt: true,
   readReceiptPlayerVersion: (currentCommandResult, currentRequestBody) =>
     validateEquipmentLoadoutReceipt(currentCommandResult, currentRequestBody, originalPlayerState),
 });
}
