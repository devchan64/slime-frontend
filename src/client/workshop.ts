import {INVENTORY_MATERIAL_SOURCE, WORKSHOP_CONTRACT_KIND} from './workshop-kinds.mjs';
import {hasLocalCitizenship} from './citizenship-summary-validation.mjs';
import {workshopFacilityPath} from './workshop-paths.mjs';
import type {Locale} from '../i18n';
import type {Client} from './api';
import type {State} from './types';
import {GAME_STATE_PATH} from './travelContract';
import {matchesWorkshopMaterials,matchesWorkshopBatches} from './workshop-validation.mjs';
import {ApiError, isCommandOutcomeUncertain} from './response';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;

// 계약의 초 단위 원값은 그대로 두고 견적에서만 0인 단위를 생략한다.
export function formatWorkshopDuration(totalSeconds: number, locale: Locale) {
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const format = (value: number, unit: string) => new Intl.NumberFormat(locale, {style: 'unit', unit}).format(value);
  const parts = [];
  if (hours) parts.push(format(hours, 'hour'));
  if (minutes) parts.push(format(minutes, 'minute'));
  if (seconds || !parts.length) parts.push(format(seconds, 'second'));
  return parts.join(' ');
}

/** 자격 정보가 없으면 서버 판정에 맡긴다. 미확정 요청은 기존 접수 결과부터 조회한다. */
export function workshopCitizenshipNotice(state: State | null | undefined, uncertain: boolean) {
  if (uncertain) return undefined;
  if (!state?.me?.citizenshipSummary || !state.map?.id || !Number.isFinite(state.serverTime))
    return {blocked: state?.me?.openWorldOnly === true, message: 'citizenship.unavailable'} as const;
  if (!hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime))
    return {blocked: true, showGuild: true, message: 'npc.citizenshiprequired'} as const;
  return undefined;
}

export type WorkshopBatchInput={batchId:string;quantity:number};
export type WorkshopBatchSlot={materialId:string;requiredQuantity:number;nameTranslations:{ko:string;en:string};choices:{batchId:string;ownedQuantity:number;itemLevel:number}[]};
export type WorkshopMaterialInput={materialId:string;quantity:number};
export type WorkshopMaterialSelection={source?:'inventory_material';requiredQuantity:number;defaultMaterialId:string;choices:{materialId:string;grade:'low'|'medium'|'high'|null;ownedQuantity:number;nameTranslations:{ko:string;en:string}}[]};
export type WorkshopContractKind='craft'|'repair'|'consumable'|'material';
// 첫 조회와 탭 전환 중에는 이전 목록의 빈 상태를 새 탭의 결과로 표시하지 않는다.
export function workshopEmptyNotice(kind: WorkshopContractKind, optionsCount: number, loaded: boolean) {
  if (!loaded || optionsCount > 0) return;
  return kind === WORKSHOP_CONTRACT_KIND.repair ? 'workshop.noRepairItems' : 'workshop.noItems';
}

export type WorkshopReadKind=WorkshopContractKind;
export type WorkshopPriceQuote={requestedBatches?:WorkshopBatchInput[];productionResult?:{itemLevel:number;performanceVersion:number};baseCostP?:number;missingMaterialValueP?:number;missingMaterialCostP?:number;quantity?:number;unitDurationSeconds?:number;unitCostP?:number;costP:number;durationSeconds:number;definitionSnapshot?:{name:string;englishName:string};instanceVersion?:number;
  before?:{currentDurability:number;maxDurability:number};after?:{currentDurability:number;maxDurability:number}};
// 수리 견적은 수량이 있어도 총 소요 시간만 제공할 수 있다.
export function hasWorkshopUnitTime(quote: WorkshopPriceQuote): quote is WorkshopPriceQuote & {
  quantity: number;
  unitDurationSeconds: number;
} {
  return typeof quote.quantity === 'number' && typeof quote.unitDurationSeconds === 'number';
}

// 견적에 잔액이 없는 구형 응답은 금액을 추정하지 않고 계약 시 서버 판정을 유지한다.
export function workshopQuoteBalance(owned: number | undefined, cost: number):
  {insufficient: boolean; message: string; values: Record<string, number>} | undefined {
  if (owned === undefined) return;
  const difference = owned - cost;
  if (difference < 0) {
    return {insufficient: true, message: 'workshop.balance', values: {owned, missing: -difference}} as const;
  }
  return {insufficient: false, message: 'workshop.balanceAfter', values: {owned, remaining: difference}} as const;
}

