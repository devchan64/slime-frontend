import {useState} from 'preact/hooks';
import {GAME_API_PATH} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import type {State, PracticeChoice} from '../client/types';
import {useTranslation} from '../i18n';

interface Props {
  me: State['me'];
  disabled: boolean;
  command: (path: string, body: Record<string, unknown>) => unknown;
}

function Exercise({choice, disabled, command}: Omit<Props, 'me'> & {choice: PracticeChoice}) {
  const {t, locale} = useTranslation();
  const {actionId, sourceKind, eventId, facilityId, facilityNames, steps} = choice;
  const [moves, choose] = useState<string[] | null>(null);
  const submit = (event: string | null, order: string[]) =>
    command(GAME_API_PATH.practiceAction, {actionId, sourceKind, eventId: event, facilityId, moves: order});
  const options = [...steps].sort((a, b) => a.moveId.localeCompare(b.moveId));
  const selected = moves?.map(id => steps.find(step => step.moveId === id)?.names[locale]);
  return <fieldset>
    <legend>{choice.names[locale]} · {facilityNames?.[locale] ?? t('player.selfPractice')}</legend>
    {!eventId ? <button type="button" disabled={disabled} onClick={() => submit(null, [])}>
      {t('player.watchPractice')}</button> : moves === null ? <>
      <ol>{steps.map(step => <li key={step.moveId}>{step.names[locale]}</li>)}</ol>
      <button type="button" disabled={disabled} onClick={() => choose([])}>{t('player.tryPractice')}</button>
    </> : <>
      <p aria-live="polite">{selected?.join(' → ') || t('player.practiceOrder')}</p>
      <div class="ui-button-row">{options.map(step =>
        <button type="button" key={step.moveId} disabled={disabled || moves.includes(step.moveId)}
          onClick={() => choose([...moves, step.moveId])}>{step.names[locale]}</button>)}</div>
      <div class="ui-button-row">
        <button type="button" disabled={disabled} onClick={() => choose(null)}>{t('player.watchPractice')}</button>
        <button type="button" disabled={disabled || moves.length !== steps.length}
          onClick={() => submit(eventId, moves)}>{t('player.submitPractice')}</button>
      </div>
    </>}
  </fieldset>;
}

export function ActionPractice({me, disabled, command}: Props) {
  const {t} = useTranslation();
  if (!me.practiceChoices?.length) return null;
  const field = me.mode === FIELD_MODE && !me.battleId;
  return <section class="skill-loadout">
    <h4>{t('player.practiceTitle')}</h4>
    <p>{t(field ? 'player.practiceHelp' : 'player.practiceField')}</p>
    {me.practiceChoices.map(choice => <Exercise
      key={JSON.stringify([me.id, choice.actionId, choice.sourceKind, choice.steps[0]?.moveId])}
      choice={choice} disabled={disabled || !field} command={command} />)}
  </section>;
}
