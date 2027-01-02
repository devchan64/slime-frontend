import {localizedActionName} from '../client/actionName';
import {battleReviewGroups} from '../client/battleLoadout';
import {GAME_API_PATH} from '../client/gameContract';
import {FIELD_MODE} from '../client/travelContract';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';
import {ConfirmationButton} from './ConfirmationButton';

interface Props {
  me: State['me'];
  disabled: boolean;
  command: (path: string, body: Record<string, unknown>) => unknown;
}

export function BattleReviewChoices({me, disabled, command}: Props) {
  const {t, locale} = useTranslation();
  const groups = battleReviewGroups(me);
  if (!groups.length) return null;
  const inField = me.mode === FIELD_MODE && !me.battleId;
  return <section class="skill-loadout" aria-label={t('player.battleReview')}>
    <h4>{t('player.battleReview')}</h4>
    <p>{t(inField ? 'player.battleReviewHelp' : 'player.battleReviewField')}</p>
    {groups.map(({battleId, actions}, index) => <fieldset key={battleId}>
      <legend>{t('player.reviewEncounter', {number: index + 1})}</legend>
      <div class="ui-button-row">{actions.map(action =>
        <ConfirmationButton key={action.actionId} disabled={disabled || !inField}
          label={t('player.reviewLearn', {name: localizedActionName(action, locale), ap: action.apCost})}
          description={t('player.reviewConfirm', {name: localizedActionName(action, locale)})}
          onConfirm={() => command(GAME_API_PATH.reviewBattle, {battleId, actionId: action.actionId})} />
      )}</div>
    </fieldset>)}
  </section>;
}
