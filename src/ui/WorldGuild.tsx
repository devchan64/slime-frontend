import {guildPreferences,preferenceLabels,type GuildPreference} from '../client/guildPreferences';
import type {State} from '../client/types';
import type {Locale, t} from '../i18n';
import {dateInSeoul} from './WorldSeasonNotice';

const ranks = {0:'guild.rankRegistered',10:'guild.apprentice',30:'guild.regular',
  70:'guild.skilled',150:'guild.veteran'} as const;
const activities:Record<string,string> = {
  designatedDelivery:'guild.delivery',
  deliveryMission:'guild.deliveryMission',
  regionReport:'guild.regionReport',
  weeklySurvey:'guild.weeklySurvey',
  researchReport:'guild.researchReport',
  guildQuest:'guild.standardQuest',
  seasonGuildQuest:'guild.seasonQuest',
};

const evidenceLabels:Record<string,string> = {
  observation:'guild.observation', engagement:'guild.engagement', kill:'guild.kill', sample:'guild.sample',
};
const actionLabels:Record<string,string> = {
  ATTACK:'guild.seenAttack', SKILL:'guild.seenSkill', MOVE:'guild.seenMove',
};
const counters:Record<string,string> = {
  harden:'guild.counterHarden', elastic:'guild.counterElastic', absorb:'guild.counterAbsorb',
};
const mutationLabels:Record<string,string> = {
  harden:'guild.harden', elastic:'guild.elastic', absorb:'guild.absorb',
};
type Props = {configure?:(preferences:GuildPreference[],showTitle:boolean)=>void;
  reportRegion?:(mapId:string)=>void; report?:(species:string)=>void; disabled?:boolean; guild:NonNullable<State['me']['worldGuild']>; locale:Locale; t:typeof t};

export function researchNotebook({guild,locale,t,report,disabled}:Props) {
  return <details>
    <summary>{t('guild.notebook')} · {guild.research?.length ?? 0}</summary>
    <p>{t('guild.researchHelp')}</p>
    {guild.research?.map(entry=><section key={entry.speciesId}>
      <h4>{entry.nameTranslations?.[locale] ?? entry.speciesId} · {entry.confirmed.length}/{entry.required.length}</h4>
      {entry.mapId && <p>{t('guild.foundAt',{map:entry.mapNames?.[locale] ?? entry.mapId})}</p>}
      <ul>{entry.required.map(key=><li key={key}>
        {entry.confirmed.includes(key) ? '✓' : '○'} {t(evidenceLabels[key])}
      </li>)}</ul>
      {!!entry.observedActions?.length && <p>{t('guild.observedActions',{
        actions:entry.observedActions.map(action=>t(actionLabels[action])).join(', '),
      })}</p>}
      {entry.undamaged && <p>{t('guild.undamaged')}</p>}
      {!!entry.materials.length && <p>{t('guild.received',{items:entry.materials.map(id=>entry.materialNames?.[id]?.[locale] ?? id).join(', ')})}</p>}
      {entry.sampleMaterials?.map(id=>{
        const uses = entry.processing?.filter(row=>row.materialId===id) ?? [];
        return <section key={id}>
          <strong>{t('guild.processing',{name:entry.materialNames?.[id]?.[locale] ?? id})}</strong>
          {uses.length ? <ul>{uses.map((row,index)=><li key={index}>{t('guild.refiningUse',{
            count:row.inputQuantity,output:row.outputNames[locale],cities:row.cities.map(city=>city[locale]).join(', '),
          })}</li>)}</ul> : <p>{t('guild.noRefining')}</p>}
        </section>;
      })}
      {entry.mutations.map(key=>{
        const triggered = entry.effects.includes(key);
        return <p key={key}>{t(mutationLabels[key])} · {t(triggered ? 'guild.effectSeen' : 'guild.traitSeen')}
          {triggered && counters[key] && <><br/>{t(counters[key])}</>}
        </p>;
      })}
      {entry.reportedAt !== null ? <p>{t('guild.reported',{date:dateInSeoul(entry.reportedAt,locale)})}</p>
        : entry.complete && <strong>{t('guild.researchComplete')} {report &&
          <button disabled={disabled} onClick={()=>report(entry.speciesId)}>{t('guild.submitResearch')}</button>}</strong>}
    </section>)}
  </details>;
}

function guildBenefits({guild,locale,t,configure,disabled}:Props) {
  const benefits = guild.benefits;
  if (!benefits || !benefits.limit) return null;
  const {preferences,limit,showTitle,canShowTitle,regions} = benefits;
  return <section>
    <h4>{t('guild.preferences',{count:preferences.length,limit})}</h4>
    <p>{t('guild.preferenceHelp')}</p>
    {guildPreferences.map(option=>{
      const selected = preferences.includes(option);
      const next:GuildPreference[] = selected ? preferences.filter(key=>key!==option) : [...preferences,option];
      return <button key={option} class="secondary" aria-pressed={selected}
        disabled={disabled || !configure || next.length>limit}
        onClick={()=>configure?.(next,showTitle)}>{selected && '✓ '}{t(preferenceLabels[option])}</button>;
    })}
    {regions && <details>
      <summary>{t('guild.regionalTotals')}</summary>
      {!regions.length && <p>{t('guild.noCompleted')}</p>}
      <ul>{regions.map(row=><li key={row.mapId ?? ''}>{t('guild.regionalRow',{
        city:row.mapNames?.[locale] ?? row.mapId ?? t('guild.unknownCity'),count:row.completed,points:row.points,
      })}</li>)}</ul>
    </details>}
    {canShowTitle && <button class="secondary" disabled={disabled || !configure} aria-pressed={showTitle}
      onClick={()=>configure?.(preferences,!showTitle)}>
      {t(showTitle ? 'guild.hideTitle' : 'guild.showTitle')}
    </button>}
  </section>;
}

export function WorldGuild({guild,locale,t,report,reportRegion,configure,disabled}:Props) {
  const pendingRegionCount = guild.regions?.filter(region=>region.reportedAt===null).length ?? 0;
  return <section>
    <h3>{t('guild.progress',{rank:t(ranks[guild.rankAt]),points:guild.points})}</h3>
    {guild.nextAt != null && guild.nextAt > guild.rankAt && <progress
      aria-label={t('guild.rankProgress')} max={guild.nextAt-guild.rankAt} value={Math.max(0,guild.points-guild.rankAt)}/>}
    {guild.weekEndsAt != null && guild.research && guild.regions && <p>{t('guild.pendingReports',{
      species:guild.research?.filter(entry=>entry.complete && entry.reportedAt===null).length ?? 0,
      regions:pendingRegionCount
    })}</p>}
    {guildBenefits({guild,locale,t,configure,disabled})}
    {researchNotebook({guild,locale,t,report,disabled})}
    {guild.regions && <details>
      <summary>{t('guild.regionCounts',{pending:pendingRegionCount,total:guild.regions.length})}</summary>
      <p>{t('guild.regionRule')}</p>
      <ul>{guild.regions.map(region=><li key={region.mapId}>
        {region.mapNames?.[locale] ?? region.mapId} · {region.reportedAt !== null
          ? t('guild.reported',{date:dateInSeoul(region.reportedAt,locale)})
          : reportRegion && guild.weekEndsAt !== null && <button disabled={disabled}
            onClick={()=>reportRegion(region.mapId)}>{t('guild.submitRegion')}</button>}
      </li>)}</ul>
    </details>}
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
