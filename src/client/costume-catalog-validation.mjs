export const COSTUME_IDENTIFIER_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export function requireCostumeRecord(currentRecordValue, currentExpectedKeys) {
    if (!currentRecordValue || typeof currentRecordValue !== 'object' || Array.isArray(currentRecordValue) || Object.keys(currentRecordValue).sort().join() !== [...currentExpectedKeys].sort().join())
        throw new Error('코스튬 응답 필드가 올바르지 않습니다.');
}
function requireCostumeTranslations(currentTranslationValue) {
    requireCostumeRecord(currentTranslationValue, ['ko', 'en']);
    if (Object.values(currentTranslationValue).some(currentTextValue => typeof currentTextValue !== 'string' || !currentTextValue.trim()))
        throw new Error('코스튬 번역이 올바르지 않습니다.');
}
export function validateCostumeDefinition(currentCostumeEntry) {
    const currentExpectedKeys = ['costumeId', 'version', 'designId', 'designVersion', 'nameTranslations', 'descriptionTranslations'];
    if (currentCostumeEntry && Object.hasOwn(currentCostumeEntry, 'ageVerificationRequired')) {
        currentExpectedKeys.push('ageVerificationRequired', 'minimumRequiredAge');
        const { ageVerificationRequired, minimumRequiredAge } = currentCostumeEntry;
        if (typeof ageVerificationRequired !== 'boolean' || (minimumRequiredAge !== null &&
            (!ageVerificationRequired || !Number.isSafeInteger(minimumRequiredAge) || minimumRequiredAge < 1 || minimumRequiredAge > 150)))
            throw new Error('코스튬 연령 인증 조건이 올바르지 않습니다.');
    }
    requireCostumeRecord(currentCostumeEntry, currentExpectedKeys);
    if ([currentCostumeEntry.costumeId, currentCostumeEntry.designId].some(currentIdentifierValue => typeof currentIdentifierValue !== 'string' || !COSTUME_IDENTIFIER_PATTERN.test(currentIdentifierValue))
        || [currentCostumeEntry.version, currentCostumeEntry.designVersion].some(currentVersionValue => !Number.isSafeInteger(currentVersionValue) || currentVersionValue < 1))
        throw new Error('코스튬 ID·버전이 올바르지 않습니다.');
    requireCostumeTranslations(currentCostumeEntry.nameTranslations);
    requireCostumeTranslations(currentCostumeEntry.descriptionTranslations);
}

export function parseCostumeCatalog(currentResponseValue) {
    requireCostumeRecord(currentResponseValue, ['version', 'defaultCostumeId', 'entries']);
    if (currentResponseValue.version !== 2 || typeof currentResponseValue.defaultCostumeId !== 'string' || !Array.isArray(currentResponseValue.entries) || !currentResponseValue.entries.length)
        throw new Error('코스튬 카탈로그가 올바르지 않습니다.');
    const currentCostumeIdentifiers = new Set();
    for (const currentCostumeEntry of currentResponseValue.entries) {
        validateCostumeDefinition(currentCostumeEntry);
        if (currentCostumeIdentifiers.has(currentCostumeEntry.costumeId))
            throw new Error('중복된 코스튬 ID입니다.');
        currentCostumeIdentifiers.add(currentCostumeEntry.costumeId);
    }
    if (!currentCostumeIdentifiers.has(currentResponseValue.defaultCostumeId))
        throw new Error('기본 코스튬 정의가 없습니다.');
    return currentResponseValue;
}
