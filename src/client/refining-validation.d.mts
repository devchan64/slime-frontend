import type {RefiningContractPage,RefiningCatalogData,RefiningQuoteData} from './refining';
export function parseRefiningContracts(currentResponseValue:unknown):RefiningContractPage;
export function parseRefiningCatalog(currentResponseValue:unknown):RefiningCatalogData;
export function parseRefiningQuote(currentResponseValue:unknown):RefiningQuoteData;

type RefiningPlayerState = Pick<import('./types').State, 'me' | 'generation'>;
export function validateRefiningCreation(
  currentCommandResponse: unknown, originalPlayerState: RefiningPlayerState, currentFacilityIdentifier: string,
  originalQuoteData: RefiningQuoteData, originalRequestIdentifier: string,
): void;
export function validateRefiningClaim(
  currentCommandResponse: unknown, originalPlayerState: RefiningPlayerState, requestedContractIdentifier: string,
  expectedContractQuote?: import('./refining').RefiningContractEntry['quote'],
): void;
export const MATERIAL_PROCESSING_METHOD: {readonly smelting: 'smelting'; readonly refining: 'refining'};
export const PROCESSING_OUTPUT_KIND: {readonly essence: 'essence'; readonly material: 'material'};
