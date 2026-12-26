import {resolveCostumeActorKind} from './costumeAppearance';
import type {State} from './types';
import {type CostumeCatalogEntry} from './costumeCatalog';
export type OwnedCostumeEntry=CostumeCatalogEntry&{source:'parcel'|'shop';acquiredAt:number};
export type CostumeInventoryPage={playerVersion:number;defaultCostumeId:string;entries:OwnedCostumeEntry[]};
export {parseCostumeInventory} from './costume-inventory-validation.mjs';

const COSTUME_EQUIP_COMMAND = 'costume';
export type CostumeEquipRequest = {requestId:string;expectedVersion:number;costumeId:string};
type CostumeEquipSession = {playerId?:string;generation?:number;epoch?:number;mode?:string};
type CostumeEquipResult = {requestId:string;state:State;ok?:boolean;kind?:string;playerId?:string;version?:number;epoch?:number;cursor?:number};

// 재시도에는 서버가 최초 결과를 돌려준다. 현재 화면의 버전 대신 최초 요청과 대조한다.
export function matchesCostumeEquipResult(
  result:CostumeEquipResult, request:CostumeEquipRequest, session:CostumeEquipSession,
):boolean {
  const state=result?.state;
  if(!state?.me || result.requestId!==request.requestId || state.me.id!==session.playerId
      || state.generation!==session.generation || state.epoch!==session.epoch || state.me.mode!==session.mode
      || !Number.isSafeInteger(state.me.version) || state.me.version!==request.expectedVersion+1
      || state.me.costumeAppearance?.costumeId!==request.costumeId)return false;

  const expectedFields={
    ok:true, kind:COSTUME_EQUIP_COMMAND, playerId:session.playerId,
    version:state.me.version, epoch:state.epoch, cursor:state.cursor,
  };
  for(const field of Object.keys(expectedFields) as (keyof typeof expectedFields)[]){
    if(Object.hasOwn(result,field) && result[field]!==expectedFields[field])return false;
  }
  try{
    resolveCostumeActorKind(state.me.costumeAppearance);
    return true;
  }catch{
    return false;
  }
}