export type WorkshopQuoteResponse={playerVersion:number;ownedCoins?:number;quoteToken:string;quote:WorkshopPriceQuote;materials:{quantity:number;ownedQuantity?:number;materialId?:string;consumedQuantity?:number;missingQuantity?:number;nameTranslations:{ko:string;en:string}}[]};
export type WorkshopContractPage<CurrentWorkshopKind extends WorkshopReadKind=WorkshopContractKind>={playerVersion:number;serverTime:number;nextCursor:string|null;entries:{contractId:string;kind:CurrentWorkshopKind;
  quote:WorkshopPriceQuote;startedAt:number;readyAt:number;claimedAt:number|null;status:'CLAIMED'|'READY'|'IN_PROGRESS'}[]};
export {parseWorkshopQuote,parseWorkshopContracts,parseWorkshopCatalog} from './workshop-validation.mjs';
const WORKSHOP_UUID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function requireWorkshopCondition(currentConditionResult:unknown):asserts currentConditionResult{
  if(!currentConditionResult)throw new Error('공방 응답 형식이 올바르지 않습니다.');
}
function isWorkshopWholeNumber(currentNumberValue:unknown){return Number.isSafeInteger(currentNumberValue)&&Number(currentNumberValue)>=0;}
const WORKSHOP_RESULTS_PREFIX = '/v1/game/workshop-results/';
const WORKSHOP_RESULT_MISSING = 'WORKSHOP_RESULT_NOT_FOUND';
const WORKSHOP_CONTRACT_SUFFIX = '/contracts';
const WORKSHOP_CLAIM_SUFFIX = '/claim';

export {workshopFacilityPath};

export function workshopContractPath(currentFacilityIdentifier: string, currentContractIdentifier?: string) {
  const currentContractsPath = workshopFacilityPath(currentFacilityIdentifier) + WORKSHOP_CONTRACT_SUFFIX;
  return currentContractIdentifier
    ? currentContractsPath + '/' + encodeURIComponent(currentContractIdentifier) + WORKSHOP_CLAIM_SUFFIX
    : currentContractsPath;
}

type WorkshopCreationInput = {
  currentRequestClient: Pick<Client, 'request'>;
  currentOriginalRequest: Record<string, unknown>;
  currentFacilityIdentifier: string;
  workshopCreationUncertain: boolean;
  workshopSessionMatches: () => boolean;
  onReceiptConfirmed: () => void;
  onCreationFailure: (outcomeIsUncertain: boolean) => void;
};

// 조회 장애는 재전송 허가가 아니다. 영수증이 있으면 화면의 재시도 요청을 지운 뒤 상태만 동기화한다.
export async function submitWorkshopCreation(currentCreationInput: WorkshopCreationInput): Promise<State | null> {
  const {currentRequestClient, currentOriginalRequest, currentFacilityIdentifier, workshopCreationUncertain,
    workshopSessionMatches, onReceiptConfirmed, onCreationFailure} = currentCreationInput;
  if (!workshopSessionMatches()) return null;
  if (workshopCreationUncertain) {
    const hasCreationReceipt = await recoverWorkshopCreationResult(
      currentRequestClient, currentOriginalRequest, currentFacilityIdentifier,
    );
    if (!workshopSessionMatches()) return null;
    if (hasCreationReceipt) {
      onReceiptConfirmed();
      return currentRequestClient.request(GAME_STATE_PATH);
    }
  }
  try {
    const currentCreationResponse = await currentRequestClient.request(
      workshopContractPath(currentFacilityIdentifier), currentOriginalRequest,
    );
    return currentCreationResponse.state;
  } catch (currentCommandError) {
    if (workshopSessionMatches())
      onCreationFailure(isCommandOutcomeUncertain(currentCommandError));
    throw currentCommandError;
  }
}

