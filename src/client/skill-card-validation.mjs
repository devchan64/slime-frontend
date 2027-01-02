import {bookshopCardPaths, consumeCardPath} from './account-inventory-paths.mjs';
import {validateTradeResultEnvelope} from './facility-trade-validation.mjs';

export const SKILL_CARD_COMMAND = {purchase:'purchase', use:'use'};
const CARD_STORAGE_KIND = 'ACCOUNT';
const LITERACY_CARD = 'literacy-card';
const LITERACY_SUBJECT = 'literacy';
const STORY_CARD_SOURCE='trace_story';
const STORY_CARD_SKILLS=new Map([['monster-lore-card','monster_lore'],['scouting-card','scouting']]);
const CARD_ACQUISITION_SOURCES = new Set([STORY_CARD_SOURCE,'purchase','event','legacy_book','developer']);

export function prepareSkillCardPurchase(facilityIdentifier, selectedCatalogCard) {
  const {cardId, definitionVersion, priceP, grantsSkill} = selectedCatalogCard;
  const purchaseRequestFields = {cardId, definitionVersion, priceP};
  return {
    path:bookshopCardPaths(facilityIdentifier).purchase,
    payload:purchaseRequestFields,
    identity:{kind:SKILL_CARD_COMMAND.purchase, facilityId:facilityIdentifier, ...purchaseRequestFields},
    grantsSkill,
  };
}

export function prepareSkillCardUse(selectedStoredCard) {
  return {
    path:consumeCardPath(selectedStoredCard.cardId),
    payload:{},
    identity:{kind:SKILL_CARD_COMMAND.use, cardId:selectedStoredCard.cardId},
    grantsSkill:selectedStoredCard.grantsSkill,
    learnedLevel:selectedStoredCard.source===STORY_CARD_SOURCE?1:0,
  };
}

