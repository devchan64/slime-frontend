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
  return <section class="skill-loadout">
    <h4>{t('player.studyTitle')}</h4>
    {me.mode !== FIELD_MODE && <p>{t('player.studyField')}</p>}
    {choices.map(({knowledgeId, targetLevel, names, facilityId, facilityNames, cost, missing}) => {
      const entry = targetLevel === 0;
      const label = entry ? t('player.studyEntry', {name: names[locale], place: facilityNames[locale]})
        : t('player.studyGrow', {name: names[locale], level: targetLevel, cost});
      const blockers = Object.entries(missing);
      return <div key={knowledgeId}>
        <ConfirmationButton label={label} description={t('player.studyConfirm', {label})}
          disabled={disabled || me.mode !== FIELD_MODE || !!me.battleId || blockers.length > 0 ||
            me.sp === undefined || BigInt(me.sp) < BigInt(cost)}
          onConfirm={() => command(GAME_API_PATH.studyKnowledge,
            {knowledgeId, targetLevel, ...(entry ? {facilityId} : {})})} />
        {blockers.map(([id, {current, required}]) => <p class="growth-warning" key={id}>
          {me.knowledgeNames?.[id]?.[locale] ?? labels.get(id) ?? id} {current ?? '—'}/{required}
        </p>)}
      </div>;
    })}
  </section>;
}
