import {journeyLocation} from '../client/saenyeokJourney';
import {lastWalkEstimate} from './saenyeokLastWalk';
import {firstNightSchedule} from '../client/saenyeokInterviews';
import {storyPlayback} from './storyPlayback';
import type {ComponentChildren} from 'preact';
import {FieldStoryReader} from './FieldStoryReader';
import {travelBackground} from './fieldStoryArt';
import {ConfirmationButton} from './ConfirmationButton';
import {OpeningImage} from './OpeningImage';
import {GAME_API_PATH} from '../client/gameContract';
import {SAENYEOK_SEASON, TRACE_SEASON} from '../client/worldSeriesContract';
import {FIELD_MODE} from '../client/travelContract';
import {nextHpGain, recoveryGuide, secondsUntilHpRecovery} from './recoveryGuide';
import {outsideStoryRegion, ReadingPlayback} from '@slime/engine/story';
import type {Client} from '../client/api';
import {isHealthDepleted} from '../client/health-state.mjs';
import {FieldRestControls, STOP_FIELD_REST} from './FieldRestControls';
import {garamSceneNumber, garamStep, type StoryReadingBookmark} from '../client/garamStep';
import {garamStoryPanel} from './GaramStepPanel';
import {CharacterStoryStepPanel, renderStoryCompanions} from './CharacterStoryStepPanel';
import {StoryEventMaze} from './StoryEventMaze';
import {protagonistName} from '../client/protagonist';
import {DialogueContext, StoryScreenPlayer, storySpeakerLabel} from './StoryScreenPlayer';
import {useStoryPresentation, type StoryPresentation} from './storyPresentation';
import {GameOptionSwitch} from './GameOptionSwitch';
import {useEffect, useMemo, useRef, useState} from 'preact/hooks';
import {WorldUnavailableError} from '../client/response';
import {noticeText, type Notice} from '../client/notice';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';

import {storyDestinationRoute, storyDestinationRegion} from './fieldNavigation';
import {storyRouteSummary} from './terrainMovementCost';
import {CONTINUE_STORY_ACTION, BEGIN_ENCOUNTER_ACTION, PENDING_ARRIVAL_REWARD, STORY_STEP_OPERATION, STORY_PLAYBACK_STATUS, STORY_PROGRESS_STAGE, STORY_REQUIREMENT_KIND, STORY_REGION_TRIGGER, STORY_BATTLE_RESULT} from '../client/story-playback.mjs';
// 대본 종류에 따라 내용만 전달하고 조작·삽화·대사의 배치는 공용 재생기에 맡긴다.
function renderStoryReader({chapter,number,title,resources,content,readingKey,showHeader=true}:{
  chapter:ComponentChildren; number:ComponentChildren; title:ComponentChildren;
  resources:ComponentChildren; content:ComponentChildren; readingKey?:string;
  showHeader?:boolean;
}) {
  return <section class="story-scene garam-reader" aria-live="polite">
    {showHeader && <div class="story-scene-header">
      <div class="story-scene-heading">
        <small>{chapter}</small>
        <h3>{number && <span class="garam-number">{number} </span>}{title}</h3>
      </div>
      <div class="story-resources">{resources}</div>
    </div>}
    <div class="garam-content" key={readingKey}>{content}</div>
  </section>;
}

const FIRST_GARAM_SCENE = 'CS-GARAM-SC0001';
const CARGO_IMAGE_LABEL = 'cargoImage';
const FIXED_COMPANION_RAON = 'raon';
const GUILD_COMPANION_SOURCE = 'GUILD';
const HOLD_CARGO_CHOICE = 'HOLD_CARGO';
const SIGNED_RECORD_FIRST = 'signed';
const MISSING_RECORD_FIRST = 'missing';


const SHOW_FRAME_OPERATION = STORY_STEP_OPERATION.show;
const openingIllustrationIds = [
  'meadow-first-light-v1',
  'meadow-dewdrop-v1',
  'meadow-slime-crossing-v1',
  'meadow-cart-tracks-v1',
  'iseulon-approach-v1',
  'iseulon-courtyard-v1',
  'iseulon-doyun-greeting-v1'
];

// 이전 API 버전의 시작 대기 화면도 지원한다.
const legacyOpening: StoryPresentation = {
  hash: 'legacy',
  frames: openingIllustrationIds.map(id => ({id, op:SHOW_FRAME_OPERATION, url:GAME_API_PATH.storyIllustrations + id, durationMs:1500})),
};

// 최초 재생의 URL에는 원본 해시가 붙는다. 구형 목록은 해시 없는 에셋 경로로 대조한다.
export function openingCounter(presentation: StoryPresentation, url?: string) {
  if (!url) return;
  const path = url.split('?')[0];
  const index = presentation.frames.findIndex(frame => frame.url.split('?')[0] === path);
  if (index >= 0) return {number:index + 1, total:presentation.frames.length};
}

// 구형 서버의 404만 기본 장면으로 복구한다. 손상된 응답은 다시 불러올 수 있게 실패로 남긴다.
export async function readStoryOpening(storyOpeningResponse: Response): Promise<StoryPresentation> {
  if (storyOpeningResponse.status === 404) return legacyOpening;
  if (!storyOpeningResponse.ok) throw new Error(String(storyOpeningResponse.status));
  const receivedStoryOpening: StoryPresentation = await storyOpeningResponse.json();
  if (!receivedStoryOpening.frames?.length || receivedStoryOpening.frames.some(currentStoryFrame => currentStoryFrame.op !== SHOW_FRAME_OPERATION
      || !currentStoryFrame.url.startsWith(GAME_API_PATH.storyIllustrations) || !(currentStoryFrame.durationMs > 0))) {
    throw new Error('Invalid presentation');
  }
  return receivedStoryOpening;
}

export function storyDefeatId(player:State['me']) {
  const result=player.lastResult;
  const story=player.storyPrologue;
  if (player.mode!==FIELD_MODE || result?.result!==STORY_BATTLE_RESULT.lose || !result.storySceneId ||
      result.storySceneId!==story?.sceneId) return;
  // 패배 분기는 재전투 직전의 대화나 연출부터 다시 시작할 수 있다.
  const step=garamStep(story);
  const playing=step ? step.status?.startsWith('WAIT_') : story.stage===STORY_PROGRESS_STAGE.play;
  return playing ? result.battleId : undefined;
}

const FIELD_STORY_BATTLE_OPTION = 'battle';

// 새녘은 일반 전투 대기 상태 대신 현장에서 전투 선택지를 제공한다.
export function saenyeokBattleReady(player: State['me']) {
  const step = garamStep(player.storyPrologue);
  return player.mode === FIELD_MODE && !player.regionReviewActive &&
    player.achievementSeasonId === SAENYEOK_SEASON && step?.characterStory === SAENYEOK_SEASON &&
    !step.traceTravel && !step.region && !!step.requestId &&
    !!step.options?.some(option => option.id === FIELD_STORY_BATTLE_OPTION);
}

