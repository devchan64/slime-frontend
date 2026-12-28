import type {ComponentChildren} from 'preact';
import {characterStoryTitle} from '../client/protagonist';
import type {State} from '../client/types';
import type {Locale, t} from '../i18n';
import {WORLD_STORY_MODE, WORLD_SERVICE_STATUS, WORLD_ACCESS_REASON} from '../client/worldSeriesContract';


type Props = {me: State['me']; locale: Locale; t: typeof t; children?: ComponentChildren};

export function WorldSeriesStatus({me, locale, t, children}: Props) {
  const access = me.worldSeries;
  const current = !!me.achievementSeasonId && access?.seasonId === me.achievementSeasonId
    && Array.isArray(access.remaining);
  const progress = current && access.progress
    ? <p>{characterStoryTitle(access.progress.number, t)} · {`${access.progress.completed}/${access.progress.total} (${access.progress.percent}%)`}</p>
    : null;
  if (me.playMode !== WORLD_STORY_MODE) return progress;

  const preparing = current && access.serviceStatus === WORLD_SERVICE_STATUS.preparing;
  const qualified = current && access.qualified === true && access.reason === null && !access.remaining.length
    && ((preparing && access.unlocked === false) || (access.serviceStatus === WORLD_SERVICE_STATUS.open && access.unlocked === true));
  const remaining = current && access.qualified === false && access.unlocked === false && access.reason === WORLD_ACCESS_REASON.incomplete
    && access.remaining.every(item => item?.id && typeof item[locale] === 'string' && item[locale].trim())
    ? access.remaining : [];
  const message = qualified ? 'player.worldBound' : remaining.length ? 'player.seriesIncomplete'
    : current && access.reason === WORLD_ACCESS_REASON.catalogUnavailable ? 'player.seriesUnavailable' : 'player.seriesUnverified';

  return <>
    <section class="world-series-status" aria-label={t('player.seriesTitle')}>
      {progress}
      <p>{t('player.worldMaps')}</p>
      <h3>{t('player.seriesTitle')}</h3>
      {preparing && <p><strong>{t('player.seriesPreparing')}</strong></p>}
      <p role="status">{t(message)}</p>
      {remaining.length > 0 && <details>
        <summary>{t('player.seriesRemaining', {count: remaining.length})}</summary>
        <ul>{remaining.map(episode => <li key={episode.id}>{episode[locale]}</li>)}</ul>
      </details>}
      {preparing && <small>{t('player.seriesPlanned')}</small>}
    </section>
    {children}
  </>;
}
