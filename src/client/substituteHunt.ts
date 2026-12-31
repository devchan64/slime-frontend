import {HUNT_COST_PENDING} from './substitute-hunt-validation.mjs';
export {HUNT_COST_PENDING};
export type SubstituteHuntQuote = {policyVersion:number;encounterId:string;encounterCatalogVersion:number;speciesId:string;monsterReferenceVersion:number;csp:number;enemyCount:number;fpCost:number};
export type SubstituteHuntEntry = SubstituteHuntQuote & {skillVariantId:string|null;nameTranslations:{ko:string;en:string};eligible:boolean;available:boolean;unavailableReason:'INVALID_STATE'|'FIRST_HUNT_REQUIRED'|'INSUFFICIENT_FP'|typeof HUNT_COST_PENDING|null};
export type SubstituteHuntCatalog = {playerVersion:number;fp:number;encounters:SubstituteHuntEntry[]};
export type SubstituteHuntReceipt = {ok:true;kind:'substitute_hunt';requestId:string;substituteHunt:SubstituteHuntQuote & {dropCatalogVersion:number;dissectionPolicyVersion:number;materials:{materialId:string;quantity:number}[];fpConsumed:number;fpRemaining:number;playerVersion:number}};
export {SUBSTITUTE_HUNT_PATH,SUBSTITUTE_HUNT_CATALOG_PATH,parseSubstituteHuntCatalog,parseSubstituteHuntReceipt} from './substitute-hunt-validation.mjs';
