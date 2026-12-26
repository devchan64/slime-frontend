export function workshopFacilityPath(currentFacilityIdentifier: string): string;
export function refiningFacilityPaths(currentFacilityIdentifier: string): {
  catalog: string;
  contracts: string;
  quote(currentQueryParameters: URLSearchParams): string;
  contractPage(currentPageCursor?: string | null): string;
  claim(currentContractIdentifier: string): string;
};
