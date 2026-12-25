import type {State} from '../client/types';
import type {t} from '../i18n';

type RecoveryState = Pick<State['me'],'hp'|'maxHp'|'fieldRest'|'fp'>;

// 서버의 소수 HP 판정은 그대로 두고, 표시용 정수 목표만 계산한다.
export function recoveryGuide(player:RecoveryState, translate:typeof t) {
  const {hp,maxHp,fieldRest,fp} = player;
  if (hp == null || maxHp == null || !Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0 || hp < 0)
    return translate('field.recoveryPending');
  const requiredHp = Math.ceil(maxHp / 2);
  const remainingHp = requiredHp - hp;
  if (remainingHp <= 0) return translate('field.recoveryPending');
  const values = {requiredHp,remainingHp};
  if (fieldRest?.automatic) return translate('field.automaticRecoveryGoal',values);
  if (fieldRest?.active) return translate('journal.continueBattleRecovery',values);
  if (!fieldRest || (fp != null && fp < 0)) return translate('field.offlineRecoveryGoal',values);
  return translate('journal.startBattleRecovery',values);
}
