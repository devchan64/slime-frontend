import {isHealthFull} from '../client/health-state.mjs';
import {nextHpGain} from './recoveryGuide';
import {GameOptionSwitch} from './GameOptionSwitch';
import type { State } from '../client/types';
import { useTranslation } from '../i18n';
import {FIELD_MODE, START_FIELD_REST, STOP_FIELD_REST} from '../client/travelContract';

export {STOP_FIELD_REST} from '../client/travelContract';

type FieldRestControlProps = {
  currentPlayerState: State['me']; actionsAreDisabled: boolean;
  submitRestCommand: (commandPathValue: string) => unknown;
};

export function FieldRestControls({ currentPlayerState, actionsAreDisabled, submitRestCommand }: FieldRestControlProps) {
  const { t: translateRestMessage } = useTranslation();
  const currentRestState = currentPlayerState.fieldRest;
  if (!currentRestState) return null;
  const isCurrentlyResting = currentRestState.active;
  const restActionDisabled = actionsAreDisabled || currentPlayerState.mode !== FIELD_MODE
    || (!isCurrentlyResting && currentPlayerState.fp !== undefined && currentPlayerState.fp < 0);
  return <GameOptionSwitch label={translateRestMessage('field.restStart')} checked={isCurrentlyResting} disabled={restActionDisabled}
    onToggle={() => submitRestCommand(isCurrentlyResting ? STOP_FIELD_REST : START_FIELD_REST)}/>;
}

// 이동 잠금은 서버의 실제 완충 여부를 따른다. 표시 HP만으로 완충을 단정하지 않는다.
export function FieldRestHint({player}: {player: State['me']}) {
  const {t} = useTranslation();
  const rest = player.fieldRest;
  if (!rest || rest.automatic || player.mode !== FIELD_MODE || player.healthRecoveryPending) return null;
  if (rest.active) return isHealthFull(player) ? <small role="status">{t('field.restReadyToMove')}</small> : null;
  if (isHealthFull(player) || player.hp == null || player.maxHp == null || !rest.recoveryPerMinute ||
      (player.fp != null && player.fp < 0)) return null;
  const amount = nextHpGain(rest.recoveryPerMinute, player.hp, player.maxHp);
  return amount > 0 ? <small>{t('field.restFirstMinute',{amount})}</small> : null;
}
