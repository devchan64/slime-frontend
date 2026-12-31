import {
  ACTIVE_BATTLE_STATUS,
  ENCOUNTER_RESERVATION_PATH,
  BATTLE_COMMAND_PATH,
  PREPARING_BATTLE_STATUS,
  BATTLE_READY_ACTION,
  BATTLE_END_TURN_ACTION,
  BATTLE_SURRENDER_ACTION,
  partySurrenderStatus,
  BATTLE_AUTO_PLAY_ACTION
} from '../src/client/encounter-contract.mjs';
import {coversEncounterReceipt} from '../src/client/encounter-receipt.mjs';
import {checkBattleRoom, closeBattleLink, reserveFieldEncounter, sendBattleReady} from './text-battle-ready.mjs';
import {SCOUT_COMMAND_PATH,MONSTER_AVAILABLE_STATE,staleScoutSnapshot,needsScoutRefresh,coversScoutReceipt} from '../src/client/scout-receipt.mjs';
import {deliveryCityNames,requestMissingCities} from '../src/client/remote-delivery.mjs';
import {deliveryLabel} from '../src/client/delivery-place.mjs';
import { QUEST_STATUS, JOURNAL_STATUSES } from '../src/client/quest-status.mjs';
import {PLAYER_RECORD_PATHS,huntLedgerPagePath} from '../src/client/player-record-paths.mjs';
import {PLAYER_VERSION_CONFLICT, GAME_STATE_PATH, PLAYER_SESSION_PATHS, requiresSessionLoginForCode, isValidPlayerSession, matchesSelectedPlayerSession} from '../src/client/player-session-contract.mjs';
import {ParcelAlreadyClaimedError} from '../src/client/parcel-validation.mjs';
import {validateBorrowedLoanSummary} from '../src/client/borrowed-loan-summary.mjs';
import {resolveBorrowedLoanSource, PARTY_CANDIDATE_SOURCE} from '../src/client/party-candidate-validation.mjs';
import {requestCognitoTokens, RetryableTokenError} from '../src/client/cognito-tokens.mjs';
import {executeDeveloperCommand} from './text-developer-commands.mjs';
import {executeDirectMessageCommand} from './text-direct-messages.mjs';
import {BAG_USE_ACTION, PERSONAL_MARKER_KIND, hasValidBagAction, isPersonalMarkerKind} from '../src/client/bag-use-validation.mjs';
import {PRODUCTION_BATCH_PREFIX, hasValidBagGrade, isBagItemKind, validateProductionBagItem} from '../src/client/production-bag-validation.mjs';
import {executeRefiningMissionCommand} from './text-refining-missions.mjs';
import {validateExplorationResult,describeExplorationReward} from '../src/client/exploration-result.mjs';
import {isHealthDepleted} from '../src/client/health-state.mjs';
import {validateGuildMembership} from '../src/client/guild-membership-validation.mjs';
import {executeOnlinePartyCommand} from './text-online-party.mjs';
import {executeGuildRecruitment} from './text-guild-recruitment.mjs';
import {accountRewardPagePath, CLAIM_ALL_REWARDS_PATH, parseAccountRewardPage, parseAccountRewardClaim} from '../src/client/account-rewards.mjs';
import {borrowedLoansPath} from '../src/client/party-formation-paths.mjs';
import {LOAN_COMMAND_ACTION, executePartyCandidateCommand} from './text-party-candidates.mjs';
import {readBorrowedParticipation,removeBorrowedParticipant} from './text-borrowed-participation.mjs';
import {executeEquipmentCommand} from './text-equipment-commands.mjs';
import {executeWorkshopCommand} from './text-workshop-commands.mjs';
import {executeConsumableCommand} from './text-consumable-commands.mjs';
import {executeSkillCardCommand, SKILL_CARD_ACTION} from './text-skill-card-commands.mjs';
import {executeSubstituteHuntCommand} from './text-substitute-hunts.mjs';
import {executeParcelCommand} from './text-parcel-commands.mjs';
import {executeCostumeReadCommand} from './text-costume-catalog.mjs';
import {NPC_COMMAND_NAME, QUEST_COMMAND_NAME, executeNpcCommand,executeTimedEventJournal} from './text-npc-commands.mjs';
import {clearFacilityQuotes} from './text-facility-context.mjs';
import {executeGuildSaleCommand, GUILD_SALE_ACTION} from './text-guild-sales.mjs';
import {executeCitizenshipCommand,formatCitizenshipSummary,CITIZENSHIP_COMMAND_ACTION} from './text-citizenship-commands.mjs';
import {executeProcessingCommand} from './text-processing-commands.mjs';
import {executeTravelerPermitCommand, formatTravelerPermitSummary, readTravelerGuardCenters} from './text-traveler-permits.mjs';
import {CHANNEL_LIST_PATH,CHANNEL_JOIN_PATH,channelListingContext} from '../src/client/channel-contract.mjs';
import {normalizeChannelAddressInput,validateChannelIdentifierInput,formatChannelListingOutput} from './text-channel-commands.mjs';
import { randomUUID } from 'node:crypto';
import {PLAYER_FIELD_MODE} from './text-player-modes.mjs';
const SKILL_COMMAND_TYPE = 'SKILL';
const TEXT_CLIENT_COMMAND = Object.freeze({
  help: 'help',
  guards: 'guards',
  channels: 'channels',
  channel: 'channel',
  state: 'state',
  rest: 'rest',
  auto: 'auto',
  skills: 'skills',
  loadout: 'loadout',
  bag: 'bag',
  firstAid: 'first-aid',
  useItem: 'use-item',
  explore: 'explore',
  scout: 'scout',
  create: 'create',
  skill: 'skill',
  attribute: 'attribute',
  gate: 'gate',
  encounter: 'encounter',
  cancel: 'cancel',
  ready: 'ready',
  move: 'move',
  useSkill: 'use-skill',
  attack: 'attack',
});
const CHANNEL_ADDRESS_OPTION = 'address';
const AUTO_ENABLE_OPTION = 'on';
const CLEAR_LOADOUT_OPTION = 'clear';
const ENEMY_BATTLE_SIDE = 'enemy';
const BANDED_HEALTH_VISIBILITY = 'BANDED';
const ALLY_BATTLE_SIDE = 'ally';
const CLEAN_BANDAGE_ID = 'clean-bandage';


const SCOUTING_RISK_NAMES = Object.freeze({ LOW: '낮음', EVEN: '대등', HIGH: '높음', VERY_HIGH: '매우 높음', UNKNOWN: '알 수 없음' });
const TOKEN_REFRESH_FRACTION = 0.8;
const MILLISECONDS_PER_SECOND = 1000;
const FETCH_CONNECTION_FAILURE = 'fetch failed';
const FETCH_TIMEOUT_NAME = 'TimeoutError';

function isTemporaryConnectionFailure(requestFailure) {
  return (requestFailure instanceof TypeError && requestFailure.message === FETCH_CONNECTION_FAILURE)
    || requestFailure?.name === FETCH_TIMEOUT_NAME;
}

const INVALID_API_RESPONSE = 'INVALID_API_RESPONSE';

export class ApiFailure extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

const RETRY_COMMAND_NAME = 'retry';
const DIRECT_MESSAGE_COMMAND = 'dm';
const PENDING_COMMAND_MESSAGE = '결과가 확인되지 않은 명령이 있습니다. retry로 먼저 확인하세요.';
const parcelRewardCommand = 'parcels';
const BATTLE_PATTERN_COMMAND = 'pattern';
const BATTLE_PATTERN_ACTION = {show:'show', clear:'clear', set:'set'};
const textCommandHandlers = {
  [BATTLE_PATTERN_COMMAND]:executeBattlePatternCommand,
  dev: executeDeveloperCommand,
  party: executeOnlinePartyCommand,
  missions: executeRefiningMissionCommand,
  equipment: executeEquipmentCommand,
  workshop: executeWorkshopCommand,
  consumables: executeConsumableCommand,
  cards: executeSkillCardCommand,
  substitute: executeSubstituteHuntCommand,
  [parcelRewardCommand]: executeParcelCommand,
  costumes: executeCostumeReadCommand,
  permit: executeTravelerPermitCommand,
  materials: executeGuildSaleCommand,
  citizenship: executeCitizenshipCommand,
  processing: executeProcessingCommand,
  recruitment: executeGuildRecruitment,
};
const PLAYER_RECORD_COMMAND = {hunts:'hunts', journal:'journal', achievements:'achievements', timed:'timed'};
const TERMINAL_HUNT_PAGE_SIZE = 50;
const simpleReadCommands = new Set(['state', 'bag', 'skills', PLAYER_RECORD_COMMAND.hunts, PLAYER_RECORD_COMMAND.journal, 'guards', 'channels', 'costumes']);
const pendingReadOperations = {
  [BATTLE_PATTERN_COMMAND]: [BATTLE_PATTERN_ACTION.show], party: ['list'], recruitment: ['list'], citizenship: [CITIZENSHIP_COMMAND_ACTION.list, CITIZENSHIP_COMMAND_ACTION.guilds],
  processing: ['catalog', 'contracts', 'facilities'], npc: ['list', 'talk'], substitute: ['list'],
  missions: ['list'], equipment: ['list', 'history'], workshop: ['catalog', 'contracts'],
  consumables: ['catalog', 'contracts'], cards: [SKILL_CARD_ACTION.list, SKILL_CARD_ACTION.shop], materials: [GUILD_SALE_ACTION.list],
};
const LOAN_COMMAND_NAME = 'loans';
const loanWriteOperations = new Set([LOAN_COMMAND_ACTION.remove, LOAN_COMMAND_ACTION.add]);
const WORKSHOP_COMMAND_NAME = 'workshop';
const CLAIM_ALL_REWARDS_COMMAND = 'claim-all';
const REWARDS_COMMAND_NAME = 'rewards';

// 접수 결과가 불명확한 동안 기존 명령을 대체하지 않는 조회만 허용한다. 공방은 시설 ID 다음이 작업명이다.
function canReadWhilePending(textCommandName, textCommandArguments) {
  if (simpleReadCommands.has(textCommandName)) return true;
  if (textCommandName === LOAN_COMMAND_NAME) return !loanWriteOperations.has(textCommandArguments[0]);
  if (!Object.hasOwn(pendingReadOperations, textCommandName)) return false;
  const requestedReadOperation = textCommandArguments[textCommandName === WORKSHOP_COMMAND_NAME ? 1 : 0];
  return pendingReadOperations[textCommandName].includes(requestedReadOperation);
}

// null은 미등록 상태다. 형식이 잘못된 응답을 미등록으로 안내하지 않는다.
function formatBattlePatternResponse(receivedPatternResponse) {
  const savedBattlePattern = receivedPatternResponse?.pattern;
  if (!Number.isSafeInteger(receivedPatternResponse?.playerVersion) || receivedPatternResponse.playerVersion < 0
      || (savedBattlePattern !== null && (savedBattlePattern?.version !== 1
        || !Array.isArray(savedBattlePattern.rules) || !savedBattlePattern.rules.length))) {
    throw new Error('자동전투 패턴 응답 형식이 올바르지 않습니다.');
  }
  return savedBattlePattern === null ? '등록된 자동전투 패턴이 없습니다.' : JSON.stringify(savedBattlePattern, null, 2);
}