export async function recoverWorkshopCreationResult(currentRequestClient:Pick<Client, 'request'>,
  currentOriginalRequest:Record<string,unknown>,currentFacilityIdentifier:string):Promise<boolean>{
  let currentReceiptResponse;
  try{currentReceiptResponse=await currentRequestClient.request(`${WORKSHOP_RESULTS_PREFIX}${encodeURIComponent(String(currentOriginalRequest.requestId))}?kind=${currentOriginalRequest.kind}`);}
  catch(currentRecoveryError){
    // 이 시점에 기록이 없다는 응답만 원본 ID의 명시적 재시도를 허용한다. 통신 장애는 미확정으로 유지한다.
    if(currentRecoveryError instanceof ApiError&&currentRecoveryError.status===404&&currentRecoveryError.code===WORKSHOP_RESULT_MISSING)return false;
    throw currentRecoveryError;
  }
  requireWorkshopCondition(currentReceiptResponse&&currentReceiptResponse.requestId===currentOriginalRequest.requestId
    &&currentReceiptResponse.kind===currentOriginalRequest.kind&&currentReceiptResponse.facilityId===currentFacilityIdentifier
    &&currentReceiptResponse.targetId===currentOriginalRequest.targetId
    &&(!['consumable','material'].includes(String(currentOriginalRequest.kind))||currentReceiptResponse.quantity===(currentOriginalRequest.quantity??1))
    &&(currentOriginalRequest.batchInputs===undefined||matchesWorkshopBatches(currentOriginalRequest.batchInputs,currentReceiptResponse.batches))
    &&(currentOriginalRequest.materialInputs===undefined||matchesWorkshopMaterials(currentOriginalRequest.materialInputs,currentReceiptResponse.materials))
    &&currentReceiptResponse.expectedInstanceVersion===(currentOriginalRequest.expectedInstanceVersion??null)
    &&typeof currentReceiptResponse.contractId==='string'&&WORKSHOP_UUID_PATTERN.test(currentReceiptResponse.contractId)
    &&isWorkshopWholeNumber(currentReceiptResponse.costP));
  return true;
}

/** 수리 전후 견적을 비교한다. 감소량은 장비별로 달라질 수 있다. */
export function workshopDurabilityChange({before, after}: WorkshopPriceQuote) {
  if (!before || !after) return null;
  return {
    values: {
      before: before.currentDurability, beforeMax: before.maxDurability,
      after: after.currentDurability, afterMax: after.maxDurability,
    },
    loss: Math.max(0, before.maxDurability - after.maxDurability),
  };
}

export const MAX_WORKSHOP_QUANTITY = 1000;
export function validWorkshopQuantity(quantity: number) {
  return Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= MAX_WORKSHOP_QUANTITY;
}

/** 다른 등급의 입력을 유지한 채 한 재료만 바꿔 필요량을 채울 수 있는 선택지를 구한다. */
export function workshopQuantityAdjustments(slot: WorkshopMaterialSelection, amounts: Record<string,number>, multiplier: number) {
  if (!validWorkshopQuantity(multiplier)) return [];
  const inventoryOnly = slot.source === INVENTORY_MATERIAL_SOURCE;
  let difference = slot.requiredQuantity * multiplier;
  for (const choice of slot.choices) {
    const amount = amounts[choice.materialId] ?? 0;
    if (!Number.isSafeInteger(amount) || amount < 0 || (inventoryOnly && amount > choice.ownedQuantity)) return [];
    difference -= amount;
  }
  if (!difference) return [];
  return slot.choices.flatMap(choice => {
    const quantity = (amounts[choice.materialId] ?? 0) + difference;
    if (quantity < 0 || (inventoryOnly && quantity > choice.ownedQuantity)) return [];
    return [{choice, quantity}];
  });
}

// 유효한 조합에서 등급별 부족분만 더한다. 실제 추가 금액은 서버 견적에서 확인한다.
export function workshopMissingMaterials(slots: WorkshopMaterialSelection[], amounts: Record<string, number>) {
  let missing = 0;
  for (const slot of slots) {
    if (slot.source === INVENTORY_MATERIAL_SOURCE) continue;
    for (const choice of slot.choices) {
      const selected = amounts[choice.materialId] ?? 0;
      missing += Math.max(0, selected - choice.ownedQuantity);
    }
  }
  return missing;
}

// 등급 선택이나 보유분 배분이 필요 없는 재료만 제작 수량에 맞춘다.
export function resizeWorkshopMaterials(slots: WorkshopMaterialSelection[], amounts: Record<string, number>, quantity: number) {
  if (!validWorkshopQuantity(quantity)) return amounts;
  const resized = {...amounts};
  for (const slot of slots) {
    if (slot.source === INVENTORY_MATERIAL_SOURCE || slot.choices.length !== 1) continue;
    resized[slot.choices[0].materialId] = slot.requiredQuantity * quantity;
  }
  return resized;
}
