import {BATTLE_SPORE_PHASE} from '../../client/battleSporeNotice';
import {isHealthDepleted} from '../../client/health-state.mjs';
import type {Battle} from '../../client/types';
import type {MonsterBattleAsset} from './monsterBattleAssets';

type SporePlaybackEntry = {
  selectedMonsterSheet: MonsterBattleAsset;
  clipDurationMilliseconds: number;
  holdFinalFrame: boolean;
  playbackStartedAt?: number;
};

/** 재접속 시 예고는 마지막 자세로 복원하고 이미 끝난 방출을 반복하지 않는다. */
export class BattleSporePlayback {
  private currentBattleId?: string;
  private readonly activeSporeClips = new Map<string, SporePlaybackEntry>();

  constructor(
    private readonly hideMonsterSheets: Record<string, MonsterBattleAsset>,
    private readonly releaseMonsterSheets: Record<string, MonsterBattleAsset>,
  ) {}

  synchronizeBattleUnits(currentBattleState: Battle | null | undefined) {
    const enteringNewBattle = this.currentBattleId !== currentBattleState?.id;
    if (enteringNewBattle) this.activeSporeClips.clear();
    this.currentBattleId = currentBattleState?.id;
    if (!currentBattleState) return;
    const previousUnitIds = new Set(this.activeSporeClips.keys());
    for (const currentBattleUnit of currentBattleState.units) {
      const {id, monsterTypeId, sporePhase} = currentBattleUnit;
      if (!monsterTypeId || !sporePhase || isHealthDepleted(currentBattleUnit)) continue;
      const holdFinalFrame = sporePhase === BATTLE_SPORE_PHASE.warning || sporePhase === BATTLE_SPORE_PHASE.ready;
      const previousSporeClip = this.activeSporeClips.get(id);
      if (!holdFinalFrame && (sporePhase !== BATTLE_SPORE_PHASE.spent || !previousSporeClip)) continue;
      const selectedMonsterSheet = (holdFinalFrame ? this.hideMonsterSheets : this.releaseMonsterSheets)[monsterTypeId];
      if (!selectedMonsterSheet) continue;
      previousUnitIds.delete(id);
      if (previousSporeClip?.selectedMonsterSheet === selectedMonsterSheet) continue;
      const clipDurationMilliseconds = selectedMonsterSheet.animation.data.clips[0].frames
        .reduce((totalDurationMs, currentClipFrame) => totalDurationMs + currentClipFrame.durationMs, 0);
      this.activeSporeClips.set(id, {
        selectedMonsterSheet, clipDurationMilliseconds, holdFinalFrame,
        playbackStartedAt: enteringNewBattle ? -Infinity : undefined,
      });
    }
    for (const departedUnitId of previousUnitIds) this.activeSporeClips.delete(departedUnitId);
  }

  /** 공격 연출이 끝나고 전장에 다시 보이는 시점부터 재생한다. */
  sampleSporeFrame(battleUnitId: string, currentTimeMs: number, reduceMotionEnabled: boolean) {
    const currentSporeClip = this.activeSporeClips.get(battleUnitId);
    if (!currentSporeClip) return;
    currentSporeClip.playbackStartedAt ??= currentTimeMs;
    const {selectedMonsterSheet, clipDurationMilliseconds, holdFinalFrame} = currentSporeClip;
    const elapsedTimeMs = reduceMotionEnabled ? clipDurationMilliseconds : currentTimeMs - currentSporeClip.playbackStartedAt;
    if (!holdFinalFrame && elapsedTimeMs >= clipDurationMilliseconds) {
      this.activeSporeClips.delete(battleUnitId);
      return;
    }
    return {selectedMonsterSheet, elapsedTimeMs: Math.min(elapsedTimeMs, clipDurationMilliseconds - 1)};
  }
}
