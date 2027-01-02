import {
  REALTIME_TICKET_PATH,
  REALTIME_STREAM_PATH,
  REALTIME_PROTOCOL_VERSION,
  REALTIME_SNAPSHOT_MESSAGE,
  REALTIME_UPDATE_MESSAGE,
  REALTIME_HEARTBEAT_MESSAGE
} from './encounter-contract.mjs';
import {coversEncounterReceipt} from './encounter-receipt.mjs';
import {staleScoutSnapshot,needsScoutRefresh,coversScoutReceipt} from './scout-receipt.mjs';
import {needsTownSnapshot} from './townRecovery';
import {STORY_STEP_OPERATION} from './story-playback.mjs';
import {AUTH_CALLBACK} from './authRoute';
import {REQUEST_TIMEOUT_NOTICE, isValidPlayerSession, matchesSelectedPlayerSession, requiresSessionLoginForCode} from './player-session-contract.mjs';
import {ConnectionRecoveryTrace, CONNECTION_RECOVERY_STAGE} from './connectionRecovery';
import {chatSessionKey} from './chatSession';
import {ACTIVE_BATTLE_STATUS, BATTLE_ACTION_TYPE, GAME_API_PATH, GAME_ERROR_CODE, PLAYER_GAME_MODE} from './gameContract';
import {PARCEL_NOTICE_PATH} from './parcel-notice.mjs';
import {ENTER_WORLD_PATH, FIELD_MODE, GAME_STATE_PATH, STALE_STATE, START_FIELD_REST, STOP_FIELD_REST, STORY_COMMAND_PATH, VERSION_CONFLICT} from './travelContract';
import {STORY_CHARACTER_TARGET_KEY} from './storyCharacterContract';
import {currentProviderDomain, currentClientIdentifier, usesLocalCognito} from "./cognitoLogin";
import {requestCognitoTokens, RetryableTokenError} from "./cognito-tokens.mjs";
import { watchUserActivity } from "./userActivity";
import { LocalizedError, type Notice } from './notice';
import { getLocale } from "../i18n";
import { WORLD_UNAVAILABLE, ApiError, API_RESPONSE_KIND, REQUEST_FAILED, readApiResponse, readApiMessage } from "./response";
import type { State, Tokens } from "./types";
import {garamStep} from './garamStep';
export { ApiError } from "./response";

const retryableServiceErrors = new Set<string>([
  GAME_ERROR_CODE.proxyRefused, GAME_ERROR_CODE.workerUnavailable, GAME_ERROR_CODE.invalidResponse,
]);
const mapTransitionChanged = {
  ko: '상태가 바뀌어 맵 이동이 거절됐습니다. 현재 위치를 확인하고 아직 출구에 있다면 다시 이동하세요.',
  en: 'Your state changed and the map transfer was rejected. Check your location. If you are still at the exit, try again.',
};
const selectionChanged = {
  ko: '플레이어 상태가 바뀌었습니다. 현재 화면을 확인하고 다시 선택하세요.',
  en: 'Your player state changed. Check the current screen and select again.',
};

function rejectedAutoStop(path: string, body: Record<string, unknown>, error: ApiError) {
  const action = body.action as {type?: string; enabled?: boolean} | undefined;
  return path === GAME_API_PATH.battleCommands && action?.type === BATTLE_ACTION_TYPE.autoPlay &&
    action.enabled === false && error.status === 409 && error.code === STALE_STATE;
}

function autoStopNotice(error: ApiError, state: State, battleId: unknown) {
  const battle = state.battle;
  const hero = battle?.units.find(unit => unit.id === state.me.id);
  const messages = !battle || battle.id !== battleId || battle.status !== ACTIVE_BATTLE_STATUS
    ? {ko:'이전 전투가 끝나거나 바뀌었습니다. 현재 화면을 확인하세요.', en:'The battle ended or changed. Check the current screen.'}
    : !hero ? selectionChanged
    : hero.automaticPlay
      ? {ko:'조회 시 자동 전투가 켜져 있었습니다. 같은 전투에서 여전히 켜져 있으면 다시 꺼 주세요.', en:'Auto battle was on at refresh. If it is still on in the same battle, turn it off again.'}
      : {ko:'자동 전투가 이미 꺼져 있습니다.', en:'Auto battle is already off.'};
  return new ApiError(error.code, messages[getLocale()], error.status, messages);
}

const BATTLE_PATH_SEGMENT = '/battle/';
const STORY_COMPLETION = {op:'complete', status:'WAIT_EVENT', action:'CONFIRM'} as const;

// 본문 수신이 끊겨도 조회는 반복할 수 있다. 세션 생성은 연결 자체가 거부된 경우만 반복한다.
function canRetryProxyRequest(requestApiPath: string, requestHttpMethod: string | undefined, requestFailureCause: unknown) {
  const proxyErrorCode = requestFailureCause instanceof ApiError && requestFailureCause.status === 503
    ? requestFailureCause.code : undefined;
  if (proxyErrorCode === GAME_ERROR_CODE.proxyRefused)
    return requestHttpMethod === 'GET' || requestApiPath === GAME_API_PATH.session;
  return requestHttpMethod === 'GET' &&
    (requestFailureCause instanceof TypeError || proxyErrorCode === GAME_ERROR_CODE.proxyInterrupted);
}

// 서버 적용 여부가 불확실한 응답은 연결 복구로 확인한다. 명령 자체는 재전송하지 않는다.
function requiresCommandRecovery(commandApiPath: string, commandApiError: ApiError) {
  return commandApiError.code === GAME_ERROR_CODE.proxyInterrupted ||
    commandApiError.code === GAME_ERROR_CODE.proxyRefused ||
    (commandApiPath === GAME_API_PATH.battleCommands && commandApiError.status >= 500);
}

function isRejectedTravelSelection(commandApiPath: string, commandApiError: ApiError) {
  return commandApiError.code === STALE_STATE && commandApiError.status === 409 &&
    (commandApiPath === ENTER_WORLD_PATH || commandApiPath === STORY_COMMAND_PATH);
}

function selectionError(error:unknown) {
  if (!(error instanceof ApiError) || error.code !== STALE_STATE || error.messages) return error;
  return new ApiError(error.code, selectionChanged[getLocale()], error.status, selectionChanged);
}

// 입장 전 동기화는 같은 버전도 허용한다. 서버가 거절한 선택의 재전송은 새 버전에서만 허용한다.
function canRepeatSelection(path:string, body:Record<string,unknown>, before:State, latest:State, {requireNewVersion = true} = {}) {
  if (before.me.id !== latest.me.id || before.generation !== latest.generation ||
      before.epoch !== latest.epoch || before.me.mode !== latest.me.mode ||
      before.location.id !== latest.location.id || latest.me.version < before.me.version ||
      (requireNewVersion && latest.me.version === before.me.version) ||
      before.me.position?.column !== latest.me.position?.column || before.me.position?.row !== latest.me.position?.row ||
      latest.battle || latest.reservation) return false;
  if (path === ENTER_WORLD_PATH) return Object.keys(body).length === 0;
  const prior = garamStep(before.me.storyPrologue);
  const current = garamStep(latest.me.storyPrologue);
  if (path !== STORY_COMMAND_PATH || !current?.requestId || current.requestId !== body.stepRequestId ||
      prior?.requestId !== current.requestId || current.sceneId !== prior.sceneId || current.stepId !== prior.stepId)
    return false;
  // 인계는 최초 전송 전에만 동기화한다. 이미 보낸 명령은 반복하지 않는다.
  if (prior.op === STORY_STEP_OPERATION.interact || current.op === STORY_STEP_OPERATION.interact) {
    return !requireNewVersion && prior.op === current.op && prior.status === current.status &&
      !!current.action && prior.action === current.action && current.action === body.action;
  }
  // 장면 마무리에는 선택지 목록이 없다. 갱신 전후 모두 같은 종료 확인인 경우에만 재시도한다.
  if (prior.op === STORY_COMPLETION.op || current.op === STORY_COMPLETION.op) {
    return body.action === STORY_COMPLETION.action && [prior, current].every(step =>
      step.op === STORY_COMPLETION.op && step.status === STORY_COMPLETION.status && step.action === STORY_COMPLETION.action);
  }
  return current.options?.some(option => option.id === body.action) === true;
}

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
const DEVELOPMENT_ACCOUNT_MODE = 'game-dev';
const STREAM_MESSAGE_TYPE = {snapshot: REALTIME_SNAPSHOT_MESSAGE, state: REALTIME_UPDATE_MESSAGE, resumed: 'resumed'} as const;

