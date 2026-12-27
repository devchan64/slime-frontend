const ACCESS_RECORDS_FIELD = 'records';

// 시민권과 여행자증명서는 같은 응답 구조를 쓰고, 각 기록의 유효기간과 자격은 별도로 검증한다.
export function hasAccessRecordList(currentSummaryValue) {
  return Boolean(currentSummaryValue)
    && Object.keys(currentSummaryValue).join(',') === ACCESS_RECORDS_FIELD
    && Array.isArray(currentSummaryValue.records);
}
