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

// 회복률은 그대로 두고 다음 주기에 실제로 채울 수 있는 HP만 예고한다.
export function nextHpGain(amount:number, hp?:number, maxHp?:number) {
  return hp != null && maxHp != null ? Math.max(0, Math.min(amount, maxHp - hp)) : amount;
}

const HP_RECOVERY_INTERVAL_SECONDS = 60;

// 휴식 응답이 화면 시계보다 먼저 갱신돼도 서버의 한 회복 주기를 넘겨 표시하지 않는다.
export function secondsUntilHpRecovery(nextRecoveryAt:number, now:number) {
  return Math.min(HP_RECOVERY_INTERVAL_SECONDS, Math.ceil(nextRecoveryAt - now));
}