// 패배한 장면에서 이동 없이 전투 시작을 다시 선택할 때만 준비 안내로 바꾼다.
export function storyRetryGuide(player: State['me']) {
  const step = garamStep(player.storyPrologue);
  const resting = player.fieldRest?.active;
  if (player.achievementSeasonId !== SAENYEOK_SEASON || step?.characterStory !== SAENYEOK_SEASON ||
      !storyDefeatId(player) || step.traceTravel || step.region || !step.requestId ||
      !step.options?.some(option => option.id === FIELD_STORY_BATTLE_OPTION)) {
    return {label: resting ? 'journal.storyRetryAfterRest' : 'journal.storyRetry', warnFp: false} as const;
  }
  return {
    label: resting ? 'journal.storyPrepareRetryAfterRest' : 'journal.storyPrepareRetry',
    warnFp: !needsFieldRecovery(player) && player.fp != null && player.fp <= 0,
  } as const;
}

// 새녘은 회복 후 성장이나 장비 변경 없이 이야기 창에서 전투 시작을 따로 선택한다.
export function storyRetryAdvice(player: State['me']) {
  if (saenyeokBattleReady(player)) return 'journal.saenyeokRetryAdvice';
  return needsFieldRecovery(player) ? 'journal.storyDefeatRest' : 'journal.storyDefeatReady';
}

// 휴식 종료가 실패하면 패배 안내를 유지한다. 응답 대기 중 장면이 바뀌어도 이전 전투를 열지 않는다.
export async function prepareStoryRetry(client:Pick<Client,'state'|'command'>, defeatId:string) {
  const canRetry = (me:State['me']) => storyDefeatId(me)===defeatId &&
    !isHealthDepleted(me) && !me.healthRecoveryPending;
  const initial = client.state;
  if (!initial || !canRetry(initial.me)) return false;
  if (!initial.me.fieldRest?.active) return true;
  await client.command(STOP_FIELD_REST);
  const latest = client.state;
  return latest?.generation===initial.generation && latest.me.id===initial.me.id &&
    latest.me.fieldRest?.active===false && canRetry(latest.me);
}

const WAITING_FOR_STORY_BATTLE = STORY_PLAYBACK_STATUS.waitBattle;

export function isStoryBattlePreparation(player:State['me']){
  return player.mode === FIELD_MODE && garamStep(player.storyPrologue)?.status === WAITING_FOR_STORY_BATTLE;
}

// 전투 준비 화면은 기존 휴식 스위치와 재도전 절차를 유지한다.
export function mustStopRestForStory(player: State['me']) {
  return player.fieldRest?.active === true && requiresStoryAction(player) && !isStoryBattlePreparation(player);
}

function needsFieldRecovery(player: State['me']) {
  return isHealthDepleted(player) || !!player.healthRecoveryPending;
}

// 음수 FP 등으로 휴식을 시작할 수 없어도 필드로 돌아가 로그아웃할 수 있어야 한다.
export function lockStoryDrawer(player: State['me']) {
  const step = garamStep(player.storyPrologue);
  return requiresStoryAction(player) && !needsFieldRecovery(player) && !isStoryBattlePreparation(player)
    && !step?.traceLines && !step?.firstEscort;
}

export function requiresStoryAction(currentPlayerData: State['me']) {
  const step=garamStep(currentPlayerData.storyPrologue);
  if (step) return currentPlayerData.mode === FIELD_MODE && step.status !== STORY_PLAYBACK_STATUS.completed;
  return currentPlayerData.mode === FIELD_MODE && !!(currentPlayerData.storyProloguePending ||
    (currentPlayerData.storyPrologue && currentPlayerData.storyPrologue.stage !== STORY_PROGRESS_STAGE.complete));
}

type StorySceneAction = string;
const RETRY_STORY_REWARDS = 'RETRY_STORY_REWARDS';
const REWARD_NOTICE = {
  pending: 'journal.storyRewardsPending',
  checking: 'journal.storyRewardsChecking',
  checked: 'journal.storyRewardsChecked',
} as const;
type RewardNotice = typeof REWARD_NOTICE[keyof typeof REWARD_NOTICE];
const STORY_REQUIREMENT_TRANSLATION = {
  dialogue:'journal.storyRequirementDialogue', choice:'journal.storyRequirementChoice',
  inspection:'journal.storyRequirementInspection', arrival:'journal.storyRequirementArrival',
  battle:'journal.storyRequirementBattle', interaction:'journal.storyRequirementInteraction',
} as const;
const STORY_MISSING_TRANSLATION = {
  scene:'journal.storyMissingScene', arrival:'journal.storyMissingArrival', cargo:'journal.storyMissingCargo',
  ridge:'journal.storyMissingRidge', report:'journal.storyMissingReport', battle:'journal.storyMissingBattle',
  retreat:'journal.storyMissingRetreat',
} as const;



export type SceneDialogueHistory = {scope:string; lines:Map<string,[string,string]>};

const RECORD_ROOM_MEETING = '21.01';

