import {BAG_ITEM_KIND} from './production-bag-validation.mjs';

export const BAG_USE_ACTION = Object.freeze({restoreHp:'RESTORE_HP', placeMarker:'PLACE_MARKER'});
export const PERSONAL_MARKER_KIND = Object.freeze({route:'ROUTE', light:'LIGHT'});
const VALID_MARKER_KINDS = new Set(Object.values(PERSONAL_MARKER_KIND));
const RESTORATION_ACTION_FIELDS = ['consumedOnSuccess', 'restorationHp', 'type'];
const MARKER_ACTION_FIELDS = ['consumedOnSuccess', 'markerKind', 'type', 'validSeconds'];

export function isPersonalMarkerKind(receivedMarkerKind) {
  return VALID_MARKER_KINDS.has(receivedMarkerKind);
}

function isPositiveQuantity(receivedQuantityValue) {
  return Number.isSafeInteger(receivedQuantityValue) && receivedQuantityValue > 0;
}

function matchesActionFields(receivedUseAction, expectedFieldNames) {
  const receivedFieldNames = Object.keys(receivedUseAction);
  return receivedFieldNames.length === expectedFieldNames.length
    && receivedFieldNames.every(currentFieldName => expectedFieldNames.includes(currentFieldName));
}

// 텍스트 명령은 알려진 필드만 허용한다. 화면은 필수 값이 맞으면 추가 필드를 보존한다.
export function hasValidBagAction(currentBagItem, {exactFields = false} = {}) {
  const receivedUseAction = currentBagItem.useAction;
  if (receivedUseAction === undefined) return true;
  if (currentBagItem.kind !== BAG_ITEM_KIND.consumable || !receivedUseAction
      || !isPositiveQuantity(receivedUseAction.consumedOnSuccess)) return false;
  switch (receivedUseAction.type) {
    case BAG_USE_ACTION.restoreHp:
      return isPositiveQuantity(receivedUseAction.restorationHp)
        && (!exactFields || matchesActionFields(receivedUseAction, RESTORATION_ACTION_FIELDS));
    case BAG_USE_ACTION.placeMarker:
      return isPersonalMarkerKind(receivedUseAction.markerKind) && isPositiveQuantity(receivedUseAction.validSeconds)
        && (!exactFields || matchesActionFields(receivedUseAction, MARKER_ACTION_FIELDS));
    default:
      return false;
  }
}
