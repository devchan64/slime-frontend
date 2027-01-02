import {ProgressIcon} from './ProgressIcon';
import {GAME_API_PATH} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';
import {ConfirmationButton} from './ConfirmationButton';

interface Props {
  attributes: readonly {id: string}[];
  me: State['me'];
  disabled: boolean;
  command: (path: string, body: Record<string, unknown>) => unknown;
}

export function KnowledgeStudy({me, disabled, command, attributes}: Props) {
  const {t, locale} = useTranslation();
  const choices = me.studyChoices;
  if (!choices?.length) return null;
  const labels = new Map(attributes.map(({id}) => [id, t(`player.${id}Name`)]));
  const growing = choices.filter(choice => choice.targetLevel > 0);
  const entrySites = new Map<string, NonNullable<State['me']['studyChoices']>>();
  for (const choice of choices) {
    if (choice.targetLevel !== 0) continue;
    const group = entrySites.get(choice.facilityId) ?? [];
    group.push(choice);
    entrySites.set(choice.facilityId, group);
  }
  return <section class="skill-loadout">
    <h4>{t('player.studyTitle')}</h4>
    <p class="growth-help">{t('player.studyHelp')}</p>
    {me.mode !== FIELD_MODE && <p>{t('player.studyField')}</p>}
    {growing.map(renderChoice)}
    {Array.from(entrySites, ([site, entries]) =>
      <details key={site} class="study-location">
        <summary>{t('player.studySite', {place: entries[0].facilityNames[locale], count: entries.length})}</summary>
        {entries.map(renderChoice)}
      </details>)}
  </section>;

  function renderChoice({knowledgeId, targetLevel, names, facilityId, facilityNames, cost, missing}:
    NonNullable<State['me']['studyChoices']>[number]) {
    const entry = targetLevel === 0;
    const label = entry ? t('player.studyEntry', {name: names[locale], place: facilityNames[locale]})
      : t('player.studyGrow', {name: names[locale], level: targetLevel, cost});
    const blockers = Object.entries(missing);
    return <div key={knowledgeId}>
      <ProgressIcon knowledgeId={knowledgeId} />
      {!entry && <strong>{t('player.studyCurrent', {name: names[locale], level: targetLevel - 1})}</strong>}
      <ConfirmationButton label={label} description={t('player.studyConfirm', {label})}
        disabled={disabled || me.mode !== FIELD_MODE || !!me.battleId || blockers.length > 0 ||
          me.sp === undefined || BigInt(me.sp) < BigInt(cost)}
        onConfirm={() => command(GAME_API_PATH.studyKnowledge,
          {knowledgeId, targetLevel, ...(entry ? {facilityId} : {})})} />
      {blockers.map(([id, {current, required}]) => <p class="growth-warning" key={id}>
        {me.knowledgeNames?.[id]?.[locale] ?? labels.get(id) ?? id} {current ?? '—'}/{required}
      </p>)}
    </div>;
  }
}
