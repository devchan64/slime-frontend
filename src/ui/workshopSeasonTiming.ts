import type {Client} from '../client/api';
import type {Locale, t} from '../i18n';
import {dateInSeoul} from './WorldSeasonNotice';

// 조회 시점의 예상치다. 접수 시각과 실제 정산 시즌은 서버의 계약 기록으로 확정한다.
export function workshopSeasonTiming(client:Client, durationSeconds:number|undefined, submitted:boolean) {
  const player = client.state?.me;
  const season = player?.worldSeason;
  if (!player?.openWorldOnly || !season || durationSeconds === undefined) return;
  const now = client.readServerTimestamp();
  const closed = now >= season.endsAt;
  return {
    endsAt:season.endsAt,
    estimatedReadyAt:submitted || closed ? undefined : now + durationSeconds,
    blocked:closed && !submitted,
    submitted,
  };
}

export function workshopSeasonMessage(timing:ReturnType<typeof workshopSeasonTiming>, locale:Locale, translate:typeof t) {
  if (!timing) return;
  if (timing.submitted) return translate('workshop.seasonReceipt');
  if (timing.estimatedReadyAt === undefined) return translate('player.seasonClosed');
  const times = translate('workshop.seasonTimes',{
    ready:dateInSeoul(timing.estimatedReadyAt,locale),
    end:dateInSeoul(timing.endsAt,locale),
  });
  return timing.estimatedReadyAt >= timing.endsAt
    ? times + ' ' + translate('workshop.seasonSettlement') : times;
}
