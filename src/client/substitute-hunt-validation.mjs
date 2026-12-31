const SUBSTITUTE_HUNT_RESULT = 'substitute_hunt';

export const SUBSTITUTE_HUNT_PATH = '/v1/game/substitute-hunts';
const LEGACY_HUNT_POLICY = 1;
const MINIMUM_HUNT_POLICY = 2;
const MINIMUM_ENCOUNTER_FP = 1;
export const SUBSTITUTE_HUNT_CATALOG_PATH = SUBSTITUTE_HUNT_PATH + '/catalog?policyVersion=' + MINIMUM_HUNT_POLICY;
function requireHuntResponse(currentResponseCondition) {
  if (!currentResponseCondition) throw new Error("\uB300\uCCB4 \uC0AC\uB0E5 \uC751\uB2F5 \uD615\uC2DD\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
}
function isHuntRecord(currentResponseValue) {
  return !!currentResponseValue && typeof currentResponseValue === "object" && !Array.isArray(currentResponseValue);
}
function isHuntInteger(currentResponseValue, currentMinimumValue = 0) {
  return typeof currentResponseValue === "number" && Number.isSafeInteger(currentResponseValue) && currentResponseValue >= currentMinimumValue;
}
function isHuntIdentifier(currentResponseValue) {
  return typeof currentResponseValue === "string" && /^[a-z][a-z0-9-]*$/.test(currentResponseValue);
}
// 구 서버의 무료 견적은 목록에서만 허용한다. 실행 영수증은 양수 비용이어야 한다.
export const HUNT_COST_PENDING = 'HUNT_COST_PENDING';
function validateHuntQuote(currentResponseValue, minimumAcceptedCost = MINIMUM_ENCOUNTER_FP) {
  requireHuntResponse(isHuntRecord(currentResponseValue));
  requireHuntResponse([LEGACY_HUNT_POLICY, MINIMUM_HUNT_POLICY].includes(currentResponseValue.policyVersion));
  for (const currentVersionField of ["encounterCatalogVersion", "monsterReferenceVersion"]) requireHuntResponse(isHuntInteger(currentResponseValue[currentVersionField], 1));
  requireHuntResponse(isHuntIdentifier(currentResponseValue.encounterId) && isHuntIdentifier(currentResponseValue.speciesId));
  requireHuntResponse(isHuntInteger(currentResponseValue.csp) && isHuntInteger(currentResponseValue.enemyCount, 1) && isHuntInteger(currentResponseValue.fpCost, minimumAcceptedCost));
  const totalEncounterCost = currentResponseValue.csp * currentResponseValue.enemyCount;
  const expectedHuntCost = currentResponseValue.policyVersion === MINIMUM_HUNT_POLICY
    ? Math.max(MINIMUM_ENCOUNTER_FP, totalEncounterCost) : totalEncounterCost;
  requireHuntResponse(currentResponseValue.fpCost === expectedHuntCost);
}
function parseSubstituteHuntCatalog(currentResponseValue) {
  requireHuntResponse(isHuntRecord(currentResponseValue) && isHuntInteger(currentResponseValue.playerVersion) && isHuntInteger(currentResponseValue.fp, -Number.MAX_SAFE_INTEGER) && currentResponseValue.fp <= 1e3 && Array.isArray(currentResponseValue.encounters));
  const currentEncounterIdentifiers = /* @__PURE__ */ new Set();
  for (const currentEntryValue of currentResponseValue.encounters) {
    requireHuntResponse(isHuntRecord(currentEntryValue));
    validateHuntQuote(currentEntryValue, 0);
    requireHuntResponse(!currentEncounterIdentifiers.has(currentEntryValue.encounterId));
    currentEncounterIdentifiers.add(currentEntryValue.encounterId);
    const currentEntryRecord = currentEntryValue;
    requireHuntResponse(currentEntryRecord.skillVariantId === null || isHuntIdentifier(currentEntryRecord.skillVariantId));
    requireHuntResponse(isHuntRecord(currentEntryRecord.nameTranslations) && ["ko", "en"].every((currentLocaleCode) => typeof currentEntryRecord.nameTranslations[currentLocaleCode] === "string" && currentEntryRecord.nameTranslations[currentLocaleCode].trim()));
    requireHuntResponse(typeof currentEntryRecord.eligible === "boolean" && typeof currentEntryRecord.available === "boolean");
    requireHuntResponse([null, "INVALID_STATE", "FIRST_HUNT_REQUIRED", "INSUFFICIENT_FP"].includes(currentEntryRecord.unavailableReason));
    requireHuntResponse(currentEntryRecord.available === (currentEntryRecord.unavailableReason === null));
    requireHuntResponse(!currentEntryRecord.available || currentEntryRecord.eligible && currentResponseValue.fp >= currentEntryValue.fpCost);
  }
  // 서버가 보낸 자격과 사유를 모두 검증한 다음 화면용 사본에만 제한을 적용한다.
  const encounters = currentResponseValue.encounters.map(entry => entry.fpCost === 0
    ? {...entry, available:false, unavailableReason:HUNT_COST_PENDING}
    : entry);
  return {...currentResponseValue, encounters};
}
function parseSubstituteHuntReceipt(currentResponseValue, currentRequestIdentifier, currentEncounterIdentifier) {
  requireHuntResponse(isHuntRecord(currentResponseValue) && currentResponseValue.ok === true && currentResponseValue.kind === SUBSTITUTE_HUNT_RESULT && currentResponseValue.requestId === currentRequestIdentifier);
  const currentResultValue = currentResponseValue.substituteHunt;
  requireHuntResponse(isHuntRecord(currentResultValue));
  validateHuntQuote(currentResultValue);
  const currentResultRecord = currentResultValue;
  requireHuntResponse(currentResultValue.encounterId === currentEncounterIdentifier && currentResultRecord.fpConsumed === currentResultValue.fpCost && isHuntInteger(currentResultRecord.fpRemaining) && Number(currentResultRecord.fpRemaining) <= 1e3);
  for (const currentResultField of ["dropCatalogVersion", "dissectionPolicyVersion", "playerVersion"]) requireHuntResponse(isHuntInteger(currentResultRecord[currentResultField], 1));
  requireHuntResponse(Array.isArray(currentResultRecord.materials));
  for (const currentMaterialEntry of currentResultRecord.materials) requireHuntResponse(isHuntRecord(currentMaterialEntry) && isHuntIdentifier(currentMaterialEntry.materialId) && isHuntInteger(currentMaterialEntry.quantity, 1));
  return currentResponseValue;
}
export {
  parseSubstituteHuntCatalog,
  parseSubstituteHuntReceipt
};
