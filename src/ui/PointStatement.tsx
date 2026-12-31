import type {Locale, t} from '../i18n';
import {dateInSeoul} from './WorldSeasonNotice';

const goals = {
  cities:'player.goalCities', surveys:'player.goalSurveys',
  victories:'player.goalVictories', guild:'player.goalGuild',
} as const;
type Goal = keyof typeof goals;
type SeasonIdentity = {worldId:string; seasonId:string; startYear:number; annualNumber:number};
type Award = SeasonIdentity & {
  total:number; awardedAt:number;
  goals:Record<Goal,{count:number; required:number; points:number}>;
  evidence:Array<{goal:Goal; source_id:string; confirmed_at:number}>;
};
export type History = {balance:number; awards:Award[];pendingSeasons?:SeasonIdentity[];purchases?:Array<{requestId:string;price:number;purchasedAt:number;quantity:number;nameTranslations?:Record<Locale,string>}>};

type Props = {history:History;locale:Locale;t:typeof t};

export function PointStatement({history,locale,t}:Props) {
  return <section>
    <h3>{t('player.availablePoints',{points:history.balance})}</h3>
    {!history.awards.length && !history.pendingSeasons?.length && <details>
      <summary>{t('player.seasonGoalGuide')}</summary>
      <ul>{Object.values(goals).map(label=><li key={label}>{t(label)}</li>)}</ul>
    </details>}
    {history.purchases?.map(order=><p key={order.requestId}>
      {order.nameTranslations?.[locale]??t('player.shopCoins',{amount:order.quantity})}
      {' · '}{t('player.shopHistory',{points:order.price,time:dateInSeoul(order.purchasedAt,locale)})}
    </p>)}
    {!!history.pendingSeasons?.length && <section role="status">
      <h4>{t('player.pointsPending')}</h4>
      <ul>{history.pendingSeasons.map(season=><li key={season.worldId+':'+season.seasonId}>
        {season.worldId} · {t('player.annualSeason',{year:String(season.startYear),number:season.annualNumber})}
      </li>)}</ul>
      <p>{t('player.pointsPendingHelp')}</p>
    </section>}
    {!history.awards.length && !history.pendingSeasons?.length && <p>{t('player.noAwards')}</p>}
    {history.awards.map(award=><details key={award.worldId+':'+award.seasonId}>
      <summary>{award.worldId} · {t('player.annualSeason',{year:String(award.startYear),number:award.annualNumber})}
        {' · '}{t('player.creditedPoints',{points:award.total})}</summary>
      <small>{dateInSeoul(award.awardedAt,locale)}</small>
      {(Object.keys(goals) as Goal[]).map(goal=>{
        const status = award.goals[goal];
        return <details key={goal}>
          <summary>{t(goals[goal])} · {status.count}/{status.required} · +{status.points}</summary>
          <ul>{award.evidence.filter(item=>item.goal===goal).map(item=>
            <li>{dateInSeoul(item.confirmed_at,locale)} · {item.source_id}</li>)}</ul>
        </details>;
      })}
    </details>)}
  </section>;
}