async function executeBattlePatternCommand(currentTextClient, currentCommandArguments) {
  const [requestedPatternAction, ...patternInputTokens] = currentCommandArguments;
  const currentPatternPath = PLAYER_RECORD_PATHS.automaticPattern;
  if (requestedPatternAction === BATTLE_PATTERN_ACTION.show && !patternInputTokens.length) {
    const requireOriginalSession = currentTextClient.captureAccountSessionGuard();
    const receivedPatternResponse = await currentTextClient.request(currentPatternPath);
    requireOriginalSession();
    return formatBattlePatternResponse(receivedPatternResponse);
  }
  if (requestedPatternAction === BATTLE_PATTERN_ACTION.clear && !patternInputTokens.length) {
    return currentTextClient.command(currentPatternPath, {pattern:null});
  }
  if (requestedPatternAction !== BATTLE_PATTERN_ACTION.set || !patternInputTokens.length) {
    throw new Error('pattern show / pattern clear / pattern set JSON을 입력하세요.');
  }
  const requestedPatternRecord = JSON.parse(patternInputTokens.join(' '));
  if (!requestedPatternRecord || typeof requestedPatternRecord !== 'object' || Array.isArray(requestedPatternRecord)) {
    throw new Error('패턴은 version과 rules를 포함한 JSON 객체여야 합니다.');
  }
  return currentTextClient.command(currentPatternPath, {pattern:requestedPatternRecord});
}

function validatePlayerStateShape(receivedPlayerState) {
  const stateSequenceNumbers = [
    receivedPlayerState?.generation, receivedPlayerState?.epoch,
    receivedPlayerState?.cursor, receivedPlayerState?.me?.version,
  ];
  if (receivedPlayerState?.protocolVersion !== 2
      || !stateSequenceNumbers.every(sequenceNumberValue => Number.isSafeInteger(sequenceNumberValue) && sequenceNumberValue >= 0)) {
    throw new ApiFailure(INVALID_API_RESPONSE, '지원하지 않거나 불완전한 상태 응답입니다.');
  }
}

