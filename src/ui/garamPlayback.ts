import {ReadingPlayback} from '@slime/engine/story';

const SETTINGS_PREFIX = 'slime.garam.reading.v1:';

/** 계정 간에도 고유한 플레이어 ID로 대사 설정만 보관한다. 진행 위치는 서버 기록을 따른다. */
class GaramPlayback extends ReadingPlayback {
  constructor(scope: string) {
    super(scope);
    try {
      const raw = localStorage.getItem(SETTINGS_PREFIX + scope);
      if (raw) this.restoreSettings(JSON.parse(raw));
    } catch {
      // 브라우저 저장 제한이나 손상된 값이 있으면 수동 1배로 시작한다.
    }
  }

  private saveSettings() {
    const {scope, automatic, speed} = this;
    try {
      localStorage.setItem(SETTINGS_PREFIX + scope, JSON.stringify({scope, automatic, speed}));
    } catch {
      // 저장이 거부돼도 현재 세션의 조작은 유지한다.
    }
  }

  override setAutomatic(enabled: boolean) {
    const automatic = super.setAutomatic(enabled);
    this.saveSettings();
    return automatic;
  }

  override cycleSpeed() {
    const speed = super.cycleSpeed();
    this.saveSettings();
    return speed;
  }
}

export function garamPlayback(previous: ReadingPlayback | undefined, playerId: string): ReadingPlayback {
  const scope = JSON.stringify([playerId]);
  if (!playerId) return new ReadingPlayback(scope);
  return previous?.scope === scope ? previous : new GaramPlayback(scope);
}
