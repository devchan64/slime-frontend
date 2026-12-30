import type {State} from '../client/types';
import type {Locale, t} from '../i18n';
import {dateInSeoul} from './WorldSeasonNotice';

const ranks = {0:'guild.rankRegistered',10:'guild.apprentice',30:'guild.regular',
  70:'guild.skilled',150:'guild.veteran'} as const;
const activities:Record<string,string> = {
  weeklySurvey:'guild.weeklySurvey',
  guildQuest:'guild.standardQuest',
  seasonGuildQuest:'guild.seasonQuest',
};

type Props = {guild:NonNullable<State['me']['worldGuild']>; locale:Locale; t:typeof t};

export function WorldGuild({guild,locale,t}:Props) {
  return <section>
    <h3>{t('guild.progress',{rank:t(ranks[guild.rankAt]),points:guild.points})}</h3>
    {guild.nextAt !== null && <p>{t('guild.toNext',{points:guild.nextAt-guild.points})}</p>}
    {guild.weekEndsAt !== null && guild.remainingDays !== null && <>
      <h4>{t('guild.weeklySurvey')}</h4>
      <p>{t('guild.surveyRule')}</p>
      {guild.surveyDays.length > 0 && <p>{t('guild.days',{days:guild.surveyDays.join(', ')})}</p>}
      <strong>{guild.remainingDays === 0 ? t('guild.earned') : t('guild.remaining',{count:guild.remainingDays})}</strong>
      <p>{t('guild.deadline',{time:dateInSeoul(guild.weekEndsAt,locale)})}</p>
    </>}
    {guild.awards.length > 0 && <details>
      <summary>{t('guild.history')}</summary>
      <ul>{guild.awards.map(entry=><li key={entry.activity+entry.sourceId}>
        {dateInSeoul(entry.earnedAt,locale)} · {t(activities[entry.activity] ?? 'guild.activity')} +{entry.points}
      </li>)}</ul>
    </details>}
  </section>;
}
