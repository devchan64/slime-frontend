import { QUEST_STATUS, JOURNAL_STATUSES } from './quest-status.mjs';
const JOURNAL_INVALID_MESSAGE = '의뢰 기록 응답이 올바르지 않습니다.';
const validJournalText = (currentTextValue) => typeof currentTextValue === 'string' && !!currentTextValue.trim();
const validJournalNumber = (currentNumberValue) => typeof currentNumberValue === 'number' && Number.isFinite(currentNumberValue) && currentNumberValue >= 0;
function validateJournalRecord(currentRecordValue, expectedRecordKeys) {
    if (!currentRecordValue || typeof currentRecordValue !== 'object' || Array.isArray(currentRecordValue)
        || Object.keys(currentRecordValue).length !== expectedRecordKeys.length || expectedRecordKeys.some(currentRecordKey => !Object.hasOwn(currentRecordValue, currentRecordKey)))
        throw new Error(JOURNAL_INVALID_MESSAGE);
}
const STORY_SCENES = 'storyScenes';

// 기록 ID는 장면 안에서만 고유하다. 같은 단계 번호를 쓰는 다른 장면을 합치지 않는다.
function validateStoryScenes(scenes) {
    if (!Array.isArray(scenes)) throw new Error(JOURNAL_INVALID_MESSAGE);
    const seenScenes = new Set();
    for (const scene of scenes) {
        validateJournalRecord(scene, ['sceneId', 'title', 'records']);
        if (!validJournalText(scene.sceneId) || seenScenes.has(scene.sceneId) || !validJournalText(scene.title)
            || !Array.isArray(scene.records) || !scene.records.length) throw new Error(JOURNAL_INVALID_MESSAGE);
        seenScenes.add(scene.sceneId);
        const seenRecords = new Set();
        for (const record of scene.records) {
            validateJournalRecord(record, ['id', 'title', 'text']);
            if (!Object.values(record).every(validJournalText) || seenRecords.has(record.id))
                throw new Error(JOURNAL_INVALID_MESSAGE);
            seenRecords.add(record.id);
        }
    }
}

export function parseMainEventJournal(currentResponseValue) {
    const currentCapacityPresent = !!currentResponseValue && typeof currentResponseValue === 'object'
        && (Object.hasOwn(currentResponseValue, 'acceptedCount') || Object.hasOwn(currentResponseValue, 'maximumAcceptedCount'));
    const hasStory = currentResponseValue != null && Object.hasOwn(currentResponseValue, STORY_SCENES);
    if (hasStory) validateStoryScenes(currentResponseValue.storyScenes);
    validateJournalRecord(currentResponseValue, ['serverTime', 'playerVersion', 'entries',
        ...(hasStory ? [STORY_SCENES] : []),
        ...(currentCapacityPresent ? ['acceptedCount', 'maximumAcceptedCount'] : [])]);
    if (currentCapacityPresent && (!Number.isSafeInteger(currentResponseValue.acceptedCount) || currentResponseValue.acceptedCount < 0
        || !Number.isSafeInteger(currentResponseValue.maximumAcceptedCount) || currentResponseValue.maximumAcceptedCount < 1))
        throw new Error(JOURNAL_INVALID_MESSAGE);
    if (!validJournalNumber(currentResponseValue.serverTime) || !Number.isSafeInteger(currentResponseValue.playerVersion)
        || currentResponseValue.playerVersion < 0 || !Array.isArray(currentResponseValue.entries))
        throw new Error(JOURNAL_INVALID_MESSAGE);
    const observedEventIdentifiers = new Set();
    for (const currentJournalEntry of currentResponseValue.entries) {
        validateJournalRecord(currentJournalEntry, ['eventId', 'title', 'acceptedAt', 'completedAt', 'moneyP', 'status', 'materialsSufficient', 'giver', 'receiver', 'items']);
        if (!validJournalText(currentJournalEntry.eventId) || observedEventIdentifiers.has(currentJournalEntry.eventId) || !validJournalText(currentJournalEntry.title)
            || !validJournalNumber(currentJournalEntry.acceptedAt) || !Number.isSafeInteger(currentJournalEntry.moneyP) || currentJournalEntry.moneyP < 1
            || !JOURNAL_STATUSES.includes(currentJournalEntry.status) || typeof currentJournalEntry.materialsSufficient !== 'boolean'
            || !Array.isArray(currentJournalEntry.items) || !currentJournalEntry.items.length
            || (currentJournalEntry.status === QUEST_STATUS.accepted ? currentJournalEntry.completedAt !== null
                : !validJournalNumber(currentJournalEntry.completedAt) || currentJournalEntry.completedAt < currentJournalEntry.acceptedAt))
            throw new Error(JOURNAL_INVALID_MESSAGE);
        observedEventIdentifiers.add(currentJournalEntry.eventId);
        for (const currentNpcRecord of [currentJournalEntry.giver, currentJournalEntry.receiver]) {
            validateJournalRecord(currentNpcRecord, ['id', 'name', 'cityId', 'facilityId']);
            if (!Object.values(currentNpcRecord).every(validJournalText))
                throw new Error(JOURNAL_INVALID_MESSAGE);
        }
        const observedMaterialIdentifiers = new Set();
        for (const currentMaterialItem of currentJournalEntry.items) {
            validateJournalRecord(currentMaterialItem, ['itemId', 'required', 'owned', 'nameTranslations']);
            validateJournalRecord(currentMaterialItem.nameTranslations, ['ko', 'en']);
            if (!validJournalText(currentMaterialItem.itemId) || observedMaterialIdentifiers.has(currentMaterialItem.itemId)
                || !Number.isSafeInteger(currentMaterialItem.required) || currentMaterialItem.required < 1
                || !Number.isSafeInteger(currentMaterialItem.owned) || currentMaterialItem.owned < 0
                || !Object.values(currentMaterialItem.nameTranslations).every(validJournalText))
                throw new Error(JOURNAL_INVALID_MESSAGE);
            observedMaterialIdentifiers.add(currentMaterialItem.itemId);
        }
        if (currentJournalEntry.materialsSufficient !== (currentJournalEntry.status === QUEST_STATUS.accepted
            && currentJournalEntry.items.every((currentMaterialItem) => currentMaterialItem.owned >= currentMaterialItem.required)))
            throw new Error(JOURNAL_INVALID_MESSAGE);
    }
    return currentResponseValue;
}
