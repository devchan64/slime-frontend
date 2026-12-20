import {resolveBorrowedLoanSource} from '../src/client/party-candidate-validation.mjs';
import {requestCognitoTokens} from '../src/client/cognito-tokens.mjs';
import {executeDeveloperCommand} from './text-developer-commands.mjs';
import {executeDirectMessageCommand} from './text-direct-messages.mjs';
import {validateProductionBagItem} from '../src/client/production-bag-validation.mjs';
import {executeRefiningMissionCommand} from './text-refining-missions.mjs';
import {validateExplorationResult,describeExplorationReward} from '../src/client/exploration-result.mjs';
import {isHealthDepleted} from '../src/client/health-state.mjs';
import {validateGuildMembership} from '../src/client/guild-membership-validation.mjs';
import {executeOnlinePartyCommand} from './text-online-party.mjs';
import {executeGuildRecruitment} from './text-guild-recruitment.mjs';
import {executePartyCandidateCommand} from './text-party-candidates.mjs';
import {readBorrowedParticipation,removeBorrowedParticipant} from './text-borrowed-participation.mjs';
import {executeEquipmentCommand} from './text-equipment-commands.mjs';
import {executeWorkshopCommand} from './text-workshop-commands.mjs';
import {executeConsumableCommand} from './text-consumable-commands.mjs';
import {executeSkillCardCommand} from './text-skill-card-commands.mjs';
import {executeSubstituteHuntCommand} from './text-substitute-hunts.mjs';
import {executeParcelCommand} from './text-parcel-commands.mjs';
import {executeCostumeReadCommand} from './text-costume-catalog.mjs';
import {executeNpcCommand,executeTimedEventJournal} from './text-npc-commands.mjs';
import {executeGuildSaleCommand} from './text-guild-sales.mjs';
import {executeCitizenshipCommand,formatCitizenshipSummary} from './text-citizenship-commands.mjs';
import {executeProcessingCommand} from './text-processing-commands.mjs';
import {parseTravelerBarterSelection,validateTravelerBarterQuote,formatTravelerBarterPayment,formatTravelerPermitSummary,readTravelerGuardCenters,requireTravelerGuardPresence,validateTravelerQuoteResponse,captureTravelerQuoteContext} from './text-traveler-permits.mjs';
import {normalizeChannelAddressInput,validateChannelIdentifierInput,formatChannelListingOutput} from './text-channel-commands.mjs';
import { randomUUID } from 'node:crypto';

const BATTLE_PATH = '/v1/game/battle/commands';
const SCOUTING_RISK_NAMES = Object.freeze({ LOW: '낮음', EVEN: '대등', HIGH: '높음', VERY_HIGH: '매우 높음', UNKNOWN: '알 수 없음' });
export class ApiFailure extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

