import {BagItemIcon} from './BagItemIcon';
import {useTranslation} from '../i18n';
import type {TravelerPermitSummary} from '../client/travelerPermits';

const TRAVELER_PERMIT_STATUS_KEYS = {VALID:'citizenship.valid',EXPIRED:'citizenship.expired',PENDING:'citizenship.pending'} as const;
export function TravelerPermitList({currentPermitSummary, currentNickname}: {currentPermitSummary?: TravelerPermitSummary; currentNickname: string}) {
  const {t: translatePermitText, locale: currentDisplayLocale} = useTranslation();
  function formatPermitTimestamp(currentTimestampValue: number) {
    return new Date(currentTimestampValue * 1000).toLocaleString(currentDisplayLocale,
      {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
  }
  return <section aria-label={translatePermitText('citizenship.permitTitle')}>
    <h3 class="bag-document-heading"><BagItemIcon itemId="traveler-permit" kind="permit"/>{translatePermitText('citizenship.permitTitle')}</h3>
    {currentPermitSummary === undefined ? <p>{translatePermitText('citizenship.permitUnavailable')}</p> : <>
      {!currentPermitSummary.records.length && <p>{translatePermitText('citizenship.permitEmpty')}</p>}
      {!!currentPermitSummary.records.length && <p>{translatePermitText('citizenship.checked')}</p>}
      <ul class="bag-items bag-permits">{currentPermitSummary.records.map(currentPermitRecord => <li key={currentPermitRecord.instanceId}>
        <details>
          <summary>
            <strong>{currentPermitRecord.cityName}</strong>
            <span>{translatePermitText(TRAVELER_PERMIT_STATUS_KEYS[currentPermitRecord.status])}</span>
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
