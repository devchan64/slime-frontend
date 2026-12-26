const GUILD_FACILITY_PREFIX = '/v1/game/guilds/';
const GUILD_SALE_RESULT_PREFIX = '/v1/game/guild-sales/';
const GUILD_REQUEST_SUFFIX = {
  materials: '/materials',
  materialQuote: '/material-quote?',
  materialSales: '/material-sales',
  citizenshipQuote: '/citizenship-quote',
  citizenshipPurchases: '/citizenship-purchases',
  registration: '/registration',
};

export function guildFacilityPaths(currentFacilityIdentifier) {
  const guildFacilityBase = GUILD_FACILITY_PREFIX + encodeURIComponent(currentFacilityIdentifier);
  return {
    materials: guildFacilityBase + GUILD_REQUEST_SUFFIX.materials,
    materialQuote: (selectedMaterialIdentifier, selectedSaleQuantity) => {
      const selectedQuoteQuery = new URLSearchParams({materialId:selectedMaterialIdentifier, quantity:String(selectedSaleQuantity)});
      return guildFacilityBase + GUILD_REQUEST_SUFFIX.materialQuote + selectedQuoteQuery;
    },
    materialSales: guildFacilityBase + GUILD_REQUEST_SUFFIX.materialSales,
    citizenshipQuote: guildFacilityBase + GUILD_REQUEST_SUFFIX.citizenshipQuote,
    citizenshipPurchases: guildFacilityBase + GUILD_REQUEST_SUFFIX.citizenshipPurchases,
    registration: guildFacilityBase + GUILD_REQUEST_SUFFIX.registration,
  };
}

export function guildSaleResultPath(originalRequestIdentifier) {
  return GUILD_SALE_RESULT_PREFIX + encodeURIComponent(originalRequestIdentifier);
}

// 경비센터의 견적은 v1, 발급은 v2를 사용한다.
const GUARD_QUOTE_PREFIX = '/v1/game/guard-centers/';
const GUARD_PURCHASE_PREFIX = '/v2/game/guard-centers/';
const PERMIT_REQUEST_SUFFIX = {
  quote: '/traveler-permit-quote',
  barter: '/traveler-permit-barter-quote',
  purchases: '/traveler-permit-purchases',
};

export function travelerPermitPaths(currentGuardIdentifier) {
  const encodedGuardIdentifier = encodeURIComponent(currentGuardIdentifier);
  return {
    quote: GUARD_QUOTE_PREFIX + encodedGuardIdentifier + PERMIT_REQUEST_SUFFIX.quote,
    barter: GUARD_QUOTE_PREFIX + encodedGuardIdentifier + PERMIT_REQUEST_SUFFIX.barter,
    purchases: GUARD_PURCHASE_PREFIX + encodedGuardIdentifier + PERMIT_REQUEST_SUFFIX.purchases,
  };
}