// 카드 정의·보관 상태·영수증을 검증한 다음에만 클라이언트 상태에 적용한다.
export const SKILL_CARD_ID_PATTERN=/^[a-z][a-z0-9-]{0,99}$/;
const SKILL_CARD_UUID_PATTERN=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
function requireCardResponseCondition(currentConditionValue){if(!currentConditionValue)throw new Error('지식 카드 응답 형식이 올바르지 않습니다.');}
export function parseSkillCardInventory(currentResponseValue, {requireShopCatalog = false} = {}){
 if(requireShopCatalog && !Array.isArray(currentResponseValue?.catalog)) throw new Error('서점 카드 목록이 누락되었습니다.');
 requireCardResponseCondition(currentResponseValue&&Number.isSafeInteger(currentResponseValue.playerVersion)&&currentResponseValue.playerVersion>=0
  &&Array.isArray(currentResponseValue.cards)&&(currentResponseValue.catalog===undefined||Array.isArray(currentResponseValue.catalog)));
 for(const currentEntryCollection of [currentResponseValue.cards,currentResponseValue.catalog??[]]){
  const currentSeenIdentifiers=new Set();
  for(const currentCardEntry of currentEntryCollection){
   requireCardResponseCondition(currentCardEntry&&typeof currentCardEntry.cardId==='string'&&SKILL_CARD_ID_PATTERN.test(currentCardEntry.cardId)
    &&!currentSeenIdentifiers.has(currentCardEntry.cardId)&&Number.isSafeInteger(currentCardEntry.definitionVersion)&&currentCardEntry.definitionVersion>=1
    &&(currentCardEntry.source===STORY_CARD_SOURCE
       ? currentEntryCollection===currentResponseValue.cards && currentCardEntry.literacyRequired===0
         && STORY_CARD_SKILLS.get(currentCardEntry.cardId)===currentCardEntry.grantsSkill
       : currentCardEntry.cardId === LITERACY_CARD
         ? currentCardEntry.grantsSkill === LITERACY_SUBJECT && currentCardEntry.literacyRequired === 0
         : Number.isSafeInteger(currentCardEntry.literacyRequired)&&currentCardEntry.literacyRequired>=1)
    &&typeof currentCardEntry.grantsSkill==='string'&&/^[a-z][a-z0-9_]*$/.test(currentCardEntry.grantsSkill)&&typeof currentCardEntry.learned==='boolean'
    &&['ko','en'].every(currentLocaleCode=>typeof currentCardEntry.nameTranslations?.[currentLocaleCode]==='string'&&currentCardEntry.nameTranslations[currentLocaleCode].trim()));
   currentSeenIdentifiers.add(currentCardEntry.cardId);
  }
 }
 for(const currentCardEntry of currentResponseValue.cards){
  requireCardResponseCondition(currentCardEntry.storage===CARD_STORAGE_KIND&&currentCardEntry.expiresAt===null
   &&CARD_ACQUISITION_SOURCES.has(currentCardEntry.source)&&Number.isFinite(currentCardEntry.acquiredAt)&&currentCardEntry.acquiredAt>=0
   &&Number.isSafeInteger(currentCardEntry.currentLiteracy)&&currentCardEntry.currentLiteracy>=0);
 }
 for(const currentCatalogEntry of currentResponseValue.catalog??[]){
  requireCardResponseCondition(typeof currentCatalogEntry.owned==='boolean'&&currentCatalogEntry.owned===currentResponseValue.cards.some(currentCardEntry=>currentCardEntry.cardId===currentCatalogEntry.cardId)
   &&Number.isSafeInteger(currentCatalogEntry.priceP)&&currentCatalogEntry.priceP>0);
 }
 return currentResponseValue;
}
export function validateSkillCardCommandResponse(currentCommandResult,currentExpectedCommand){
 validateTradeResultEnvelope(currentCommandResult, currentExpectedCommand);
 const currentReturnedState=currentCommandResult?.state;
 const currentCommandReceipt=currentCommandResult?.receipt;
 requireCardResponseCondition(currentReturnedState?.protocolVersion===2&&currentReturnedState?.me?.id===currentExpectedCommand.playerId
  &&currentReturnedState.generation===currentExpectedCommand.generation
  &&currentReturnedState.epoch===currentExpectedCommand.epoch
  &&['epoch','cursor'].every(currentFieldName=>Number.isSafeInteger(currentReturnedState[currentFieldName])&&currentReturnedState[currentFieldName]>=0)
  &&Number.isSafeInteger(currentReturnedState.me.version)
  &&currentCommandReceipt&&SKILL_CARD_UUID_PATTERN.test(currentCommandReceipt.requestId)&&currentCommandReceipt.requestId===currentExpectedCommand.requestId
  &&Number.isFinite(currentCommandReceipt.completedAt)&&currentCommandReceipt.completedAt>=0);
 const currentExpectedIdentity=currentExpectedCommand.command;
 requireCardResponseCondition(currentCommandReceipt.command&&Object.keys(currentCommandReceipt.command).length===Object.keys(currentExpectedIdentity).length
  &&Object.entries(currentExpectedIdentity).every(([currentFieldName,currentFieldValue])=>currentCommandReceipt.command[currentFieldName]===currentFieldValue)
  &&currentCommandReceipt.result?.cardId===currentExpectedIdentity.cardId);
 if(currentExpectedIdentity.kind===SKILL_CARD_COMMAND.purchase){
  requireCardResponseCondition(currentCommandReceipt.result.priceP===currentExpectedIdentity.priceP&&currentCommandReceipt.result.storage===CARD_STORAGE_KIND&&currentCommandReceipt.result.expiresAt===null);
 }else{
  // 별도 교습 과목은 다음 성장 목표가 현재 숙련보다 1 높다.
  const subject = currentExpectedCommand.grantsSkill;
  const study = currentReturnedState.me.studyChoices?.find(choice => choice.knowledgeId === subject);
  const level = currentReturnedState.me.skills?.[subject] ??
    (Number.isSafeInteger(study?.targetLevel) ? study.targetLevel - 1 : undefined);
  requireCardResponseCondition(currentExpectedIdentity.kind===SKILL_CARD_COMMAND.use&&currentCommandReceipt.result.level===(currentExpectedCommand.learnedLevel??0)&&currentCommandReceipt.result.skillId===currentExpectedCommand.grantsSkill
   &&Number.isSafeInteger(level)&&level>=(currentExpectedCommand.learnedLevel??0));
 }
}
