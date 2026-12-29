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
