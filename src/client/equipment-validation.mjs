const EQUIP_ACTION_POINTS = 'equipActionPoints';
const EQUIPMENT_PREVIEW_FIELDS = [EQUIP_ACTION_POINTS, 'unequipActionPoints'];

// 수리 후 최대 내구도가 현재 내구도보다 높아야 한다. 최종 판정은 공방 견적이 담당한다.
const REPAIR_MAXIMUM_LOSS = 1;
export function isRepairCandidate(currentEquipmentItem) {
  return !currentEquipmentItem.equippedSlot && !currentEquipmentItem.reserved
    && currentEquipmentItem.maxDurability > 1 && currentEquipmentItem.currentDurability < currentEquipmentItem.maxDurability - REPAIR_MAXIMUM_LOSS;
}

export const ACCESSORY_SLOTS = ['accessory_1', 'accessory_2', 'accessory_3', 'accessory_4'];
export const LOADOUT_SLOT_NAMES = ['main_hand', 'body', ...ACCESSORY_SLOTS];
const ACCESSORY_TYPES = ['back', 'feet', 'tool', 'accessory'];
// 과거 장착 기록과 품목 분류는 새 장착 위치와 별도로 읽는다.
export const EQUIPMENT_SLOT_NAMES = [...LOADOUT_SLOT_NAMES, ...ACCESSORY_TYPES, 'off_hand'];

export function fitsEquipmentSlot(itemType, slot) {
  if (ACCESSORY_TYPES.includes(itemType)) return ACCESSORY_SLOTS.includes(slot);
  return !ACCESSORY_SLOTS.includes(slot) && LOADOUT_SLOT_NAMES.includes(slot) && itemType === slot;
}

export function preferredEquipmentSlot(item, slots) {
  const choices = LOADOUT_SLOT_NAMES.filter(slot => fitsEquipmentSlot(item.slot, slot));
  return choices.find(slot => slot === item.equippedSlot) ?? choices.find(slot => !slots[slot]) ?? choices[0];
}