// 브라우저·자산·비공개 서버 모듈에 의존하지 않는 클라이언트다. 전투 준비에만 실시간 연결을 연다.
export class TextClient {
  constructor(baseUrl, { fetcher = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    const url = new URL(baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
      throw new Error('인증 정보·쿼리 없는 HTTP(S) API 주소가 필요합니다.');
    this.baseUrl = url.href.replace(/\/$/, '');
    this.fetcher = fetcher;
    this.sleep = sleep;
    this.tokens = null;
    this.state = null;
    this.directMessageClient=null;
    this.clearParcelListing();
  }
  clearParcelListing() {
    this.latestParcelRequest = null;
    this.parcelListingReceiptContext = null;
  }
  async request(path, body, currentRequestMethod, accessToken=this.tokens?.access_token) {
    const response = await this.fetcher(this.baseUrl + path, {
      method: currentRequestMethod ?? (body === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', 'X-Slime-Protocol': '2', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000), redirect: 'error',
    });
    if (path === PLAYER_SESSION_PATHS.logout && response.status === 204) return {};
    let result;
    try { result = await response.json(); }
    catch { throw new ApiFailure(INVALID_API_RESPONSE, '서버가 올바른 JSON을 반환하지 않았습니다.', response.status); }
    if (!response.ok) throw new ApiFailure(result.code, result.messages?.ko ?? result.message ?? `HTTP ${response.status}`, response.status);
    return result;
  }
  requireAuthenticationContext(currentRequestTokens) {
    if(this.tokens!==currentRequestTokens)
      throw new Error('인증 요청 중 로그인 정보가 변경되어 이전 응답을 처리할 수 없습니다.');
  }
  accept(state) {
    validatePlayerStateShape(state);
    const old = this.state;
    if (old && (state.generation < old.generation ||
        (state.generation === old.generation && (state.epoch < old.epoch ||
        (state.epoch === old.epoch && state.cursor < old.cursor))))) return;
    if (old && (old.me.id !== state.me.id || old.generation !== state.generation)) {
      this.clearParcelListing();
      this.directMessageClient?.disposeDirectMessages();
      this.directMessageClient = null;
    }
    checkBattleRoom(this, state);
    this.state = state;
  }
  setTokens(tokens) {
    if (typeof tokens?.access_token !== 'string' || typeof tokens.refresh_token !== 'string')
      throw new ApiFailure(INVALID_API_RESPONSE, '로그인 토큰이 누락되었습니다.');
    if (this.tokens !== tokens) clearFacilityQuotes(this);
    if (this.tokens !== tokens) closeBattleLink(this);
    this.tokens = tokens;
  }
  async login(currentAuthorizationRequest) {
    const currentLoginAttempt = Symbol();
    this.latestLoginAttempt = currentLoginAttempt;
    const currentRequestTokens=this.tokens;
    const requireLatestLogin = () => {
      this.requireAuthenticationContext(currentRequestTokens);
      if(this.latestLoginAttempt!==currentLoginAttempt)throw new Error('더 최근에 시작한 로그인이 있습니다.');
    };
    const currentResponseTokens=await requestCognitoTokens(process.env.COGNITO_DOMAIN,process.env.COGNITO_CLIENT_ID,
      {grant_type:'authorization_code',redirect_uri:'http://127.0.0.1:8765/auth/callback',
       code:currentAuthorizationRequest.code,code_verifier:currentAuthorizationRequest.code_verifier},this.fetcher);
    requireLatestLogin();
    const session=await this.request(PLAYER_SESSION_PATHS.session,{},'POST',currentResponseTokens.access_token);
    requireLatestLogin();
    if(!isValidPlayerSession(session))throw new ApiFailure(INVALID_API_RESPONSE,'로그인 세션이 올바르지 않습니다.');
    const verifiedLoginTokens={...currentResponseTokens,user_id:session.user_id,generation:session.generation};
    const initialPlayerState=await this.readVerifiedSnapshot(verifiedLoginTokens,null,requireLatestLogin);
    requireLatestLogin();

    // 새 계정과 최초 상태가 모두 확인된 뒤에만 이전 계정의 재시도 정보와 메시지를 정리한다.
    this.setTokens(verifiedLoginTokens);
    this.directMessageClient?.disposeDirectMessages();
    this.directMessageClient=null;
    this.pendingCommandRequest=null;
    this.clearParcelListing();
    this.state=initialPlayerState;
  }
  async snapshot() {
    const currentRequestTokens=this.tokens;
    const requireCurrentSession=()=>this.requireAuthenticationContext(currentRequestTokens);
    const currentResponseState=await this.readVerifiedSnapshot(currentRequestTokens,this.state?.me.id,requireCurrentSession);
    requireCurrentSession();
    if(this.state && this.state.me.id!==currentResponseState.me.id)
      throw new ApiFailure(INVALID_API_RESPONSE,'조회 중 플레이어가 변경되었습니다.');
    this.accept(currentResponseState);
    return this.state;
  }
  async readVerifiedSnapshot(currentRequestTokens, originalPlayerId, requireCurrentSession) {
    const currentAccessToken=currentRequestTokens?.access_token;
    const currentResponseState=await this.request(GAME_STATE_PATH,undefined,'GET',currentAccessToken);
    requireCurrentSession();
    validatePlayerStateShape(currentResponseState);
    const receivedPlayerId=currentResponseState?.me?.id;
    const receivedGeneration=currentResponseState?.generation;
    const rejectPlayerMismatch=()=>{
      throw new ApiFailure(INVALID_API_RESPONSE,'상태 응답의 플레이어가 현재 로그인 대상과 일치하지 않습니다.');
    };
    if(typeof receivedPlayerId!=='string' || !receivedPlayerId.trim() || (originalPlayerId && originalPlayerId!==receivedPlayerId)
        || (currentRequestTokens?.generation!==undefined && currentRequestTokens.generation!==receivedGeneration)){
      rejectPlayerMismatch();
    }
    // 첫 조회에서 계정과 다른 캐릭터는 서버의 선택 정보로 확인한다. 이후 조회는 캐릭터 전환을 허용하지 않는다.
    if(!originalPlayerId && currentRequestTokens?.user_id!==undefined && receivedPlayerId!==currentRequestTokens.user_id){
      const selectedPlayerProfile=await this.request(PLAYER_SESSION_PATHS.profile,undefined,'GET',currentAccessToken);
      requireCurrentSession();
      if(!matchesSelectedPlayerSession(selectedPlayerProfile,currentResponseState))rejectPlayerMismatch();
    }
    return currentResponseState;
  }
  async refresh() {
    const currentRequestTokens=this.tokens;
    if(!currentRequestTokens)throw new Error('먼저 로그인하세요.');
    const currentResponseTokens=await requestCognitoTokens(process.env.COGNITO_DOMAIN,process.env.COGNITO_CLIENT_ID,
      {grant_type:'refresh_token',refresh_token:currentRequestTokens.refresh_token},this.fetcher);
    this.requireAuthenticationContext(currentRequestTokens);
    this.setTokens({...currentRequestTokens,...currentResponseTokens});
  }
  // 갱신에 실패해도 기존 토큰이 유효하면 다음 유지 주기에 재시도한다. 최초 만료 시각은 연장하지 않는다.
  async refreshSessionIfDue(lastRefreshTime, readCurrentTime = Date.now) {
    const originalLoginTokens = this.tokens;
    if (!originalLoginTokens) throw new Error('먼저 로그인하세요.');
    const tokenLifetimeMilliseconds = originalLoginTokens.expires_in * MILLISECONDS_PER_SECOND;
    if (readCurrentTime() - lastRefreshTime < tokenLifetimeMilliseconds * TOKEN_REFRESH_FRACTION) {
      return {refreshedAt:lastRefreshTime, deferred:false};
    }
    try {
      await this.refresh();
      return {refreshedAt:readCurrentTime(), deferred:false};
    } catch (tokenRefreshError) {
      this.requireAuthenticationContext(originalLoginTokens);
      const temporaryRefreshFailure = tokenRefreshError instanceof RetryableTokenError || isTemporaryConnectionFailure(tokenRefreshError);
      if (!temporaryRefreshFailure || readCurrentTime() >= lastRefreshTime + tokenLifetimeMilliseconds) throw tokenRefreshError;
      return {refreshedAt:lastRefreshTime, deferred:true};
    }
  }
  async heartbeat() {
    try {
      await this.request(PLAYER_SESSION_PATHS.heartbeat, {});
      return true;
    } catch (error) {
      // 서버 재기동 중의 연결 실패는 다음 주기에 재시도한다. 세션 거절은 호출자에게 전달한다.
      if (isTemporaryConnectionFailure(error) || (error.status >= 500 && error.status < 600)) return false;
      throw error;
    }
  }
  closeBattleConnection() { closeBattleLink(this); }
  async logout() {
    this.closeBattleConnection();
    const currentRequestTokens=this.tokens;
    try {
      await this.request(PLAYER_SESSION_PATHS.logout, {});
    } catch (logoutRequestError) {
      // 성공 응답이 유실된 뒤 재요청하면 이미 종료된 세션으로 응답할 수 있다.
      if (!(logoutRequestError instanceof ApiFailure && requiresSessionLoginForCode(logoutRequestError.code))) throw logoutRequestError;
    }
    this.requireAuthenticationContext(currentRequestTokens);
    clearFacilityQuotes(this);
    this.clearParcelListing();
    this.tokens = null;
    this.state = null;
    this.directMessageClient?.disposeDirectMessages();this.directMessageClient=null;
    this.pendingCommandRequest=null;
  }
  async command(path, body = {}, projectCommandResponse = null, currentCommandOptions = {}) {
    if (!this.state) throw new Error('먼저 로그인하세요.');
    if(this.pendingCommandRequest)throw new Error(PENDING_COMMAND_MESSAGE);
    const expectedVersion = path === BATTLE_COMMAND_PATH ? this.state.battle?.version : this.state.me.version;
    if (!Number.isSafeInteger(expectedVersion)) throw new Error('명령에 필요한 상태 버전이 없습니다.');
    // 첫 동의의 영수증이 다시 올 때에는 다른 참가자가 이미 도주를 확정했을 수 있다.
    const requiresEncounterRefresh = path === ENCOUNTER_RESERVATION_PATH || (path === BATTLE_COMMAND_PATH &&
      (body.action?.type === BATTLE_READY_ACTION || body.action?.type === BATTLE_SURRENDER_ACTION));
    if (requiresEncounterRefresh) currentCommandOptions = {...currentCommandOptions, refreshAfterRetry:true,
      readReceiptPlayerVersion:encounterResponseReceipt=>encounterResponseReceipt.state?.me?.version};
    this.pendingCommandRequest={path,requiresEncounterRefresh,payload:{...body,...(currentCommandOptions.includeRequestIdentifier===false?{}:{requestId:randomUUID()}),expectedVersion},projectCommandResponse,endsGameSession:currentCommandOptions.endsGameSession===true,validateCommandResponse:currentCommandOptions.validateCommandResponse,fetchStateAfterReceipt:currentCommandOptions.fetchStateAfterReceipt,readReceiptPlayerVersion:currentCommandOptions.readReceiptPlayerVersion,
      refreshAfterRetry:currentCommandOptions.refreshAfterRetry, epoch:this.state.epoch,
      playerId:this.state.me.id,generation:this.state.generation,ownerId:this.tokens?.user_id};
    return this.submitPendingCommand();
  }
  requirePendingCommandOwnership(currentPendingCommand){
    if(this.pendingCommandRequest!==currentPendingCommand||!this.state
      ||this.state.me.id!==currentPendingCommand.playerId||this.state.generation!==currentPendingCommand.generation
      ||this.tokens?.user_id!==currentPendingCommand.ownerId)
      throw new Error('계정·플레이어·세션이 변경되어 이전 명령을 처리할 수 없습니다.');
  }
  async submitPendingCommand(){
    const currentPendingCommand=this.pendingCommandRequest;
    if(!currentPendingCommand)throw new Error('재시도할 명령이 없습니다.');
    // 로그인 교체 직후에는 이전 HTTP 요청과 새 계정의 명령이 동시에 진행될 수 있다.
    if(this.pendingCommandInFlight===currentPendingCommand)throw new Error('명령 응답을 기다리는 중입니다.');
    this.requirePendingCommandOwnership(currentPendingCommand);
    this.pendingCommandInFlight=currentPendingCommand;
    try{
      for(let currentAttemptCount=0;currentAttemptCount<2;currentAttemptCount++){
        this.requirePendingCommandOwnership(currentPendingCommand);
        let currentCommandResult;
        try{
          currentCommandResult=currentPendingCommand.confirmedCommandResult??await this.request(currentPendingCommand.path,currentPendingCommand.payload);
          this.requirePendingCommandOwnership(currentPendingCommand);
          currentPendingCommand.validateCommandResponse?.(currentCommandResult,currentPendingCommand.payload);
          if(currentPendingCommand.fetchStateAfterReceipt){
            const currentReceiptVersion=currentPendingCommand.readReceiptPlayerVersion(currentCommandResult, currentPendingCommand.payload);
            if(!Number.isSafeInteger(currentReceiptVersion)||currentReceiptVersion<0)throw new Error('명령 영수증의 상태 버전이 올바르지 않습니다.');
            currentPendingCommand.confirmedCommandResult=currentCommandResult;
            const currentFetchedState=await this.request(GAME_STATE_PATH);
            this.requirePendingCommandOwnership(currentPendingCommand);
            if(this.state?.me.id!==currentPendingCommand.playerId||this.state.generation!==currentPendingCommand.generation
              ||this.tokens?.user_id!==currentPendingCommand.ownerId||currentFetchedState.me?.id!==currentPendingCommand.playerId
              ||currentFetchedState.generation!==currentPendingCommand.generation
              ||!Number.isSafeInteger(currentFetchedState.me.version)||currentFetchedState.me.version<currentReceiptVersion)
              throw new Error('명령 이후 상태가 현재 플레이어·세션과 일치하지 않습니다.');
            if (currentPendingCommand.requiresEncounterRefresh && !coversEncounterReceipt(this.state, currentCommandResult.state, currentFetchedState))
              throw new Error('전투 상태가 변경되었습니다. retry로 최신 상태를 확인하세요.');
            if(currentPendingCommand.refreshAfterRetry &&
              (currentFetchedState.epoch!==currentPendingCommand.epoch || this.state.epoch!==currentPendingCommand.epoch
               || !Number.isSafeInteger(currentFetchedState.cursor) || currentFetchedState.cursor<this.state.cursor
               || currentFetchedState.me.version<this.state.me.version))throw new Error('명령 처리 후 최신 상태를 다시 확인하세요.');
            this.accept(currentFetchedState);
          }else if(!currentPendingCommand.endsGameSession){
            const currentResponseState=currentCommandResult.state;
            if(currentResponseState?.me?.id!==currentPendingCommand.playerId
              ||currentResponseState?.generation!==currentPendingCommand.generation)
              throw new ApiFailure(INVALID_API_RESPONSE,'명령 응답의 플레이어·세션이 요청 대상과 일치하지 않습니다.');
            if(currentPendingCommand.path===SCOUT_COMMAND_PATH){
              if(needsScoutRefresh(this.state,currentResponseState)){
                // 조회 실패 시 retry도 영수증을 보존하고 읽기만 반복한다.
                currentPendingCommand.confirmedCommandResult=currentCommandResult;
                const latestScoutState=await this.request(GAME_STATE_PATH);
                this.requirePendingCommandOwnership(currentPendingCommand);
                if(this.state.epoch!==currentPendingCommand.epoch ||
                   !coversScoutReceipt(this.state,latestScoutState,currentResponseState))
                  throw new Error('정찰 이후 최신 상태를 확인하세요.');
                this.accept(latestScoutState);
              }else if(!staleScoutSnapshot(this.state,currentResponseState))this.accept(currentResponseState);
            }else if(!currentPendingCommand.refreshAfterRetry || currentResponseState.me.version>=this.state.me.version){
              this.accept(currentResponseState);
            }
          }
        }catch(currentRequestError){
          this.requirePendingCommandOwnership(currentPendingCommand);
          if(currentRequestError instanceof ParcelAlreadyClaimedError){
            this.pendingCommandRequest=null;
            this.clearParcelListing();
            throw currentRequestError;
          }
          const currentOutcomeUncertain=!!currentPendingCommand.confirmedCommandResult||!(currentRequestError instanceof ApiFailure)||currentRequestError.status>=500||currentRequestError.code===INVALID_API_RESPONSE;
          if(!currentOutcomeUncertain){
            if (currentPendingCommand.requiresEncounterRefresh && currentPendingCommand.payload.action?.type === BATTLE_READY_ACTION)
              closeBattleLink(this);
            this.pendingCommandRequest=null;
            if(currentRequestError.code===PLAYER_VERSION_CONFLICT)await this.snapshot();
            throw currentRequestError;
          }
          // 재전송 응답의 영수증을 검증한 뒤에는 상태 조회만 다시 시도한다.
          if(currentPendingCommand.refreshAfterRetry)currentPendingCommand.fetchStateAfterReceipt=true;
          if(currentAttemptCount===0)continue;
          throw new Error('명령 결과를 확인하지 못했습니다. retry로 같은 요청을 다시 확인하세요. 요청 ID: '+(currentPendingCommand.payload.requestId??currentPendingCommand.path),{cause:currentRequestError});
        }
        this.pendingCommandRequest=null;
        return currentPendingCommand.projectCommandResponse?currentPendingCommand.projectCommandResponse(currentCommandResult):this.state;
      }
    }finally{
      if(this.pendingCommandInFlight===currentPendingCommand)this.pendingCommandInFlight=null;
    }
  }
  async interact(terminalInputLine, terminalAbortSignal) {
    terminalAbortSignal?.throwIfAborted();
    const trimmedTerminalInput = terminalInputLine.trim();
    if (!trimmedTerminalInput) return null;
    // 터미널의 실제 입력 경로 전용이다. 자동 snapshot/heartbeat에서 호출하지 않는다.
    const requireOriginalSession = this.captureAccountSessionGuard();
    await this.request(PLAYER_SESSION_PATHS.activity, {});
    requireOriginalSession();
    terminalAbortSignal?.throwIfAborted();
    return trimmedTerminalInput === TEXT_CLIENT_COMMAND.help ? null : this.execute(trimmedTerminalInput);
  }
  captureAccountSessionGuard() {
    const originalAccountTokens = this.tokens;
    const originalPlayerIdentifier = this.state?.me.id;
    const originalPlayerGeneration = this.state?.generation;
    return () => {
      if (this.tokens !== originalAccountTokens || this.state?.me.id !== originalPlayerIdentifier
        || this.state?.generation !== originalPlayerGeneration) {
        throw new Error('요청 중 세션이 변경되었습니다. 현재 계정에서 다시 조회하세요.');
      }
    };
  }

  async executeRewardCommand(currentRewardArguments) {
    if (currentRewardArguments.length > 1) throw new Error('rewards [다음커서] 또는 rewards claim-all을 입력하세요.');
    const currentRewardArgument = currentRewardArguments[0];
    const requireRewardSession = this.captureAccountSessionGuard();
    if (currentRewardArgument === CLAIM_ALL_REWARDS_COMMAND) {
      const receivedClaimResult = await this.request(CLAIM_ALL_REWARDS_PATH, {});
      requireRewardSession();
      const renderedClaimResult = formatRewardClaimResult(receivedClaimResult);
      try {
        await this.snapshot();
      } catch (snapshotRequestError) {
        requireRewardSession();
        throw new Error(renderedClaimResult + '\n가방 갱신에 실패했습니다. state로 다시 조회하세요.', {cause: snapshotRequestError});
      }
      requireRewardSession();
      return renderedClaimResult;
    }

    if (currentRewardArgument !== undefined && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(currentRewardArgument)) {
      throw new Error('보관함에서 표시한 다음커서 UUID를 입력하세요.');
    }
    const receivedRewardPage = await this.request(accountRewardPagePath(currentRewardArgument));
    requireRewardSession();
    return formatAccountRewardPage(receivedRewardPage);
  }

  async execute(line) {
    const [name, ...args] = line.trim().split(/\s+/);
    const arity = n => { if (args.length !== n) throw new Error('명령 인수를 확인하세요. help로 사용법을 볼 수 있습니다.'); };
    if (name === RETRY_COMMAND_NAME) {
      arity(0);
      return this.submitPendingCommand();
    }
    if (name === DIRECT_MESSAGE_COMMAND) return executeDirectMessageCommand(this, line);
    if (this.pendingCommandRequest && !canReadWhilePending(name, args)) throw new Error(PENDING_COMMAND_MESSAGE);
    if (Object.hasOwn(textCommandHandlers, name)) return textCommandHandlers[name](this, args);
    if (name === REWARDS_COMMAND_NAME && args[0] === parcelRewardCommand)
      return executeParcelCommand(this, args.slice(1));
    if (name === NPC_COMMAND_NAME || name === QUEST_COMMAND_NAME) return executeNpcCommand(this, name, args);
    const battle = (type, extra = {}) => {
      if (!this.state?.battle) throw new Error('참가 중인 전투가 없습니다.');
      return this.command(BATTLE_COMMAND_PATH, { action: { type, battleId: this.state.battle.id, turnId: this.state.battle.turnId, ...extra } });
    };
    if (name === TEXT_CLIENT_COMMAND.guards) {
      arity(0);
      return readTravelerGuardCenters(this.state).map(currentGuardEntry=>currentGuardEntry.name.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ')+' ['+currentGuardEntry.id+'] ('+currentGuardEntry.position.column+','+currentGuardEntry.position.row+')').join('\n') || '현재 맵에 경비센터가 없습니다.';
    }
    if (name === TEXT_CLIENT_COMMAND.channels) {
      arity(0);
      if(!this.state?.map?.id)throw new Error('현재 맵 상태가 필요합니다. state로 먼저 조회하세요.');
      const currentRequestTokens=this.tokens;
      const currentChannelContext=channelListingContext(this.state);
      const currentRequestedMap=this.state.map.id;
      const currentListingResponse=await this.request(CHANNEL_LIST_PATH);
      if(this.tokens!==currentRequestTokens||!this.state
        ||currentChannelContext!==channelListingContext(this.state))
        throw new Error('채널 조회 중 맵·플레이어·세션이 변경되었습니다. 다시 조회하세요.');
      return formatChannelListingOutput(currentListingResponse,currentRequestedMap);
    }
    if (name === TEXT_CLIENT_COMMAND.channel) {
      arity(2);
      if(![CHANNEL_ADDRESS_OPTION,'id'].includes(args[0]))throw new Error('channel address 주소 또는 channel id 채널ID로 입력하세요.');
      if(this.state?.me.mode!==PLAYER_FIELD_MODE || this.state.me.battleId || this.state.battle || this.state.reservation)throw new Error('전투·조우가 없는 필드에서만 채널을 이동할 수 있습니다.');
      if(this.state.me.partyId)throw new Error('파티를 탈퇴한 뒤 채널을 이동하세요.');
      if(this.state.me.healthRecoveryPending || isHealthDepleted(this.state.me))throw new Error('전투불능 후 최대 HP의 50% 이상을 회복해야 이동할 수 있습니다. state로 현재 회복 상태를 확인하세요.');
      const requestedChannelTarget=args[0]===CHANNEL_ADDRESS_OPTION ? {address:normalizeChannelAddressInput(args[1])} : {channelId:validateChannelIdentifierInput(args[1])};
      return this.command(CHANNEL_JOIN_PATH,requestedChannelTarget);
    }
    if (name === TEXT_CLIENT_COMMAND.state) { arity(0); return this.snapshot(); }
    if (name === TEXT_CLIENT_COMMAND.rest) {
      arity(1);
      const requestedRestAction = args[0];
      if (!['start', 'stop'].includes(requestedRestAction)) throw new Error('rest start 또는 rest stop으로 입력하세요.');
      if (this.state?.battle || this.state?.me.mode !== PLAYER_FIELD_MODE) throw new Error('필드에서만 휴식할 수 있습니다.');
      return this.command('/v1/game/rest/' + requestedRestAction);
    }
    if (name === TEXT_CLIENT_COMMAND.auto) {
      if (this.state?.battle?.status === PREPARING_BATTLE_STATUS) throw new Error(this.state.battle.ready?.includes(this.state.me.id) ? '준비 완료 · 전투 시작 후 자동전투를 설정하세요.' : '전투 준비 중입니다. ready로 먼저 준비하세요.');
      arity(1);
      if (![AUTO_ENABLE_OPTION,'off'].includes(args[0])) throw new Error('auto on 또는 auto off를 입력하세요.');
      return battle(BATTLE_AUTO_PLAY_ACTION, {enabled: args[0] === AUTO_ENABLE_OPTION});
    }
    if (name === TEXT_CLIENT_COMMAND.skills) {
      arity(0);
      await this.snapshot();
      return formatPlayerSkills(this.state.me);
    }
    if (name === TEXT_CLIENT_COMMAND.loadout) {
      if (!args.length) throw new Error('loadout 스킬ID ... 또는 loadout clear를 입력하세요.');
      if (this.state?.battle || !['LOBBY', 'FIELD'].includes(this.state?.me.mode))
        throw new Error('전투·조우 중에는 스킬 슬롯을 변경할 수 없습니다.');
      const requestedSkillIdentifiers = args.length === 1 && args[0] === CLEAR_LOADOUT_OPTION ? [] : args;
      if (requestedSkillIdentifiers.includes(CLEAR_LOADOUT_OPTION) || new Set(requestedSkillIdentifiers).size !== requestedSkillIdentifiers.length)
        throw new Error('스킬 ID는 중복 없이 지정하고 clear는 단독으로 사용하세요.');
      return this.command('/v2/players/me/skill-loadout', { skills: requestedSkillIdentifiers });
    }
    if (name === TEXT_CLIENT_COMMAND.bag) {
      arity(0);
      await this.snapshot();
      return formatPlayerBag(this.state.me.bag)+'\n'+formatTravelerPermitSummary(this.state.me.travelerPermitSummary,this.state.serverTime,this.state.me.id);
    }
    if (name === TEXT_CLIENT_COMMAND.firstAid || name === TEXT_CLIENT_COMMAND.useItem) {
      const currentFirstAidBatch = args[0]?.startsWith(PRODUCTION_BATCH_PREFIX)
        ? args[0].slice(PRODUCTION_BATCH_PREFIX.length) : args[0];
      if(name===TEXT_CLIENT_COMMAND.firstAid){
        if(args.length>1||(args.length===1&&!/^[A-Za-z0-9_-]{1,60}$/.test(currentFirstAidBatch)))throw new Error('first-aid [배치ID]로 입력하세요.');
      }else arity(1);
      if (this.state?.battle || this.state?.me.mode !== PLAYER_FIELD_MODE) throw new Error('필드에서만 응급처치·소모품을 사용할 수 있습니다.');
      return name === TEXT_CLIENT_COMMAND.firstAid ? this.command('/v1/game/skills/first-aid',args.length?{batchId:currentFirstAidBatch}:{})
        : this.command('/v1/game/consumables/use', { itemId: args[0] });
    }
    if (name === TEXT_CLIENT_COMMAND.explore) {
      arity(3);
      const currentResourceKind=args[0];
      const currentTargetPosition={column:Number(args[1]),row:Number(args[2])};
      if(!['mineral','treasure'].includes(currentResourceKind)||![currentTargetPosition.column,currentTargetPosition.row].every(currentValue=>Number.isSafeInteger(currentValue)&&currentValue>=0))throw new Error('explore mineral|treasure 열 행으로 입력하세요.');
      const currentMapIdentifier=this.state.map.id;
      return this.command('/v1/game/skills/explore',{resourceKind:currentResourceKind,position:currentTargetPosition},currentCommandResult=>{
        const currentExplorationResult=validateExplorationResult(currentCommandResult.exploration,currentMapIdentifier,currentResourceKind,currentTargetPosition);
        return (currentExplorationResult.succeeded?'탐색 성공: '+describeExplorationReward(currentExplorationResult,currentCommandResult.state?.me.bag?.items)+' 획득.':'탐색 실패: 발견하지 못했습니다.')+' 재탐색 가능: '+new Date(currentExplorationResult.nextAttemptAt*1000).toISOString();
      });
    }
    if (name === TEXT_CLIENT_COMMAND.scout) {
      arity(1);
      if (this.state?.battle || this.state?.me.mode !== PLAYER_FIELD_MODE) throw new Error('필드에서만 정찰할 수 있습니다.');
      const selectedScoutEpoch=this.state.epoch;
      return this.command(SCOUT_COMMAND_PATH, { monsterId: args[0] }, receivedCommandResult => {
        const formattedScoutReceipt=formatScoutingResult(receivedCommandResult.scouting);
        // 같은 요청의 이전 영수증을 새 필드 관측으로 붙이지 않는다.
        const receivedScoutObservation=receivedCommandResult.scouting;
        const currentScoutTarget=this.state.monsters.find(fieldMonsterRecord=>fieldMonsterRecord.id===receivedScoutObservation.monsterId);
        const originalScoutTarget=receivedCommandResult.state.monsters.find(fieldMonsterRecord=>fieldMonsterRecord.id===receivedScoutObservation.monsterId);
        const isOutdatedObservation=this.state.epoch!==selectedScoutEpoch || this.state.me.mode!==PLAYER_FIELD_MODE ||
          this.state.serverTime>=receivedScoutObservation.expiresAt ||
          (this.state.map.id && (this.state.map.id!==receivedScoutObservation.mapId ||
            currentScoutTarget?.state!==MONSTER_AVAILABLE_STATE || originalScoutTarget?.monsterTypeId!==currentScoutTarget?.monsterTypeId));
        const scoutResultSummary=isOutdatedObservation ? '이전 정찰 요청을 확인했습니다. 현재 상태를 표시합니다.' : '정찰 당시 · '+formattedScoutReceipt;
        return scoutResultSummary + '\n' + formatState(this.state);
      });
    }
    if (name === REWARDS_COMMAND_NAME) return this.executeRewardCommand(args);
    if (name === PLAYER_RECORD_COMMAND.achievements) {
      if (args.length > 1 || args.length === 1 && !/^[a-z][a-z0-9_]*$/.test(args[0]))
        throw new Error('achievements [시즌ID]를 입력하세요.');
      const requireRecordSession = this.captureAccountSessionGuard();
      const currentProgressResponse = await this.request(PLAYER_RECORD_PATHS.achievements);
      requireRecordSession();
      const currentCatalogResponse = !args.length || args[0] === currentProgressResponse.seasonId
        ? await this.request(PLAYER_RECORD_PATHS.achievementCatalog) : undefined;
      requireRecordSession();
      return formatAchievementRecords(currentProgressResponse, currentCatalogResponse, args[0]);
    }
    if (name === PLAYER_RECORD_COMMAND.hunts) {
      if (args.length > 1 || args.length === 1 && (!/^\d+$/.test(args[0]) || !Number.isSafeInteger(Number(args[0]))))
        throw new Error('hunts 또는 hunts 다음커서(0 이상의 정수)를 입력하세요.');
      const requestedHuntCursor = args.length ? Number(args[0]) : 0;
      const requireRecordSession = this.captureAccountSessionGuard();
      const receivedHuntPage = await this.request(huntLedgerPagePath(requestedHuntCursor, TERMINAL_HUNT_PAGE_SIZE));
      requireRecordSession();
      return formatHuntLedger(receivedHuntPage, requestedHuntCursor);
    }
    if (name === PLAYER_RECORD_COMMAND.journal) {
      if(args[0]===PLAYER_RECORD_COMMAND.timed)return executeTimedEventJournal(this,args.slice(1));
      arity(0);
      const requireRecordSession = this.captureAccountSessionGuard();
      const receivedJournalPage = await this.request(PLAYER_RECORD_PATHS.journal);
      requireRecordSession();
      const output = formatMainEventJournal(receivedJournalPage,this.state?.map,deliveryCityNames(this));
      requestMissingCities(this,receivedJournalPage);
      return output;
    }
    if (name === LOAN_COMMAND_NAME) {
      if([LOAN_COMMAND_ACTION.candidates,LOAN_COMMAND_ACTION.add].includes(args[0]))return executePartyCandidateCommand(this,args);
      if(args[0]===LOAN_COMMAND_ACTION.remove){arity(2);return removeBorrowedParticipant(this,args[1]);}
      if(args[0]===LOAN_COMMAND_ACTION.participation){arity(1);return readBorrowedParticipation(this);}
      if (args.length > 1) throw new Error('loans 또는 loans 다음커서로 입력하세요.');
      const requireLoanSession = this.captureAccountSessionGuard();
      const receivedLoanPage = await this.request(borrowedLoansPath(args[0]));
      requireLoanSession();
      return formatBorrowedLoanPage(receivedLoanPage, args[0]);
    }
    if (['enter', 'away', 'resume'].includes(name)) { arity(0); return this.command(`/v1/world/${name}`); }
    if (name === TEXT_CLIENT_COMMAND.create) { arity(1); return this.command('/v2/players/me', { nickname: args[0] }); }
    if (name === TEXT_CLIENT_COMMAND.skill) { arity(1); return this.command('/v2/players/me/skills', { skill: args[0] }); }
    if (name === TEXT_CLIENT_COMMAND.attribute) { arity(1); return this.command('/v2/players/me/attributes', { attribute: args[0] }); }
    if (name === TEXT_CLIENT_COMMAND.gate) {
      if (args.length > 1) throw new Error('gate 또는 gate 웨이포인트ID로 입력하세요.');
      if (this.state?.battle) throw new Error('전투 중에는 맵을 이동할 수 없습니다.');
      const position = this.state?.me.position;
      const candidates = (this.state?.map?.connections ?? []).filter(g =>
        g.column === position?.column && g.row === position?.row && (!args.length || g.id === args[0]));
      if (candidates.length !== 1) throw new Error('현재 위치의 웨이포인트를 확인하세요. state에서 ID와 좌표를 볼 수 있습니다.');
      return this.command('/v1/maps/transitions', { connectionId: candidates[0].id });
    }
    if (name === TEXT_CLIENT_COMMAND.encounter) {
      arity(1);
      return reserveFieldEncounter(this, () => this.command(ENCOUNTER_RESERVATION_PATH, {monsterId:args[0]}));
    }
    if (name === TEXT_CLIENT_COMMAND.cancel || (name === TEXT_CLIENT_COMMAND.ready && this.state?.reservation)) {
      arity(0);
      if (!this.state?.reservation) throw new Error('조우 예약이 없습니다.');
      return this.command(`/v1/game/encounters/${name}`, { reservationId: this.state.reservation.id });
    }
    if (name === TEXT_CLIENT_COMMAND.move) {
      arity(2);
      if (!args.every(v => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)))) throw new Error('좌표는 0 이상의 정수입니다.');
      const position = { column: Number(args[0]), row: Number(args[1]) };
      return this.state?.battle ? battle('MOVE', { position }) : this.command('/v1/game/moves', { position });
    }
    if (name === TEXT_CLIENT_COMMAND.useSkill) {
      const currentBattleTactics = this.state?.battle?.tactics;
      const [selectedActionId, firstTargetIdentifier, secondTargetIdentifier] = args;
      if (selectedActionId && selectedActionId === currentBattleTactics?.guardActionId) {
        arity(1);
        return battle(SKILL_COMMAND_TYPE, {actionId: selectedActionId});
      }
      if (selectedActionId && selectedActionId === currentBattleTactics?.pointActionId) {
        arity(3);
        const chosenPointCell = currentBattleTactics.pointCells.find(currentCellPosition =>
          String(currentCellPosition.column) === firstTargetIdentifier && String(currentCellPosition.row) === secondTargetIdentifier);
        if (!chosenPointCell) throw new Error('겨눌 수 있는 인접 칸을 확인하세요.');
        return battle(SKILL_COMMAND_TYPE, {actionId: selectedActionId, position: chosenPointCell});
      }
      const validSecondaryTargets = currentBattleTactics?.skillActions?.find(currentSkillEntry =>
        currentSkillEntry.actionId === selectedActionId)?.targets.find(currentTargetEntry =>
        currentTargetEntry.targetId === firstTargetIdentifier)?.secondTargetIds;
      if (validSecondaryTargets) {
        arity(3);
        const secondTargetPosition = this.state.battle.units.find(currentBattleUnit => currentBattleUnit.id === secondTargetIdentifier)?.position;
        if (!secondTargetPosition || !validSecondaryTargets.includes(secondTargetIdentifier))
          throw new Error('두 번째 대상 ID를 확인하세요.');
        return battle(SKILL_COMMAND_TYPE, {actionId: selectedActionId, targetId: firstTargetIdentifier, position: secondTargetPosition});
      }
      arity(2);
      return battle(SKILL_COMMAND_TYPE, {actionId: selectedActionId, targetId: firstTargetIdentifier});
    }
    if (name === TEXT_CLIENT_COMMAND.attack) { arity(1); return battle('ATTACK', { targetId: args[0] }); }
    const battleInputActions = { ready: BATTLE_READY_ACTION, end: BATTLE_END_TURN_ACTION, surrender: BATTLE_SURRENDER_ACTION };
    if (name === TEXT_CLIENT_COMMAND.ready && this.state?.battle?.status === PREPARING_BATTLE_STATUS) {
      arity(0);
      return sendBattleReady(this, () => battle(battleInputActions.ready));
    }
    if (name === TEXT_CLIENT_COMMAND.ready && this.state?.battle?.status) throw new Error("현재 전투는 준비 단계가 아닙니다.");
    if (Object.hasOwn(battleInputActions, name)) { arity(0); return battle(battleInputActions[name]); }
    throw new Error('지원하지 않는 명령입니다. help로 사용법을 확인하세요.');
  }
}

const renderSkillText = receivedSkillText => receivedSkillText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');

export function formatState(state) {
  const lines = [`${state.me.name ?? '(플레이어 미생성)'} | ${state.me.mode} | ${state.map?.name ?? ''}`,
    `위치 ${JSON.stringify(state.me.position)} | CP ${state.me.cp} | SP ${state.me.sp ?? '미지원'} | FP ${state.me.fp ?? '미지원'}`];
  const currentGuildMembership=validateGuildMembership(state.me.guildMembership,state.me.id);
  if(currentGuildMembership)lines.push('모험자길드 소속 · 모험자길드 자격증 발급 완료');
  if(Number.isSafeInteger(state.me.coins))lines.push('폰(PON) '+state.me.coins+'P');
  if(state.me.citizenshipSummary!==undefined)lines.push(formatCitizenshipSummary(state.me.citizenshipSummary,state.serverTime));
  if(state.me.travelerPermitSummary!==undefined)lines.push(formatTravelerPermitSummary(state.me.travelerPermitSummary,state.serverTime,state.me.id));
  if(state.channel)lines.push('채널 '+normalizeChannelAddressInput(state.channel.address)+' ['+validateChannelIdentifierInput(state.channel.id)+']');
  if (Number.isInteger(state.me.hp) && Number.isInteger(state.me.maxHp)) lines.push('HP ' + state.me.hp + '/' + state.me.maxHp);
  if (state.me.healthRecoveryPending) lines.push('전투불능 회복 대기 | 최대 HP 50% 이상 회복 전 이동 불가');
  if (state.me.fieldRest?.active) lines.push('휴식 중 | 분당 HP ' + state.me.fieldRest.recoveryPerMinute + ' 회복 | 중단: rest stop');
  if (state.me.lastResult) lines.push(`최근 결과: ${state.me.lastResult.result}`);
  if (state.reservation) lines.push(`조우 예약 ${state.reservation.id}: ready 또는 cancel`);
  if (state.battle) {
    const b = state.battle;
    // 기존 서버는 준비 단계에도 첫 턴 번호와 순서를 보낸다.
    const awaitingBattleStart = b.status === PREPARING_BATTLE_STATUS;
    const battleStatusHeader = `전투 ${b.id} | ${b.status}`;
    lines.push(awaitingBattleStart ? battleStatusHeader :
      `${battleStatusHeader} | 턴 ${b.turnId} | 현재 ${b.order[b.index]}`);
    for (const u of b.units) lines.push(`${u.id} ${u.name} [${u.side}] (${u.position.column},${u.position.row}) ${u.side === ENEMY_BATTLE_SIDE ? (u.healthVisibility === BANDED_HEALTH_VISIBILITY ? `추정 건강 단계 ${u.hp}/${u.maxHp}` : '체력 정보 없음') : `HP ${u.hp}/${u.maxHp}${Number.isInteger(u.ap) && Number.isInteger(u.maxAp) ? ` | AP ${u.ap}/${u.maxAp}` : ''}`}`);
    const partySurrenderVote = partySurrenderStatus(b, state.me.id);
    if (partySurrenderVote) {
      const agreementStatusText = partySurrenderVote.agreed ? '내 동의 완료' : '내 동의 전';
      lines.push(`도주 동의 ${partySurrenderVote.count}/${partySurrenderVote.total} · ${agreementStatusText}` +
        (awaitingBattleStart ? ' · 동의는 전투 시작 후에도 유지됩니다.' : ''));
      lines.push('surrender · 전원 동의 시 도주합니다. HP가 1보다 높으면 각자 20% 확률로 HP가 1이 됩니다.');
    }
    if (awaitingBattleStart) {
      lines.push(b.ready?.includes(state.me.id) ? '준비 완료 · 전투 시작 대기 중 · state로 상태 확인' :
        '전투 준비 중 · ready 입력 후 실시간 연결과 최소 1.5초 대기 · 만료 시 state로 복귀 확인');
      return lines.join('\n');
    }
    const currentOwnedUnit = b.units.find(currentUnitRecord => currentUnitRecord.id === state.me.id && currentUnitRecord.side === ALLY_BATTLE_SIDE);
    if (b.status === ACTIVE_BATTLE_STATUS && currentOwnedUnit) lines.push(currentOwnedUnit.automaticPlay === true ? '자동전투 켬 · 수동 행동 전 auto off로 해제하세요.' : '자동전투 끔 · auto on으로 시작할 수 있습니다.');
    const recoveringBattleUnit = b.units.find(battleUnitEntry => battleUnitEntry.id === state.me.id && battleUnitEntry.healthRecoveryPending);
    if (recoveringBattleUnit) lines.push('전투 이동 불가: 전투불능 회복 대기 · 제자리 행동/턴 종료 가능');
    lines.push(`이동 가능: ${(b.tactics?.moves ?? []).map(m => `${m.position.column},${m.position.row}${Number.isInteger(m.apCost) ? ` (${m.apCost} AP → 잔여 ${m.apAfter})` : ''}`).join(' / ') || '없음'}`);
    lines.push(...formatBattleSkillActions(b.tactics?.skillActions));
    if (b.tactics?.guardActionId) lines.push('방어 · ' + b.tactics.guardApCost + ' AP · 피해 ' +
      b.tactics.guardReduction / 100 + '% 감소 · use-skill ' + renderSkillText(b.tactics.guardActionId));
    for (const availablePointCell of b.tactics?.pointCells ?? []) {
      lines.push('검끝 겨누기 · ' + b.tactics.pointApCost + ' AP · use-skill ' +
        renderSkillText(b.tactics.pointActionId) + ' ' + availablePointCell.column + ' ' + availablePointCell.row);
    }
    lines.push(`공격 가능: ${(b.tactics?.attacks ?? []).map(a => `${a.targetId}${Number.isInteger(a.apCost) ? ` (${a.apCost} AP)` : ''}`).join(', ') || '없음'}`);
  } else {
    lines.push(...formatPersonalMarkers(state.me.personalMarkers, state.map?.id, state.serverTime));
    for (const m of state.monsters ?? []) lines.push(`${m.id} ${m.name ?? ''} (${m.position.column},${m.position.row}) ${m.state}`);
    for (const g of state.map?.connections ?? []) lines.push(`웨이포인트 ${g.id} (${g.column},${g.row}) → ${g.targetName ?? g.target}`);
  }
  return lines.join('\n');
}


export function formatBorrowedLoanPage(receivedLoanPage, requestedLoanCursor) {
  validateBorrowedLoanSummary(receivedLoanPage, undefined, requestedLoanCursor);
  const renderedLoanLines = receivedLoanPage.entries.map(receivedLoanEntry => {
    const remainingLoanMinutes = Math.max(0, Math.floor((receivedLoanEntry.expiresAt - receivedLoanPage.serverTime) / 60));
    return receivedLoanEntry.id + ' ' + receivedLoanEntry.name + (resolveBorrowedLoanSource(receivedLoanEntry.sourcePlayerId,receivedLoanEntry.sourceKind)===PARTY_CANDIDATE_SOURCE.guild?' (NPC)':'') + ' | HP ' + receivedLoanEntry.hp + '/' + receivedLoanEntry.maxHp
      + ' | ' + (receivedLoanEntry.inBattle ? '전투 참가 중' : '대여 유지 중')
      + (receivedLoanEntry.healthRecoveryPending ? ' | 전투불능 회복 대기 · 최대 HP 50% 이상 회복 전 이동 불가' : '')
      + ' | ' + (receivedLoanEntry.expiresAt <= receivedLoanPage.serverTime ? '대여 만료' : '남은 기간 ' + remainingLoanMinutes + '분');
  });
  if (!renderedLoanLines.length) renderedLoanLines.push('대여 중인 파티원이 없습니다.');
  if (receivedLoanPage.nextCursor) renderedLoanLines.push('다음 페이지: loans ' + receivedLoanPage.nextCursor);
  return renderedLoanLines.join('\n');
}


export function formatMainEventJournal(receivedJournalPage,currentMap,names) {
  const invalidJournalMessage = '메인 의뢰 기록 응답 형식이 올바르지 않습니다.';
  const isJournalInteger = currentJournalNumber => Number.isSafeInteger(currentJournalNumber) && currentJournalNumber >= 0;
  const isJournalText = currentJournalText => typeof currentJournalText === 'string' && currentJournalText.trim().length > 0;
  const renderJournalText = currentJournalText => currentJournalText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (!receivedJournalPage || !Number.isFinite(receivedJournalPage.serverTime) || receivedJournalPage.serverTime < 0
      || !isJournalInteger(receivedJournalPage.playerVersion) || !Array.isArray(receivedJournalPage.entries)) {
    throw new Error(invalidJournalMessage);
  }
  const seenJournalIdentifiers = new Set();
  const renderedJournalLines = [];
  for (const currentJournalEntry of receivedJournalPage.entries) {
    if (!currentJournalEntry || !isJournalText(currentJournalEntry.eventId) || seenJournalIdentifiers.has(currentJournalEntry.eventId)
        || !isJournalText(currentJournalEntry.title) || !JOURNAL_STATUSES.includes(currentJournalEntry.status)
        || !isJournalInteger(currentJournalEntry.moneyP) || typeof currentJournalEntry.materialsSufficient !== 'boolean'
        || !Number.isFinite(currentJournalEntry.acceptedAt) || currentJournalEntry.acceptedAt < 0
        || (currentJournalEntry.status === QUEST_STATUS.accepted ? currentJournalEntry.completedAt !== null
          : !Number.isFinite(currentJournalEntry.completedAt) || currentJournalEntry.completedAt < currentJournalEntry.acceptedAt)
        || !Array.isArray(currentJournalEntry.items) || !currentJournalEntry.items.length) throw new Error(invalidJournalMessage);
    seenJournalIdentifiers.add(currentJournalEntry.eventId);
    for (const currentNpcRole of ['giver', 'receiver']) {
      if (!currentJournalEntry[currentNpcRole] || !['id', 'name', 'cityId', 'facilityId'].every(
        currentNpcField => isJournalText(currentJournalEntry[currentNpcRole][currentNpcField]))) throw new Error(invalidJournalMessage);
    }
    const seenMaterialIdentifiers = new Set();
    for (const currentMaterialEntry of currentJournalEntry.items) {
      if (!currentMaterialEntry || !isJournalText(currentMaterialEntry.itemId) || seenMaterialIdentifiers.has(currentMaterialEntry.itemId)
          || !isJournalInteger(currentMaterialEntry.required) || !currentMaterialEntry.required || !isJournalInteger(currentMaterialEntry.owned)
          || !isJournalText(currentMaterialEntry.nameTranslations?.ko)) throw new Error(invalidJournalMessage);
      seenMaterialIdentifiers.add(currentMaterialEntry.itemId);
    }
    const expectedMaterialSufficiency = currentJournalEntry.status === QUEST_STATUS.accepted
      && currentJournalEntry.items.every(currentMaterialEntry => currentMaterialEntry.owned >= currentMaterialEntry.required);
    if (currentJournalEntry.materialsSufficient !== expectedMaterialSufficiency) throw new Error(invalidJournalMessage);
    renderedJournalLines.push(renderJournalText(currentJournalEntry.title) + ' [' + (currentJournalEntry.status === QUEST_STATUS.completed ? '완료' : '진행 중') + ']');
    const place=currentJournalEntry.status===QUEST_STATUS.accepted && deliveryLabel(currentMap,currentJournalEntry.receiver);
    const receiver = currentJournalEntry.receiver;
    const npc = renderJournalText(receiver.name);
    const remote = names && currentJournalEntry.status === QUEST_STATUS.accepted && receiver.cityId !== currentMap?.id;
    const city = names?.get(receiver.cityId)?.ko;
    const legacy = npc + ' (' + renderJournalText(receiver.cityId) + ' / ' + renderJournalText(receiver.facilityId) + ')';
    const destination = remote ? [city,npc].filter(Boolean).join(' · ') : legacy;
    renderedJournalLines.push('수령: ' + renderJournalText(currentJournalEntry.giver.name) + ' → 전달: ' + (place || destination));
    if (remote) renderedJournalLines.push('완료하려면 전달 도시의 유효한 시민권이 필요합니다. 도착 후 npc list로 입구를 확인하세요.');
    for (const currentMaterialEntry of currentJournalEntry.items) renderedJournalLines.push('재료: '
      + renderJournalText(currentMaterialEntry.nameTranslations.ko) + ' 현재 ' + currentMaterialEntry.owned + ' / 필요 ' + currentMaterialEntry.required);
    renderedJournalLines.push((currentJournalEntry.status === QUEST_STATUS.completed ? '지급 보상: ' : '완료 보상: ') + currentJournalEntry.moneyP + 'P');
    if (currentJournalEntry.status === QUEST_STATUS.accepted) renderedJournalLines.push(currentJournalEntry.materialsSufficient
      ? '재료 충족 · 전달 권한은 별도 확인이 필요합니다.' : '재료가 부족합니다.');
  }
  return renderedJournalLines.join('\n') || '수령한 메인 의뢰가 없습니다.';
}


const skillBlockerLabels = new Map([
  ['recovery', '다음 자기 턴까지 대기'], ['requirements', '장비·신체 조건 미충족'],
  ['ap', 'AP 부족'], ['target', '조건에 맞는 대상 없음'],
]);

function formatBattleSkillActions(receivedSkillActions) {
  if (receivedSkillActions === undefined) return [];
  const invalidSkillMessage = '전투 스킬 응답 형식이 올바르지 않습니다.';
  const isSkillText = receivedSkillText => typeof receivedSkillText === 'string' && receivedSkillText.trim().length > 0;
  if (!Array.isArray(receivedSkillActions)) throw new Error(invalidSkillMessage);
  const seenActionIdentifiers = new Set();
  return receivedSkillActions.map(receivedSkillAction => {
    if (!receivedSkillAction || !isSkillText(receivedSkillAction.actionId) || !isSkillText(receivedSkillAction.name)
        || !Number.isSafeInteger(receivedSkillAction.apCost) || receivedSkillAction.apCost < 0
        || !Array.isArray(receivedSkillAction.targets) || seenActionIdentifiers.has(receivedSkillAction.actionId)) {
      throw new Error(invalidSkillMessage);
    }
    seenActionIdentifiers.add(receivedSkillAction.actionId);
    const seenTargetIdentifiers = new Set();
    const renderedSkillTargets = receivedSkillAction.targets.map(receivedSkillTarget => {
      if (!receivedSkillTarget || !isSkillText(receivedSkillTarget.targetId)
          || !Number.isSafeInteger(receivedSkillTarget.damage) || receivedSkillTarget.damage < 0
          || seenTargetIdentifiers.has(receivedSkillTarget.targetId)) throw new Error(invalidSkillMessage);
      seenTargetIdentifiers.add(receivedSkillTarget.targetId);
      for (const currentEffectField of ['healing', 'drainHealing']) {
        if (receivedSkillTarget[currentEffectField] !== undefined &&
            (!Number.isSafeInteger(receivedSkillTarget[currentEffectField]) || receivedSkillTarget[currentEffectField] < 0))
          throw new Error(invalidSkillMessage);
      }
      const currentEffectDescription = receivedSkillTarget.healing !== undefined
        ? '예상 HP 회복 ' + receivedSkillTarget.healing
        : '예상 피해 ' + (receivedSkillTarget.minimumDamage === 1 && receivedSkillTarget.damage > 1 ? '1–' : '')
          + receivedSkillTarget.damage + (receivedSkillTarget.drainHealing !== undefined ? ' · 자신 HP 회복 '
          + (receivedSkillTarget.minimumDamage === 1 && receivedSkillTarget.drainHealing > 0 ? '0–' : '') + receivedSkillTarget.drainHealing : '');
      return renderSkillText(receivedSkillTarget.targetId) + ' (' + currentEffectDescription + ')'
        + (receivedSkillTarget.secondTargetIds ? ' → ' + receivedSkillTarget.secondTargetIds.map(renderSkillText).join('/') : '');
    });
    return '전투 스킬 ' + renderSkillText(receivedSkillAction.name) + ' [' + renderSkillText(receivedSkillAction.actionId)
      + '] | ' + receivedSkillAction.apCost + ' AP | 대상: ' + (renderedSkillTargets.join(', ') || '없음')
      + (renderedSkillTargets.length ? ' | 사용: use-skill ' + renderSkillText(receivedSkillAction.actionId) + (receivedSkillAction.targets[0]?.secondTargetIds ? ' 대상ID 둘째ID' : ' 대상ID') : ' (' + (skillBlockerLabels.get(receivedSkillAction.unavailableReason) ?? '현재 사용 불가') + ')')
      + (receivedSkillAction.restTurns ? ' · 예약 후 다음 자기 턴에는 재사용 불가' : '');
  });
}



export function formatScoutingResult(receivedScoutingResult) {
  const invalidScoutingMessage = '정찰 응답 형식이 올바르지 않습니다.';
  const renderScoutingText = receivedScoutingText => receivedScoutingText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (!receivedScoutingResult || typeof receivedScoutingResult.monsterId !== 'string' || !receivedScoutingResult.monsterId
      || typeof receivedScoutingResult.mapId !== 'string' || !receivedScoutingResult.mapId
      || typeof receivedScoutingResult.succeeded !== 'boolean'
      || !Number.isFinite(receivedScoutingResult.observedAt) || receivedScoutingResult.observedAt < 0
      || !Number.isFinite(receivedScoutingResult.expiresAt) || receivedScoutingResult.expiresAt <= receivedScoutingResult.observedAt
      || !Number.isSafeInteger(receivedScoutingResult.fpCost) || receivedScoutingResult.fpCost < 1) throw new Error(invalidScoutingMessage);
  const expectedScoutingFields = ['monsterId', 'mapId', 'succeeded', 'observedAt', 'expiresAt', 'fpCost',
    ...(receivedScoutingResult.succeeded ? ['countBand',
      ...(receivedScoutingResult.riskGrade !== undefined || receivedScoutingResult.riskVersion !== undefined ? ['riskGrade', 'riskVersion'] : [])] : [])];
  if (Object.keys(receivedScoutingResult).sort().join() !== expectedScoutingFields.sort().join()) throw new Error(invalidScoutingMessage);
  const renderedScoutingHeader = '정찰 ' + renderScoutingText(receivedScoutingResult.monsterId) + ' | '
    + (receivedScoutingResult.succeeded ? '성공' : '실패') + ' | 소비 FP ' + receivedScoutingResult.fpCost;
  if (!receivedScoutingResult.succeeded) return renderedScoutingHeader;
  const receivedCountRange = receivedScoutingResult.countBand;
  if (!receivedCountRange || Object.keys(receivedCountRange).sort().join() !== 'maximumCount,minimumCount' || !Number.isSafeInteger(receivedCountRange.minimumCount) || receivedCountRange.minimumCount < 1
      || (receivedCountRange.maximumCount !== null && (!Number.isSafeInteger(receivedCountRange.maximumCount)
        || receivedCountRange.maximumCount < receivedCountRange.minimumCount))) throw new Error(invalidScoutingMessage);
  const hasScoutingRisk = receivedScoutingResult.riskGrade !== undefined || receivedScoutingResult.riskVersion !== undefined;
  if (hasScoutingRisk && (![1, 2].includes(receivedScoutingResult.riskVersion)
      || !Object.hasOwn(SCOUTING_RISK_NAMES, receivedScoutingResult.riskGrade))) throw new Error(invalidScoutingMessage);
  const renderedCountRange = receivedCountRange.maximumCount === null ? receivedCountRange.minimumCount + '마리 이상'
    : receivedCountRange.minimumCount === receivedCountRange.maximumCount ? receivedCountRange.minimumCount + '마리'
    : receivedCountRange.minimumCount + '~' + receivedCountRange.maximumCount + '마리';
  return renderedScoutingHeader + ' | 관측 인원 ' + renderedCountRange
    + (hasScoutingRisk ? ' | 위험도 ' + SCOUTING_RISK_NAMES[receivedScoutingResult.riskGrade] : '')
    + ' | 관측 시각 ' + receivedScoutingResult.observedAt + ' | 만료 시각 ' + receivedScoutingResult.expiresAt + ' (Unix 초)';
}


export function formatPlayerBag(receivedPlayerBag) {
  if (receivedPlayerBag === undefined) return '현재 서버 응답에 가방 정보가 없습니다.';
  const invalidBagMessage = '가방 응답 형식이 올바르지 않습니다.';
  const renderBagText = receivedBagText => receivedBagText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (!receivedPlayerBag || !Array.isArray(receivedPlayerBag.items)) throw new Error(invalidBagMessage);
  const seenBagIdentifiers = new Set();
  const renderedBagLines = receivedPlayerBag.items.map(receivedBagItem => {
    if (!receivedBagItem || typeof receivedBagItem.id !== 'string' || !receivedBagItem.id
        || typeof receivedBagItem.name !== 'string' || !receivedBagItem.name
        || !isBagItemKind(receivedBagItem.kind)
        || !Number.isSafeInteger(receivedBagItem.quantity) || receivedBagItem.quantity < 1
        || seenBagIdentifiers.has(receivedBagItem.id)) throw new Error(invalidBagMessage);
    if (!hasValidBagGrade(receivedBagItem)) throw new Error(invalidBagMessage);
    validateProductionBagItem(receivedBagItem);
    seenBagIdentifiers.add(receivedBagItem.id);
    let renderedUseCommand = '';
    if (receivedBagItem.useAction !== undefined) {
      const receivedUseAction = receivedBagItem.useAction;
      if (!hasValidBagAction(receivedBagItem, {exactFields:true})) throw new Error(invalidBagMessage);
      const renderedItemEffect = receivedUseAction.type === BAG_USE_ACTION.restoreHp
        ? 'HP 회복 ' + receivedUseAction.restorationHp
        : (receivedUseAction.markerKind === PERSONAL_MARKER_KIND.route ? '경로' : '광원')
          + ' 표식 ' + receivedUseAction.validSeconds + '초 · 현재 타일 설치';
      renderedUseCommand = ' | ' + renderedItemEffect + ' · 소비 ' + receivedUseAction.consumedOnSuccess
        + '개 | 사용: use-item ' + renderBagText(receivedBagItem.id);
    }
    if(receivedBagItem.definitionId===CLEAN_BANDAGE_ID&&receivedBagItem.batchId&&!receivedBagItem.useAction)renderedUseCommand=' | 응급처치: first-aid '+renderBagText(receivedBagItem.id);
    return renderBagText(receivedBagItem.name) + (receivedBagItem.itemLevel === undefined ? '' : ' · Lv.'+receivedBagItem.itemLevel) + ' [' + renderBagText(receivedBagItem.id) + '] × ' + receivedBagItem.quantity + renderedUseCommand;
  });
  return renderedBagLines.length ? renderedBagLines.join('\n') : '가방이 비어 있습니다.';
}


function formatPersonalMarkers(receivedPersonalMarkers, currentMapIdentifier, observedServerTime) {
  if (receivedPersonalMarkers === undefined) return [];
  const invalidMarkerMessage = '개인 표식 응답 형식이 올바르지 않습니다.';
  if (!Array.isArray(receivedPersonalMarkers)) throw new Error(invalidMarkerMessage);
  if (!receivedPersonalMarkers.length) return [];
  if (!Number.isFinite(observedServerTime) || observedServerTime < 0 || typeof currentMapIdentifier !== 'string') throw new Error(invalidMarkerMessage);
  const seenMarkerIdentifiers = new Set();
  const renderedMarkerLines = [];
  for (const receivedPersonalMarker of receivedPersonalMarkers) {
    if (!receivedPersonalMarker || typeof receivedPersonalMarker.id !== 'string' || !receivedPersonalMarker.id
        || seenMarkerIdentifiers.has(receivedPersonalMarker.id) || typeof receivedPersonalMarker.mapId !== 'string'
        || !isPersonalMarkerKind(receivedPersonalMarker.kind)
        || !Number.isSafeInteger(receivedPersonalMarker.position?.column) || receivedPersonalMarker.position.column < 0
        || !Number.isSafeInteger(receivedPersonalMarker.position?.row) || receivedPersonalMarker.position.row < 0
        || !Number.isFinite(receivedPersonalMarker.createdAt) || receivedPersonalMarker.createdAt < 0
        || !Number.isFinite(receivedPersonalMarker.expiresAt) || receivedPersonalMarker.expiresAt <= receivedPersonalMarker.createdAt) throw new Error(invalidMarkerMessage);
    seenMarkerIdentifiers.add(receivedPersonalMarker.id);
    if (receivedPersonalMarker.mapId !== currentMapIdentifier || receivedPersonalMarker.expiresAt <= observedServerTime) continue;
    renderedMarkerLines.push('개인 ' + (receivedPersonalMarker.kind === PERSONAL_MARKER_KIND.route ? '경로' : '광원') + ' 표식 ('
      + receivedPersonalMarker.position.column + ',' + receivedPersonalMarker.position.row + ') | 만료 시각 '
      + receivedPersonalMarker.expiresAt + ' (Unix 초, 서버 시각 ' + observedServerTime + ' 기준)');
  }
  return renderedMarkerLines;
}

export function formatPlayerSkills(receivedPlayerState) {
  const receivedSkillLevels = receivedPlayerState.skills;
  const receivedSkillDefinitions = receivedPlayerState.skillDefinitions;
  const receivedSkillLoadout = receivedPlayerState.battleSkillLoadout;
  const receivedSlotLimit = receivedPlayerState.battleSkillSlotLimit;
  const invalidSkillsMessage = '스킬 응답 형식이 올바르지 않습니다.';
  if (receivedSkillLevels === undefined && receivedSkillDefinitions === undefined)
    return '현재 서버 응답에 스킬 정보가 없습니다.';
  if (!receivedSkillLevels || typeof receivedSkillLevels !== 'object' || Array.isArray(receivedSkillLevels)
      || !receivedSkillDefinitions || typeof receivedSkillDefinitions !== 'object' || Array.isArray(receivedSkillDefinitions)
      || !Array.isArray(receivedSkillLoadout) || new Set(receivedSkillLoadout).size !== receivedSkillLoadout.length
      || !Number.isSafeInteger(receivedSlotLimit) || receivedSlotLimit < 1 || receivedSkillLoadout.length > receivedSlotLimit
      || receivedSkillLoadout.some(receivedSkillIdentifier => typeof receivedSkillIdentifier !== 'string'
        || !Object.hasOwn(receivedSkillLevels, receivedSkillIdentifier))) throw new Error(invalidSkillsMessage);
  const renderedSkillLines = ['전투 스킬 슬롯 ' + receivedSkillLoadout.length + '/' + receivedSlotLimit
    + ': ' + (receivedSkillLoadout.map(renderSkillText).join(', ') || '비어 있음')];
  for (const [receivedSkillIdentifier, receivedSkillLevel] of Object.entries(receivedSkillLevels)) {
    const receivedSkillDefinition = receivedSkillDefinitions[receivedSkillIdentifier];
    if (!receivedSkillIdentifier || !Number.isSafeInteger(receivedSkillLevel) || receivedSkillLevel < 0
        || !receivedSkillDefinition || typeof receivedSkillDefinition.name !== 'string' || !receivedSkillDefinition.name)
      throw new Error(invalidSkillsMessage);
    renderedSkillLines.push(renderSkillText(receivedSkillDefinition.name) + ' [' + renderSkillText(receivedSkillIdentifier)
      + '] Lv.' + receivedSkillLevel + (receivedSkillLoadout.includes(receivedSkillIdentifier) ? ' · 슬롯 지정' : '')
      + (receivedSkillLevel === 0 ? ' · 효과 미활성' : ''));
    if (receivedSkillDefinition.actions !== undefined) {
      if (!Array.isArray(receivedSkillDefinition.actions)) throw new Error(invalidSkillsMessage);
      const seenActionIdentifiers = new Set();
      for (const receivedActionDefinition of receivedSkillDefinition.actions) {
        if (!receivedActionDefinition || typeof receivedActionDefinition.actionId !== 'string' || !receivedActionDefinition.actionId
            || seenActionIdentifiers.has(receivedActionDefinition.actionId)
            || typeof receivedActionDefinition.name !== 'string' || !receivedActionDefinition.name
            || !['requiredLevel', 'apCost', 'powerBasisPoints'].every(currentActionField =>
              Number.isSafeInteger(receivedActionDefinition[currentActionField]) && receivedActionDefinition[currentActionField] > 0)
            || ![null, 'longsword', 'two_handed_sword'].includes(receivedActionDefinition.requiredEquipment))
          throw new Error(invalidSkillsMessage);
        seenActionIdentifiers.add(receivedActionDefinition.actionId);
        const renderedActionStatus = receivedSkillLevel < receivedActionDefinition.requiredLevel
          ? 'Lv.' + receivedActionDefinition.requiredLevel + ' 필요'
          : '레벨 조건 충족';
        const renderedEquipmentRequirement = receivedActionDefinition.requiredEquipment !== null ? '롱소드' : '없음';
        renderedSkillLines.push('  ' + renderSkillText(receivedActionDefinition.name) + ' [' + renderSkillText(receivedActionDefinition.actionId)
          + '] · ' + renderedActionStatus + ' · ' + receivedActionDefinition.apCost + ' AP · 위력 배율 '
          + receivedActionDefinition.powerBasisPoints / 10000 + ' · 필요 장비: ' + renderedEquipmentRequirement);
      }
    }
  }
  renderedSkillLines.push('실제 실행 가능 여부는 전투의 AP·장비·턴·대상 조건으로 결정됩니다.');
  renderedSkillLines.push('슬롯 변경: loadout 스킬ID ... | 모두 해제: loadout clear');
  return renderedSkillLines.join('\n');
}

export function formatHuntLedger(receivedHuntLedger, requestedHuntCursor = 0) {
  const invalidLedgerMessage = '사냥 원장 응답 형식이 올바르지 않습니다.';
  const renderLedgerText = receivedLedgerText => receivedLedgerText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (!Number.isSafeInteger(requestedHuntCursor) || requestedHuntCursor < 0 || !receivedHuntLedger
      || !Array.isArray(receivedHuntLedger.entries) || !Array.isArray(receivedHuntLedger.totals)) throw new Error(invalidLedgerMessage);
  const renderedLedgerLines = ['사냥 누적 수량'];
  const seenSpeciesIdentifiers = new Set();
  for (const receivedSpeciesTotal of receivedHuntLedger.totals) {
    if (!receivedSpeciesTotal || typeof receivedSpeciesTotal.monsterTypeId !== 'string' || !receivedSpeciesTotal.monsterTypeId
        || seenSpeciesIdentifiers.has(receivedSpeciesTotal.monsterTypeId)
        || !Number.isSafeInteger(receivedSpeciesTotal.quantity) || receivedSpeciesTotal.quantity < 1) throw new Error(invalidLedgerMessage);
    seenSpeciesIdentifiers.add(receivedSpeciesTotal.monsterTypeId);
    renderedLedgerLines.push(renderLedgerText(receivedSpeciesTotal.monsterTypeId) + ': ' + receivedSpeciesTotal.quantity);
  }
  if (!receivedHuntLedger.totals.length) renderedLedgerLines.push('기록 없음');
  renderedLedgerLines.push('사냥 기록 (현재 페이지)');
  let previousRecordIdentifier = requestedHuntCursor;
  const seenMonsterInstances = new Set();
  for (const receivedHuntEntry of receivedHuntLedger.entries) {
    if (!receivedHuntEntry || !Number.isSafeInteger(receivedHuntEntry.id) || receivedHuntEntry.id <= previousRecordIdentifier
        || !['monsterInstanceId', 'monsterTypeId', 'battleId', 'spawnId', 'mapId', 'result'].every(currentEntryKey =>
          typeof receivedHuntEntry[currentEntryKey] === 'string' && receivedHuntEntry[currentEntryKey].length > 0)
        || seenMonsterInstances.has(receivedHuntEntry.monsterInstanceId)
        || !seenSpeciesIdentifiers.has(receivedHuntEntry.monsterTypeId)
        || !Number.isSafeInteger(receivedHuntEntry.quantity) || receivedHuntEntry.quantity < 1
        || !Number.isFinite(receivedHuntEntry.createdAt) || receivedHuntEntry.createdAt < 0) throw new Error(invalidLedgerMessage);
    previousRecordIdentifier = receivedHuntEntry.id;
    seenMonsterInstances.add(receivedHuntEntry.monsterInstanceId);
    renderedLedgerLines.push('#' + receivedHuntEntry.id + ' ' + renderLedgerText(receivedHuntEntry.monsterTypeId) + ' × ' + receivedHuntEntry.quantity
      + ' | 맵 ' + renderLedgerText(receivedHuntEntry.mapId) + ' | 전투 ' + renderLedgerText(receivedHuntEntry.battleId)
      + ' | 결과 ' + renderLedgerText(receivedHuntEntry.result) + ' | 정산 시각(Unix) ' + receivedHuntEntry.createdAt);
  }
  if (!receivedHuntLedger.entries.length) renderedLedgerLines.push('이 페이지에 기록이 없습니다.');
  if (receivedHuntLedger.nextCursor !== null) {
    if (!receivedHuntLedger.entries.length || receivedHuntLedger.nextCursor !== previousRecordIdentifier) throw new Error(invalidLedgerMessage);
    renderedLedgerLines.push('다음 페이지: hunts ' + receivedHuntLedger.nextCursor);
  }
  return renderedLedgerLines.join('\n');
}


export function formatRewardClaimResult(receivedClaimResult) {
  parseAccountRewardClaim(receivedClaimResult);
  return ['전체 보상 수령: ' + receivedClaimResult.claimedCount + '건', ...receivedClaimResult.materials.map(
    receivedMaterialEntry => receivedMaterialEntry.materialId + ' × ' + receivedMaterialEntry.quantity)].join('\n');
}

export function formatAccountRewardPage(receivedRewardPage) {
  const currentRewardPage = parseAccountRewardPage(receivedRewardPage);
  const renderedRewardLines = ['계정 보관함'];
  for (const receivedRewardEntry of currentRewardPage.entries) {
    renderedRewardLines.push(receivedRewardEntry.id + ' | 수령 기한 ' + new Date(receivedRewardEntry.expiresAt * 1000).toISOString());
    for (const receivedMaterialEntry of receivedRewardEntry.materials) {
      renderedRewardLines.push('  ' + receivedMaterialEntry.nameTranslations.ko + ' × ' + receivedMaterialEntry.quantity);
    }
  }
  if (!currentRewardPage.entries.length) renderedRewardLines.push('수령할 보상이 없습니다.');
  if (currentRewardPage.nextCursor) renderedRewardLines.push('다음 페이지: rewards ' + currentRewardPage.nextCursor);
  renderedRewardLines.push('전체 페이지의 유효 보상 수령: rewards claim-all');
  return renderedRewardLines.join('\n');
}


export function formatAchievementRecords(currentProgressResponse, currentCatalogResponse, requestedSeasonIdentifier) {
  const invalidAchievementMessage = '업적 응답 형식이 올바르지 않습니다.';
  const isAchievementRecord = currentRecordValue => currentRecordValue && typeof currentRecordValue === 'object' && !Array.isArray(currentRecordValue);
  const renderAchievementText = currentTextValue => {
    if (typeof currentTextValue !== 'string' || !currentTextValue.trim()) throw new Error(invalidAchievementMessage);
    return currentTextValue.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  };
  if (!isAchievementRecord(currentProgressResponse) || typeof currentProgressResponse.seasonId !== 'string'
      || ![currentProgressResponse.cp,currentProgressResponse.sp].every(currentPointValue => Number.isSafeInteger(currentPointValue) && currentPointValue >= 0))
    throw new Error(invalidAchievementMessage);
  const currentHistoryRecords = currentProgressResponse.history === undefined ? {} : currentProgressResponse.history;
  if (!isAchievementRecord(currentHistoryRecords)) throw new Error(invalidAchievementMessage);
  const currentSelectedSeason = requestedSeasonIdentifier ?? currentProgressResponse.seasonId;
  const currentArchiveSelected = currentSelectedSeason !== currentProgressResponse.seasonId;
  if (currentArchiveSelected && !Object.hasOwn(currentHistoryRecords,currentSelectedSeason)) throw new Error('보존된 시즌 업적이 없습니다.');
  const currentSelectedRecord = currentArchiveSelected ? currentHistoryRecords[currentSelectedSeason] : currentProgressResponse;
  if (!isAchievementRecord(currentSelectedRecord) || !isAchievementRecord(currentSelectedRecord.achievements)
      || currentArchiveSelected && !isAchievementRecord(currentSelectedRecord.seasonalAchievements)) throw new Error(invalidAchievementMessage);
  const currentCatalogRecords = currentArchiveSelected ? currentSelectedRecord.catalog : currentCatalogResponse?.achievements;
  if (!isAchievementRecord(currentCatalogRecords)) throw new Error(invalidAchievementMessage);
  const currentProgressRecords = currentArchiveSelected
    ? {...currentSelectedRecord.achievements,...currentSelectedRecord.seasonalAchievements} : currentSelectedRecord.achievements;
  const currentOutputLines = ['현재 잔고: '+currentProgressResponse.cp+' CP · '+currentProgressResponse.sp+' SP',
    '조회 시즌: '+renderAchievementText(currentSelectedSeason),
    ...(currentArchiveSelected ? ['이전 시즌 기록입니다. 보상은 다시 지급되지 않습니다.'] : [])];
  for (const [currentAchievementIdentifier,currentDefinitionRecord] of Object.entries(currentCatalogRecords)) {
    if (!isAchievementRecord(currentDefinitionRecord) || !isAchievementRecord(currentDefinitionRecord.checklist)) throw new Error(invalidAchievementMessage);
    const currentAchievementProgress = currentProgressRecords[currentAchievementIdentifier];
    if (currentAchievementProgress !== undefined && (!isAchievementRecord(currentAchievementProgress) || !isAchievementRecord(currentAchievementProgress.checklist))) throw new Error(invalidAchievementMessage);
    currentOutputLines.push(renderAchievementText(currentDefinitionRecord.translations?.ko?.name ?? currentDefinitionRecord.name)
      +' · '+(currentAchievementProgress?.completedAt != null ? '완료' : '진행 중'));
    for (const [currentCriterionIdentifier,currentCriterionRecord] of Object.entries(currentDefinitionRecord.checklist)) {
      const currentProgressCount = currentAchievementProgress?.checklist[currentCriterionIdentifier]?.count ?? 0;
      if (!isAchievementRecord(currentCriterionRecord) || !Number.isSafeInteger(currentCriterionRecord.target) || currentCriterionRecord.target < 1
          || !Number.isSafeInteger(currentProgressCount) || currentProgressCount < 0) throw new Error(invalidAchievementMessage);
      currentOutputLines.push('  '+renderAchievementText(currentCriterionRecord.translations?.ko?.description ?? currentCriterionRecord.description)
        +' · '+currentProgressCount+'/'+currentCriterionRecord.target);
    }
  }
  currentOutputLines.push('지급 이력:');
  for (const [currentCurrencyName,currentLedgerField] of [['CP','cpLedger'],['SP','spLedger']]) {
    if (!Array.isArray(currentSelectedRecord[currentLedgerField])) throw new Error(invalidAchievementMessage);
    for (const currentRewardRecord of currentSelectedRecord[currentLedgerField]) {
      if (!isAchievementRecord(currentRewardRecord) || !Number.isSafeInteger(currentRewardRecord.amount) || currentRewardRecord.amount < 1) throw new Error(invalidAchievementMessage);
      const currentRewardDefinition = currentCatalogRecords[currentRewardRecord.achievementId];
      currentOutputLines.push(renderAchievementText(currentRewardDefinition?.translations?.ko?.name ?? currentRewardDefinition?.name ?? currentRewardRecord.achievementId)
        +' +'+currentRewardRecord.amount+' '+currentCurrencyName);
    }
  }
  currentOutputLines.push('보존 시즌: '+(Object.keys(currentHistoryRecords).map(renderAchievementText).join(', ') || '없음'));
  return currentOutputLines.join('\n');
}
