export type SkillCardDefinitionEntry={cardId:string;definitionVersion:number;nameTranslations:Record<'ko'|'en',string>;grantsSkill:string;literacyRequired:number;learned:boolean};
export type SkillCardCatalogEntry=SkillCardDefinitionEntry&{priceP:number;owned:boolean};
export type StoredSkillCardEntry=SkillCardDefinitionEntry&{currentLiteracy:number;acquiredAt:number;source:'trace_story'|'purchase'|'event'|'legacy_book'|'developer';storage:'ACCOUNT';expiresAt:null};
export type SkillCardInventoryResponse={playerVersion:number;cards:StoredSkillCardEntry[];catalog?:SkillCardCatalogEntry[]};
export type SkillCardCommandIdentity={kind:'purchase';cardId:string;facilityId:string;definitionVersion:number;priceP:number}|{kind:'use';cardId:string};
export type SkillCardRequestPayload={requestId:string;expectedVersion:number;cardId?:string;definitionVersion?:number;priceP?:number};
export const SKILL_CARD_ID_PATTERN:RegExp;
export const SKILL_CARD_COMMAND:{readonly purchase:'purchase'; readonly use:'use'};
export type PreparedSkillCardCommand = {
  path:string;
  identity:SkillCardCommandIdentity;
  payload:Omit<SkillCardRequestPayload, 'requestId'|'expectedVersion'>;
  grantsSkill:string;
  learnedLevel?:number;
};
export function prepareSkillCardPurchase(facilityIdentifier:string, selectedCatalogCard:SkillCardCatalogEntry):PreparedSkillCardCommand;
export function prepareSkillCardUse(selectedStoredCard:StoredSkillCardEntry):PreparedSkillCardCommand;
export function parseSkillCardInventory(currentResponseValue:unknown, options?:{requireShopCatalog:boolean}):SkillCardInventoryResponse;
export function validateSkillCardCommandResponse(currentCommandResult:unknown,currentExpectedCommand:{playerId:string;generation:number;epoch:number;expectedVersion:number;requestId:string;command:SkillCardCommandIdentity;learnedLevel?:number;grantsSkill?:string}):void;