// 브라우저·자산·비공개 서버 모듈에 의존하지 않는 HTTP 클라이언트다.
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
  }
  async request(path, body, currentRequestMethod, accessToken=this.tokens?.access_token) {
    const response = await this.fetcher(this.baseUrl + path, {
      method: currentRequestMethod ?? (body === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', 'X-Slime-Protocol': '2', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000), redirect: 'error',
    });
    let result;
    try { result = await response.json(); }
    catch { throw new ApiFailure('INVALID_API_RESPONSE', '서버가 올바른 JSON을 반환하지 않았습니다.', response.status); }
    if (!response.ok) throw new ApiFailure(result.code, result.messages?.ko ?? result.message ?? `HTTP ${response.status}`, response.status);
    return result;
  }
  requireAuthenticationContext(currentRequestTokens) {
    if(this.tokens!==currentRequestTokens)
      throw new Error('인증 요청 중 로그인 정보가 변경되어 이전 응답을 처리할 수 없습니다.');
  }
  accept(state) {
    if (state?.protocolVersion !== 2 || !state.me ||
        !['generation', 'epoch', 'cursor'].every(key => Number.isSafeInteger(state[key])) ||
        !Number.isSafeInteger(state.me.version))
      throw new ApiFailure('INVALID_API_RESPONSE', '지원하지 않거나 불완전한 상태 응답입니다.');
    const old = this.state;
    if (old && (state.generation < old.generation ||
        (state.generation === old.generation && (state.epoch < old.epoch ||
        (state.epoch === old.epoch && state.cursor < old.cursor))))) return;
    if(old&&(old.me.id!==state.me.id||old.generation!==state.generation)){this.directMessageClient?.disposeDirectMessages();this.directMessageClient=null;}
    this.state = state;
  }
  setTokens(tokens) {
    if (typeof tokens?.access_token !== 'string' || typeof tokens.refresh_token !== 'string')
      throw new ApiFailure('INVALID_API_RESPONSE', '로그인 토큰이 누락되었습니다.');
    this.tokens = tokens;
  }
  async login(currentAuthorizationRequest) {
    this.directMessageClient?.disposeDirectMessages();this.directMessageClient=null;
    const currentRequestTokens=this.tokens;
    const currentResponseTokens=await requestCognitoTokens(process.env.COGNITO_DOMAIN,process.env.COGNITO_CLIENT_ID,
      {grant_type:'authorization_code',redirect_uri:'http://127.0.0.1:8765/auth/callback',
       code:currentAuthorizationRequest.code,code_verifier:currentAuthorizationRequest.code_verifier},this.fetcher);
    this.requireAuthenticationContext(currentRequestTokens);
    const session=await this.request('/v1/auth/session',{},'POST',currentResponseTokens.access_token);
    this.requireAuthenticationContext(currentRequestTokens);
    this.setTokens({...currentResponseTokens,user_id:session.user_id,generation:session.generation});
    this.pendingCommandRequest=null;
    this.state=null;
    await this.snapshot();
  }
  async snapshot() {
    const currentRequestTokens=this.tokens;
    const currentResponseState=await this.request('/v1/game/state');
    if(this.tokens!==currentRequestTokens)
      throw new Error('상태 조회 중 로그인 정보가 변경되었습니다. 현재 세션에서 다시 조회하세요.');
    if((currentRequestTokens?.user_id!==undefined&&currentResponseState?.me?.id!==currentRequestTokens.user_id)
      ||(this.state?.me?.id!==undefined&&currentResponseState?.me?.id!==this.state.me.id))
      throw new ApiFailure('INVALID_API_RESPONSE','상태 응답의 플레이어가 현재 로그인 대상과 일치하지 않습니다.');
    this.accept(currentResponseState);
    return this.state;
  }
  async refresh() {
    const currentRequestTokens=this.tokens;
    if(!currentRequestTokens)throw new Error('먼저 로그인하세요.');
    const currentResponseTokens=await requestCognitoTokens(process.env.COGNITO_DOMAIN,process.env.COGNITO_CLIENT_ID,
      {grant_type:'refresh_token',refresh_token:currentRequestTokens.refresh_token},this.fetcher);
    this.requireAuthenticationContext(currentRequestTokens);
    this.setTokens({...currentRequestTokens,...currentResponseTokens});
  }
  async heartbeat() {
    try {
      await this.request('/v1/sessions/heartbeat', {});
      return true;
    } catch (error) {
      // 서버 재기동 중의 연결 실패는 다음 주기에 재시도한다. 세션 거절은 호출자에게 전달한다.
      if ((error instanceof TypeError && error.message === 'fetch failed') ||
          error.name === 'TimeoutError' || (error.status >= 500 && error.status < 600)) return false;
      throw error;
    }
  }
  async logout() {
    const currentRequestTokens=this.tokens;
    await this.request('/v1/auth/logout', {});
    this.requireAuthenticationContext(currentRequestTokens);
    this.tokens = null;
    this.state = null;
    this.directMessageClient?.disposeDirectMessages();this.directMessageClient=null;
    this.pendingCommandRequest=null;
  }
  async command(path, body = {}, projectCommandResponse = null, currentCommandOptions = {}) {
    if (!this.state) throw new Error('먼저 로그인하세요.');
    if(this.pendingCommandRequest)throw new Error('결과가 확인되지 않은 명령이 있습니다. retry로 먼저 확인하세요.');
    const expectedVersion = path === BATTLE_PATH ? this.state.battle?.version : this.state.me.version;
    if (!Number.isSafeInteger(expectedVersion)) throw new Error('명령에 필요한 상태 버전이 없습니다.');
    this.pendingCommandRequest={path,payload:{...body,...(currentCommandOptions.includeRequestIdentifier===false?{}:{requestId:randomUUID()}),expectedVersion},projectCommandResponse,endsGameSession:currentCommandOptions.endsGameSession===true,validateCommandResponse:currentCommandOptions.validateCommandResponse,fetchStateAfterReceipt:currentCommandOptions.fetchStateAfterReceipt,readReceiptPlayerVersion:currentCommandOptions.readReceiptPlayerVersion,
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
    if(this.pendingCommandInFlight)throw new Error('명령 응답을 기다리는 중입니다.');
    this.requirePendingCommandOwnership(currentPendingCommand);
    this.pendingCommandInFlight=true;
    try{
      for(let currentAttemptCount=0;currentAttemptCount<2;currentAttemptCount++){
        this.requirePendingCommandOwnership(currentPendingCommand);
        let currentCommandResult;
        try{
          currentCommandResult=currentPendingCommand.confirmedCommandResult??await this.request(currentPendingCommand.path,currentPendingCommand.payload);
          this.requirePendingCommandOwnership(currentPendingCommand);
          currentPendingCommand.validateCommandResponse?.(currentCommandResult,currentPendingCommand.payload);
          if(currentPendingCommand.fetchStateAfterReceipt){
            const currentReceiptVersion=currentPendingCommand.readReceiptPlayerVersion(currentCommandResult);
            if(!Number.isSafeInteger(currentReceiptVersion)||currentReceiptVersion<0)throw new Error('명령 영수증의 상태 버전이 올바르지 않습니다.');
            currentPendingCommand.confirmedCommandResult=currentCommandResult;
            const currentFetchedState=await this.request('/v1/game/state');
            this.requirePendingCommandOwnership(currentPendingCommand);
            if(this.state?.me.id!==currentPendingCommand.playerId||this.state.generation!==currentPendingCommand.generation
              ||this.tokens?.user_id!==currentPendingCommand.ownerId||currentFetchedState.me?.id!==currentPendingCommand.playerId
              ||currentFetchedState.generation!==currentPendingCommand.generation
              ||!Number.isSafeInteger(currentFetchedState.me.version)||currentFetchedState.me.version<currentReceiptVersion)
              throw new Error('명령 이후 상태가 현재 플레이어·세션과 일치하지 않습니다.');
            this.accept(currentFetchedState);
          }else if(!currentPendingCommand.endsGameSession){
            const currentResponseState=currentCommandResult.state;
            if(currentResponseState?.me?.id!==currentPendingCommand.playerId
              ||currentResponseState?.generation!==currentPendingCommand.generation)
              throw new ApiFailure('INVALID_API_RESPONSE','명령 응답의 플레이어·세션이 요청 대상과 일치하지 않습니다.');
            this.accept(currentResponseState);
          }
        }catch(currentRequestError){
          this.requirePendingCommandOwnership(currentPendingCommand);
          const currentOutcomeUncertain=!!currentPendingCommand.confirmedCommandResult||!(currentRequestError instanceof ApiFailure)||currentRequestError.status>=500||currentRequestError.code==='INVALID_API_RESPONSE';
          if(!currentOutcomeUncertain){
            this.pendingCommandRequest=null;
            if(currentRequestError.code==='VERSION_CONFLICT')await this.snapshot();
            throw currentRequestError;
          }
          if(currentAttemptCount===0)continue;
          throw new Error('명령 결과를 확인하지 못했습니다. retry로 같은 요청을 다시 확인하세요. 요청 ID: '+(currentPendingCommand.payload.requestId??currentPendingCommand.path),{cause:currentRequestError});
        }
        this.pendingCommandRequest=null;
        return currentPendingCommand.projectCommandResponse?currentPendingCommand.projectCommandResponse(currentCommandResult):this.state;
      }
    }finally{this.pendingCommandInFlight=false;}
  }
  async interact(line) {
    const input = line.trim();
    if (!input) return null;
    // 터미널의 실제 입력 경로 전용이다. 자동 snapshot/heartbeat에서 호출하지 않는다.
    await this.request('/v1/sessions/activity', {});
    return input === 'help' ? null : this.execute(input);
  }
  async execute(line) {
    const [name, ...args] = line.trim().split(/\s+/);
    const arity = n => { if (args.length !== n) throw new Error('명령 인수를 확인하세요. help로 사용법을 볼 수 있습니다.'); };
    if(name==='retry'){arity(0);return this.submitPendingCommand();}
    if(name==='dm')return executeDirectMessageCommand(this,line);
    if(this.pendingCommandRequest&&!['state','bag','skills','hunts','journal','guards','channels','costumes'].includes(name)
      &&!(name==='pattern'&&args[0]==='show')
      &&!(name==='party'&&args[0]==='list')
      &&!(name==='recruitment'&&args[0]==='list')
      &&!(name==='loans'&&!['remove','add'].includes(args[0]))
      &&!(name==='citizenship'&&['list','guilds'].includes(args[0]))
      &&!(name==='processing'&&['catalog','contracts','facilities'].includes(args[0]))
      &&!(name==='npc'&&['list','talk'].includes(args[0]))
      &&!(name==='substitute'&&args[0]==='list')
      &&!(name==='missions'&&args[0]==='list')
      &&!(name==='equipment'&&['list','history'].includes(args[0]))
      &&!(name==='workshop'&&['catalog','contracts'].includes(args[1]))
      &&!(name==='consumables'&&['catalog','contracts'].includes(args[0]))
      &&!(name==='cards'&&['list','shop'].includes(args[0]))
      &&!(name==='materials'&&args[0]==='list'))throw new Error('결과가 확인되지 않은 명령이 있습니다. retry로 먼저 확인하세요.');
    const battle = (type, extra = {}) => {
      if (!this.state?.battle) throw new Error('참가 중인 전투가 없습니다.');
      return this.command(BATTLE_PATH, { action: { type, battleId: this.state.battle.id, turnId: this.state.battle.turnId, ...extra } });
    };
    if (name === 'dev') return executeDeveloperCommand(this,args);
    if (name === 'party') return executeOnlinePartyCommand(this,args);
    if (name === 'missions') return executeRefiningMissionCommand(this,args);
    if (name === 'equipment') return executeEquipmentCommand(this,args);
    if (name === 'workshop') return executeWorkshopCommand(this,args);
    if (name === 'consumables') return executeConsumableCommand(this,args);
    if (name === 'cards') return executeSkillCardCommand(this,args);
    if (name === 'books') throw new Error('스킬북 기능은 종료되었습니다. cards list / cards shop / cards buy / cards use를 이용하세요.');
    if (name === 'substitute') return executeSubstituteHuntCommand(this,args);
    if (name === 'parcels') return executeParcelCommand(this,args);
    if(name==='rewards'&&args[0]==='parcels')return executeParcelCommand(this,args.slice(1));
    if (name === 'costumes') return executeCostumeReadCommand(this,args);
    if (name === 'npc'||name === 'quest') return executeNpcCommand(this,name,args);
    if (name === 'materials') return executeGuildSaleCommand(this,args);
    if (name === 'citizenship') return executeCitizenshipCommand(this,args);
    if (name === 'processing') return executeProcessingCommand(this,args);
    if (name === 'guards') {
      arity(0);
      return readTravelerGuardCenters(this.state).map(currentGuardEntry=>currentGuardEntry.name.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ')+' ['+currentGuardEntry.id+'] ('+currentGuardEntry.position.column+','+currentGuardEntry.position.row+')').join('\n') || '현재 맵에 경비센터가 없습니다.';
    }
    if (name === 'permit') {
      if(args[0]!=='barter')arity(2);
      if(!['quote','barter','buy'].includes(args[0]))throw new Error('permit quote 경비센터ID 또는 permit buy 경비센터ID로 입력하세요.');
      const currentGuardEntry=requireTravelerGuardPresence(this.state,args[1]);
      const currentQuoteContext=captureTravelerQuoteContext(this.state);
      const currentEndpointPrefix='/v1/game/guard-centers/'+encodeURIComponent(currentGuardEntry.id);
      if(args[0]==='quote'||args[0]==='barter'){
        this.travelerPermitQuote=null;
        const currentRequestStarted=performance.now();
        const currentPaymentSelection=args[0]==='barter'?parseTravelerBarterSelection(args):null;
        const currentQuoteResponse=currentPaymentSelection
          ?validateTravelerBarterQuote(await this.request(currentEndpointPrefix+'/traveler-permit-barter-quote',currentPaymentSelection),currentGuardEntry,currentPaymentSelection)
          :validateTravelerQuoteResponse(await this.request(currentEndpointPrefix+'/traveler-permit-quote'),currentGuardEntry);
        if(captureTravelerQuoteContext(this.state)!==currentQuoteContext)throw new Error('견적 조회 중 플레이어·위치가 변경되었습니다.');
        this.travelerPermitQuote={quote:currentQuoteResponse,context:currentQuoteContext,receivedAt:currentRequestStarted};
        return (currentQuoteResponse.payment?formatTravelerBarterPayment(currentQuoteResponse.payment)+'\n':'')+'여행자증명서 5P · 현실 7일 · 견적 유효 '+(currentQuoteResponse.expiresAt-currentQuoteResponse.serverTime)+'초 · 발급 확정: permit buy '+currentGuardEntry.id;
      }
      const currentStoredQuote=this.travelerPermitQuote;
      if(!currentStoredQuote || currentStoredQuote.context!==currentQuoteContext || currentStoredQuote.quote.guardCenterId!==currentGuardEntry.id
        || performance.now()-currentStoredQuote.receivedAt>=(currentStoredQuote.quote.expiresAt-currentStoredQuote.quote.serverTime)*1000)
        throw new Error('유효한 견적이 없습니다. permit quote 경비센터ID로 먼저 확인하세요.');
      this.travelerPermitQuote=null;
      return this.command('/v2/game/guard-centers/'+encodeURIComponent(currentGuardEntry.id)+'/traveler-permit-purchases',{policyVersion:currentStoredQuote.quote.policyVersion,priceP:currentStoredQuote.quote.priceP,quotedExpiresAt:currentStoredQuote.quote.expiresAt,...(currentStoredQuote.quote.payment?{payment:currentStoredQuote.quote.payment}:{})});
    }
    if (name === 'channels') {
      arity(0);
      if(!this.state?.map?.id)throw new Error('현재 맵 상태가 필요합니다. state로 먼저 조회하세요.');
      const currentRequestTokens=this.tokens;
      const currentChannelContext=JSON.stringify([this.state.me.id,this.state.generation,this.state.epoch,this.state.map.id]);
      const currentRequestedMap=this.state.map.id;
      const currentListingResponse=await this.request('/v1/channels');
      if(this.tokens!==currentRequestTokens||!this.state
        ||currentChannelContext!==JSON.stringify([this.state.me.id,this.state.generation,this.state.epoch,this.state.map?.id]))
        throw new Error('채널 조회 중 맵·플레이어·세션이 변경되었습니다. 다시 조회하세요.');
      return formatChannelListingOutput(currentListingResponse,currentRequestedMap);
    }
    if (name === 'channel') {
      arity(2);
      if(!['address','id'].includes(args[0]))throw new Error('channel address 주소 또는 channel id 채널ID로 입력하세요.');
      if(this.state?.me.mode!=='FIELD' || this.state.me.battleId || this.state.battle || this.state.reservation)throw new Error('전투·조우가 없는 필드에서만 채널을 이동할 수 있습니다.');
      if(this.state.me.partyId)throw new Error('파티를 탈퇴한 뒤 채널을 이동하세요.');
      if(this.state.me.healthRecoveryPending || isHealthDepleted(this.state.me))throw new Error('전투불능 후 최대 HP의 50% 이상을 회복해야 이동할 수 있습니다. state로 현재 회복 상태를 확인하세요.');
      const requestedChannelTarget=args[0]==='address' ? {address:normalizeChannelAddressInput(args[1])} : {channelId:validateChannelIdentifierInput(args[1])};
      return this.command('/v1/channels/joins',requestedChannelTarget);
    }
    if (name === 'state') { arity(0); return this.snapshot(); }
    if (name === 'rest') {
      arity(1);
      const requestedRestAction = args[0];
      if (!['start', 'stop'].includes(requestedRestAction)) throw new Error('rest start 또는 rest stop으로 입력하세요.');
      if (this.state?.battle || this.state?.me.mode !== 'FIELD') throw new Error('필드에서만 휴식할 수 있습니다.');
      return this.command('/v1/game/rest/' + requestedRestAction);
    }
    if (name === 'auto') {
      arity(1);
      if (!['on','off'].includes(args[0])) throw new Error('auto on 또는 auto off를 입력하세요.');
      return battle('AUTO_PLAY', {enabled: args[0] === 'on'});
    }
    if (name === 'pattern') {
      if (args[0] === 'show') {
        arity(1);
        const currentPatternResponse = await this.request('/v2/players/me/automatic-pattern');
        return currentPatternResponse.pattern === null ? '등록된 자동전투 패턴이 없습니다.' : JSON.stringify(currentPatternResponse.pattern, null, 2);
      }
      if (args[0] === 'clear') {
        arity(1);
        return this.command('/v2/players/me/automatic-pattern', {pattern: null});
      }
      if (args[0] !== 'set' || args.length < 2) throw new Error('pattern show / pattern clear / pattern set JSON을 입력하세요.');
      const requestedPatternRecord = JSON.parse(args.slice(1).join(' '));
      if (requestedPatternRecord === null || typeof requestedPatternRecord !== 'object' || Array.isArray(requestedPatternRecord))
        throw new Error('패턴은 version과 rules를 포함한 JSON 객체여야 합니다.');
      return this.command('/v2/players/me/automatic-pattern', {pattern: requestedPatternRecord});
    }
    if (name === 'skills') {
      arity(0);
      await this.snapshot();
      return formatPlayerSkills(this.state.me);
    }
    if (name === 'loadout') {
      if (!args.length) throw new Error('loadout 스킬ID ... 또는 loadout clear를 입력하세요.');
      if (this.state?.battle || !['LOBBY', 'FIELD'].includes(this.state?.me.mode))
        throw new Error('전투·조우 중에는 스킬 슬롯을 변경할 수 없습니다.');
      const requestedSkillIdentifiers = args.length === 1 && args[0] === 'clear' ? [] : args;
      if (requestedSkillIdentifiers.includes('clear') || new Set(requestedSkillIdentifiers).size !== requestedSkillIdentifiers.length)
        throw new Error('스킬 ID는 중복 없이 지정하고 clear는 단독으로 사용하세요.');
      return this.command('/v2/players/me/skill-loadout', { skills: requestedSkillIdentifiers });
    }
    if (name === 'bag') {
      arity(0);
      await this.snapshot();
      return formatPlayerBag(this.state.me.bag)+'\n'+formatTravelerPermitSummary(this.state.me.travelerPermitSummary,this.state.serverTime,this.state.me.id);
    }
    if (name === 'first-aid' || name === 'use-item') {
      const currentFirstAidBatch=args[0]?.replace(/^production-batch:/,'');
      if(name==='first-aid'){
        if(args.length>1||(args.length===1&&!/^[A-Za-z0-9_-]{1,60}$/.test(currentFirstAidBatch)))throw new Error('first-aid [배치ID]로 입력하세요.');
      }else arity(1);
      if (this.state?.battle || this.state?.me.mode !== 'FIELD') throw new Error('필드에서만 응급처치·소모품을 사용할 수 있습니다.');
      return name === 'first-aid' ? this.command('/v1/game/skills/first-aid',args.length?{batchId:currentFirstAidBatch}:{})
        : this.command('/v1/game/consumables/use', { itemId: args[0] });
    }
    if (name === 'explore') {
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
    if (name === 'scout') {
      arity(1);
      if (this.state?.battle || this.state?.me.mode !== 'FIELD') throw new Error('필드에서만 정찰할 수 있습니다.');
      return this.command('/v1/game/skills/scout', { monsterId: args[0] }, receivedCommandResult =>
        formatScoutingResult(receivedCommandResult.scouting) + '\n' + formatState(this.state));
    }
    if (name === 'rewards') {
      if (args.length > 1) throw new Error('rewards [다음커서] 또는 rewards claim-all을 입력하세요.');
      if (args[0] === 'claim-all') {
        const receivedClaimResult = await this.request('/v1/accounts/me/rewards/claim-all', {});
        const renderedClaimResult = formatRewardClaimResult(receivedClaimResult);
        await this.snapshot();
        return renderedClaimResult;
      }
      if (args.length && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(args[0]))
        throw new Error('보관함에서 표시한 다음커서 UUID를 입력하세요.');
      return formatAccountRewardPage(await this.request('/v1/accounts/me/rewards' + (args.length ? '?after=' + encodeURIComponent(args[0]) : '')));
    }
    if (name === 'achievements') {
      if (args.length > 1 || args.length === 1 && !/^[a-z][a-z0-9_]*$/.test(args[0]))
        throw new Error('achievements [시즌ID]를 입력하세요.');
      const currentRequestTokens = this.tokens;
      const currentProgressResponse = await this.request('/v2/players/me/achievements');
      this.requireAuthenticationContext(currentRequestTokens);
      const currentCatalogResponse = !args.length || args[0] === currentProgressResponse.seasonId
        ? await this.request('/v1/achievements') : undefined;
      this.requireAuthenticationContext(currentRequestTokens);
      return formatAchievementRecords(currentProgressResponse, currentCatalogResponse, args[0]);
    }
    if (name === 'hunts') {
      if (args.length > 1 || args.length === 1 && (!/^\d+$/.test(args[0]) || !Number.isSafeInteger(Number(args[0]))))
        throw new Error('hunts 또는 hunts 다음커서(0 이상의 정수)를 입력하세요.');
      const requestedHuntCursor = args.length ? Number(args[0]) : 0;
      return formatHuntLedger(await this.request('/v2/players/me/hunts?after=' + requestedHuntCursor + '&limit=50'), requestedHuntCursor);
    }
    if (name === 'journal') {
      if(args[0]==='timed')return executeTimedEventJournal(this,args.slice(1));
      arity(0);
      return formatMainEventJournal(await this.request('/v1/game/main-events'));
    }
    if(name==='recruitment')return executeGuildRecruitment(this,args);
    if (name === 'loans') {
      if(['candidates','add'].includes(args[0]))return executePartyCandidateCommand(this,args);
      if(args[0]==='remove'){arity(2);return removeBorrowedParticipant(this,args[1]);}
      if(args[0]==='participation'){arity(1);return readBorrowedParticipation(this);}
      if (args.length > 1) throw new Error('loans 또는 loans 다음커서로 입력하세요.');
      return formatBorrowedLoanPage(await this.request('/v2/players/me/loans' + (args.length ? '?after=' + encodeURIComponent(args[0]) : '')));
    }
    if (['enter', 'away', 'resume'].includes(name)) { arity(0); return this.command(`/v1/world/${name}`); }
    if (name === 'create') { arity(1); return this.command('/v2/players/me', { nickname: args[0] }); }
    if (name === 'skill') { arity(1); return this.command('/v2/players/me/skills', { skill: args[0] }); }
    if (name === 'attribute') { arity(1); return this.command('/v2/players/me/attributes', { attribute: args[0] }); }
    if (name === 'gate') {
      if (args.length > 1) throw new Error('gate 또는 gate 웨이포인트ID로 입력하세요.');
      if (this.state?.battle) throw new Error('전투 중에는 맵을 이동할 수 없습니다.');
      const position = this.state?.me.position;
      const candidates = (this.state?.map?.connections ?? []).filter(g =>
        g.column === position?.column && g.row === position?.row && (!args.length || g.id === args[0]));
      if (candidates.length !== 1) throw new Error('현재 위치의 웨이포인트를 확인하세요. state에서 ID와 좌표를 볼 수 있습니다.');
      return this.command('/v1/maps/transitions', { connectionId: candidates[0].id });
    }
    if (name === 'encounter') { arity(1); return this.command('/v1/game/encounters/reserve', { monsterId: args[0] }); }
    if (name === 'cancel' || (name === 'ready' && this.state?.reservation)) {
      arity(0);
      if (!this.state?.reservation) throw new Error('조우 예약이 없습니다.');
      return this.command(`/v1/game/encounters/${name}`, { reservationId: this.state.reservation.id });
    }
    if (name === 'move') {
      arity(2);
      if (!args.every(v => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)))) throw new Error('좌표는 0 이상의 정수입니다.');
      const position = { column: Number(args[0]), row: Number(args[1]) };
      return this.state?.battle ? battle('MOVE', { position }) : this.command('/v1/game/moves', { position });
    }
    if (name === 'use-skill') { arity(2); return battle('SKILL', { actionId: args[0], targetId: args[1] }); }
    if (name === 'attack') { arity(1); return battle('ATTACK', { targetId: args[0] }); }
    const actions = { ready: 'READY', end: 'END_TURN', surrender: 'SURRENDER' };
    if (Object.hasOwn(actions, name)) { arity(0); return battle(actions[name]); }
    throw new Error('지원하지 않는 명령입니다. help로 사용법을 확인하세요.');
  }
}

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
    lines.push(`전투 ${b.id} | ${b.status} | 턴 ${b.turnId} | 현재 ${b.order[b.index]}`);
    for (const u of b.units) lines.push(`${u.id} ${u.name} [${u.side}] (${u.position.column},${u.position.row}) ${u.side === 'enemy' ? (u.healthVisibility === 'BANDED' ? `추정 건강 단계 ${u.hp}/${u.maxHp}` : '체력 정보 없음') : `HP ${u.hp}/${u.maxHp}${Number.isInteger(u.ap) && Number.isInteger(u.maxAp) ? ` | AP ${u.ap}/${u.maxAp}` : ''}`}`);
    const currentOwnedUnit = b.units.find(currentUnitRecord => currentUnitRecord.id === state.me.id && currentUnitRecord.side === 'ally');
    if (currentOwnedUnit) lines.push(currentOwnedUnit.automaticPlay === true ? '자동전투 켬 · 수동 행동 전 auto off로 해제하세요.' : '자동전투 끔 · auto on으로 시작할 수 있습니다.');
    const recoveringBattleUnit = b.units.find(battleUnitEntry => battleUnitEntry.id === state.me.id && battleUnitEntry.healthRecoveryPending);
    if (recoveringBattleUnit) lines.push('전투 이동 불가: 전투불능 회복 대기 · 제자리 행동/턴 종료 가능');
    lines.push(`이동 가능: ${(b.tactics?.moves ?? []).map(m => `${m.position.column},${m.position.row}${Number.isInteger(m.apCost) ? ` (${m.apCost} AP → 잔여 ${m.apAfter})` : ''}`).join(' / ') || '없음'}`);
    lines.push(...formatBattleSkillActions(b.tactics?.skillActions));
    lines.push(`공격 가능: ${(b.tactics?.attacks ?? []).map(a => `${a.targetId}${Number.isInteger(a.apCost) ? ` (${a.apCost} AP)` : ''}`).join(', ') || '없음'}`);
  } else {
    lines.push(...formatPersonalMarkers(state.me.personalMarkers, state.map?.id, state.serverTime));
    for (const m of state.monsters ?? []) lines.push(`${m.id} ${m.name ?? ''} (${m.position.column},${m.position.row}) ${m.state}`);
    for (const g of state.map?.connections ?? []) lines.push(`웨이포인트 ${g.id} (${g.column},${g.row}) → ${g.targetName ?? g.target}`);
  }
  return lines.join('\n');
}


