import type {State,CityBuilding} from './types';
type Receiver = {id?:string; npcId?:string; cityId?:string; facilityId?:string};
export function deliveryPlace(map:State['map']|undefined,receiver:Receiver):
 {name:string;city:string;npc:string;kind:CityBuilding['facilityKind'];column:number;row:number}|undefined;
export function deliveryLabel(map:State['map']|undefined,receiver:Receiver):string|undefined;