export const usesDevelopmentAccounts = import.meta.env?.DEV && import.meta.env?.MODE === DEVELOPMENT_ACCOUNT_MODE;

function requireLocalAccountOrigin() {
  if (!(usesDevelopmentAccounts || usesLocalCognito) || API_BASE ||
      !["http://localhost:8080", "http://127.0.0.1:8080"].includes(location.origin))
    throw new LocalizedError("auth.localOriginRequired");
}

const PLAYER_REQUIRED_CODE = 'PLAYER_REQUIRED';
const LOCAL_SESSION_PATH = "/v1/auth/local/session";
const LOCAL_RENEW_PATH = LOCAL_SESSION_PATH + "/renew";
const REFRESH_GRANT = "refresh_token";
class ChatRoomMismatchError extends LocalizedError {
  constructor() { super('network.chatVerificationExpired'); }
}
const CHAT_TICKET_PATH = '/v1/chat/tickets';
const CHAT_SOCKET_PATH = '/v1/chat/realtime';
const CHAT_APPROVAL_TIMEOUT_MS = 10000;
const SOCKET_FRAME_TYPE = {chat: 'chat', error: 'error', heartbeat: REALTIME_HEARTBEAT_MESSAGE} as const;
const HEARTBEAT_MS = 10000;
const SOCKET_APPROVAL_TIMEOUT_MS = 5000;
const DEV_TICKET_TIMEOUT_MS = 5000;
const SERVICE_RESTART_CLOSE_CODE = 1012;
const RESTART_NOTICE = {key: "network.serverRestarting"};
const RECONNECT_NOTICE = {key: "network.reconnecting"};
const SOCKET_RESPONSE_TIMEOUT_MS = 30000;
const RECONNECT_MAX_MS = 5000;
const STREAM_PROGRESS_WAIT_MS = 5000;
const ACK_BATCH_MS = 250;
const REQUEST_TIMEOUT_MS = 30000;
type CognitoExchange = {code: string; code_verifier: string};
type AccountGrant = Omit<Tokens, "user_id"> & {user_id?: string};
type StreamMark = Pick<State, "generation" | "epoch" | "cursor">;


export class Client {
  tokens: Tokens | null = null;
  state: State | null = null;
  private stateRequestStarted=new WeakMap<object,number>();
  private serverClockAnchor: {timestamp:number; receivedAt:number} | null = null;
  private acceptServerTimestamp(currentAcceptedState:State):void {
    const currentReceivedTime=performance.now();
    const currentRequestStarted=this.stateRequestStarted.get(currentAcceptedState);
    const currentTimestampBound=currentAcceptedState.serverTime+(currentRequestStarted===undefined?0:(currentReceivedTime-currentRequestStarted)/1000);
    const currentPreviousBound=this.serverClockAnchor&&this.state?.generation===currentAcceptedState.generation&&this.state?.me.id===currentAcceptedState.me.id
      ?this.serverClockAnchor.timestamp+(currentReceivedTime-this.serverClockAnchor.receivedAt)/1000:0;
    this.serverClockAnchor={timestamp:Math.max(currentTimestampBound,currentPreviousBound),receivedAt:currentReceivedTime};
  }
  readServerTimestamp(): number {
    if (!this.state || !this.serverClockAnchor) throw new LocalizedError('network.stateRequired');
    return this.serverClockAnchor.timestamp + (performance.now()-this.serverClockAnchor.receivedAt)/1000;
  }
  private socket: WebSocket | null = null;
  private connectionAttempt = 0;
  private serverRestartPending = false;
  private connectionRecoveryTrace = new ConnectionRecoveryTrace();

  recordInputRecoveryComplete() {
    this.connectionRecoveryTrace.recordConnectionStage(CONNECTION_RECOVERY_STAGE.unlocked);
  }