const EQUIPMENT_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isEquipmentIdentifier(currentIdentifierValue) {
  return typeof currentIdentifierValue === 'string' && EQUIPMENT_UUID_PATTERN.test(currentIdentifierValue);
}
function isNonnegativeInteger(currentNumberValue) {
  return Number.isSafeInteger(currentNumberValue) && (currentNumberValue) >= 0;
}
function validateEquipmentInstance(currentInstanceValue) {
  const relatedWeaponSkill = currentInstanceValue?.weaponSkill;
  if (relatedWeaponSkill != null && (typeof relatedWeaponSkill.id !== 'string' || !relatedWeaponSkill.id.trim()
      || !['ko','en'].every(locale => typeof relatedWeaponSkill.nameTranslations?.[locale] === 'string' && relatedWeaponSkill.nameTranslations[locale].trim())))
    throw new Error('장비 무기술 정보가 올바르지 않습니다.');
  if(currentInstanceValue && (currentInstanceValue.itemLevel!==undefined||currentInstanceValue.performanceVersion!==undefined) && (![1,2].includes(currentInstanceValue.itemLevel)||!Number.isSafeInteger(currentInstanceValue.performanceVersion)||currentInstanceValue.performanceVersion<1))throw new Error('장비 생산 레벨 응답이 올바르지 않습니다.');
  if (!currentInstanceValue || !isEquipmentIdentifier(currentInstanceValue.instanceId)
      || typeof currentInstanceValue.definitionId !== 'string' || !/^[a-z][a-z0-9-]*$/.test(currentInstanceValue.definitionId)
      || !isNonnegativeInteger(currentInstanceValue.definitionVersion) || currentInstanceValue.definitionVersion < 1
      || !isNonnegativeInteger(currentInstanceValue.stateVersion) || currentInstanceValue.stateVersion < 1
      || !EQUIPMENT_SLOT_NAMES.includes(currentInstanceValue.slot) || ACCESSORY_SLOTS.includes(currentInstanceValue.slot)
      || !(currentInstanceValue.equippedSlot === null || currentInstanceValue.equippedSlot === currentInstanceValue.slot
          || fitsEquipmentSlot(currentInstanceValue.slot, currentInstanceValue.equippedSlot))
      || typeof currentInstanceValue.reserved !== 'boolean' || currentInstanceValue.reserved && currentInstanceValue.equippedSlot !== null
      || !isNonnegativeInteger(currentInstanceValue.currentDurability) || !isNonnegativeInteger(currentInstanceValue.maxDurability)
      || currentInstanceValue.currentDurability > currentInstanceValue.maxDurability || !isNonnegativeInteger(currentInstanceValue.weightG)
      || typeof currentInstanceValue.description !== 'string' || !currentInstanceValue.description.trim()
      || typeof currentInstanceValue.nameTranslations?.ko !== 'string' || !currentInstanceValue.nameTranslations.ko.trim()
      || typeof currentInstanceValue.nameTranslations?.en !== 'string' || !currentInstanceValue.nameTranslations.en.trim()
      || !isNonnegativeInteger(currentInstanceValue.statBonus?.attackFlat) || !isNonnegativeInteger(currentInstanceValue.statBonus?.defenseFlat)) {
    throw new Error('장비 개체 응답이 올바르지 않습니다.');
  }
}
export function parseEquipmentInventory(rawEquipmentResponse) {
  const currentInventoryPage = rawEquipmentResponse;
  if (!currentInventoryPage || !Number.isFinite(currentInventoryPage.serverTime)
      || !isNonnegativeInteger(currentInventoryPage.playerVersion) || !isNonnegativeInteger(currentInventoryPage.knownEquipmentWeightG)
      || !Array.isArray(currentInventoryPage.items) || !currentInventoryPage.slots || typeof currentInventoryPage.slots !== 'object'
      || Array.isArray(currentInventoryPage.slots) || !(currentInventoryPage.nextCursor === null || isEquipmentIdentifier(currentInventoryPage.nextCursor))) {
    throw new Error('장비 목록 응답이 올바르지 않습니다.');
  }
  const inventoryInstanceIdentifiers = new Set();
  for (const currentInstanceEntry of currentInventoryPage.items) {
    validateEquipmentInstance(currentInstanceEntry);
    if (inventoryInstanceIdentifiers.has(currentInstanceEntry.instanceId)) throw new Error('장비 개체 ID가 중복되었습니다.');
    inventoryInstanceIdentifiers.add(currentInstanceEntry.instanceId);
  }
  for (const [currentSlotName, currentInstanceEntry] of Object.entries(currentInventoryPage.slots)) {
    validateEquipmentInstance(currentInstanceEntry);
    if (!EQUIPMENT_SLOT_NAMES.includes(currentSlotName) || currentInstanceEntry.equippedSlot !== currentSlotName) {
      throw new Error('장착 슬롯 응답이 올바르지 않습니다.');
    }
  }
  const currentApFields = ['actionPoints', ...EQUIPMENT_PREVIEW_FIELDS];
  if(currentApFields.some(currentFieldName=>currentFieldName in currentInventoryPage)){
    validateEquipmentActionPoints(currentInventoryPage.actionPoints);
    for (const currentPreviewName of EQUIPMENT_PREVIEW_FIELDS){
      const currentPreviewRecords=currentInventoryPage[currentPreviewName];
      if(!currentPreviewRecords||typeof currentPreviewRecords!=='object'||Array.isArray(currentPreviewRecords))throw new Error('장비 AP 미리보기가 누락되었습니다.');
      for(const [currentPreviewIdentifier,currentPreviewSummary] of Object.entries(currentPreviewRecords)){
        const matchesPreviewTarget = currentPreviewName === EQUIP_ACTION_POINTS
          ? inventoryInstanceIdentifiers.has(currentPreviewIdentifier)
          : Object.hasOwn(currentInventoryPage.slots, currentPreviewIdentifier);
        if (!matchesPreviewTarget) throw new Error('장비 AP 미리보기 대상이 목록과 다릅니다.');
        validateEquipmentActionPoints(currentPreviewSummary);
      }
    }
  }
  const previews = currentInventoryPage.accessoryActionPoints;
  if (previews !== undefined) {
    const candidates = currentInventoryPage.items.filter(item => !item.equippedSlot && ACCESSORY_TYPES.includes(item.slot));
    if (!previews || typeof previews !== 'object' || Array.isArray(previews) || Object.keys(previews).length !== candidates.length)
      throw new Error('액세서리 미리보기 대상이 목록과 다릅니다.');
    for (const item of candidates) {
      const bySlot = previews[item.instanceId];
      if (!bySlot || Object.keys(bySlot).length !== ACCESSORY_SLOTS.length) throw new Error('액세서리 슬롯별 AP가 누락되었습니다.');
      for (const slot of ACCESSORY_SLOTS) validateEquipmentActionPoints(bySlot[slot]);
    }
  }
  return currentInventoryPage;
}


