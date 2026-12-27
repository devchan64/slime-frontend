// 개발자 콘솔에 허용된 단계와 숫자만 남긴다. 티켓, 세션, 메시지 본문은 받지 않는다.
export const CONNECTION_RECOVERY_STAGE = {
  interrupted: 'interrupted', ticket: 'ticket', ticketFailed: 'ticket-failed',
  socket: 'socket-open', approved: 'socket-approved', synced: 'state-synced',
  chat: 'chat-ready', unlocked: 'input-unlocked',
} as const;
type ConnectionRecoveryStage = typeof CONNECTION_RECOVERY_STAGE[keyof typeof CONNECTION_RECOVERY_STAGE];
const CONNECTION_LOG_LABEL = '[game-connection]';

export class ConnectionRecoveryTrace {
  private recoveryStartedAt: number | null = null;
  private socketAttemptNumber = 0;

  beginConnectionAttempt() {
    this.socketAttemptNumber++;
  }

  recordConnectionStage(connectionStageName: ConnectionRecoveryStage, stageStartedAt?: number, socketCloseCode?: number) {
    if (!import.meta.env.DEV) return;
    const currentStageTime = performance.now();
    if (connectionStageName === CONNECTION_RECOVERY_STAGE.interrupted) this.recoveryStartedAt ??= currentStageTime;
    if (connectionStageName === CONNECTION_RECOVERY_STAGE.unlocked && this.recoveryStartedAt === null) return;
    console.info(CONNECTION_LOG_LABEL, {
      stage: connectionStageName, attempt: this.socketAttemptNumber, at: new Date().toISOString(),
      closeCode: socketCloseCode,
      durationMs: stageStartedAt === undefined ? undefined : Math.round(currentStageTime - stageStartedAt),
      recoveryMs: this.recoveryStartedAt === null ? undefined : Math.round(currentStageTime - this.recoveryStartedAt),
    });
    if (connectionStageName === CONNECTION_RECOVERY_STAGE.unlocked) this.recoveryStartedAt = null;
  }
}
