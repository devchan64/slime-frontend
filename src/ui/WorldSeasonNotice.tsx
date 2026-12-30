import type {State} from '../client/types';
import type {Locale, t} from '../i18n';

const BATTLE_RECORD_MISMATCH = 'BATTLE_RECORD_MISMATCH';
const DAY = 86400;
const SEOUL = 'Asia/Seoul';
const formatters = new Map<Locale, Intl.DateTimeFormat>();

export function dateInSeoul(timestamp:number, locale:Locale) {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone:SEOUL, year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
    });
    formatters.set(locale,formatter);
  }
  return formatter.format(timestamp * 1000);
}

type Props = {season:State['me']['worldSeason']; now:number; locale:Locale; t:typeof t};

// 서버 시각을 기준으로 접속 중에도 안내를 갱신한다. 실제 승인 시각은 서버가 판정한다.
export function WorldSeasonNotice({season, now, locale, t}:Props) {
  if (!season || !Number.isFinite(now) || !Number.isSafeInteger(season.startsAt)
    || !Number.isSafeInteger(season.endsAt) || season.endsAt <= season.startsAt) return null;
  const {startYear,annualNumber} = season;
  const label = startYear && annualNumber && Number.isSafeInteger(startYear)
    && Number.isSafeInteger(annualNumber) && annualNumber > 0
    ? <strong>{t('player.annualSeason',{year:String(startYear),number:annualNumber})} · </strong>
    : null;
  const hold = season.battleHold;
  if (hold) {
    const review = now >= hold.operatorReviewAt;
    const battleHoldReason = hold.reason===BATTLE_RECORD_MISMATCH
      ? t('player.seasonBattleMismatch',{code:hold.reason}) : hold.reason;
    return <small role="status">
      {label}<strong>{t(review ? 'player.seasonReview' : 'player.seasonRetry')}</strong>
      {' '}{t('player.seasonBattleHold', {reason:battleHoldReason,
        time:dateInSeoul(review ? hold.nextReviewAt : hold.operatorReviewAt,locale)})}
    </small>;
  }
  const remaining = season.endsAt - now;
  const notice = remaining <= 0 ? t('player.seasonClosed')
    : remaining < DAY ? t('player.seasonLastDay')
    : remaining === DAY ? t('player.seasonDayBoundary')
    : remaining <= 7 * DAY ? t('player.seasonWeek')
    : remaining <= 14 * DAY ? t('player.seasonFortnight') : null;
  return <small role="status">
    {label}{t('player.seasonPeriod',{start:dateInSeoul(season.startsAt,locale),end:dateInSeoul(season.endsAt,locale)})}
    {notice && <strong> · {notice}</strong>}
  </small>;
}