export function formatBorrowedLoanPage(receivedLoanPage) {
  if (!receivedLoanPage || !Number.isFinite(receivedLoanPage.serverTime) || !Array.isArray(receivedLoanPage.entries)
      || !(receivedLoanPage.nextCursor === null || typeof receivedLoanPage.nextCursor === 'string')) {
    throw new Error('대여 목록 응답 형식이 올바르지 않습니다.');
  }
  const renderedLoanLines = receivedLoanPage.entries.map(receivedLoanEntry => {
    if (!receivedLoanEntry || typeof receivedLoanEntry.name !== 'string' || typeof receivedLoanEntry.id !== 'string'
        || !Number.isSafeInteger(receivedLoanEntry.hp) || !Number.isSafeInteger(receivedLoanEntry.maxHp)
        || receivedLoanEntry.hp < 0 || receivedLoanEntry.maxHp <= 0 || receivedLoanEntry.hp > receivedLoanEntry.maxHp
        || ('healthRecoveryPending' in receivedLoanEntry && typeof receivedLoanEntry.healthRecoveryPending !== 'boolean')
        || !Number.isFinite(receivedLoanEntry.expiresAt) || typeof receivedLoanEntry.inBattle !== 'boolean') {
      throw new Error('대여 파티원 정보가 올바르지 않습니다.');
    }
    const remainingLoanMinutes = Math.max(0, Math.floor((receivedLoanEntry.expiresAt - receivedLoanPage.serverTime) / 60));
    return receivedLoanEntry.id + ' ' + receivedLoanEntry.name + (resolveBorrowedLoanSource(receivedLoanEntry.sourcePlayerId,receivedLoanEntry.sourceKind)==='GUILD'?' (NPC)':'') + ' | HP ' + receivedLoanEntry.hp + '/' + receivedLoanEntry.maxHp
      + ' | ' + (receivedLoanEntry.inBattle ? '전투 참가 중' : '대여 유지 중')
      + (receivedLoanEntry.healthRecoveryPending ? ' | 전투불능 회복 대기 · 최대 HP 50% 이상 회복 전 이동 불가' : '')
      + ' | ' + (receivedLoanEntry.expiresAt <= receivedLoanPage.serverTime ? '대여 만료' : '남은 기간 ' + remainingLoanMinutes + '분');
  });
  if (!renderedLoanLines.length) renderedLoanLines.push('대여 중인 파티원이 없습니다.');
  if (receivedLoanPage.nextCursor) renderedLoanLines.push('다음 페이지: loans ' + receivedLoanPage.nextCursor);
  return renderedLoanLines.join('\n');
}


