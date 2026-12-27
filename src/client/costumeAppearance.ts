import {COSTUME_IDENTIFIER_PATTERN} from './costume-catalog-validation.mjs';
import type {Appearance} from './types';
import {ACTOR_APPEARANCE_ID} from './actorContract';


/** 전체 디자인 참조는 승인된 렌더링 묶음과 정확히 일치해야 한다. */
export type CostumeAppearanceReference={costumeId:string;costumeVersion:number;designId:string;designVersion:number};
const LEGACY_DEFAULT_COSTUME_REFERENCE:Readonly<CostumeAppearanceReference>=Object.freeze({costumeId:'default',costumeVersion:1,designId:'default',designVersion:1});
const SUPPORTED_COSTUME_DESIGNS:Readonly<Record<string,string>>=Object.freeze({'default@1':ACTOR_APPEARANCE_ID.human});
export function resolveCostumeActorKind(currentReferenceValue:unknown):string{
 const currentReferenceRecord=currentReferenceValue===undefined?LEGACY_DEFAULT_COSTUME_REFERENCE:currentReferenceValue as CostumeAppearanceReference;
 if(!currentReferenceRecord||typeof currentReferenceRecord!=='object'||Array.isArray(currentReferenceRecord)||Object.keys(currentReferenceRecord).sort().join(',')!=='costumeId,costumeVersion,designId,designVersion'
  ||[currentReferenceRecord.costumeId,currentReferenceRecord.designId].some(currentIdentifierValue=>typeof currentIdentifierValue!=='string'||!COSTUME_IDENTIFIER_PATTERN.test(currentIdentifierValue))
  ||[currentReferenceRecord.costumeVersion,currentReferenceRecord.designVersion].some(currentVersionValue=>!Number.isSafeInteger(currentVersionValue)||currentVersionValue<1))throw new Error('플레이어 전체 디자인 참조가 올바르지 않습니다.');
 const currentActorKind=SUPPORTED_COSTUME_DESIGNS[currentReferenceRecord.designId+'@'+currentReferenceRecord.designVersion];
 if(!currentActorKind)throw new Error('지원하지 않는 플레이어 디자인입니다: '+currentReferenceRecord.designId+'@'+currentReferenceRecord.designVersion);
 return currentActorKind;
}
export function validateSceneCostumeReferences(currentSceneState:{me:{costumeAppearance?:unknown};members?:{costumeAppearance?:unknown}[];battle?:{units:(Appearance & {costumeAppearance?:unknown})[]}|null}){
 resolveCostumeActorKind(currentSceneState.me.costumeAppearance);
 for(const currentMemberRecord of currentSceneState.members??[])resolveCostumeActorKind(currentMemberRecord.costumeAppearance);
 for(const unit of currentSceneState.battle?.units??[]){
  if(!unit.monsterTypeId && (!unit.appearance || unit.appearance===ACTOR_APPEARANCE_ID.human))resolveCostumeActorKind(unit.costumeAppearance);
 }
}
