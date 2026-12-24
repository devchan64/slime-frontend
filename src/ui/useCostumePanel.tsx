import type {Client} from '../client/api';
import type {CostumeCatalogEntry} from '../client/costumeCatalog';

export function useCostumePanel(gameSessionClient:Client, currentCostumeEntry:CostumeCatalogEntry|null,
 costumeDetailsOpened:boolean, costumeSessionMatches:()=>boolean) {
 return {close:()=>{}, content:null};
}