export function formatMainEventJournal(receivedJournalPage) {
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
        || !isJournalText(currentJournalEntry.title) || !['ACCEPTED', 'COMPLETED'].includes(currentJournalEntry.status)
        || !isJournalInteger(currentJournalEntry.moneyP) || typeof currentJournalEntry.materialsSufficient !== 'boolean'
        || !Number.isFinite(currentJournalEntry.acceptedAt) || currentJournalEntry.acceptedAt < 0
        || (currentJournalEntry.status === 'ACCEPTED' ? currentJournalEntry.completedAt !== null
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
    const expectedMaterialSufficiency = currentJournalEntry.status === 'ACCEPTED'
      && currentJournalEntry.items.every(currentMaterialEntry => currentMaterialEntry.owned >= currentMaterialEntry.required);
    if (currentJournalEntry.materialsSufficient !== expectedMaterialSufficiency) throw new Error(invalidJournalMessage);
    renderedJournalLines.push(renderJournalText(currentJournalEntry.title) + ' [' + (currentJournalEntry.status === 'COMPLETED' ? '완료' : '진행 중') + ']');
    renderedJournalLines.push('수령: ' + renderJournalText(currentJournalEntry.giver.name) + ' → 전달: '
      + renderJournalText(currentJournalEntry.receiver.name) + ' (' + renderJournalText(currentJournalEntry.receiver.cityId)
      + ' / ' + renderJournalText(currentJournalEntry.receiver.facilityId) + ')');
    for (const currentMaterialEntry of currentJournalEntry.items) renderedJournalLines.push('재료: '
      + renderJournalText(currentMaterialEntry.nameTranslations.ko) + ' 현재 ' + currentMaterialEntry.owned + ' / 필요 ' + currentMaterialEntry.required);
    renderedJournalLines.push((currentJournalEntry.status === 'COMPLETED' ? '지급 보상: ' : '완료 보상: ') + currentJournalEntry.moneyP + 'P');
    if (currentJournalEntry.status === 'ACCEPTED') renderedJournalLines.push(currentJournalEntry.materialsSufficient
      ? '재료 충족 · 전달 권한은 별도 확인이 필요합니다.' : '재료가 부족합니다.');
  }
  return renderedJournalLines.join('\n') || '수령한 메인 의뢰가 없습니다.';
}


