const ACCOUNT_PARCEL_PATH = '/v2/accounts/me/parcels';
const PARCEL_LIST_QUERY = '?includeNames=true';
const PARCEL_CURSOR_QUERY = '&after=';
const PARCEL_CLAIM_SUFFIX = '/claim';
const BOOKSHOP_FACILITY_PREFIX = '/v1/game/bookshops/';
const BOOKSHOP_CATALOG_SUFFIX = '/skill-cards';
const BOOKSHOP_PURCHASE_SUFFIX = '/skill-card-purchases';
const CARD_CONSUMPTION_SUFFIX = '/use';

export const PARCEL_NOTICE_PATH = ACCOUNT_PARCEL_PATH + '/notice';
export const ACCOUNT_CARDS_PATH = '/v1/accounts/me/skill-cards';
export const COSTUME_CATALOG_PATH = '/v2/costumes';
export const OWNED_COSTUMES_PATH = '/v2/players/me/costumes';
export const EQUIP_COSTUME_PATH = '/v2/players/me/costume';

export function parcelListingPath(previousParcelIdentifier) {
  const selectedPageQuery = previousParcelIdentifier ? PARCEL_CURSOR_QUERY + encodeURIComponent(previousParcelIdentifier) : '';
  return ACCOUNT_PARCEL_PATH + PARCEL_LIST_QUERY + selectedPageQuery;
}

export function parcelClaimPath(selectedParcelIdentifier) {
  return ACCOUNT_PARCEL_PATH + '/' + encodeURIComponent(selectedParcelIdentifier) + PARCEL_CLAIM_SUFFIX;
}

export function bookshopCardPaths(currentFacilityIdentifier) {
  const currentBookshopPath = BOOKSHOP_FACILITY_PREFIX + encodeURIComponent(currentFacilityIdentifier);
  return {
    catalog: currentBookshopPath + BOOKSHOP_CATALOG_SUFFIX,
    purchase: currentBookshopPath + BOOKSHOP_PURCHASE_SUFFIX,
  };
}

export function consumeCardPath(selectedCardIdentifier) {
  return ACCOUNT_CARDS_PATH + '/' + encodeURIComponent(selectedCardIdentifier) + CARD_CONSUMPTION_SUFFIX;
}
