export const INITIAL_CITIZENSHIP_SOURCE = 'initial';
import {hasAccessRecordList} from './city-access-summary.mjs';
export const CITIZENSHIP_STATUS = Object.freeze({pending:'PENDING',valid:'VALID',expired:'EXPIRED'});
const citizenshipStatuses = Object.values(CITIZENSHIP_STATUS);
const INVALID_CITIZENSHIP_MESSAGE = '시민권 표시 정보가 올바르지 않습니다.';
export function validateCitizenshipSummary(currentSummaryValue) {
    if (!hasAccessRecordList(currentSummaryValue))
        throw new Error(INVALID_CITIZENSHIP_MESSAGE);
    for (const currentCitizenshipRecord of currentSummaryValue.records) {
        if (!currentCitizenshipRecord || Object.keys(currentCitizenshipRecord).sort().join(',') !== 'cityId,cityName,expiresAt,source,startsAt,status'
            || ![currentCitizenshipRecord.cityId, currentCitizenshipRecord.cityName].every(currentTextValue => typeof currentTextValue === 'string' && !!currentTextValue.trim())
            || ![INITIAL_CITIZENSHIP_SOURCE, 'purchase'].includes(currentCitizenshipRecord.source) || !Number.isFinite(currentCitizenshipRecord.startsAt) || currentCitizenshipRecord.startsAt < 0
            || !Number.isFinite(currentCitizenshipRecord.expiresAt) || currentCitizenshipRecord.expiresAt <= currentCitizenshipRecord.startsAt
            || !citizenshipStatuses.includes(currentCitizenshipRecord.status))
            throw new Error(INVALID_CITIZENSHIP_MESSAGE);
    }
    return currentSummaryValue;
}

// 여행자증명서는 입장만 허용하므로 길드 후보 조회 자격에 포함하지 않는다.
export function hasLocalCitizenship(summary, cityId, serverTime) {
    return summary?.records.some(record => record.cityId === cityId
        && record.status === CITIZENSHIP_STATUS.valid
        && record.startsAt <= serverTime && serverTime < record.expiresAt) ?? false;
}