function formatBattleSkillActions(receivedSkillActions) {
  if (receivedSkillActions === undefined) return [];
  const invalidSkillMessage = '전투 스킬 응답 형식이 올바르지 않습니다.';
  const isSkillText = receivedSkillText => typeof receivedSkillText === 'string' && receivedSkillText.trim().length > 0;
  const renderSkillText = receivedSkillText => receivedSkillText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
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
      return renderSkillText(receivedSkillTarget.targetId) + ' (' + currentEffectDescription + ')';
    });
    return '전투 스킬 ' + renderSkillText(receivedSkillAction.name) + ' [' + renderSkillText(receivedSkillAction.actionId)
      + '] | ' + receivedSkillAction.apCost + ' AP | 대상: ' + (renderedSkillTargets.join(', ') || '없음')
      + (renderedSkillTargets.length ? ' | 사용: use-skill ' + renderSkillText(receivedSkillAction.actionId) + ' 대상ID' : ' (현재 사용 불가)');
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
  if (hasScoutingRisk && (receivedScoutingResult.riskVersion !== 1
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
        || !['material', 'consumable', 'skillbook', 'collection', 'refined_material'].includes(receivedBagItem.kind)
        || !Number.isSafeInteger(receivedBagItem.quantity) || receivedBagItem.quantity < 1
        || seenBagIdentifiers.has(receivedBagItem.id)) throw new Error(invalidBagMessage);
    if (receivedBagItem.kind === 'refined_material'
        ? !['low', 'medium', 'high'].includes(receivedBagItem.grade)
        : receivedBagItem.grade !== undefined) throw new Error(invalidBagMessage);
    validateProductionBagItem(receivedBagItem);
    seenBagIdentifiers.add(receivedBagItem.id);
    let renderedUseCommand = '';
    if (receivedBagItem.useAction !== undefined) {
      const receivedUseAction = receivedBagItem.useAction;
      if (receivedBagItem.kind !== 'consumable' || !receivedUseAction
          || !Number.isSafeInteger(receivedUseAction.consumedOnSuccess) || receivedUseAction.consumedOnSuccess < 1) throw new Error(invalidBagMessage);
      let renderedItemEffect = '';
      if (receivedUseAction.type === 'RESTORE_HP') {
        if (!Number.isSafeInteger(receivedUseAction.restorationHp) || receivedUseAction.restorationHp < 1
            || Object.keys(receivedUseAction).sort().join() !== 'consumedOnSuccess,restorationHp,type') throw new Error(invalidBagMessage);
        renderedItemEffect = 'HP 회복 ' + receivedUseAction.restorationHp;
      } else if (receivedUseAction.type === 'PLACE_MARKER') {
        if (!['ROUTE', 'LIGHT'].includes(receivedUseAction.markerKind)
            || !Number.isSafeInteger(receivedUseAction.validSeconds) || receivedUseAction.validSeconds < 1
            || Object.keys(receivedUseAction).sort().join() !== 'consumedOnSuccess,markerKind,type,validSeconds') throw new Error(invalidBagMessage);
        renderedItemEffect = (receivedUseAction.markerKind === 'ROUTE' ? '경로' : '광원') + ' 표식 ' + receivedUseAction.validSeconds + '초 · 현재 타일 설치';
      } else throw new Error(invalidBagMessage);
      renderedUseCommand = ' | ' + renderedItemEffect + ' · 소비 ' + receivedUseAction.consumedOnSuccess
        + '개 | 사용: use-item ' + renderBagText(receivedBagItem.id);
    }
    if(receivedBagItem.definitionId==='clean-bandage'&&receivedBagItem.batchId&&!receivedBagItem.useAction)renderedUseCommand=' | 응급처치: first-aid '+renderBagText(receivedBagItem.id);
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
        || !['ROUTE', 'LIGHT'].includes(receivedPersonalMarker.kind)
        || !Number.isSafeInteger(receivedPersonalMarker.position?.column) || receivedPersonalMarker.position.column < 0
        || !Number.isSafeInteger(receivedPersonalMarker.position?.row) || receivedPersonalMarker.position.row < 0
        || !Number.isFinite(receivedPersonalMarker.createdAt) || receivedPersonalMarker.createdAt < 0
        || !Number.isFinite(receivedPersonalMarker.expiresAt) || receivedPersonalMarker.expiresAt <= receivedPersonalMarker.createdAt) throw new Error(invalidMarkerMessage);
    seenMarkerIdentifiers.add(receivedPersonalMarker.id);
    if (receivedPersonalMarker.mapId !== currentMapIdentifier || receivedPersonalMarker.expiresAt <= observedServerTime) continue;
    renderedMarkerLines.push('개인 ' + (receivedPersonalMarker.kind === 'ROUTE' ? '경로' : '광원') + ' 표식 ('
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
  const receivedUsageLocks = receivedPlayerState.skillUseLocks ?? {};
  const invalidSkillsMessage = '스킬 응답 형식이 올바르지 않습니다.';
  const renderSkillText = receivedSkillText => receivedSkillText.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  if (receivedSkillLevels === undefined && receivedSkillDefinitions === undefined)
    return '현재 서버 응답에 스킬 정보가 없습니다.';
  if (!receivedSkillLevels || typeof receivedSkillLevels !== 'object' || Array.isArray(receivedSkillLevels)
      || !receivedSkillDefinitions || typeof receivedSkillDefinitions !== 'object' || Array.isArray(receivedSkillDefinitions)
      || !Array.isArray(receivedSkillLoadout) || new Set(receivedSkillLoadout).size !== receivedSkillLoadout.length
      || !Number.isSafeInteger(receivedSlotLimit) || receivedSlotLimit < 1 || receivedSkillLoadout.length > receivedSlotLimit
      || receivedSkillLoadout.some(receivedSkillIdentifier => typeof receivedSkillIdentifier !== 'string'
        || !Object.hasOwn(receivedSkillLevels, receivedSkillIdentifier))) throw new Error(invalidSkillsMessage);
  if (typeof receivedUsageLocks !== 'object' || Array.isArray(receivedUsageLocks)
      || Object.entries(receivedUsageLocks).some(([receivedSkillIdentifier, receivedUsageLock]) =>
        !Object.hasOwn(receivedSkillLevels, receivedSkillIdentifier) || !receivedUsageLock
        || receivedUsageLock.reason !== 'book_sold')) throw new Error(invalidSkillsMessage);
  const renderedSkillLines = ['전투 스킬 슬롯 ' + receivedSkillLoadout.length + '/' + receivedSlotLimit
    + ': ' + (receivedSkillLoadout.map(renderSkillText).join(', ') || '비어 있음')];
  for (const [receivedSkillIdentifier, receivedSkillLevel] of Object.entries(receivedSkillLevels)) {
    const receivedSkillDefinition = receivedSkillDefinitions[receivedSkillIdentifier];
    if (!receivedSkillIdentifier || !Number.isSafeInteger(receivedSkillLevel) || receivedSkillLevel < 0
        || !receivedSkillDefinition || typeof receivedSkillDefinition.name !== 'string' || !receivedSkillDefinition.name)
      throw new Error(invalidSkillsMessage);
    renderedSkillLines.push(renderSkillText(receivedSkillDefinition.name) + ' [' + renderSkillText(receivedSkillIdentifier)
      + '] Lv.' + receivedSkillLevel + (receivedSkillLoadout.includes(receivedSkillIdentifier) ? ' · 슬롯 지정' : '')
      + (receivedUsageLocks[receivedSkillIdentifier] ? ' · 사용 잠금 (스킬북 판매 기록)' : receivedSkillLevel === 0 ? ' · 효과 미활성' : ''));
    if (receivedSkillDefinition.actions !== undefined) {
      if (!Array.isArray(receivedSkillDefinition.actions)) throw new Error(invalidSkillsMessage);
      const seenActionIdentifiers = new Set();
      for (const receivedActionDefinition of receivedSkillDefinition.actions) {
        if (!receivedActionDefinition || typeof receivedActionDefinition.actionId !== 'string' || !receivedActionDefinition.actionId
            || seenActionIdentifiers.has(receivedActionDefinition.actionId)
            || typeof receivedActionDefinition.name !== 'string' || !receivedActionDefinition.name
            || !['requiredLevel', 'apCost', 'powerBasisPoints'].every(currentActionField =>
              Number.isSafeInteger(receivedActionDefinition[currentActionField]) && receivedActionDefinition[currentActionField] > 0)
            || ![null, 'one_handed_sword', 'two_handed_sword'].includes(receivedActionDefinition.requiredEquipment))
          throw new Error(invalidSkillsMessage);
        seenActionIdentifiers.add(receivedActionDefinition.actionId);
        const renderedActionStatus = receivedSkillLevel < receivedActionDefinition.requiredLevel
          ? 'Lv.' + receivedActionDefinition.requiredLevel + ' 필요'
          : receivedUsageLocks[receivedSkillIdentifier] ? '사용 잠금' : '레벨 조건 충족';
        const renderedEquipmentRequirement = receivedActionDefinition.requiredEquipment === 'one_handed_sword' ? '한손검'
          : receivedActionDefinition.requiredEquipment === 'two_handed_sword' ? '양손검' : '없음';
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


function validateRewardMaterialEntries(receivedMaterialEntries) {
  if (!Array.isArray(receivedMaterialEntries)) throw new Error('보상 재료 목록이 올바르지 않습니다.');
  const seenMaterialIdentifiers = new Set();
  for (const receivedMaterialEntry of receivedMaterialEntries) {
    if (!receivedMaterialEntry || typeof receivedMaterialEntry.materialId !== 'string' || !receivedMaterialEntry.materialId
        || seenMaterialIdentifiers.has(receivedMaterialEntry.materialId)
        || !Number.isSafeInteger(receivedMaterialEntry.quantity) || receivedMaterialEntry.quantity <= 0)
      throw new Error('보상 재료 ID·수량이 올바르지 않습니다.');
    seenMaterialIdentifiers.add(receivedMaterialEntry.materialId);
  }
}

export function formatRewardClaimResult(receivedClaimResult) {
  if (!Number.isSafeInteger(receivedClaimResult?.claimedCount) || receivedClaimResult.claimedCount < 0)
    throw new Error('보상 수령 응답이 올바르지 않습니다.');
  validateRewardMaterialEntries(receivedClaimResult.materials);
  if ((receivedClaimResult.claimedCount === 0) !== (receivedClaimResult.materials.length === 0))
    throw new Error('보상 수령 건수와 재료가 일치하지 않습니다.');
  return ['전체 보상 수령: ' + receivedClaimResult.claimedCount + '건', ...receivedClaimResult.materials.map(
    receivedMaterialEntry => receivedMaterialEntry.materialId + ' × ' + receivedMaterialEntry.quantity)].join('\n');
}

export function formatAccountRewardPage(receivedRewardPage) {
  if (!receivedRewardPage || !Number.isFinite(receivedRewardPage.serverTime) || !Array.isArray(receivedRewardPage.entries)
      || !(receivedRewardPage.nextCursor === null || typeof receivedRewardPage.nextCursor === 'string' && receivedRewardPage.nextCursor))
    throw new Error('보관함 응답이 올바르지 않습니다.');
  const renderedRewardLines = ['계정 보관함'];
  const seenRewardIdentifiers = new Set();
  for (const receivedRewardEntry of receivedRewardPage.entries) {
    if (!receivedRewardEntry || typeof receivedRewardEntry.id !== 'string' || !receivedRewardEntry.id || seenRewardIdentifiers.has(receivedRewardEntry.id)
        || !Number.isFinite(receivedRewardEntry.storedAt) || !Number.isFinite(receivedRewardEntry.expiresAt)
        || receivedRewardEntry.expiresAt <= receivedRewardEntry.storedAt || !Number.isFinite(new Date(receivedRewardEntry.expiresAt * 1000).getTime()))
      throw new Error('보관 보상 정보가 올바르지 않습니다.');
    seenRewardIdentifiers.add(receivedRewardEntry.id);
    validateRewardMaterialEntries(receivedRewardEntry.materials);
    if (!receivedRewardEntry.materials.length) throw new Error('보관 보상 재료가 비어 있습니다.');
    renderedRewardLines.push(receivedRewardEntry.id + ' | 수령 기한 ' + new Date(receivedRewardEntry.expiresAt * 1000).toISOString());
    for (const receivedMaterialEntry of receivedRewardEntry.materials) {
      if (!['ko', 'en'].every(currentLocaleCode => typeof receivedMaterialEntry.nameTranslations?.[currentLocaleCode] === 'string'
          && receivedMaterialEntry.nameTranslations[currentLocaleCode].trim())) throw new Error('보상 재료 이름이 올바르지 않습니다.');
      renderedRewardLines.push('  ' + receivedMaterialEntry.nameTranslations.ko + ' × ' + receivedMaterialEntry.quantity);
    }
  }
  if (!receivedRewardPage.entries.length) renderedRewardLines.push('수령할 보상이 없습니다.');
  if (receivedRewardPage.nextCursor) renderedRewardLines.push('다음 페이지: rewards ' + receivedRewardPage.nextCursor);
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
