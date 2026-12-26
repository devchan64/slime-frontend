const WORKSHOP_PATH_PREFIX = '/v1/game/workshops/';
const REFINING_CATALOG_SUFFIX = '/refining-catalog';
const REFINING_QUOTE_SUFFIX = '/refining-quote?';
const REFINING_CONTRACT_SUFFIX = '/refining-contracts';
const REFINING_AFTER_QUERY = '?after=';
const REFINING_CLAIM_SUFFIX = '/claim';

export function workshopFacilityPath(currentFacilityIdentifier) {
  return WORKSHOP_PATH_PREFIX + encodeURIComponent(currentFacilityIdentifier);
}

export function refiningFacilityPaths(currentFacilityIdentifier) {
  const currentWorkshopPath = workshopFacilityPath(currentFacilityIdentifier);
  const currentContractsPath = currentWorkshopPath + REFINING_CONTRACT_SUFFIX;
  return {
    catalog: currentWorkshopPath + REFINING_CATALOG_SUFFIX,
    contracts: currentContractsPath,
    quote: currentQueryParameters => currentWorkshopPath + REFINING_QUOTE_SUFFIX + currentQueryParameters,
    contractPage: currentPageCursor => currentContractsPath + (currentPageCursor ? REFINING_AFTER_QUERY + encodeURIComponent(currentPageCursor) : ''),
    claim: currentContractIdentifier => currentContractsPath + '/' + encodeURIComponent(currentContractIdentifier) + REFINING_CLAIM_SUFFIX,
  };
}
