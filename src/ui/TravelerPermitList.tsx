import {BagItemIcon} from './BagItemIcon';
import {useTranslation} from '../i18n';
import type {TravelerPermitSummary} from '../client/travelerPermits';

const PERMIT_STATUS_DISPLAY = {
  VALID: {label:'citizenship.valid', order:0, usable:true, showStart:false},
  PENDING: {label:'citizenship.pending', order:1, usable:false, showStart:true},
  EXPIRED: {label:'citizenship.expired', order:2, usable:false, showStart:false},
} as const;

export function TravelerPermitList({currentPermitSummary, currentNickname}: {currentPermitSummary?: TravelerPermitSummary; currentNickname: string}) {
  const {t: translatePermitText, locale: currentDisplayLocale} = useTranslation();
  // 서버가 판정한 상태를 따르고, 같은 상태의 증서는 받은 순서를 유지한다.
  const records = [...(currentPermitSummary?.records ?? [])].sort((left,right) =>
    PERMIT_STATUS_DISPLAY[left.status].order - PERMIT_STATUS_DISPLAY[right.status].order);
  const validCount = records.filter(record => PERMIT_STATUS_DISPLAY[record.status].usable).length;
  function formatPermitTimestamp(currentTimestampValue: number) {
    return new Date(currentTimestampValue * 1000).toLocaleString(currentDisplayLocale,
      {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
  }
  return <section aria-label={translatePermitText('citizenship.permitTitle')}>
    <h3 class="bag-document-heading"><BagItemIcon itemId="traveler-permit" kind="permit"/>{translatePermitText('citizenship.permitTitle')}
      {records.length > 0 && <> · {translatePermitText('citizenship.validCount',{count:validCount})}</>}
    </h3>
    {currentPermitSummary === undefined ? <p>{translatePermitText('citizenship.permitUnavailable')}</p> : <>
      {!records.length && <p>{translatePermitText('citizenship.permitEmpty')}</p>}
      {!!records.length && <p>{translatePermitText('citizenship.checked')}</p>}
      <ul class="bag-items bag-permits">{records.map(currentPermitRecord => <li key={currentPermitRecord.instanceId}>
        <details>
          <summary>
            <strong>{currentPermitRecord.cityName}</strong>
            <span class={`citizenship-status is-${currentPermitRecord.status.toLowerCase()}`}>
              {translatePermitText(PERMIT_STATUS_DISPLAY[currentPermitRecord.status].label)}
            </span>
            {PERMIT_STATUS_DISPLAY[currentPermitRecord.status].showStart &&
              <time dateTime={new Date(currentPermitRecord.issuedAt * 1000).toISOString()}>
                {translatePermitText('citizenship.starts')}: {formatPermitTimestamp(currentPermitRecord.issuedAt)}
              </time>}
            <time dateTime={new Date(currentPermitRecord.expiresAt * 1000).toISOString()}>
              {translatePermitText('citizenship.expires')}: {formatPermitTimestamp(currentPermitRecord.expiresAt)}
            </time>
          </summary>
          <p>{currentPermitRecord.nameTranslations[currentDisplayLocale]} · {translatePermitText('citizenship.permitOwner')}: {currentNickname}</p>
          <p>{translatePermitText('citizenship.permitIssuer')}: {currentPermitRecord.issuerName ?? currentPermitRecord.cityName}</p>
          <p>{translatePermitText('citizenship.permitIssued')}: {formatPermitTimestamp(currentPermitRecord.issuedAt)}</p>
        </details>
      </li>)}</ul>
    </>}
  </section>;
}
