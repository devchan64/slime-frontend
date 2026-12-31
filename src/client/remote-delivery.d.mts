import type {Client} from './api';
import type {MainJournalPage} from './mainEventJournal';
export function deliveryCityNames(client:Client):ReadonlyMap<string,Record<'ko'|'en',string>>|undefined;
export function readWorldCatalog(client:Client):Promise<unknown>;
export function requestMissingCities(client:Client,page:MainJournalPage,refresh?:()=>void):void;
export function rememberDeliveryCities(client:Client,page:{playerVersion:number;entries:ReadonlyArray<{destination?:{cityId:string;cityNameTranslations?:unknown}}> }):void;