  private currentRecoveryNotice() {
    return this.serverRestartPending ? RESTART_NOTICE : RECONNECT_NOTICE;
  }
  private sessionRevision = 0;
  private stopActivity: (() => void) | null = null;
  private stopped = true;
  private readonly parcelNoticeRequests = new Set<AbortController>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private ackTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingAck: Pick<State, "epoch" | "cursor"> | null = null;
  private progressTimer: ReturnType<typeof setTimeout> | null = null;
  private progressHead: StreamMark | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private refreshPending = false;
  private ticketRefreshUsed = false;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshRequest: Promise<boolean> | null = null;
  private resumeRequest: Promise<void> | null = null;
  private attempts = 0;
  private chatSocket: WebSocket | null = null;
  private chatConnectionRequest: Promise<void> | null = null;
  private cancelChatApproval: (() => void) | null = null;
  private chatConnectionRevision = 0;
  private latestChatMessages: State['messages'] = [];
  private confirmedChatMessages = new Map<string, State['messages'][number]>();
  private chatHeartbeat: ReturnType<typeof setInterval> | null = null;
  onChat: (messages: State['messages']) => void = () => {};
  onChatStatus: (ready: boolean) => void = () => {};
  onState: (state: State) => void = () => {};
  onStatus: (ready: boolean, message: Notice, requiresSessionLogin?: boolean) => void = () => {};
  async request(path: string, body?: unknown, currentRequestMethod?: "GET" | "POST" | "PUT", accessToken=this.tokens?.access_token, {retryProxy = true} = {}): Promise<any> {
    const sessionRevision=this.sessionRevision;
    const controller = new AbortController();
    // UI 정리보다 로그아웃이 먼저 시작될 수 있다. 이전 세션의 알림만 취소하고 명령은 유지한다.
    if (path === PARCEL_NOTICE_PATH) {
      if (this.stopped) throw new LocalizedError('network.sessionChanged');
      this.parcelNoticeRequests.add(controller);
    }
    // 개발 API 교체 중 프록시가 소켓을 계속 열어 두어도 티켓만 짧게 기다린다.
    const localProxy = import.meta.env.DEV && !API_BASE;
    const requestTimeout = localProxy && path === REALTIME_TICKET_PATH ? DEV_TICKET_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
    const timeout = setTimeout(() => controller.abort(), requestTimeout);
    try {
      const options: RequestInit = {
        method: currentRequestMethod ?? (body === undefined ? "GET" : "POST"),
        headers: {
          "Content-Type": "application/json",
          "X-Slime-Protocol": "2",
          ...(accessToken
            ? { Authorization: `Bearer ${accessToken}` }
            : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      };
      const read = async () => {
        const currentApiResponse = await fetch(API_BASE + path, options);
        if (path === GAME_API_PATH.logout && currentApiResponse.status === 204) return {};
        if (path === GAME_API_PATH.communityLogin && currentApiResponse.status === 401)
          throw new LocalizedError("auth.invalidLocalCredentials");
        return readApiResponse(currentApiResponse, getLocale(), path === GAME_STATE_PATH ? API_RESPONSE_KIND.state : API_RESPONSE_KIND.message);
      };
      let currentResponseValue;
      let currentRequestStarted: number;
      for (let attempt = 0; ; attempt++) {
        currentRequestStarted = performance.now();
        try {
          currentResponseValue = await read();
          break;
        } catch (error) {
          if (!localProxy || controller.signal.aborted) throw error;
          const retry = retryProxy && canRetryProxyRequest(path, options.method, error);
          if (retry && sessionRevision !== this.sessionRevision) throw new LocalizedError("network.sessionChanged");
          if (!retry || attempt >= 8) {
            if (!(error instanceof TypeError)) throw error;
            const messages = {
              ko: "개발 서버 연결이 끊겼습니다. 다시 시도하기 전에 진행 상태를 확인하세요.",
              en: "The development server connection was interrupted. Check progress before retrying.",
            };
            throw new ApiError(GAME_ERROR_CODE.proxyInterrupted, messages[getLocale()], 0, messages);
          }
          await new Promise(resolve => setTimeout(resolve, Math.min(250 * 2 ** attempt, 2000)));
          if (retry && sessionRevision !== this.sessionRevision) throw new LocalizedError("network.sessionChanged");
          if (controller.signal.aborted) throw error;
        }
      }
      const currentResponseState=path===GAME_STATE_PATH?currentResponseValue:currentResponseValue?.state;
      if(currentResponseState&&typeof currentResponseState==='object')this.stateRequestStarted.set(currentResponseState,currentRequestStarted);
      return currentResponseValue;
    } catch (error) {
      // 전송 취소는 서버의 명령 취소·실패 확정을 뜻하지 않는다.
      if (controller.signal.aborted && sessionRevision !== this.sessionRevision)
        throw new LocalizedError('network.sessionChanged');
      if (controller.signal.aborted) throw new LocalizedError(REQUEST_TIMEOUT_NOTICE);
      if (!this.stopped && sessionRevision===this.sessionRevision && error instanceof ApiError && requiresSessionLoginForCode(error.code)) {
        this.disconnect(); this.onStatus(false, error, true);
      }
      throw error;
    } finally {
      this.parcelNoticeRequests.delete(controller);
      clearTimeout(timeout);
    }
  }

  // 최초 캐릭터가 없는 동안에는 소켓이나 게임 요청에 토큰을 노출하지 않는다.
  private pendingDevelopmentLogin: Tokens | null = null;

  // 로그인 완료 후에는 메모리에만 유지한다. 게임 시작 전에는 소켓·복구·게임 상태 조회에 쓰지 않는다.
  private welcomeAccount: {grant: AccountGrant; expiresAt: number} | null = null;

  get welcomeExpiresAt() {
    return this.welcomeAccount?.expiresAt ?? 0;
  }

  get communityAccessToken() {
    if (usesLocalCognito) return undefined;
    if (usesDevelopmentAccounts) requireLocalAccountOrigin();
    if (this.welcomeAccount)
      return this.welcomeExpiresAt > Date.now() ? this.welcomeAccount.grant.access_token : undefined;
    return this.stopped ? undefined : this.tokens?.access_token;
  }

  // 로컬 발급자에서 커뮤니티용 증명을 따로 받는다. 게임 입장용 인증권과 갱신 토큰은 넘기지 않는다.
  async requestCommunityAccessToken(): Promise<string | undefined> {
    if (!usesLocalCognito) return this.communityAccessToken;
    requireLocalAccountOrigin();
    const revision = this.sessionRevision;
    const account = this.welcomeAccount;
    if (account && account.expiresAt <= Date.now()) return undefined;
    const refresh = account ? account.grant.refresh_token : !this.stopped && this.tokens?.refresh_token;
    if (!refresh) return undefined;
    const proof = await requestCognitoTokens(currentProviderDomain, currentClientIdentifier,
      {grant_type:REFRESH_GRANT, refresh_token:refresh});
    if (revision !== this.sessionRevision || (account && account.expiresAt <= Date.now())) return undefined;
    return proof.access_token;
  }

  private rememberAccount(grant: AccountGrant, revision: number) {
    if (revision !== this.sessionRevision) return false;
    if (!grant.access_token || !Number.isFinite(grant.expires_in) || grant.expires_in <= 0)
      throw new LocalizedError("auth.invalidAccountSession");
    this.welcomeAccount = {grant, expiresAt: Date.now() + grant.expires_in * 1000};
    return true;
  }

  async authenticateDevelopmentAccount(loginAccountName: string, loginAccountPassword: string) {
    requireLocalAccountOrigin();
    if (!usesDevelopmentAccounts) throw new LocalizedError("auth.localOriginRequired");
    const currentLoginRevision = this.beginLoginAttempt();
    const currentLoginGrant = await this.request(GAME_API_PATH.communityLogin,
      {login_name: loginAccountName, password: loginAccountPassword}, "POST");
    if (!currentLoginGrant.user_id) throw new LocalizedError("auth.invalidAccountSession");
    return this.rememberAccount({...currentLoginGrant, refresh_token: ""}, currentLoginRevision);
  }

  async loginDevelopmentAccount(loginAccountName: string, loginAccountPassword: string) {
    if (!await this.authenticateDevelopmentAccount(loginAccountName, loginAccountPassword)) return false;
    return this.startAuthenticatedGame();
  }

  private beginLoginAttempt(): number {
    this.disconnect();
    this.tokens = null;
    this.state = null;
    return this.sessionRevision;
  }

  // 호출자가 응답 세대와 플레이어를 확인한 뒤에만 상태를 공개하고 실시간 연결을 시작한다.
  private async activatePlayerSession(verifiedPlayerTokens: Tokens, verifiedGameState: State) {
    this.acceptServerTimestamp(verifiedGameState);
    this.welcomeAccount = null;
    this.tokens = verifiedPlayerTokens;
    this.state = verifiedGameState;
    this.onState(verifiedGameState);
    this.stopped = false;
    this.scheduleRefresh();
    await this.connect();
  }

  private async acceptDevelopmentGrant(currentLoginGrant: Pick<Tokens, "access_token" | "expires_in" | "user_id">,
      currentLoginRevision: number, refreshToken = "") {
    if (currentLoginRevision !== this.sessionRevision) return false;
    if (typeof currentLoginGrant.access_token !== "string" || !currentLoginGrant.access_token ||
        !currentLoginGrant.user_id || !(currentLoginGrant.expires_in > 0))
      throw new LocalizedError("auth.invalidAccountSession");
    const currentAccountTokens = {access_token: currentLoginGrant.access_token, refresh_token: refreshToken,
      user_id: currentLoginGrant.user_id, expires_in: currentLoginGrant.expires_in};
    try {
      return await this.enterDevelopmentSession(currentAccountTokens, currentLoginRevision);
    } catch (currentLoginError) {
      if (currentLoginRevision !== this.sessionRevision) return false;
      if (!(currentLoginError instanceof ApiError && currentLoginError.code === PLAYER_REQUIRED_CODE)) throw currentLoginError;
      this.pendingDevelopmentLogin = currentAccountTokens;
      return "create" as const;
    }
  }

  async createDevelopmentPlayer(nickname: string) {
    requireLocalAccountOrigin();
    const currentAccountTokens = this.pendingDevelopmentLogin;
    if (!currentAccountTokens) throw new LocalizedError("auth.invalidAccountSession");
    const currentLoginRevision = this.sessionRevision;
    await this.request(GAME_API_PATH.createPlayer, {nickname: nickname.trim(), expectedVersion: 0,
      requestId: crypto.randomUUID()}, "POST", currentAccountTokens.access_token);
    if (currentLoginRevision !== this.sessionRevision) return false;
    if (!await this.enterDevelopmentSession(currentAccountTokens, currentLoginRevision)) return false;
    if (currentLoginRevision !== this.sessionRevision) return false;
    if (this.state?.me.mode === PLAYER_GAME_MODE.lobby) await this.command(ENTER_WORLD_PATH);
    return currentLoginRevision === this.sessionRevision;
  }

  // 상태가 차단된 경우에만 같은 인증권의 선택 캐릭터와 명단을 대조한다. 확인하지 못하면 원래 오류를 유지한다.
  private async requestLoginGameState(accessToken: string, loginRevision: number,
      issuedGeneration: number, selectedProfile?: {user_id:string; generation:number}) {
    try {
      return await this.request(GAME_STATE_PATH, undefined, "GET", accessToken);
    } catch (stateRequestError) {
      if (!(stateRequestError instanceof ApiError) || stateRequestError.status !== 403 ||
          stateRequestError.code !== WORLD_UNAVAILABLE || loginRevision !== this.sessionRevision ||
          !Number.isSafeInteger(issuedGeneration)) throw stateRequestError;
      const currentPlayerProfile = selectedProfile ?? await this.request(
        GAME_API_PATH.profile, undefined, "GET", accessToken).catch(() => null);
      if (loginRevision !== this.sessionRevision || !isValidPlayerSession(currentPlayerProfile) ||
          currentPlayerProfile.generation !== issuedGeneration) throw stateRequestError;
      const currentCharacterRoster = await this.request(
        GAME_API_PATH.switchStoryCharacter, undefined, "GET", accessToken).catch(() => null);
      if (loginRevision !== this.sessionRevision || currentCharacterRoster?.generation !== issuedGeneration ||
          currentCharacterRoster.playerId !== currentPlayerProfile.user_id ||
          !Array.isArray(currentCharacterRoster.characters)) throw stateRequestError;
      for (const currentCharacterChoice of currentCharacterRoster.characters) {
        if (currentCharacterChoice?.selected === true && currentCharacterChoice.dedicated === true &&
            currentCharacterChoice[STORY_CHARACTER_TARGET_KEY] === currentPlayerProfile.user_id &&
            currentCharacterChoice.worldSeries?.transitionPending === true)
          throw new LocalizedError("auth.seasonTransitionPending");
      }
      throw stateRequestError;
    }
  }

  private async enterDevelopmentSession(currentAccountTokens: Tokens, currentLoginRevision: number) {
    const currentAccessToken = currentAccountTokens.access_token;
    const currentPlayerSession = await this.request(GAME_API_PATH.profile, undefined, "GET", currentAccessToken);
    if (currentLoginRevision !== this.sessionRevision) return false;
    const currentGameState = await this.requestLoginGameState(currentAccessToken, currentLoginRevision,
      currentPlayerSession?.generation, currentPlayerSession);
    if (currentLoginRevision !== this.sessionRevision) return false;
    if (!matchesSelectedPlayerSession(currentPlayerSession, currentGameState))
      throw new LocalizedError("auth.invalidAccountSession");
    this.pendingDevelopmentLogin = null;
    await this.activatePlayerSession({...currentAccountTokens, user_id: currentPlayerSession.user_id}, currentGameState);
    return currentLoginRevision === this.sessionRevision;
  }

  async authenticateWithCognito(exchange: CognitoExchange) {
    const revision = this.beginLoginAttempt();
    try {
      if (usesLocalCognito) requireLocalAccountOrigin();
      const grant = await requestCognitoTokens(currentProviderDomain, currentClientIdentifier,
        {grant_type:"authorization_code", redirect_uri:location.origin + AUTH_CALLBACK, ...exchange});
      return this.rememberAccount(grant, revision);
    } catch (error) {
      if (revision !== this.sessionRevision) return false;
      throw error;
    }
  }

  // 게임 진입까지 요청한 기존 클라이언트 호출을 유지한다. 시작 화면은 두 단계를 따로 호출한다.
  async loginWithCognito(exchange: CognitoExchange): Promise<boolean | "create"> {
    if (!await this.authenticateWithCognito(exchange)) return false;
    return this.startAuthenticatedGame();
  }

  async startAuthenticatedGame(): Promise<boolean | "create"> {
    const account = this.welcomeAccount;
    const revision = this.sessionRevision;
    const remaining = Math.floor((this.welcomeExpiresAt - Date.now()) / 1000);
    if (!account || remaining <= 0) throw new LocalizedError("auth.requestExpired");
    const tokens = {...account.grant, expires_in: remaining};
    try {
      if (usesLocalCognito || usesDevelopmentAccounts) {
        requireLocalAccountOrigin();
        // 로컬 인증권은 한 번만 교환한다. 프로필 조회만 실패하면 교환한 세션으로 재시도한다.
        if (!tokens.user_id) {
          const session = await this.request(LOCAL_SESSION_PATH, {}, "POST", tokens.access_token);
          if (!this.rememberAccount({...session, refresh_token: tokens.refresh_token}, revision)) return false;
          return await this.acceptDevelopmentGrant(session, revision, tokens.refresh_token);
        }
        return await this.acceptDevelopmentGrant({...tokens, user_id: tokens.user_id}, revision, tokens.refresh_token);
      }
      const session=await this.request(GAME_API_PATH.session,{}, "POST", tokens.access_token);
      if (revision!==this.sessionRevision) return false;
      const state=await this.requestLoginGameState(tokens.access_token, revision, session?.generation);
      if (revision!==this.sessionRevision) return false;
      // 인증 응답은 계정을 가리킨다. 선택 캐릭터가 다르면 같은 토큰의 프로필을 확인한 뒤 연결한다.
      if (!isValidPlayerSession(session))
        throw new ApiError(GAME_ERROR_CODE.invalidResponse,"로그인 세션이 올바르지 않습니다.",502);
      let selectedPlayerSession = session;
      if (session.user_id !== state?.me?.id) {
        selectedPlayerSession = await this.request(GAME_API_PATH.profile, undefined, "GET", tokens.access_token);
        if (revision !== this.sessionRevision) return false;
      }
      if (!matchesSelectedPlayerSession(selectedPlayerSession, state) || session.generation !== state.generation)
        throw new ApiError(GAME_ERROR_CODE.invalidResponse,"로그인 세션과 게임 상태가 일치하지 않습니다.",502);
      await this.activatePlayerSession({...tokens,user_id:state.me.id}, state);
      return revision===this.sessionRevision;
    } catch (error) {
      if (revision!==this.sessionRevision) return false;
      throw error;
    }
  }
  private scheduleRefresh() {
    if (usesDevelopmentAccounts) return;
    const sessionRevision=this.sessionRevision;
    if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(
      async () => {
        if (this.stopped || sessionRevision!==this.sessionRevision) return;
        this.refreshTimer=null;
        await this.refreshTokens();
      },
      Math.max(1000, (this.tokens?.expires_in ?? 900) * 800),
    );
  }
  private refreshTokens(): Promise<boolean> {
    if (usesDevelopmentAccounts) return Promise.resolve(!this.stopped && !!this.tokens);
    if (this.refreshRequest) return this.refreshRequest;
    const sessionRevision=this.sessionRevision;
    const request=(async () => {
      if (this.stopped || !this.tokens) return false;
      try {
        if (usesLocalCognito) requireLocalAccountOrigin();
        const tokens = await requestCognitoTokens(currentProviderDomain, currentClientIdentifier,{
          grant_type:REFRESH_GRANT,
          refresh_token: this.tokens.refresh_token,
        });
        if (this.stopped || sessionRevision!==this.sessionRevision) return false;
        if (usesLocalCognito) {
          // 발급자 티켓은 연장 증명에만 쓰고 현재 게임 토큰과 캐릭터 세대를 유지한다.
          const renewed = await this.request(LOCAL_RENEW_PATH, {ticket: tokens.access_token});
          if (this.stopped || sessionRevision !== this.sessionRevision) return false;
          if (!Number.isFinite(renewed?.expires_in) || renewed.expires_in <= 0)
            throw new LocalizedError("auth.invalidAccountSession");
          this.tokens = {...this.tokens, refresh_token: tokens.refresh_token, expires_in: renewed.expires_in};
        } else {
          this.tokens={...this.tokens,...tokens};
        }
        this.refreshPending=false;
        this.scheduleRefresh();
        return true;
      } catch (e) {
        if (this.stopped || sessionRevision!==this.sessionRevision) return false;
        // 공급자 일시 장애 중에는 기존 세션을 보존하고 티켓보다 갱신을 먼저 재시도한다.
        if (e instanceof RetryableTokenError || e instanceof TypeError ||
            (usesLocalCognito && e instanceof ApiError && (e.status === 0 || e.status >= 500 || e.status === 429 || e.status === 408)) ||
            (usesLocalCognito && e instanceof LocalizedError && e.key === REQUEST_TIMEOUT_NOTICE) ||
            (e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError'))) {
          this.refreshPending=true;
          this.recoverConnection();
          return false;
        }
        this.disconnect();
        this.onStatus(false, e as Error, true);
        return false;
      }
    })();
    this.refreshRequest=request;
    void request.finally(() => { if (this.refreshRequest===request) this.refreshRequest=null; });
    return request;
  }
  resumeSession(): Promise<void> {
    if (this.stopped || !this.tokens) return Promise.resolve();
    if (this.resumeRequest) return this.resumeRequest;
    const revision=this.sessionRevision;
    // 절전 중 살아 있는 것처럼 보이는 소켓도 폐기하고 서버 승인 뒤 조작을 연다.
    this.connectionAttempt++;
    this.releaseRealtimeSocket();
    if (this.reconnectTimer!==null) clearTimeout(this.reconnectTimer);
    this.reconnectTimer=null;
    this.stopActivity?.();this.stopActivity=null;
    this.disconnectChat();
    this.onStatus(false,this.currentRecoveryNotice());
    const request=(async () => {
      if (!await this.refreshTokens() || this.stopped || revision!==this.sessionRevision) return;
      await this.connect();
    })();
    this.resumeRequest=request;
    void request.finally(() => { if (this.resumeRequest===request) this.resumeRequest=null; });
    return request;
  }
  // 회복 시각이 지나면 서버 잔액을 다시 읽는다. 이동·세션 전환 중 도착한 이전 응답은 버린다.
  async refreshFieldPoints(before: State) {
    if (this.state !== before) return;
    const latest: State = await this.request(GAME_STATE_PATH);
    if (this.state === before && latest.me.id === before.me.id && latest.generation === before.generation)
      this.applyState(latest);
  }

  accept(state: State) {
    this.applyState(state);
  }

  // 재접속 첫 전체 상태나 이동 복구 조회에서만 서버가 되돌린 필드 순번을 채택한다.
  // 조회 도중 이벤트나 명령이 적용됐으면 일반 순번 검사를 유지한다.
  acceptTravelSnapshot(state: State, before: State) {
    if (!this.state || state.me.id !== before.me.id || this.state.me.id !== before.me.id) return;
    if (this.state !== before && state.generation === this.state.generation
        && state.epoch === this.state.epoch) {
      const rolledBack = before.generation === this.state.generation && before.epoch === this.state.epoch
        && this.state.cursor < before.cursor;
      if (rolledBack || state.cursor <= this.state.cursor) return;
    }
    const resetCursor = this.state === before && state.generation === before.generation
      && state.epoch === before.epoch && state.location.id === before.location.id
      && state.me.id === before.me.id && state.me.mode === FIELD_MODE && before.me.mode === FIELD_MODE
      && state.map?.id === before.map?.id && state.cursor < before.cursor
      && Number.isSafeInteger(state.cursor) && state.cursor >= 0;
    this.applyState(state, resetCursor);
  }

  private applyState(state: State, resetCursor = false) {
    if (state.protocolVersion !== 2)
      throw new LocalizedError("network.protocol");
    if (this.state && state.generation < this.state.generation) return;
    if (
      this.state &&
      state.generation === this.state.generation &&
      (state.epoch < this.state.epoch ||
        (!resetCursor && state.epoch === this.state.epoch && state.cursor < this.state.cursor))
    )
      return;
    if (this.state && chatSessionKey(state) !== chatSessionKey(this.state)) this.disconnectChat();
    if (resetCursor) this.clearStreamTracking();
    this.acceptServerTimestamp(state);
    this.state = state;
    if (!this.isBehindHead()) this.clearProgress();
    this.onState(state);
  }
  async command(path: string, body: Record<string, unknown> = {}, {callerHandlesConflict = false, retryLostResponse = true} = {}) {
    if (!this.state) throw new LocalizedError("network.stateRequired");
    const revision=this.sessionRevision;
    const assertCurrent=()=>{
      if (revision!==this.sessionRevision) throw new LocalizedError('network.sessionChanged');
    };
    // 연결 교체 후에는 이전 소켓에서 시작한 명령을 새 연결에 다시 제출하지 않는다.
    const originalChatRevision = this.chatConnectionRevision;
    const commandConnectionAttempt = this.connectionAttempt;
    const commandOriginSocket = this.socket;
    const commandConnectionUnchanged = () => commandConnectionAttempt === this.connectionAttempt &&
      commandOriginSocket === this.socket;
    const selectedStep = path === STORY_COMMAND_PATH ? garamStep(this.state.me.storyPrologue) : undefined;
    const interaction = selectedStep?.op === STORY_STEP_OPERATION.interact &&
      !!selectedStep.action && selectedStep.action === body.action;
    // 첫 생존 응답에서 회복 정산이 확인되면 뒤따르는 필드 이벤트보다 먼저 입장하지 않는다.
    if (interaction || (path === ENTER_WORLD_PATH && this.isBehindHead())) {
      const selected = this.state;
      const latest: State = await this.request(GAME_STATE_PATH);
      assertCurrent();
      if (latest.me.id !== selected.me.id || latest.generation !== selected.generation)
        throw new LocalizedError('network.sessionChanged');
      this.accept(latest);
      if ((interaction && !commandConnectionUnchanged()) || this.isBehindHead() || !canRepeatSelection(path, body, selected, this.state, {requireNewVersion:false}))
        throw new ApiError(STALE_STATE, selectionChanged[getLocale()], 409, selectionChanged);
    }
    const before = this.state;
    const payload = {
      ...body,
      requestId: crypto.randomUUID(),
      expectedVersion: path.includes(BATTLE_PATH_SEGMENT)
        ? this.state.battle?.version
        : this.state.me.version,
    };
    let result;
    try {
      result = await this.request(path, payload);
    } catch (e) {
      // 만료 처리로 연결이 닫혔을 때는 원래 안내를 세대 변경 오류로 덮지 않는다.
      if (this.stopped && e instanceof ApiError && requiresSessionLoginForCode(e.code)) throw e;
      assertCurrent();
      // 정찰 응답 유실은 읽기로만 확인한다. 같은 버전의 필드 갱신은 정산 근거가 아니다.
      const isScoutConflict=e instanceof ApiError && e.status===409 &&
        (e.code===STALE_STATE || e.code===VERSION_CONFLICT || e.code===GAME_ERROR_CODE.scoutOutOfRange);
      if (path===GAME_API_PATH.scout && (isScoutConflict || !(e instanceof ApiError))) {
        const unknownScoutResult=()=>new LocalizedError('field.scoutUncertain');
        const currentScoutState=this.state;
        if (!currentScoutState || this.stopped || !commandConnectionUnchanged() ||
            currentScoutState.me.id!==before.me.id || currentScoutState.generation!==before.generation ||
            currentScoutState.epoch!==before.epoch) throw e;
        if (currentScoutState.me.version>before.me.version) throw isScoutConflict ? e : unknownScoutResult();
        const latestScoutState:State=await this.request(GAME_STATE_PATH).catch(stateLookupError=>{
          assertCurrent();
          if (isScoutConflict || this.stopped || !commandConnectionUnchanged() ||
              (stateLookupError instanceof ApiError && requiresSessionLoginForCode(stateLookupError.code))) throw stateLookupError;
          throw unknownScoutResult();
        });
        assertCurrent();
        if (commandConnectionUnchanged() && latestScoutState.me.id===before.me.id &&
            latestScoutState.generation===before.generation && latestScoutState.epoch===before.epoch &&
            this.state?.me.id===before.me.id && this.state.generation===before.generation &&
            this.state.epoch===before.epoch && latestScoutState.me.version>=this.state.me.version &&
            !staleScoutSnapshot(this.state,latestScoutState))
          this.accept(latestScoutState);
        throw isScoutConflict ? e : unknownScoutResult();
      }
      if (e instanceof ApiError) {
        if (!this.stopped && requiresCommandRecovery(path, e)) this.recoverConnection();
        // 자동 행동이 먼저 반영되면 현재 전투를 다시 보여 주되 다른 턴에 해제 명령을 보내지 않는다.
        if (!callerHandlesConflict && rejectedAutoStop(path, body, e)) {
          let latest: State;
          try {
            latest = await this.request(GAME_STATE_PATH, undefined, undefined, undefined, {retryProxy: false});
          } catch (failure) {
            assertCurrent();
            if (failure instanceof ApiError && requiresSessionLoginForCode(failure.code)) throw failure;
            const messages = {
              ko:'자동 전투 상태를 확인하지 못했습니다. 다시 연결한 뒤 자동 설정을 확인하세요.',
              en:'Could not check auto battle. Reconnect and check the setting.',
            };
            throw new ApiError(e.code, messages[getLocale()], e.status, messages);
          }
          assertCurrent();
          if (!this.state || [latest, this.state].some(snapshot =>
              snapshot.me.id !== before.me.id || snapshot.generation !== before.generation))
            throw new LocalizedError('network.sessionChanged');
          this.accept(latest);
          throw autoStopNotice(e, this.state, (body.action as {battleId?: string}).battleId);
        }
        const staleSelection = isRejectedTravelSelection(path, e);
        // 휴식은 최신 상태만 반영하고 시작·종료를 자동 재전송하지 않는다.
        const staleRest = e.code === STALE_STATE && e.status === 409 &&
          (path === START_FIELD_REST || path === STOP_FIELD_REST);
        const staleTransfer = path === GAME_API_PATH.transitions && e.code === STALE_STATE && e.status === 409;
        const staleTrack = path === GAME_API_PATH.track && e.code === STALE_STATE && e.status === 409;
        if (!callerHandlesConflict && (e.code === VERSION_CONFLICT || staleSelection || staleRest || staleTrack || staleTransfer)) {
          const state=await this.request(GAME_STATE_PATH);
          assertCurrent();
          if ((staleSelection || staleRest || staleTrack || staleTransfer) && state.me.id !== before.me.id) throw new LocalizedError('network.sessionChanged');
          this.accept(state);
          // 출구나 도착 채널이 달라질 수 있어 맵 이동은 최신 위치 확인 후 직접 다시 선택한다.
          if (staleTransfer) throw new ApiError(e.code, mapTransitionChanged[getLocale()], e.status, mapTransitionChanged);
          // 같은 개체의 후속 흔적이라도 새로운 FP 사용은 직접 선택해야 한다.
          if (staleTrack) throw e;
          if (staleSelection && commandConnectionUnchanged() && this.state === state && canRepeatSelection(path, body, before, state)) {
            assertCurrent();
            const retried = await this.request(path, {...payload, expectedVersion: state.me.version})
              .catch(error => { assertCurrent(); throw selectionError(error); });
            assertCurrent();
            this.accept(retried.state);
            return retried;
          }
          if (staleSelection || staleRest) throw selectionError(e);
        }
        throw e;
      }
      if (interaction) {
        if (commandConnectionUnchanged()) this.recoverConnection();
        throw e;
      }
      if (!retryLostResponse || !commandConnectionUnchanged()) throw e;
      // 같은 연결에서만 동일 ID와 버전으로 한 번 재확인한다.
      result = await this.request(path, payload);
      if (path === GAME_API_PATH.reserveEncounter || (path === GAME_API_PATH.battleCommands &&
          (body.action as {type?: string} | undefined)?.type === BATTLE_ACTION_TYPE.ready)) {
        // 소켓 복구 뒤 원래 영수증으로 준비 화면을 다시 열지 않는다.
        const encounterSessionMatches = () => commandConnectionUnchanged() && this.state?.me.id === before.me.id &&
          this.state.generation === before.generation && this.state.epoch === before.epoch;
        assertCurrent();
        if (!encounterSessionMatches()) throw new LocalizedError('network.sessionChanged');
        const latestEncounterState: State = await this.request(GAME_STATE_PATH);
        assertCurrent();
        if (!encounterSessionMatches() || !this.state || !coversEncounterReceipt(this.state, result.state, latestEncounterState))
          throw new LocalizedError('network.sessionChanged');
        this.accept(latestEncounterState);
        return result;
      }
    }
    assertCurrent();
    // 추적 영수증은 재전송 때도 이전 위치를 포함하지 않는다. 현재 캐릭터의 상태만 다시 읽는다.
    if (path === GAME_API_PATH.track) {
      const latest: State = await this.request(GAME_STATE_PATH);
      assertCurrent();
      if (latest.me.id !== before.me.id || latest.generation !== before.generation)
        throw new LocalizedError('network.sessionChanged');
      result.state = latest;
    }
    if (path===GAME_API_PATH.scout) {
      const scoutReceiptState:State=result.state;
      if (!commandConnectionUnchanged() || this.state?.me.id!==before.me.id ||
          this.state.generation!==before.generation || scoutReceiptState.me.id!==before.me.id ||
          scoutReceiptState.generation!==before.generation) throw new LocalizedError('network.sessionChanged');
      if (needsScoutRefresh(this.state,scoutReceiptState)) {
        const latestScoutState:State=await this.request(GAME_STATE_PATH);
        assertCurrent();
        if (!commandConnectionUnchanged() || this.state.me.id!==before.me.id ||
            this.state.generation!==before.generation || this.state.epoch!==before.epoch ||
            !coversScoutReceipt(this.state,latestScoutState,scoutReceiptState)) throw new LocalizedError('field.scoutUncertain');
        this.accept(latestScoutState);
      } else if (!staleScoutSnapshot(this.state,scoutReceiptState)) this.accept(scoutReceiptState);
    } else this.accept(result.state);
    if (path === GAME_API_PATH.messages && result.ok === true && typeof result.messageId === 'string' &&
        result.messageId && typeof body.text === 'string' && before.me.name && this.state &&
        originalChatRevision === this.chatConnectionRevision && chatSessionKey(before) === chatSessionKey(this.state) &&
        !this.latestChatMessages.some(message => message.id === result.messageId)) {
      // 성공 영수증에 본문과 시각이 없어 같은 방의 실시간 원문이 도착할 때까지만 보완한다.
      this.confirmedChatMessages.set(result.messageId, {
        id:result.messageId, name:before.me.name, text:body.text, at:result.state.serverTime,
      });
      this.publishChatMessages();
    }
    return result;
  }
  async connect() {
    if (this.stopped) return;
    const attempt=++this.connectionAttempt;
    let ticketRequestStart: number | undefined;
    const connectionTraceLog = this.connectionRecoveryTrace;
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.reconnectTimer=null;
    try {
      if ((this.refreshPending || this.refreshRequest) && !await this.refreshTokens()) return;
      if (this.stopped || attempt!==this.connectionAttempt) return;
      ticketRequestStart = performance.now();
      connectionTraceLog.beginConnectionAttempt();
      const { ticket, resumeSupported, ackSupported } = await this.request(REALTIME_TICKET_PATH, {});
      connectionTraceLog.recordConnectionStage(CONNECTION_RECOVERY_STAGE.ticket, ticketRequestStart);
      ticketRequestStart = undefined;
      if (this.stopped || attempt!==this.connectionAttempt) return;
      this.releaseRealtimeSocket();
      const url = new URL(`${API_BASE}${REALTIME_STREAM_PATH}`, location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(url);
      this.socket = ws;
      let lastResponseAt = performance.now();
      let socketOpenedAt = lastResponseAt;
      let verified = false;
      // 승인 전에는 조작이 잠겨 있으므로 응답 없는 연결을 빨리 교체한다.
      // 승인 뒤에는 기존 생존 확인 주기와 응답 기한을 유지한다.
      let nextHeartbeatAt = lastResponseAt + HEARTBEAT_MS;
      this.heartbeatTimer = setInterval(() => {
        if (this.socket !== ws || this.stopped) return;
        const now = performance.now();
        const deadline = verified ? SOCKET_RESPONSE_TIMEOUT_MS : SOCKET_APPROVAL_TIMEOUT_MS;
        if (now - lastResponseAt >= deadline) {
          this.reconnectSocket(ws, RECONNECT_NOTICE);
          return;
        }
        if (verified && now >= nextHeartbeatAt && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({type: SOCKET_FRAME_TYPE.heartbeat}));
          nextHeartbeatAt = now + HEARTBEAT_MS;
        }
      }, SOCKET_APPROVAL_TIMEOUT_MS);
      let resume: Pick<State, 'generation' | 'epoch' | 'cursor'> | undefined;
      let resumeState: State | null = null;
      ws.onopen = () => {
        if (this.socket !== ws || this.stopped) return;
        socketOpenedAt = performance.now();
        connectionTraceLog.recordConnectionStage(CONNECTION_RECOVERY_STAGE.socket, lastResponseAt);
        if (resumeSupported === true && this.state) {
          resumeState = this.state;
          if (!needsTownSnapshot(this.state)) {
            const {generation, epoch, cursor} = this.state;
            resume = {generation, epoch, cursor};
          }
        }
        ws.send(JSON.stringify({ticket, protocolVersion: REALTIME_PROTOCOL_VERSION, ...(resume ? {resume} : {})}));
      };
      ws.onmessage = (e) => {
        if (this.socket !== ws) return;
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === STREAM_MESSAGE_TYPE.snapshot || msg.type === STREAM_MESSAGE_TYPE.state || msg.type === STREAM_MESSAGE_TYPE.resumed) {
            const stateSyncStart = performance.now();
            if (msg.type === STREAM_MESSAGE_TYPE.resumed) {
              if (!resume || !this.state || msg.generation !== resume.generation
                  || msg.epoch !== resume.epoch || msg.cursor !== resume.cursor)
                throw new Error('복구 승인 순번이 요청과 다릅니다.');
            } else {
              if (msg.type === STREAM_MESSAGE_TYPE.state && this.state && msg.state.generation === this.state.generation
                  && msg.state.epoch === this.state.epoch && msg.state.cursor > this.state.cursor + 1)
                throw new Error('실시간 상태 순번이 누락되었습니다.');
              if (!verified && msg.type === STREAM_MESSAGE_TYPE.snapshot && resumeState) {
                this.acceptTravelSnapshot(msg.state, resumeState);
              } else {
                this.accept(msg.state);
              }
            }
            if (!verified) {
              connectionTraceLog.recordConnectionStage(CONNECTION_RECOVERY_STAGE.approved, socketOpenedAt);
              connectionTraceLog.recordConnectionStage(CONNECTION_RECOVERY_STAGE.synced, stateSyncStart);
              this.serverRestartPending = false;
            }
            // 승인 직후 맵 로딩이 타이머를 지연시켜도 연결 기한부터 갱신한다.
            if (!verified && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({type: SOCKET_FRAME_TYPE.heartbeat}));
            if (ackSupported === true) this.queueAcknowledgement(msg.type === STREAM_MESSAGE_TYPE.resumed ? msg : msg.state, ws);
            resumeState = null;
            this.ticketRefreshUsed=false;
            this.attempts = 0;
            this.onStatus(true, {key: "network.connected"});
            if (!this.stopActivity) this.stopActivity = watchUserActivity(document, () => {
              if (this.socket?.readyState === WebSocket.OPEN)
                this.socket.send(JSON.stringify({type: "activity"}));
            });
            lastResponseAt = performance.now();
            verified = true;
          } else if (msg.type === SOCKET_FRAME_TYPE.heartbeat) {
            this.observeHead(msg.epoch, msg.cursor, ws);
            if (verified) lastResponseAt = performance.now();
          } else if (msg.type === SOCKET_FRAME_TYPE.error) {
            const message = readApiMessage(msg, getLocale());
            if (message === undefined) throw new Error("API 오류 안내가 누락되었습니다.");
            const requiresSessionLogin = requiresSessionLoginForCode(msg.code);
            const error = new ApiError(msg.code ?? REQUEST_FAILED, message, 0, msg.messages);
            if (requiresSessionLogin) {
              this.onStatus(false, error, true);
              this.disconnect();
            } else {
              // 오류 뒤 생존 응답만 계속되면 입력 승인이 오지 않으므로 새 연결에서 복구한다.
              this.reconnectSocket(ws, error);
            }
          }
        } catch {
          this.reconnectSocket(ws, {key: "network.invalidMessage"});
        }
      };
      ws.onclose = event => {
        if (this.socket !== ws || this.stopped) return;
        if (event?.code === SERVICE_RESTART_CLOSE_CODE) this.serverRestartPending = true;
        this.reconnectSocket(ws, this.currentRecoveryNotice(), event?.code);
      };
      ws.onerror = () => this.reconnectSocket(ws, RECONNECT_NOTICE);
    } catch (e) {
      if (this.stopped || attempt!==this.connectionAttempt) return;
      if (ticketRequestStart !== undefined)
        connectionTraceLog.recordConnectionStage(CONNECTION_RECOVERY_STAGE.ticketFailed, ticketRequestStart);
      // 갱신 후에도 인증이 거절되면 반복하지 않는다. 세션 만료·유휴 종료는 즉시 존중한다.
      if (e instanceof ApiError && e.status === 401 && !requiresSessionLoginForCode(e.code)
          && this.tokens?.refresh_token && !this.ticketRefreshUsed) {
        this.ticketRefreshUsed=true;
        this.refreshPending=true;
        this.recoverConnection();
        return;
      }
      const requiresSessionLogin = e instanceof ApiError && (e.status === 401 || requiresSessionLoginForCode(e.code));
      // 재접속 티켓을 다시 요청하는 동안 전송 오류가 복구 안내를 덮지 않게 한다.
      const temporaryFailure = e instanceof TypeError ||
        (e instanceof LocalizedError && e.key === REQUEST_TIMEOUT_NOTICE) ||
        (e instanceof ApiError && (e.code === GAME_ERROR_CODE.proxyInterrupted ||
          (e.status >= 500 && retryableServiceErrors.has(e.code))));
      this.onStatus(false, temporaryFailure && !requiresSessionLogin
        ? this.currentRecoveryNotice() : e as Error, requiresSessionLogin);
      if (requiresSessionLogin) this.disconnect();
      else this.retry();
    }
  }
  private recoverConnection() {
    this.connectionAttempt++;
    const notice = this.currentRecoveryNotice();
    if (this.socket) this.reconnectSocket(this.socket, notice);
    else {
      this.onStatus(false, notice);
      this.retry();
    }
  }
  private reconnectSocket(socket: WebSocket, notice: Notice, socketCloseCode?: number) {
    if (this.socket !== socket || this.stopped) return;
    this.connectionRecoveryTrace.recordConnectionStage(CONNECTION_RECOVERY_STAGE.interrupted, undefined, socketCloseCode);
    this.socket = null;
    this.clearHeartbeat();
    this.onStatus(false, notice === RECONNECT_NOTICE ? this.currentRecoveryNotice() : notice);
    // 이전 연결의 close 응답을 기다리지 않고 현재 cursor로 복구한다.
    socket.close();
    this.retry();
  }
  private retry() {
    if (this.stopped) return;
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(
      () => void this.connect(),
      Math.min(RECONNECT_MAX_MS, 500 * 2 ** this.attempts++) +
        Math.random() * 300,
    );
  }
  // 전투 전환 직후 티켓이 화면보다 앞설 수 있다. 방이 바뀌면 새 ChatGate가 연결한다.
  async connectCurrentChatRoom(isGateActive: () => boolean) {
    const initialChatState = this.state;
    const initialSessionRevision = this.sessionRevision;
    try {
      await this.connectChat();
    } catch (chatApprovalError) {
      if (!(chatApprovalError instanceof ChatRoomMismatchError) || !initialChatState) throw chatApprovalError;
      const stillSameGate = () => isGateActive() && !this.stopped && this.sessionRevision === initialSessionRevision &&
        this.state && chatSessionKey(this.state) === chatSessionKey(initialChatState);
      if (!stillSameGate()) throw chatApprovalError;
      await this.refreshFieldPoints(initialChatState);
      if (!stillSameGate()) throw chatApprovalError;
      // 동일한 방에서만 새 티켓 한 번으로 제한한다. 인증 오류와 잘못된 프레임은 재시도하지 않는다.
      await this.connectChat();
    }
  }

  connectChat(): Promise<void> {
    if (this.chatConnectionRequest) return this.chatConnectionRequest;
    if (this.chatSocket?.readyState === WebSocket.OPEN && this.chatHeartbeat !== null) return Promise.resolve();
    const pendingChatConnection = this.openChatConnection();
    this.chatConnectionRequest = pendingChatConnection;
    const clearPendingConnection = () => {
      if (this.chatConnectionRequest === pendingChatConnection) this.chatConnectionRequest = null;
    };
    void pendingChatConnection.then(clearPendingConnection, clearPendingConnection);
    return pendingChatConnection;
  }
  private async openChatConnection() {
    this.disconnectChat();
    const chatApprovalStart = performance.now();
    const currentChatRevision = this.chatConnectionRevision;
    const state = this.state;
    if (!state || this.stopped) throw new Error('세션이 없습니다.');
    const requestedChatSession = chatSessionKey(state);
    const isCurrentChatSession = () => !this.stopped && currentChatRevision === this.chatConnectionRevision &&
      this.state !== null && chatSessionKey(this.state) === requestedChatSession;
    const {ticket} = await this.request(CHAT_TICKET_PATH, {});
    if (!isCurrentChatSession()) throw new Error('채팅 연결 중 맵이 변경되었습니다.');
    const url = new URL(API_BASE + CHAT_SOCKET_PATH, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    this.chatSocket = socket;
    await new Promise<void>((resolve, reject) => {
      let ready = false;
      const rejectChatConnection = (currentConnectionError: unknown) => {
        clearTimeout(timeout);
        reject(currentConnectionError);
        if (this.chatSocket === socket) this.disconnectChat();
      };
      const timeout = setTimeout(() => rejectChatConnection(new LocalizedError('network.chatVerificationExpired')),
        CHAT_APPROVAL_TIMEOUT_MS);
      // 일부 환경에서는 close 이벤트가 늦게 도착한다. 방 전환 시 승인 타이머와 요청을 즉시 종료한다.
      this.cancelChatApproval = () => {
        clearTimeout(timeout);
        reject(new LocalizedError('network.chatVerificationExpired'));
      };
      socket.onopen = () => {
        if (this.chatSocket !== socket) return;
        if (!isCurrentChatSession()) {
          rejectChatConnection(new LocalizedError('network.sessionChanged'));
          return;
        }
        try {
          socket.send(JSON.stringify({ticket, protocolVersion: REALTIME_PROTOCOL_VERSION}));
        } catch (chatTicketSendError) {
          rejectChatConnection(chatTicketSendError);
        }
      };
      socket.onmessage = event => {
        if (this.chatSocket !== socket) return;
        try {
          const frame = JSON.parse(event.data);
          if (frame.type === SOCKET_FRAME_TYPE.error && requiresSessionLoginForCode(frame.code)) {
            const error = new ApiError(frame.code, readApiMessage(frame, getLocale()) ?? frame.code, 409, frame.messages);
            clearTimeout(timeout); reject(error); this.disconnect(); this.onStatus(false, error, true); return;
          }
          if (frame.type !== SOCKET_FRAME_TYPE.chat || frame.generation !== state.generation ||
              !Number.isSafeInteger(frame.epoch) || typeof frame.room !== 'string' || !frame.room || !Array.isArray(frame.messages))
            throw new LocalizedError('network.chatVerificationExpired');
          if (frame.epoch !== state.epoch || frame.room !== state.location.chatRoomId)
            throw new ChatRoomMismatchError();
          this.latestChatMessages = frame.messages;
          for (const message of this.latestChatMessages) this.confirmedChatMessages.delete(message.id);
          this.publishChatMessages();
          if (!ready) {
            this.connectionRecoveryTrace.recordConnectionStage(CONNECTION_RECOVERY_STAGE.chat, chatApprovalStart);
            ready = true;
            clearTimeout(timeout);
            this.cancelChatApproval = null;
            this.chatHeartbeat = setInterval(() => {
              if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({type: SOCKET_FRAME_TYPE.heartbeat}));
            }, HEARTBEAT_MS);
            this.onChatStatus(true); resolve();
          }
        } catch (error) { rejectChatConnection(error); }
      };
      socket.onclose = () => {
        clearTimeout(timeout);
        if (this.chatSocket === socket) this.disconnectChat();
        if (!ready) reject(new LocalizedError('network.chatVerificationExpired'));
      };
      socket.onerror = () => rejectChatConnection(new LocalizedError('network.chatVerificationExpired'));
    });
  }
  private publishChatMessages() {
    this.onChat([...this.latestChatMessages, ...this.confirmedChatMessages.values()]);
  }

  private disconnectChat() {
    this.latestChatMessages = [];
    this.confirmedChatMessages.clear();
    this.chatConnectionRevision += 1;
    this.cancelChatApproval?.();
    this.cancelChatApproval = null;
    this.chatConnectionRequest = null;
    if (this.chatHeartbeat) clearInterval(this.chatHeartbeat);
    this.chatHeartbeat = null;
    const socket = this.chatSocket; this.chatSocket = null;
    socket?.close();
    this.onChat([]); this.onChatStatus(false);
  }
  private queueAcknowledgement(mark: Pick<State, 'epoch' | 'cursor'>, socket: WebSocket) {
    const pending=this.pendingAck;
    if (!pending || mark.epoch>pending.epoch || mark.epoch===pending.epoch && mark.cursor>pending.cursor)
      this.pendingAck={epoch:mark.epoch,cursor:mark.cursor};
    if (this.ackTimer !== null) return;
    this.ackTimer=setTimeout(()=>{
      if (this.socket!==socket || this.stopped) return;
      const applied=this.pendingAck;
      this.ackTimer=null;this.pendingAck=null;
      if (applied && this.socket===socket && socket.readyState===WebSocket.OPEN && !this.stopped)
        socket.send(JSON.stringify({type:'ack',...applied}));
    },ACK_BATCH_MS);
  }
  private isBehindHead() {
    const head=this.progressHead,state=this.state;
    return !!head && !!state && head.generation===state.generation &&
      (head.epoch>state.epoch || head.epoch===state.epoch && head.cursor>state.cursor);
  }
  private clearProgress() {
    if (this.progressTimer !== null) clearTimeout(this.progressTimer);
    this.progressTimer=null;this.progressHead=null;
  }
  private observeHead(epoch: number, cursor: number, socket: WebSocket) {
    if (!Number.isSafeInteger(epoch) || !Number.isSafeInteger(cursor) || epoch<0 || cursor<0)
      throw new Error('생존 응답의 스트림 순번이 올바르지 않습니다.');
    if (!this.state) return;
    const head=this.progressHead;
    if (!head || head.generation!==this.state.generation || epoch>head.epoch || epoch===head.epoch && cursor>head.cursor)
      this.progressHead={generation:this.state.generation,epoch,cursor};
    if (!this.isBehindHead()) {this.clearProgress();return;}
    if (this.progressTimer !== null) return;
    // 생존 응답 바로 뒤에 오는 정상 이벤트를 기다린 뒤 누락이 남으면 복구한다.
    this.progressTimer=setTimeout(()=>{
      if (this.socket!==socket || this.stopped) return;
      const missing=this.isBehindHead();
      this.clearProgress();
      if (missing) this.reconnectSocket(socket, RECONNECT_NOTICE);
    },STREAM_PROGRESS_WAIT_MS);
  }
  private clearStreamTracking() {
    if (this.ackTimer !== null) clearTimeout(this.ackTimer);
    this.ackTimer=null;this.pendingAck=null;
    this.clearProgress();
  }
  private clearHeartbeat() {
    this.clearStreamTracking();
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
  // close 처리기가 동기 실행돼도 이전 소켓을 현재 연결로 판단하지 않게 먼저 분리한다.
  private releaseRealtimeSocket() {
    const previousRealtimeSocket = this.socket;
    this.socket = null;
    this.clearHeartbeat();
    previousRealtimeSocket?.close();
  }

  disconnect() {
    this.connectionRecoveryTrace = new ConnectionRecoveryTrace();
    this.serverRestartPending = false;
    this.pendingDevelopmentLogin = null;
    this.welcomeAccount = null;
    this.connectionAttempt++;this.sessionRevision++;
    this.refreshPending=false;this.ticketRefreshUsed=false;
    this.refreshRequest=null;this.resumeRequest=null;
    this.stopActivity?.(); this.stopActivity = null;
    this.disconnectChat();
    this.stopped = true;
    for (const request of this.parcelNoticeRequests) request.abort();
    this.parcelNoticeRequests.clear();
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
    this.reconnectTimer = null;
    this.refreshTimer = null;
    this.releaseRealtimeSocket();
  }
  async switchStoryCharacter(seasonId:string, mode:'SEASON'|'WORLD_STORY', nickname?:string) {
    return this.changeCharacter(GAME_API_PATH.switchStoryCharacter,{seasonId,mode,...(nickname?{nickname}:{})});
  }
  async deleteWorldCharacter(targetStoryPlayerId:string, confirmation:string) {
    return this.changeCharacter(GAME_API_PATH.deleteWorldCharacter,{[STORY_CHARACTER_TARGET_KEY]:targetStoryPlayerId,confirmation});
  }
  private async changeCharacter(path:string, fields:Record<string,string>) {
    if (!this.tokens || !this.state || this.stopped) throw new LocalizedError('network.sessionChanged');
    const body={fromPlayerId:this.state.me.id,generation:this.state.generation,...fields};
    const tokens=this.tokens;
    this.disconnect();
    const revision=this.sessionRevision;
    let failure:unknown;
    let session;
    try {
      session=await this.request(path,body,'POST');
    } catch (error) {
      // 전환 응답이 유실되어도 실제 선택된 캐릭터로 다시 연결한다.
      failure=error;
    }
    if (revision!==this.sessionRevision) return;
    try {
      // 전환을 다시 전송하지 않는다. 연결 복구와 원래 명령의 성공 여부는 별도로 처리한다.
      const selectedPlayerSession = session ?? await this.request(GAME_API_PATH.profile);
      if (revision !== this.sessionRevision) return;
      const state:State = await this.request(GAME_STATE_PATH);
      if (revision !== this.sessionRevision) return;
      if (!matchesSelectedPlayerSession(selectedPlayerSession, state) || state.generation < body.generation
          || (state.me.id !== body.fromPlayerId && state.generation === body.generation))
        throw new LocalizedError('network.sessionChanged');
      await this.activatePlayerSession({...tokens,user_id:state.me.id}, state);
    } catch (error) {
      if (revision===this.sessionRevision) {
        this.disconnect();
        this.onStatus(false,new LocalizedError('network.sessionChanged'),true);
      }
      throw error;
    }
    if (failure) throw failure;
  }
  async logout(): Promise<boolean> {
    const welcome = this.welcomeAccount;
    if (welcome && !welcome.grant.user_id) {
      this.disconnect();
      return true;
    }
    // 이 로그아웃이 발생시킨 소켓 만료가 HTTP 전환 완료를 무효화하지 않게 한다.
    this.disconnect();
    const revision=this.sessionRevision;
    try {
      await this.request(GAME_API_PATH.logout, {}, "POST", welcome?.grant.access_token ?? this.tokens?.access_token);
    } catch (error) {
      if (revision!==this.sessionRevision) return false;
      // 재기동 중 응답을 잃은 뒤 이미 종료된 세션의 로그아웃을 재시도할 수 있다.
      if (!(error instanceof ApiError && requiresSessionLoginForCode(error.code))) throw error;
    }
    if (revision!==this.sessionRevision) return false;
    this.disconnect();
    this.tokens=null;
    this.state=null;
    return true;
  }
}