function validateWorldBudget(summary, minimum) {
  const budget = summary.worldAttackBudget;
  if (budget === undefined) return;
  if (!budget || !isNonnegativeInteger(budget.baseHundredths) || !isNonnegativeInteger(budget.effectiveHundredths)
      || !isNonnegativeInteger(budget.gramsPerAp) || !budget.gramsPerAp
      || Math.floor(summary.totalWeightG / budget.gramsPerAp) !== summary.penaltyAp
      || Math.floor(budget.baseHundredths / 100) !== summary.baseMaxAp
      || budget.effectiveHundredths !== Math.max(minimum * 100, budget.baseHundredths - summary.penaltyAp * 100))
    throw new Error('월드 장비 AP 계산을 확인하세요.');
  for (const limit of [budget.basic, budget.preserve]) {
    if (!isNonnegativeInteger(limit?.cost) || limit.cost === 0) throw new Error('공격 AP 비용을 확인하세요.');
    const remaining = budget.baseHundredths - limit.cost * 100;
    const maximum = (Math.floor(remaining / 100) + 1) * budget.gramsPerAp - 1;
    if (limit.missingBaseHundredths !== Math.max(0, -remaining)
        || limit.maximumWeightG !== (remaining < 0 ? undefined : maximum)
        || limit.reduceWeightG !== (remaining < 0 ? undefined : Math.max(0, summary.totalWeightG - maximum)))
      throw new Error('공격 AP와 감량 조건을 확인하세요.');
  }
}

function validateEquipmentActionPoints(currentApSummary){
  const minimum = currentApSummary?.minimumEffectiveAp ?? 0;
  if(!isNonnegativeInteger(minimum)||!currentApSummary||currentApSummary.policyVersion!==1||!['totalWeightG','baseMaxAp','penaltyAp','effectiveMaxAp'].every(currentFieldName=>isNonnegativeInteger(currentApSummary[currentFieldName]))
    ||currentApSummary.effectiveMaxAp!==Math.max(minimum,currentApSummary.baseMaxAp-currentApSummary.penaltyAp))throw new Error('장비 AP 계산 응답이 올바르지 않습니다.');
  validateWorldBudget(currentApSummary, minimum);
}

export function formatEquipmentItemName(currentItemEntry,currentLanguageCode){return currentItemEntry.nameTranslations[currentLanguageCode]+(currentItemEntry.itemLevel===undefined?'':' · Lv.'+currentItemEntry.itemLevel);}

// 서버의 상태 포함 응답과 이전 슬롯 영수증을 구분한다. 상태 응답의 일부가 잘못돼도 다른 형식으로 통과시키지 않는다.
export function validateEquipmentLoadoutReceipt(currentCommandResult, currentRequestBody, originalPlayerState) {
  if (!currentCommandResult || typeof currentCommandResult !== 'object' || Array.isArray(currentCommandResult)) {
    throw new Error('장비 변경 응답 형식이 올바르지 않습니다.');
  }
  if ('state' in currentCommandResult || 'ok' in currentCommandResult) {
    const receivedPlayerState = currentCommandResult.state;
    if (currentCommandResult.ok !== true || currentCommandResult.requestId !== currentRequestBody.requestId
        || !Number.isSafeInteger(currentCommandResult.version) || currentCommandResult.version !== currentRequestBody.expectedVersion + 1
        || receivedPlayerState?.me?.id !== originalPlayerState.me.id
        || receivedPlayerState.generation !== originalPlayerState.generation
        || receivedPlayerState.me.version !== currentCommandResult.version
        || !Number.isSafeInteger(currentCommandResult.cursor) || receivedPlayerState.cursor !== currentCommandResult.cursor) {
      throw new Error('장비 변경 상태가 요청과 일치하지 않습니다.');
    }
    return currentCommandResult.version;
  }

  const appliedVersionIncrement = Number(currentCommandResult.changed);
  const expectedInstanceVersion = currentRequestBody.instanceId === null
    ? null : currentRequestBody.expectedInstanceVersion + appliedVersionIncrement;
  if (typeof currentCommandResult.changed !== 'boolean'
      || ('requestId' in currentCommandResult && currentCommandResult.requestId !== currentRequestBody.requestId)
      || currentCommandResult.slot !== currentRequestBody.slot
      || currentCommandResult.instanceId !== currentRequestBody.instanceId
      || currentCommandResult.instanceVersion !== expectedInstanceVersion
      || !Number.isSafeInteger(currentCommandResult.playerVersion)
      || currentCommandResult.playerVersion !== currentRequestBody.expectedVersion + appliedVersionIncrement) {
    throw new Error('장비 변경 영수증이 요청과 일치하지 않습니다.');
  }
  return currentCommandResult.playerVersion;
}
