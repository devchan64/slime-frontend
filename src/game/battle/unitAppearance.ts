import type {Unit} from '../../client/types';

// 플레이어와 동행자의 기존 전투 기록에는 별도 외형이 없다.
export function battleMonsterAppearance(unit?:Unit){
  return unit && (unit.monsterTypeId || (unit.appearance && unit.appearance!=='human')) ? unit : undefined;
}

export function battleAttackMotion(kind:string,result:{action:string;presentationMotion?:string;healing?:number}){
  if(result.presentationMotion==='support'||result.healing!==undefined)return 'none';
  if(kind!=='human')return 'monster';
  return result.action==='ATTACK'&&result.presentationMotion!=='ranged'?'slash':'none';
}
