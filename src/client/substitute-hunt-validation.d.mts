export const HUNT_COST_PENDING:'HUNT_COST_PENDING';
export const SUBSTITUTE_HUNT_PATH:string;
export const SUBSTITUTE_HUNT_CATALOG_PATH:string;
import type {SubstituteHuntCatalog,SubstituteHuntReceipt} from './substituteHunt';
export function parseSubstituteHuntCatalog(currentResponseValue:unknown):SubstituteHuntCatalog;
export function parseSubstituteHuntReceipt(currentResponseValue:unknown,currentRequestIdentifier:string,currentEncounterIdentifier:string):SubstituteHuntReceipt;