export function StoryProloguePanel({sessionPlayback, sessionDialogue, serverNow, needsRepair, brokenLongsword, openEscortCards, openBattleGrowth, changeBattleRest, currentPlayerData, currentFieldMap, actionsAreDisabled, advanceStoryScene, openQuestJournal, resumeFieldMovement, storyReadingBookmark, reviewReadingBookmarks}: {
  openEscortCards?: () => void;
  openBattleGrowth?: () => void;
  serverNow?: number;
  changeBattleRest?: (path:string) => Promise<unknown>;
  storyReadingBookmark?: StoryReadingBookmark;
  reviewReadingBookmarks?: Map<string,StoryReadingBookmark>;
  sessionPlayback?: {current:ReadingPlayback | undefined};
  sessionDialogue?: {current:SceneDialogueHistory | null};
  needsRepair?: boolean;
  brokenLongsword?: boolean;
  currentPlayerData: State['me']; currentFieldMap: State['map']; actionsAreDisabled: boolean;
  resumeFieldMovement: () => void;
  openQuestJournal: () => void;
  advanceStoryScene: (currentStoryAction: StorySceneAction) => Promise<unknown>;
}) {
  const {t, locale} = useTranslation();
  const lastSubmittedScene = useRef<string>();
  const pendingActionReference = useRef(false);
  const [currentStoryError, setCurrentStoryError] = useState<Notice | {key:string; sceneNumber?:string}>('');
  const errorScene = typeof currentStoryError === 'object' && 'sceneNumber' in currentStoryError
    ? currentStoryError.sceneNumber : undefined;
  const errorMessage = noticeText(currentStoryError,locale,t);
  const storyErrorText = errorScene ? `${errorScene} · ${errorMessage}` : errorMessage;
  const [storyCommandPending, setStoryCommandPending] = useState(false);
  const [rewardNotice, setRewardNotice] = useState<RewardNotice>(REWARD_NOTICE.pending);
  function submitSceneAction(currentStoryAction: StorySceneAction) {
    if (storyBlocked) return Promise.resolve();
    if (currentStoryAction !== RETRY_STORY_REWARDS) {
      lastSubmittedScene.current = step?.traceReview ? undefined : step?.sceneId;
      const startingBattle = preparingBattle && currentStoryAction === step?.action;
      return runStoryCommand(() => advanceStoryScene(currentStoryAction), startingBattle);
    }
    return runStoryCommand(async () => {
      setRewardNotice(REWARD_NOTICE.checking);
      await advanceStoryScene(currentStoryAction);
      setRewardNotice(REWARD_NOTICE.checked);
    });
  }
  // 휴식 변경과 스토리 진행을 직렬화해 휴식 응답 전에 전투가 접수되지 않게 한다.
  async function runStoryCommand(send:()=>Promise<unknown>, startingBattle = false) {
    if (pendingActionReference.current || actionsAreDisabled || currentPlayerData.mode !== FIELD_MODE) return;
    pendingActionReference.current = true;
    setCurrentStoryError('');
    setRewardNotice(REWARD_NOTICE.pending);
    setStoryCommandPending(true);
    try {
      await send();
    } catch (currentActionError) {
      setRewardNotice(REWARD_NOTICE.pending);
      setCurrentStoryError(startingBattle && currentActionError instanceof WorldUnavailableError
        ? {key: 'journal.battleStartUnavailable', sceneNumber:garamSceneNumber(step?.sceneId)}
        : currentActionError as Error);
    } finally {
      pendingActionReference.current = false;
      setStoryCommandPending(false);
    }
  }
  const [replayingOpening, setReplayingOpening] = useState(false);
  const openingIsPending = currentPlayerData.storyProloguePending && !currentPlayerData.storyPrologue;
  // 재생 중에는 서버 스냅샷이 갱신되어도 시작 시점의 대본 개정을 유지한다.
  const showingOpening = Boolean(openingIsPending || replayingOpening);
  const [sessionFrames, setSessionFrames] = useState<StoryPresentation | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!showingOpening) {
      setSessionFrames(null);
      setLoadError(false);
      return;
    }
    if (currentPlayerData.storyOpening?.frames.length) {
      setSessionFrames(currentPlayerData.storyOpening);
      return;
    }
    const request = new AbortController();
    fetch((import.meta.env.VITE_API_BASE_URL || '') + GAME_API_PATH.storyOpening, {signal:request.signal})
      .then(readStoryOpening)
      .then(data => { if (!request.signal.aborted) setSessionFrames(data); })
      .catch(() => { if (!request.signal.aborted) setLoadError(true); });
    return () => request.abort();
  }, [showingOpening, attempt]);
  const presentation = sessionFrames ?? currentPlayerData.storyOpening ?? legacyOpening;
  const playback = useStoryPresentation(presentation, showingOpening && !!sessionFrames
    && currentPlayerData.mode === FIELD_MODE && !storyCommandPending);
  const previousOpening = useRef('');
  const openingFrameIndex = playback.position;
  const openingAtEnd = playback.last;
  const currentSceneProgress = currentPlayerData.storyPrologue;
  const notebook = currentSceneProgress?.investigation;
  const requirement = currentSceneProgress?.currentRequirement;
  const showRequirement = requirement && (requirement.needsReturn || requirement.needsConfirmation ||
    requirement.kind === STORY_REQUIREMENT_KIND.inspection || requirement.kind === STORY_REQUIREMENT_KIND.arrival ||
    (!currentSceneProgress?.objectiveAction && !currentSceneProgress?.line &&
      !Object.keys(currentSceneProgress?.options ?? {}).length));
  const handoverReadingOrder = currentSceneProgress?.presentation?.readingOrder;
  const destination = currentSceneProgress?.destination;
  const route = destination && destination.mapId === currentFieldMap.id ? storyDestinationRoute(currentPlayerData.position, destination, currentFieldMap, storyDestinationRegion(currentSceneProgress)) : null;
  const preparingBattle = isStoryBattlePreparation(currentPlayerData);
  const needsRecovery = needsFieldRecovery(currentPlayerData);
  // 서버는 회복 대기와 수동 휴식 중 대화·조사 명령도 받지 않는다. 휴식 조작은 계속 허용한다.
  const resting = mustStopRestForStory(currentPlayerData);
  const recoveryBlocksStory = needsRecovery && !preparingBattle && requiresStoryAction(currentPlayerData);
  const storyBlocked = recoveryBlocksStory || resting;
  const commandsDisabled = storyCommandPending || actionsAreDisabled || currentPlayerData.mode !== FIELD_MODE;
  const sceneActionsDisabled = commandsDisabled || storyBlocked;
  const optionalCompanions = currentSceneProgress?.optionalCompanions ?? [];
  const currentPendingRewards = currentPlayerData.storyPendingRewards ?? [];
  const pendingRewardSection = currentPendingRewards.length > 0 && <section class="story-reward-notice" aria-live="polite">
    <p>{t(rewardNotice, {count:currentPendingRewards.length, amount:currentPendingRewards.reduce((sum, reward) => sum + reward.moneyP, 0)})}</p>
    {/* 확인 중에도 초점이 기본 진행 버튼으로 넘어가지 않도록 요청만 차단한다. */}
    <button class="secondary compact" aria-disabled={sceneActionsDisabled} onClick={() => {
      if (!sceneActionsDisabled) void submitSceneAction(RETRY_STORY_REWARDS);
    }}>{t('journal.storyRewardsRetry')}</button>
  </section>;
  const step=garamStep(currentSceneProgress);
  // 복수 진입 지점은 필드 경로와 같은 비용 기준으로 고르고 도착 후에는 실제 칸을 표시한다.
  const region=step?.region;
  useEffect(() => {
    if (!showingOpening && step?.op !== SHOW_FRAME_OPERATION) previousOpening.current = '';
  }, [showingOpening, step?.op]);
  const entryRoute=region?.cells && region.cells.length>1 && region.position.mapId===currentFieldMap.id
    ? storyDestinationRoute(currentPlayerData.position,region.position,currentFieldMap,storyDestinationRegion(currentSceneProgress))
    : null;
  const entryCell=entryRoute ? entryRoute.at(-1) ?? currentPlayerData.position : undefined;
  // 장면·요청·이동으로 패널이 교체돼도 같은 플레이어와 작품의 설정만 이어 간다.
  const garamDialogue = step?.sceneId && !showingOpening && !step.characterStory &&
    !step.eventMaze && !step.traceJourney && !step.traceTravel && step.op === STORY_STEP_OPERATION.say;
  const playbackScope = step?.eventMaze?.stage && !showingOpening
    ? JSON.stringify([currentPlayerData.id, step.sceneId, step.eventMaze.instance]) : undefined;
  // 서버 기록이 없는 장면은 같은 세션에서 넘긴 대사만 이동·전투 후에도 보관한다. 재시도는 같은 페이지를 덮어쓴다.
  // 같은 요청 번호로 합류하는 검수 분기만 나눈다. 본편 선택 확정은 읽던 위치를 유지한다.
  const reviewReadingPath = reviewReadingBookmarks && (step?.characterStory === SAENYEOK_SEASON
    || (currentPlayerData.achievementSeasonId === TRACE_SEASON && step?.traceReview))
    ? [JSON.stringify(step.traceJourney?.choices ?? [])] : [];
  const historyScope = JSON.stringify([currentPlayerData.id,step?.sceneId,locale,showingOpening,...reviewReadingPath]);
  const continuousSpeech = !!(garamDialogue || step?.readingTurns?.length || step?.traceLines?.length);
  const recentLines = useMemo(() => ({current: []}), [historyScope, continuousSpeech, step?.characterStory]);
  const dialogueLog = useRef<HTMLDivElement>(null);
  const dialogueJumps = useRef<HTMLElement>(null);
  const firstDialogue = useRef<HTMLButtonElement>(null);
  const latestDialogue = useRef<HTMLButtonElement>(null);

  function updateDialogueJumps() {
    const log = dialogueLog.current;
    if (!log || !dialogueJumps.current) return;
    const limit = log.scrollHeight - log.clientHeight;
    dialogueJumps.current.hidden = limit <= 0;
    // 브라우저 확대 시 scrollTop만 소수점이 남을 수 있다.
    if (firstDialogue.current) firstDialogue.current.disabled = log.scrollTop < 1;
    if (latestDialogue.current) latestDialogue.current.disabled = limit - log.scrollTop < 1;
  }

  function jumpToDialogue(latest:boolean) {
    const log = dialogueLog.current;
    if (!log) return;
    log.focus({preventScroll:true});
    log.scrollTop = latest ? log.scrollHeight : 0;
    updateDialogueJumps();
  }
  const localHistory = useRef<SceneDialogueHistory | null>(null);
  const history = sessionDialogue ?? localHistory;
  if (history.current?.scope !== historyScope) history.current = {scope:historyScope, lines:new Map()};
  const sceneLines = history.current.lines;
  const recordedLines = currentSceneProgress?.readLines;
  const historyLines = recordedLines?.length ? recordedLines
    : step?.op === STORY_STEP_OPERATION.say ? [] : [...sceneLines.values()];
  const scenePlayback = useRef<ReadingPlayback | undefined>(undefined);
  scenePlayback.current = ReadingPlayback.forScope(scenePlayback.current, playbackScope);
  const localPlayback = useRef<ReadingPlayback | undefined>(undefined);
  const playerPlayback = sessionPlayback ?? localPlayback;
  // 선택·전투·이동 중에는 설정만 보관한다. 대사 화면에 진입해야 재생을 시작한다.
  let readingPlayback = scenePlayback.current;
  // 기존 트레이스 응답은 편 ID 없이 필드 대본만 보내므로 읽기 화면과 같은 편으로 설정을 묶는다.
  const playbackStory = step?.characterStory ?? (step?.traceLines ? TRACE_SEASON : undefined);
  if (playbackStory && !step?.traceTravel) {
    playerPlayback.current = storyPlayback(playerPlayback.current, currentPlayerData.id, playbackStory);
    readingPlayback = playerPlayback.current;
  } else if (garamDialogue) {
    playerPlayback.current = storyPlayback(playerPlayback.current, currentPlayerData.id);
    readingPlayback = outsideStoryRegion(step, currentFieldMap.id, currentPlayerData.position)
      ? undefined : playerPlayback.current;
  }
  const restControl = changeBattleRest && <FieldRestControls currentPlayerState={currentPlayerData}
    actionsAreDisabled={commandsDisabled} submitRestCommand={path=>runStoryCommand(()=>changeBattleRest(path))}/>;
  // 출발 전 휴식은 장면 옵션으로만 연다. 완전히 회복해도 직접 끌 때까지 스위치를 유지한다.
  const travelRestAvailable = step?.restBeforeTravel === true && step.op === STORY_STEP_OPERATION.arrive
    && !recoveryBlocksStory && !!restControl && !!currentPlayerData.fieldRest
    && outsideStoryRegion(step, currentFieldMap.id, currentPlayerData.position);
  const nextRecovery = currentPlayerData.fieldRest?.nextRecoveryAt;
  const remainingSeconds = nextRecovery != null && serverNow != null ? secondsUntilHpRecovery(nextRecovery, serverNow) : null;
  const fullyRecovered = currentPlayerData.hp != null && currentPlayerData.hp === currentPlayerData.maxHp;
  const recoveryRate = currentPlayerData.fieldRest?.recoveryPerMinute;
  const nextGain = recoveryRate == null ? null : nextHpGain(recoveryRate, currentPlayerData.hp, currentPlayerData.maxHp);
  const travelRestHint = fullyRecovered ? t('journal.travelRestComplete')
    : remainingSeconds != null && remainingSeconds > 0
      ? t(nextGain == null ? 'journal.travelRestCountdown' : 'journal.travelRestGain', {seconds:remainingSeconds, amount:nextGain ?? 0})
      : t('journal.travelRestPending');
  const recoveryPanel = recoveryBlocksStory ? <div class="story-battle-preparation">
    <p role="status">{recoveryGuide(currentPlayerData,t)}</p>
    {restControl}
  </div> : resting && !travelRestAvailable && <div class="story-battle-preparation">
    {currentPlayerData.hp != null && currentPlayerData.maxHp != null &&
      <strong>HP {currentPlayerData.hp} / {currentPlayerData.maxHp}</strong>}
    {fullyRecovered ? <span role="status">{t('field.restFull')}</span>
      : remainingSeconds != null && <span role="timer">{remainingSeconds > 0
        ? t(nextGain == null ? 'journal.storyRestCountdown' : 'field.restCompactProgress',
            {seconds:remainingSeconds, amount:nextGain ?? 0})
        : t('field.restSync')}</span>}
    <p role="status">{t('journal.stopRestForStory')}</p>
    {changeBattleRest && <button autoFocus disabled={commandsDisabled}
      onClick={() => void runStoryCommand(() => changeBattleRest(STOP_FIELD_REST))}>{t('field.restStop')}</button>}
  </div>;
  if (openingIsPending || replayingOpening) return <section class="story-opening">
    {!replayingOpening && recoveryPanel}
    {pendingRewardSection}
    {sessionFrames && !openingAtEnd && <div class="story-playback-controls">
      <GameOptionSwitch label={t('journal.openingAutoplay')} checked={playback.playing} onToggle={playback.toggle}/>
      <button class="secondary compact" aria-label={t('journal.playbackRate',{rate:playback.rate})} onClick={playback.cycleSpeed}>{playback.rate}×</button>
    </div>}
    {loadError && <button class="secondary compact" onClick={() => { setLoadError(false); setAttempt(value => value + 1); }}>{t('journal.retryImage')}</button>}
    {!sessionFrames && !loadError && <span role="status">{t('app.loading')}</span>}
    <div class="opening-playback-controls">
      <span aria-live="polite">{openingFrameIndex + 1} / {presentation.frames.length}</span>
      <button class="secondary compact" disabled={!sessionFrames || openingFrameIndex === 0} onClick={() => playback.selectFrame(openingFrameIndex - 1)}>{t('journal.previousFrame')}</button>
      {sessionFrames && !playback.playing && !openingAtEnd && <button class="secondary compact" onClick={() => playback.selectFrame(openingFrameIndex + 1)}>{t('journal.nextFrame')}</button>}
      {replayingOpening
        ? <button class="compact" onClick={() => setReplayingOpening(false)}>{t('journal.returnStory')}</button>
        : <button class={openingAtEnd ? 'compact' : 'secondary compact'} disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(currentPlayerData.storyScriptVersion === 2 ? 'START_SCRIPT' : 'START')}>
          {t(openingAtEnd ? 'journal.meetDoyun' : 'journal.skipOpening')}
        </button>}
    </div>
    {sessionFrames && !playback.failed && <OpeningImage key={playback.frameKey} previous={previousOpening}
      ready={playback.frameReady} source={(import.meta.env.VITE_API_BASE_URL || '') + playback.frame.url}
      description={t(`journal.openingFrame${openingFrameIndex + 1}`)}
      onLoad={playback.onLoad} onError={playback.onError} />}
    {playback.failed && <button class="secondary compact" onClick={playback.retry}>{t('journal.retryImage')}</button>}
    {currentStoryError && <p role="alert">{storyErrorText}</p>}
  </section>;
  if (currentSceneProgress === undefined) return <>{pendingRewardSection}{currentStoryError && <p role="alert">{storyErrorText}</p>}<p>{t('journal.storyPending')}</p></>;
  const maze = currentSceneProgress?.eventMaze;
  if (maze && (maze.pickupAction || Object.keys(maze.moves).length)) return <>
    {recoveryPanel}
    <StoryEventMaze maze={maze} disabled={sceneActionsDisabled} move={submitSceneAction}/>
    {currentStoryError && <p role="alert">{storyErrorText}</p>}
  </>;
  const traceMapChange = step?.traceTravel && step.region && step.region.position.mapId !== currentFieldMap.id;
  const traceDestination = step?.tracePlace?.split(' (')[0] ?? '';
  if (step?.traceLines) {
    const location = journeyLocation(step, t);
    const walkEstimate = lastWalkEstimate(step, currentFieldMap, currentPlayerData);
    const record = <>
      {step.traceJourney && <section class="trace-record">
        <strong>{step.traceJourney.endingReached ? t('journal.completed') : t('journal.traceRecord')}</strong>
        <progress max={step.traceJourney.total} value={step.traceJourney.completed} />
        <span>{t(step.characterStory ? 'journal.fieldStoryCount' : 'journal.traceCount', {done:step.traceJourney.completed, total:step.traceJourney.total,
          catches:step.traceJourney.captures})}
          {step.traceJourney.defeats !== undefined && <> · {step.traceJourney.defeats} {t('app.retreats')}</>}
        </span>
        {step.traceJourney.choices.length>0 && <details open={step.traceJourney.endingReached}>
          <summary>{t('journal.traceChoices')}</summary>
          <ol>{step.traceJourney.choices.map(choice=><li key={choice}>{choice}</li>)}</ol>
        </details>}
      </section>}
      {step.traceCards?.length && openEscortCards ? <button class="secondary" disabled={sceneActionsDisabled}
        onClick={openEscortCards}>{t('journal.traceCards')} · {step.traceCards.join(' / ')}</button> : null}
      {step.tracePlace && <p><strong>{location.field}</strong> {step.traceAction}</p>}
      {renderStoryCompanions(step, t, locale)}
      {!!step.traceSamples?.length && <details>
        <summary>{step.characterStory ? t('app.storyNotebook') : t('journal.traceSamples')} · {step.traceSamples.length}</summary>
        <ul>{step.traceSamples.map(sample=><li key={sample}>{sample}</li>)}</ul>
      </details>}
    </>;
    const schedule = firstNightSchedule(step, t);
    const readyForSaenyeokBattle =
      !sceneActionsDisabled && !currentPlayerData.fieldRest?.active && !needsRecovery &&
      !reviewReadingBookmarks && !currentPlayerData.developerStoryReplayActive && !step.traceReview &&
      saenyeokBattleReady(currentPlayerData);
    const {hp, maxHp, fp} = currentPlayerData;
    const showBattleHp = readyForSaenyeokBattle && hp != null && maxHp != null && hp > 0 && hp < maxHp;
    const showBattleFpWarning = storyRetryGuide(currentPlayerData).warnFp ||
      (readyForSaenyeokBattle && fp != null && fp <= 0);
    const hero=step.characterStory ? protagonistName(currentPlayerData,locale,t('common.heroName')) : t('app.trace');
    const travelImage = travelBackground(step);
    const readingKey=JSON.stringify([currentPlayerData.id,step.characterStory,step.sceneId,step.requestId,step.status,...reviewReadingPath]);
    let currentReadingBookmark = storyReadingBookmark;
    if (reviewReadingBookmarks && reviewReadingPath.length) {
      const [currentReviewPath] = reviewReadingPath;
      currentReadingBookmark = reviewReadingBookmarks.get(currentReviewPath) ?? {current:null};
      reviewReadingBookmarks.set(currentReviewPath,currentReadingBookmark);
    }
    return renderStoryReader({
      readingKey, chapter:<>{hero} · {step.traceChapter}</>, number:step.sceneId, title:currentSceneProgress?.title,
      resources:<details><summary>{t('journal.traceRecord')}{location.summary && <> · {location.summary}</>}</summary>{record}</details>,
      content:<>
        {schedule && <p role="status"><strong>{t('journal.interviewNight')}</strong><br/>{schedule}</p>}
        {step.traceReview && <p role="status">{t('journal.traceReview')}</p>}
        {brokenLongsword && saenyeokBattleReady(currentPlayerData) &&
          <p role="status" class="story-weapon-warning">{t('journal.saenyeokBrokenSword')}</p>}
        {showBattleHp && <p><strong>HP {hp} / {maxHp}</strong></p>}
        {showBattleFpWarning && <p role="status">{t('journal.storyRetryFp')}</p>}
        {step.traceTrap && <p role="status">{step.traceTrap}</p>}
        {recoveryPanel}
        {step.traceTravel ? <>
          {step.characterStory === SAENYEOK_SEASON && step.sceneId === RECORD_ROOM_MEETING &&
            <p>{t('journal.meetingLandmark')}</p>}
          {walkEstimate && <p>
            {walkEstimate.after != null
              ? t('journal.lastWalkExit',{steps:walkEstimate.steps,after:walkEstimate.after})
              : t('journal.lastWalkDirect',{steps:walkEstimate.steps})}
            {walkEstimate.low && <> {t('journal.lastWalkLow')}</>}
          </p>}
          {travelImage && <img class="story-travel-background" src={travelImage} alt={traceDestination}/>}
          {traceMapChange && <p role="status">
            <strong>{currentFieldMap.nameTranslations?.[locale] ?? currentFieldMap.name} → {traceDestination}</strong>
            <br/>{t('journal.traceExitGuide')}
          </p>}
          <button disabled={sceneActionsDisabled} onClick={resumeFieldMovement}>
            {traceMapChange ? t('journal.traceDirections', {place:traceDestination}) : <>{t('journal.storyShowArrival')} · {step.tracePlace}</>}
          </button>
          {step.status===STORY_PLAYBACK_STATUS.completed && <p>{t('journal.completed')}</p>}
        </> : <DialogueContext.Provider value={recentLines}><FieldStoryReader justSubmitted={lastSubmittedScene.current === step.sceneId} readingKey={readingKey} step={step} hero={hero}
          mapId={currentFieldMap.id} mapName={currentFieldMap.name ?? step.tracePlace ?? hero}
          disabled={sceneActionsDisabled} submit={submitSceneAction}
          playback={readingPlayback} bookmark={currentReadingBookmark}/></DialogueContext.Provider>}
        {step.traceReplayTravel && <p>{t('journal.traceReplayTravel')}</p>}
        {step.traceReplayAction && <ConfirmationButton disabled={sceneActionsDisabled}
          label={t('journal.traceReplayStart')} description={t('journal.traceReplayConfirm')}
          onConfirm={() => void submitSceneAction(step.traceReplayAction!)}/>}
        {currentStoryError && <p role="alert">{storyErrorText}</p>}
      </>,
    });
  }
  const battleRestActive = currentPlayerData.fieldRest?.active === true;
  const restingBeforeBattle = preparingBattle && battleRestActive && !needsRecovery;
  const travelingToBattle = restingBeforeBattle && step && outsideStoryRegion(step, currentFieldMap.id, currentPlayerData.position);
  const showBattleRestHint = restingBeforeBattle && !travelingToBattle;
  const battleRestCountdown = !fullyRecovered && remainingSeconds != null && remainingSeconds > 0;
  const preparationControls = step?.escortLearning ? <div class="field-menu-actions">
    {openEscortCards && <button class="secondary compact" disabled={sceneActionsDisabled}
      onClick={openEscortCards}>{t('cards.storage')}</button>}
    {openBattleGrowth && <button class="secondary compact" disabled={sceneActionsDisabled}
      onClick={openBattleGrowth}>{t('player.skills')}</button>}
  </div> : (preparingBattle || travelRestAvailable) && <div class="story-battle-preparation">
      {currentPlayerData.hp != null && currentPlayerData.maxHp != null &&
        <strong>HP {currentPlayerData.hp} / {currentPlayerData.maxHp}</strong>}
      {restControl}
      {preparingBattle && openBattleGrowth && <button class="secondary compact" disabled={sceneActionsDisabled}
        onClick={openBattleGrowth}>{t('journal.storyGrow')}</button>}
      {showBattleRestHint && <p role={battleRestCountdown ? "timer" : "status"}>
        {fullyRecovered ? t('journal.battleRestComplete') : battleRestCountdown
          ? t(nextGain == null ? 'journal.battleRestCountdown' : 'journal.battleRestGain', {seconds:remainingSeconds, amount:nextGain ?? 0})
          : remainingSeconds != null ? t('field.restSync') : t('journal.stopRestBeforeBattle')}
      </p>}
      {(travelingToBattle || (travelRestAvailable && resting)) && <p role={fullyRecovered ? "status" : "timer"}>{travelRestHint}</p>}
      {needsRecovery && <p role="status">{recoveryGuide(currentPlayerData,t)}</p>}
  </div>;
  // 본편 회상 컷에서도 장면 제목과 접힌 보상 안내를 대화와 같은 위치에 유지한다.
  const frameCounter = openingCounter(presentation, step?.url);
  const showHeader = step?.op !== SHOW_FRAME_OPERATION || !frameCounter;
  return renderStoryReader({
    readingKey:step?.requestId ?? step?.status, showHeader,
    chapter:currentPlayerData.worldSeries?.progress && currentPlayerData.worldSeries.progress.number > 1 ? t('player.storyNumber', {number:currentPlayerData.worldSeries.progress.number}) : t('journal.storyChapter'),
    number:garamSceneNumber(step?.sceneId),
    title:currentSceneProgress?.title ?? (!step || step.sceneId === FIRST_GARAM_SCENE ? t('journal.sceneTitle') : step.region?.label),
    resources:<>
        {pendingRewardSection && <details>
          <summary>{t('journal.pendingRewardCount',{count:currentPendingRewards.length})}</summary>
          {pendingRewardSection}
        </details>}
        {currentSceneProgress && <button class="secondary compact" disabled={storyCommandPending} onClick={() => {
          playback.selectFrame(0);
          setReplayingOpening(true);
        }}>{t('journal.replayOpening')}</button>}
        {currentSceneProgress?.inquiryNotes && <details>
          <summary>{t('journal.storyNotebook')}</summary>
          <ul>{Object.entries(currentSceneProgress.inquiryNotes).map(([scene, note]) =>
            <li key={scene}>{note.summary}</li>)}</ul>
        </details>}
        {currentSceneProgress?.reedContact && <details><summary>{t('journal.handoverNote')}</summary><p>{currentSceneProgress.reedContact.contact} · {currentSceneProgress.reedContact.missing}</p></details>}
        {!!currentSceneProgress?.confirmedRecords && Object.values(currentSceneProgress.confirmedRecords).some(currentSceneRecords => Object.keys(currentSceneRecords).length > 0) &&
          <details><summary>{t('journal.confirmedStoryRecords')}</summary>
            {Object.entries(currentSceneProgress.confirmedRecords).flatMap(([currentSceneId, currentSceneRecords]) =>
              Object.entries(currentSceneRecords).map(([currentBeatId, currentRecords]) => <dl key={`${currentSceneId}:${currentBeatId}`}>
                {currentRecords.map(([currentTitle, currentDetail], currentIndex) => <div key={`${currentIndex}:${currentTitle}`}><dt>{currentTitle}</dt><dd>{currentDetail}</dd></div>)}
              </dl>))}
          </details>}
        {currentSceneProgress && (() => {
          const sceneIds = new Set([...Object.keys(currentSceneProgress.inspectionFindings ?? {}),
            ...Object.keys(currentSceneProgress.sceneFindings ?? {})]);
          const findings = [...sceneIds].sort().flatMap(sceneId => {
            const inspections = currentSceneProgress.inspectionFindings?.[sceneId] ?? {};
            const steps = Object.keys(inspections).sort((a, b) => Number(a) - Number(b));
            return steps.length ? steps.flatMap(step => Object.values(inspections[step]))
              : Object.values(currentSceneProgress.sceneFindings?.[sceneId] ?? {});
          });
          return findings.length > 0 && <details><summary>{t('journal.storyInspectionRecords')}</summary>
            <ul>{findings.map((finding, index) => <li key={index}>{finding}</li>)}</ul></details>;
        })()}
        <button class="secondary compact" disabled={storyCommandPending} onClick={openQuestJournal}>{t('journal.title')}</button>
        {!!historyLines.length && <details class="story-dialogue-history" key={historyScope}
          onToggle={event=>{
            const log = dialogueLog.current;
            if (!event.currentTarget.open || !log) return;
            log.scrollTop = log.scrollHeight;
            updateDialogueJumps();
          }}>
          <summary>{t('journal.readDialogue')}</summary>
          <nav ref={dialogueJumps} class="dialogue-jumps" hidden aria-label={t('journal.readDialogue')}>
            <button ref={firstDialogue} class="secondary compact" onClick={()=>jumpToDialogue(false)}>{t('journal.dialogueFirst')}</button>
            <button ref={latestDialogue} class="secondary compact" onClick={()=>jumpToDialogue(true)}>{t('journal.dialogueLatest')}</button>
          </nav>
          <div ref={dialogueLog} tabIndex={0} onScroll={updateDialogueJumps}>{historyLines.map(([speaker,line], index) => <p key={index}>{storySpeakerLabel(speaker, protagonistName(currentPlayerData, locale, t('common.heroName')))} {line}</p>)}</div>
        </details>}
    </>,
    content:step ? <>
    {recoveryPanel}
    {currentSceneProgress?.arrivalReward && <p role="status">{currentSceneProgress.arrivalReward.alreadyClaimed
      ? t('journal.storyArrivalRewardClaimed')
      : t(currentSceneProgress.arrivalReward.status === PENDING_ARRIVAL_REWARD ? 'journal.storyArrivalRewardAlreadyPending'
        : 'journal.storyArrivalReward', {amount: currentSceneProgress.arrivalReward.moneyP})}</p>}
    {currentSceneProgress?.lastArrivalReward && <p role="status">{t(
      currentSceneProgress.lastArrivalReward.status === PENDING_ARRIVAL_REWARD
        ? 'journal.storyArrivalRewardPending' : 'journal.storyArrivalRewardReceived',
      {objective: currentSceneProgress.lastArrivalReward.objectiveLabel, amount: currentSceneProgress.lastArrivalReward.moneyP}
    )}</p>}
    {currentStoryError && <p role="alert">{storyErrorText}</p>}
    {!showHeader && pendingRewardSection}
    <DialogueContext.Provider value={recentLines}>
    <CharacterStoryStepPanel onReadLine={(page,speaker,line)=>{
        if (step.requestId && !recordedLines?.length) sceneLines.set(JSON.stringify([step.requestId,page]),[speaker,line]);
      }} commandPending={storyCommandPending} counter={frameCounter} previousOpening={previousOpening} config={garamStoryPanel} needsRepair={needsRepair} brokenLongsword={brokenLongsword} entryCell={entryCell} readingPlayback={readingPlayback} preparationControls={preparationControls} resting={battleRestActive} key={step.requestId ?? step.status} step={step}
      storyReadingBookmark={storyReadingBookmark} currentPlayerId={currentPlayerData.id} hero={protagonistName(currentPlayerData,locale,t('common.heroName'))}
      disabled={sceneActionsDisabled} needsRecovery={preparingBattle && needsRecovery} failed={!!currentStoryError} submit={submitSceneAction}
      position={currentPlayerData.position} mapId={currentFieldMap.id} resume={resumeFieldMovement}/>
    </DialogueContext.Provider>
    </> : <>
    {recoveryPanel}
    {currentSceneProgress?.stage !== STORY_PROGRESS_STAGE.play && currentSceneProgress?.illustration && <img key={currentSceneProgress.illustration} src={(import.meta.env.VITE_API_BASE_URL || '') + currentSceneProgress.illustration}
      alt={t(currentSceneProgress.presentation?.illustrationLabel === CARGO_IMAGE_LABEL ? 'journal.cargoImage' : 'journal.forkImage')}
      style={{width:'100%', maxHeight:'32vh', objectFit:'contain'}} />}
    <div class="story-scene-meta">
      {currentSceneProgress?.locationLabel && <span>{currentSceneProgress.locationLabel}</span>}
    {currentSceneProgress && !currentSceneProgress.presentation?.hideParty && (currentSceneProgress.fixedCompanion || optionalCompanions.length > 0) &&
      <span>{t('journal.optionalCompanions', {names: [
        ...(currentSceneProgress.fixedCompanion ? [t(currentSceneProgress.fixedCompanion === FIXED_COMPANION_RAON ? 'journal.raon' : 'journal.doyun')] : []),
        ...(currentSceneProgress.mireJoined ? [t('journal.mire')] : []),
        ...optionalCompanions.map(companion => companion.sourceKind===GUILD_COMPANION_SOURCE?t('formation.noviceName'):companion.name),
      ].join(', ')})}</span>}
    </div>
    {currentStoryError && <p role="alert">{storyErrorText}</p>}
    {currentPlayerData.mode !== FIELD_MODE && <p>{t('journal.fieldRequired')}</p>}
    {!currentSceneProgress && <><p>{t('journal.departureParty')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(currentPlayerData.storyScriptVersion === 2 ? 'START_SCRIPT' : 'START')}>{t('journal.startScene')}</button></>}
    {currentSceneProgress?.stage === STORY_PROGRESS_STAGE.choice && <><p>{t('journal.cargoOpening')}</p>
      <div class="field-menu-actions">
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('HOLD_CARGO')}>{t('journal.holdCargo')}</button>
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('RETIE_ROPE')}>{t('journal.retieRope')}</button>
      </div></>}
    {currentSceneProgress?.stage === STORY_PROGRESS_STAGE.result && <><p>{t(currentSceneProgress.choice === HOLD_CARGO_CHOICE ? 'journal.heldCargo' : 'journal.retiedRope')}</p>
      <p>{t('journal.cargoThanks')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('FINISH')}>{t('journal.finishScene')}</button></>}
    {currentSceneProgress?.stage === STORY_PROGRESS_STAGE.complete && currentSceneProgress.contentVersion === 1 && <>
      <p>{t('journal.departureReady')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(CONTINUE_STORY_ACTION)}>{t('journal.leaveWithCart')}</button></>}
    {currentSceneProgress?.stage === STORY_PROGRESS_STAGE.complete && currentSceneProgress.contentVersion === 2 && (currentSceneProgress.continuationMissing?.length
      ? <section role="status"><p>{t('journal.storyContinuationMissing')}</p><ul>{currentSceneProgress.continuationMissing.map(currentMissing => <li key={currentMissing}>
        {Object.hasOwn(STORY_MISSING_TRANSLATION,currentMissing)
          ? t(STORY_MISSING_TRANSLATION[currentMissing as keyof typeof STORY_MISSING_TRANSLATION])
          : currentSceneProgress.continuationLabels?.[currentMissing] || t('journal.storyMissingScene')}
      </li>)}</ul></section>
      : <p>{t(!currentSceneProgress.releaseComplete ? 'journal.storyNextScenePending' : 'journal.escortComplete')}</p>)}
    {(currentSceneProgress?.stage === STORY_PROGRESS_STAGE.play || currentSceneProgress?.stage === STORY_PROGRESS_STAGE.complete) && currentSceneProgress.lastArrivalReward && <p role="status">{t(currentSceneProgress.lastArrivalReward.status === PENDING_ARRIVAL_REWARD ? 'journal.storyArrivalRewardPending' : 'journal.storyArrivalRewardReceived', {objective:currentSceneProgress.lastArrivalReward.objectiveLabel, amount:currentSceneProgress.lastArrivalReward.moneyP})}</p>}
    {currentSceneProgress?.stage === STORY_PROGRESS_STAGE.play && <>
      {currentSceneProgress.requirements && <section class="story-requirement">
        <strong>{t('journal.storyRequirementTitle')}</strong>
        <p>{t('journal.storyRequirementProgress', {completed:currentSceneProgress.requirements.filter(rule=>rule.met).length,
          total:currentSceneProgress.requirements.length})}</p>
        <ul>{currentSceneProgress.requirements.map((rule,index)=><li key={index}>
          <label><input type="checkbox" checked={rule.met} disabled/> {rule.label}</label>
        </li>)}</ul>
      </section>}
      {showRequirement && currentSceneProgress.currentRequirement && <section class="story-requirement" aria-label={t('journal.storyRequirementTitle')}>
        <strong>{t('journal.storyRequirementTitle')}</strong>
        {(currentSceneProgress.currentRequirement.kind !== STORY_REQUIREMENT_KIND.interaction || !currentSceneProgress.currentRequirement.label) &&
          <p>{t(currentSceneProgress.currentRequirement.kind === STORY_REQUIREMENT_KIND.choice && currentSceneProgress.currentRequirement.needsReturn
          ? 'journal.storyRequirementReturnAction' : currentSceneProgress.currentRequirement.needsConfirmation && !currentSceneProgress.currentRequirement.needsReturn
            ? 'journal.storyRequirementConfirmInspection' : STORY_REQUIREMENT_TRANSLATION[currentSceneProgress.currentRequirement.kind])}</p>}
        {currentSceneProgress.currentRequirement.label && <p>{currentSceneProgress.currentRequirement.label}</p>}
        {currentSceneProgress.currentRequirement.kind === STORY_REQUIREMENT_KIND.inspection && <p>{t('journal.storyRequirementProgress', {
          completed:currentSceneProgress.currentRequirement.completed ?? 0, total:currentSceneProgress.currentRequirement.total ?? 0})}</p>}
        {currentSceneProgress.currentRequirement.needsReturn && currentSceneProgress.currentRequirement.kind !== STORY_REQUIREMENT_KIND.choice &&
          !(currentSceneProgress.currentRequirement.kind === STORY_REQUIREMENT_KIND.inspection && currentSceneProgress.currentRequirement.label) && <p>{t(currentSceneProgress.currentRequirement.kind === STORY_REQUIREMENT_KIND.battle
          ? 'journal.storyRequirementReturn' : 'journal.storyRequirementReturnAction')}</p>}

      </section>}
      <StoryScreenPlayer heroName={protagonistName(currentPlayerData, locale, t('common.heroName'))} currentStoryScreen={currentSceneProgress}
        fallbackIllustration={currentSceneProgress.illustration ? {url:currentSceneProgress.illustration,kind:'scene',
          alt:t(currentSceneProgress.presentation?.illustrationLabel === CARGO_IMAGE_LABEL ? 'journal.cargoImage' : 'journal.forkImage')} : undefined}
        allowAutomaticPlayback={!currentStoryError && currentSceneProgress.currentRequirement?.kind === STORY_REQUIREMENT_KIND.dialogue
          && !currentSceneProgress.currentRequirement.needsReturn && !currentSceneProgress.currentRequirement.needsConfirmation} actionsAreDisabled={sceneActionsDisabled}
        onStoryAction={submitSceneAction} imageBaseUrl={import.meta.env.VITE_API_BASE_URL || ''}
        beforePrimaryAction={<>
          {currentSceneProgress.recommendedPower !== undefined &&
            <div class="story-power">
              <strong>{currentSceneProgress.playerPower === undefined
                ? t('journal.storyRecommendedPower', {recommended:currentSceneProgress.recommendedPower})
                : t('journal.storyPower', {recommended:currentSceneProgress.recommendedPower, current:currentSceneProgress.playerPower})}</strong>
              {currentSceneProgress.playerPower !== undefined && currentSceneProgress.playerPower < currentSceneProgress.recommendedPower &&
                <p>{t('journal.storyPowerHint', {gap:currentSceneProgress.recommendedPower - currentSceneProgress.playerPower})}</p>}
            </div>}
          {destination && currentFieldMap.id === destination.mapId && <p>{route ? storyRouteSummary(t, currentFieldMap, currentPlayerData.position, route) : t('journal.storyReturnToMeadow')}</p>}
        </>}
        primaryStoryAction={currentSceneProgress.objectiveAction ? {
          id: currentSceneProgress.objectiveAction,
          disabled: !!destination && currentFieldMap.id === destination.mapId && !route,
          label: destination && destination.mapId !== currentFieldMap.id ? t('journal.viewDestination', {place:currentSceneProgress.objectiveLabel ?? t('app.worldMap')})
          : currentSceneProgress.objectiveLabel && currentSceneProgress.objectiveLabel === currentSceneProgress.currentRequirement?.label && destination
            ? t('journal.storyShowArrival')
            : currentSceneProgress.objectiveAction === BEGIN_ENCOUNTER_ACTION && currentSceneProgress.objectiveLabel === currentSceneProgress.currentRequirement?.label
              ? t('journal.startEncounter') : currentSceneProgress.objectiveLabel ?? t('journal.startEncounter')
        } : undefined}>
        {notebook && <section class="story-notebook" aria-label={t('journal.storyNotebook')}>
          <h4>{notebook.title}</h4>
          <dl>{notebook.materials.map(([name, detail], index) =>
            <div key={index} class={name === notebook.focus ? 'selected-evidence' : ''}>
              <dt>{name}</dt><dd>{detail}</dd>
            </div>)}</dl>
          <div aria-live="polite" aria-atomic="true">
            {notebook.claim && <p><strong>{t('journal.storyClaim')}</strong> · {notebook.claim}</p>}
            {notebook.proof && <p><strong>{t('journal.storyEvidence')}</strong> · {notebook.proof}</p>}
            {notebook.feedback && <blockquote>{notebook.feedback}</blockquote>}
            {notebook.hint && <p>{notebook.hint}</p>}
            {notebook.conclusion && <p class="story-conclusion">{notebook.conclusion}</p>}
          </div>
        </section>}
        {currentSceneProgress.observations?.map(observation => <p key={observation}>{observation}</p>)}
        {currentSceneProgress.handoverComparison && <section class="story-handover-comparison">
          <p>{currentSceneProgress.handoverComparison.mark}</p>
          {handoverReadingOrder === SIGNED_RECORD_FIRST && <p>{t('journal.readSignedRecordFirst')}</p>}
          {handoverReadingOrder === MISSING_RECORD_FIRST && <p>{t('journal.readMissingRecordFirst')}</p>}
          <dl>{currentSceneProgress.handoverComparison.records.map(([title, receipt]) =>
            <div key={title}><dt>{title}</dt><dd>{receipt}</dd></div>)}</dl>
          {currentSceneProgress.showContact && <p>{currentSceneProgress.handoverComparison.contact} · {currentSceneProgress.handoverComparison.missing}</p>}
        </section>}
        {currentSceneProgress.objective && (!currentSceneProgress.narration || currentSceneProgress.readingTurns?.length) &&
          (!showRequirement || currentSceneProgress.objective !== requirement?.label) &&
          currentSceneProgress.objective !== currentSceneProgress.objectiveLabel && <p>{currentSceneProgress.objective}</p>}
        {currentSceneProgress.arrivalReward && <p>{currentSceneProgress.arrivalReward.alreadyClaimed
          ? t('journal.storyArrivalRewardClaimed') : t(currentSceneProgress.arrivalReward.status === PENDING_ARRIVAL_REWARD ? 'journal.storyArrivalRewardAlreadyPending' : 'journal.storyArrivalReward', {amount:currentSceneProgress.arrivalReward.moneyP})}</p>}
        {currentSceneProgress.records && <div class="story-handover-comparison"><dl>{currentSceneProgress.records.map(([title, detail]) =>
          <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>)}</dl></div>}
      </StoryScreenPlayer>
      {((destination && currentFieldMap.id === destination.mapId && !route) ||
        (!destination && currentSceneProgress.markerRegion?.trigger === STORY_REGION_TRIGGER.exit && !currentSceneProgress.line &&
          !currentSceneProgress.objectiveAction && !Object.keys(currentSceneProgress.options ?? {}).length)) &&
        <button disabled={sceneActionsDisabled} onClick={resumeFieldMovement}>{t('journal.resumeFieldMovement')}</button>}
    </>}
    </>,
  });
}
