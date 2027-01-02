import {rememberFieldMonster, recallFieldMonster} from '../client/recentMonster';
import {isUpdatedCityMap, cityWalkLayoutChanged, citySelectionChanged} from './cityWalkLayout';
import {isIsolatedWorldPosition} from '../client/townRecovery';
import {reserveWithFieldNotice} from './encounterRejection';
import {guidedSteps,trackWorldWalk,type WorldWalk} from './worldWalkResume';
import {createWorldWalkDisplay} from './worldWalkDisplay';
import {battleDisplayHealth} from '../game/battle/displayHealth';
import {useBrokenLongsword} from './useBrokenLongsword';
import {shouldCheckLongsword} from '../client/battleAttacks';
import {useLoginProgress} from './useLoginProgress';
import {AUTH_CALLBACK} from '../client/authRoute';
import {STORY_REGION_TRIGGER, STORY_PROGRESS_STAGE, OPENING_SCENE_ID, CONTINUE_STORY_ACTION, BEGIN_ENCOUNTER_ACTION, PENDING_ARRIVAL_REWARD} from '../client/story-playback.mjs';
import {cityOverlapPair, fieldPickButtonLabel, FIELD_TARGET_PREFIX, readFieldPickTargets} from '../client/fieldTarget';
import {mountWorldRenderer} from './worldRendererLifecycle';
import {chatSessionKey} from '../client/chatSession';
import {buildBattleCommand} from '../client/battleCommand';
import {type BattleOverlayMode, type FieldCommandHandler, GAME_API_PATH, ACTIVE_BATTLE_STATUS, PREPARING_BATTLE_STATUS, BATTLE_WIN, BATTLE_ACTION_TYPE, PLAYER_GAME_MODE} from '../client/gameContract';
import {isStoryReturnAction, worldRecoveryKey, ENTER_WORLD_PATH, FIELD_MODE, STORY_TRAVEL_ACTION, STORY_COMMAND_PATH} from '../client/travelContract';
import {recoveryGuide} from './recoveryGuide';
import {rendererFailureNotice} from '../game/rendererFailure';
import {EXPEDITION_FORMATION_ACTION, garamTravelLabel, garamObjective, outsideStoryRegion, garamStep, type StoryReadingBookmark} from '../client/garamStep';
import {PLAYER_PAGE_HASH, resolveBattlePreparation, resolvePlayerScreen, resolvePlayerStateTransition, storyTransferGeneration} from './playerStateTransition';
import {BATTLE_STEP, depotBattleName} from './depotLocation';
import {canOpenCharacterStory, SAENYEOK_SEASON, TRACE_SEASON} from '../client/worldSeriesContract';
import {storyObjectiveLines} from '../client/characterStoryStep';
import {protagonistName} from '../client/protagonist';
import {SpectatorBattleChat, SpectatorBattleView} from './SpectatorBattle';
import {EquipmentPanel} from './EquipmentPanel';
import type {BagEquipmentSelection} from '../client/equipment';
import {CityFacilityGuide} from './CityFacilityGuide';
import {PartyFormationPanel} from './PartyFormationPanel';
import {resumeBattleActions,canRevealBattleOutcome,readBattleActionSettings,skipPendingBattleActions} from '../game/battle/actionSettings';
import {BattleActionSettings,useBattleActionSettings} from './BattleActionSettings';
import {observeBattleMapLayout} from './battleMapLayout';
import {MapViewportReturn, useCompactWorldLayout} from './MapViewportReturn';
import {useRenderPerformanceSettings,RenderPerformanceSettings,RenderPerformanceOverlay} from './RenderPerformance';
import {playbackMusicKey, useMapBackgroundMusic, MusicMuteButton, MapMusicSettingsControl} from './MapBackgroundMusic';
import {DeveloperToolsPanel} from './DeveloperToolsPanel';
import {AutomaticBattlePatternPanel} from './AutomaticBattlePatternPanel';
import {DirectMessages} from './DirectMessages';
import {ParcelArrivalNotice} from './ParcelArrivalNotice';
import {CostumeInventoryPanel} from './CostumeInventoryPanel';
import {channelListingContext} from '../client/channel-contract.mjs';
import {ChannelPanel} from './ChannelPanel';
import {WorldSeasonNotice} from './WorldSeasonNotice';
import {type RoutePreview, advanceDeliveryRoute, previewNextExit, previewExitRoute, rememberRoutePreview, restoreRoutePreview} from '../client/worldMap';
import {WorldMapPanel} from './WorldMapPanel';
import {MainEventJournal} from './MainEventJournal';
import {PlayerSaveSlots} from './PlayerSaveSlots';
import { FieldRestControls, FieldRestHint } from './FieldRestControls';
import { FieldFirstAid } from './FieldFirstAid';
import { BorrowedLoansPanel } from './BorrowedLoansPanel';
import { AccountRewardsPanel, type AccountStorageCategory } from "./AccountRewardsPanel";
import { BagPanel, type BagMaterialView } from "./BagPanel";
import { ApiError } from '../client/response';
import { noticeText, LocalizedError, type Notice } from '../client/notice';
import { FieldInterruptionNotice } from './FieldInterruptionNotice';
import { isFieldStepFpError, resolvedStepShortage } from './fieldStep';
import { fieldTravel, followFieldRoute, destinationAfterEncounter, type FieldWalkTarget } from './fieldTravel';
import {isHealthDepleted} from '../client/health-state.mjs';
import { fieldMonsterName, localizedMonster, localizedMonsters } from '../client/monsterText';
import { BattleReport, FinalHitSummary, finalHitUnits, RecentBattleResult, hitNameSource, type RecentHitNames } from "./BattleReport";
import { ChatGate } from "./ChatGate";
import { LanguageSelect } from './LanguageSelect';
import { useTranslation, getLocale } from '../i18n';
import { localizedFieldMap, localizedMapName } from '../client/mapText';
import { FieldPoints } from "./FieldPoints";
import { AchievementsPage } from "./AchievementsPage";
import { approachMonster } from "./encounterNavigation";
import { ChatPanel } from "./ChatPanel";
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { useMinimumLoading } from "./useMinimumLoading";
import { FieldPanel, FieldSelection, FieldEventShortcuts, storyRouteLengthLabel, formatFieldRouteCost, routeFpWarning, storyFpWait, hasMonsterSelection, resolveTrackedFieldMonster, type Walking } from "./FieldPanel";
import { FieldDockIcon } from './FieldDockIcon';
import { canAffordFieldStep, fieldMovementEstimate } from "./terrainMovementCost";
import { directStoryExit, battleRetryHereLabel, canResumeStoryHere, enteredGaramDestination, storyFieldDestination, storyMovementLocked, arrivalAfterDirection, fieldRoute, storyDetourDistance, storyDestinationRoute, storyDestinationRegion, shouldConfirmStoryArrival, sameCell as same } from "./fieldNavigation";
import { FieldMapHelp, FieldSelectionHelp } from "./FieldMapHelp";
import { PlayerSettings } from "./PlayerSettings";
import { PlayerSelectionCard } from "./PlayerSelectionCard";
import { StartMenu } from "./StartMenu";
import {COMMUNITY_LOGIN} from "../client/authRoute";
import {CommunityWindow, COMMUNITY_PATH, COMMUNITY_ROUTE} from "./CommunityWindow";
import {EXTERNAL_PROVIDERS, usesLocalCognito, type LoginAction} from "../client/cognitoLogin";
import {observedStoryReturn} from "../game/storyDirector.mjs";
import type {ReadingPlayback} from "@slime/engine/story";
import { type SceneDialogueHistory, StoryProloguePanel, isStoryBattlePreparation, requiresStoryAction, lockStoryDrawer, storyDefeatId, storyRetryGuide, storyRetryAdvice, saenyeokBattleReady, prepareStoryRetry } from "./StoryProloguePanel";
import { WorldDrawer } from "./WorldDrawer";
import { BattlePanel, BattleTurnOrder } from "./BattlePanel";
import { consumeCognitoCallback, finishCognitoLogout, InvalidAuthorizationRequestError, startCognitoLogin } from "../client/cognitoLogin";
import { Client, usesDevelopmentAccounts } from "../client/api";
import { watchBrowserResume } from "../client/browserResume";
import type { Position, State } from "../client/types";
import type { createGame } from "../game/createGame";
import { createFieldMovementPause } from '../game/terrain/movementTransition';
const loginIllustration = new URL("../../../slime-assets/assets/ui/login/slime-welcome-v1.png", import.meta.url).href;
const RESULT_NAMES: Record<string, string> = {
  [BATTLE_WIN]: "battle.resultWin",
  LOSE: "battle.resultLose",
  TIMEOUT: "battle.resultTimeout",
  SURRENDER: "battle.resultSurrender",
  PREPARATION_FAILED: "battle.resultPreparationFailed",
};
const BATTLE_OUTCOME_READING_MS = 2500;
const PLAYER_SELECTION_PAGE = 'select';
const COGNITO_LOGIN_PROMPT = 'login';
const COGNITO_SIGNUP_PROMPT = 'signup';
const PLAYER_CREATION_PAGE = 'create';
const LOGIN_REQUIRES_CREATION = 'create';
const PARTY_LEADER_OFFLINE = 'LEADER_OFFLINE';
const FIELD_PLAYBACK_PAUSED = 'paused';
const FIELD_PLAYBACK_COMMAND = {resume: 'resume', pause: 'pause'} as const;

const WORLD_DRAWER_ID = {
  snapshots: 'snapshots',
  equipment: 'equipment',
  facilities: 'facilities',
  player: 'player',
  storyGrowth: 'storyGrowth',
  storageSkills: 'storageSkills',
  channels: 'channels',
  worldMap: 'worldMap',
  journal: 'journal',
  loans: 'loans',
  rewards: 'rewards',
  bag: 'bag',
  nearby: 'nearby',
  party: 'party',
  chat: 'chat',
  story: 'story',
} as const;
type WorldDrawerId = typeof WORLD_DRAWER_ID[keyof typeof WORLD_DRAWER_ID];

const WORLD_DRAWER_TITLE = {
  [WORLD_DRAWER_ID.snapshots]: 'app.snapshotTitle',
  [WORLD_DRAWER_ID.equipment]: 'equipment.title',
  [WORLD_DRAWER_ID.facilities]: 'city.guideTitle',
  [WORLD_DRAWER_ID.player]: 'player.identity',
  [WORLD_DRAWER_ID.storyGrowth]: 'player.identity',
  [WORLD_DRAWER_ID.storageSkills]: 'player.identity',
  [WORLD_DRAWER_ID.channels]: 'channels.title',
  [WORLD_DRAWER_ID.worldMap]: 'app.worldMap',
  [WORLD_DRAWER_ID.journal]: 'journal.title',
  [WORLD_DRAWER_ID.loans]: 'loans.title',
  [WORLD_DRAWER_ID.rewards]: 'rewards.title',
  [WORLD_DRAWER_ID.bag]: 'app.bag',
  [WORLD_DRAWER_ID.nearby]: 'app.nearbyHeading',
  [WORLD_DRAWER_ID.party]: 'app.partyHeading',
  [WORLD_DRAWER_ID.chat]: 'app.chat',
} as const;

function worldDrawerTitleKey(drawer: WorldDrawerId, isOpeningScene: boolean) {
  if (drawer === WORLD_DRAWER_ID.story) {
    return isOpeningScene ? 'journal.openingTitle' : 'journal.storyTitle';
  }
  return WORLD_DRAWER_TITLE[drawer];
}
const MAP_ZOOM_STEP = 0.15;
const client = new Client();
const battleFocusActions = new Set<string>([
  BATTLE_ACTION_TYPE.move, BATTLE_ACTION_TYPE.attack, BATTLE_ACTION_TYPE.skill,
  BATTLE_ACTION_TYPE.guard, BATTLE_ACTION_TYPE.endTurn,
]);
const transferCommandPaths = new Set<string>([
  ENTER_WORLD_PATH, GAME_API_PATH.transitions, GAME_API_PATH.reserveEncounter, GAME_API_PATH.readyEncounter,
]);
const WALK_FP_SHORTAGE = 'INSUFFICIENT_FP';
const FIELD_ROUTE_UNAVAILABLE = 'app.noRouteError';
const allowedEquipmentModes: readonly string[] = [PLAYER_GAME_MODE.lobby, FIELD_MODE, PLAYER_GAME_MODE.away];
let lastFrontendErrorTime = 0;
function reportFrontendError(currentErrorStage:"terrain-validation"|"renderer-init"|"asset-load"|"runtime",currentErrorValue:unknown,currentMapIdentifier?:string) {
  const currentReportTime=Date.now();
  if(!client.tokens || currentReportTime-lastFrontendErrorTime<5000)return;
  lastFrontendErrorTime=currentReportTime;
  const currentErrorObject=currentErrorValue instanceof Error?currentErrorValue:new Error('알 수 없는 오류');
  const currentErrorMessage=currentErrorObject.message.replace(/https?:\/\/\S+/g,'[주소 제거]').replace(/[\r\n]/g,' ').slice(0,500) || '오류 내용 없음';
  const currentErrorType=/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(currentErrorObject.name)?currentErrorObject.name:'Error';
  void client.request('/v1/client-errors',{stage:currentErrorStage,mapId:currentMapIdentifier || "unknown",errorType:currentErrorType,message:currentErrorMessage}).catch(()=>{});
}

export function App() {
  const currentBattleActionSettings=useBattleActionSettings();
  const { t, locale } = useTranslation();
  useEffect(() => {
    const handleWindowError = (currentErrorEvent:ErrorEvent) => reportFrontendError("runtime",currentErrorEvent.error || new Error(currentErrorEvent.message),client.state?.map.id);
    const handleUnhandledRejection = (currentRejectionEvent:PromiseRejectionEvent) => reportFrontendError("runtime",currentRejectionEvent.reason,client.state?.map.id);
    window.addEventListener("error",handleWindowError);
    window.addEventListener("unhandledrejection",handleUnhandledRejection);
    return () => {window.removeEventListener("error",handleWindowError);window.removeEventListener("unhandledrejection",handleUnhandledRejection);};
  }, []);

  const recentHitNames = useRef<RecentHitNames | null>(null);
  const [movingLog, setMovingLog] = useState<{battleId:string; rows:readonly number[]}>();
  const battleReportSceneSnapshot = useRef<State | null>(null);
  const [synchronizedOutcome, setSynchronizedOutcome] = useState<string>();
  const [battleReportOpened, setBattleReportOpened] = useState<{pauseReturn: boolean} | null>(null);
  const [battleReport, setBattleReport] = useState<NonNullable<State["me"]["lastResult"]> | null>(null);
  const [chatReadyKey, setChatReadyKey] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<State['messages']>([]);
  const [state, setState] = useState<State | null>(null),
    [connected, setConnected] = useState(false),
    [requiresSessionLogin, setRequiresSessionLogin] = useState(false),
    [statusNotice, setStatus] = useState<Notice>(""),
    [busy, setBusy] = useState(false);
  const [verifiedDeveloperSession, setVerifiedDeveloperSession] = useState<string | null>(null);
  const currentDeveloperSession = state && client.tokens ? JSON.stringify([client.tokens.user_id, state.generation]) : null;
  const currentPerformanceSettings = useRenderPerformanceSettings(!!currentDeveloperSession && currentDeveloperSession === verifiedDeveloperSession);
  const loginProgress = useLoginProgress(usesDevelopmentAccounts);
  const [needsDevelopmentPlayer, setNeedsDevelopmentPlayer] = useState(false);
  const [nickname, setNickname] = useState("");
  const [selected, setSelectionState] = useState<Position | null>(null),
    [chat, setChat] = useState("");
  const [playerPage, setPlayerPage] = useState<"select" | "create" | "settings">(PLAYER_SELECTION_PAGE);
  const [acknowledgedDefeat,setAcknowledgedDefeat]=useState<string>();
  const defeatId=state && storyDefeatId(state.me);
  const retryGuide = state && defeatId ? storyRetryGuide(state.me) : undefined;
  const showDefeatGuide=!!defeatId && defeatId!==acknowledgedDefeat;
  const sessionPlayback = useRef<ReadingPlayback | undefined>(undefined);
  const sessionDialogue = useRef<SceneDialogueHistory | null>(null);
  const storyReadingBookmark: StoryReadingBookmark = useRef(null);
  const [reviewReadingBookmarks,setReviewReadingBookmarks] = useState<Map<string,StoryReadingBookmark>>();
  // 재접속으로 검수에 바로 들어와도 본편 책갈피를 쓰지 않는다.
  const traceReviewBookmarks = useRef(new Map<string,StoryReadingBookmark>());
  const activeReviewBookmarks = state?.me.achievementSeasonId === TRACE_SEASON
    ? (garamStep(state.me.storyPrologue)?.traceReview ? traceReviewBookmarks.current : undefined)
    : reviewReadingBookmarks;
  function changeStoryReviewBookmarks(reviewIsActive:boolean, reviewWasActive:boolean) {
    if (state?.me.achievementSeasonId === TRACE_SEASON && !reviewIsActive) traceReviewBookmarks.current.clear();
    if (state?.me.achievementSeasonId !== SAENYEOK_SEASON) return;
    // 검수 중 재접속했다면 첫 검수 명령 전까지 읽은 위치도 본편에 남기지 않는다.
    if (reviewWasActive && !reviewReadingBookmarks) storyReadingBookmark.current = null;
    setReviewReadingBookmarks(reviewIsActive ? (reviewReadingBookmarks ?? new Map()) : undefined);
  }
  const [storyEntryGeneration, setStoryEntryGeneration] = useState<number | null>(null);
  const [recoveredEntry, setRecoveredEntry] = useState<string | null>(null);
  const [worldGeneration, setWorldGeneration] = useState<number | null>(null);
  const [playerRoute, setPlayerRoute] = useState(location.hash);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [communityHash, setCommunityHash] = useState("");
  const returningToCommunity = playerRoute.startsWith(COMMUNITY_LOGIN);
  const [showLoginHelp, setShowLoginHelp] = useState(false);
  const welcomeExpiresAt = client.welcomeExpiresAt;
  const signedInAtWelcome = !state && !!welcomeExpiresAt;
  const startButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!signedInAtWelcome || busy) return;
    const timer = setTimeout(() => {
      if (client.welcomeExpiresAt !== welcomeExpiresAt || client.state) return;
      client.disconnect();
      setCommunityOpen(false);
      setNeedsDevelopmentPlayer(false);
      setStatus({key: "auth.requestExpired"});
    }, Math.max(0, welcomeExpiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [signedInAtWelcome, welcomeExpiresAt, busy]);
  useEffect(() => {
    if (signedInAtWelcome && !loginProgress.pending) startButton.current?.focus();
  }, [signedInAtWelcome, loginProgress.pending]);
  useEffect(() => {
    if (state?.battle || state?.me.battleId || battleReport || requiresSessionLogin || (!state && !signedInAtWelcome))
      setCommunityOpen(false);
  }, [state?.battle?.id, state?.me.battleId, battleReport, requiresSessionLogin, state?.generation, signedInAtWelcome]);
  // 인증 뒤 복귀 요청은 한 번만 소비한다. 주소가 /로 바뀌어도 열린 창은 개발용 새로고침에서 보호한다.
  useEffect(() => {
    if (!returningToCommunity || !signedInAtWelcome || location.pathname === AUTH_CALLBACK) return;
    setCommunityHash("#" + playerRoute.slice(COMMUNITY_LOGIN.length));
    history.replaceState(history.state, "", location.pathname + location.search);
    setPlayerRoute("");
    setCommunityOpen(true);
  }, [returningToCommunity, playerRoute, signedInAtWelcome]);
  useEffect(() => {
    if (!communityOpen) setCommunityHash("");
  }, [communityOpen]);
  useEffect(() => {
    if (playerRoute !== COMMUNITY_ROUTE || state || location.pathname === AUTH_CALLBACK) return;
    if (signedInAtWelcome) setCommunityOpen(true);
    else location.replace(COMMUNITY_PATH);
  }, [playerRoute, state, signedInAtWelcome]);
  // 설정에서 선택 카드로 돌아가는 한 번의 이동에만 적용한다.
  const returningPlayerGeneration = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (playerRoute !== PLAYER_PAGE_HASH.settings) returningPlayerGeneration.current = null;
  }, [playerRoute]);
  function navigatePlayerPage(route: string) {
    history.pushState(null, "", route);
    setPlayerRoute(route);
  }
  function openRestartedStory(generation: number) {
    setWorldGeneration(generation);
    setStoryEntryGeneration(generation);
    navigatePlayerPage(PLAYER_PAGE_HASH.world);
  }
  useEffect(() => {
    const sync = () => setPlayerRoute(location.hash);
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const storyReturnGeneration = battleReport?.storySceneId && state &&
    (state.me.storyPrologue?.stage === STORY_PROGRESS_STAGE.play || garamStep(state.me.storyPrologue))
    ? state.generation : null;
  const battleReportIsReady = !!battleReport && !!battleReportOpened;
  const {inWorld, townRecoveryRequired, menuPage, automaticPatternPage, costumesAvailable, costumeInventoryPage,
    userTermsPage, gameSettingsPage, settingsPage} = resolvePlayerScreen({
      state, loginPending: loginProgress.pending, playerRoute, worldGeneration, hasBattleReport: !!battleReport, battleReportIsReady, requiresSessionLogin,
    });
  const automaticPatternDraft=useRef<{identity:string;rules:NonNullable<State['me']['automaticPattern']>['rules']}|null>(null);
  const currentDraftIdentity=`${client.tokens?.user_id}:${state?.generation}:${state?.epoch}:${state?.me.id}`;
  if(automaticPatternDraft.current?.identity!==currentDraftIdentity)automaticPatternDraft.current=null;
  const [selectedBagEquipment,setSelectedBagEquipment] = useState<BagEquipmentSelection | null>(null);
  const compactWorldLayout = useCompactWorldLayout();
  const [drawer, setDrawer] = useState<WorldDrawerId | null>(null);
  const journalBagView = useRef<BagMaterialView | undefined>(undefined);
  const journalStoryRequest = useRef<string | undefined>(undefined);
  const escortStorage = useRef<string | undefined>(undefined);
  const pendingSkillReturn = useRef<string | null>(null);
  const [initialStorageCategory, setInitialStorageCategory] = useState<AccountStorageCategory>('cards');
  function openAccountStorageCategory(selectedStorageCategory: AccountStorageCategory = 'cards', returningPlayer: string | null = null) {
    pendingSkillReturn.current = returningPlayer;
    setInitialStorageCategory(selectedStorageCategory);
    setDrawer(WORLD_DRAWER_ID.rewards);
  }
  const [journalDestinationOpen,setJournalDestinationOpen]=useState(false);
  const journalDestinationTrigger = useRef<HTMLButtonElement | null>(null);
  // 같은 도시로 가는 의뢰가 여럿이어도 지도를 연 버튼이 남아 있을 때만 복원한다.
  useLayoutEffect(() => {
    if (drawer === WORLD_DRAWER_ID.worldMap && journalDestinationOpen) return;
    const trigger = journalDestinationTrigger.current;
    journalDestinationTrigger.current = null;
    if (drawer === WORLD_DRAWER_ID.journal && trigger?.isConnected && !trigger.disabled) trigger.focus();
  }, [drawer, journalDestinationOpen]);
  const [focusStoryExit,setFocusStoryExit]=useState(false);
  const [routePreview, setRoutePreview] = useState<RoutePreview>({route:[], delivery:false});
  const {route:deliveryRoute, delivery:isDeliveryPreview, destinationNames} = routePreview;
  const previewDestination = deliveryRoute.at(-1);
  const deliveryCityId = isDeliveryPreview ? previewDestination : undefined;
  const [storyRouteIds, setStoryRouteIds] = useState<string[]>([]);
  const [selectedWorldDestination,setSelectedWorldDestination]=useState<string|undefined>(undefined);
  useEffect(() => { setDrawer(null);setJournalDestinationOpen(false); }, [state?.location.id, state?.battle?.id]);
  useEffect(() => { if (state?.reservation) setDrawer(WORLD_DRAWER_ID.nearby); }, [state?.reservation?.id]);
  const [renderedLocation, setRenderedLocation] = useState("");
  const [transferPending, setTransferPending] = useState(false);
  const [preparationNotice, setPreparationError] = useState<{battleId: string; sessionKey: string; reason: Error} | null>(null);
  const [renderNotice, setRenderError] = useState<Notice>("");
  const status = noticeText(statusNotice, locale, t);
  const preparationError = preparationNotice && state?.battle?.status === PREPARING_BATTLE_STATUS &&
    state.battle.id === preparationNotice.battleId && !state.battle.ready?.includes(state.me.id) &&
    chatSessionKey(state) === preparationNotice.sessionKey
    ? noticeText(preparationNotice.reason, locale, t) : "";
  const renderError = noticeText(renderNotice, locale, t);
  const [fieldPlayback,setFieldPlayback]=useState<"playing"|"paused"|null>(null);
  const pendingStoryReturn=useRef<State|null>(null);
  const [walking, setWalking] = useState<Walking | null>(null);
  const stopWalking = useRef(false);
  const stopButton = useRef<HTMLButtonElement>(null);
  const stoppedDestination = useRef<Position | null>(null);
  const encounterSelectionRevision=useRef(0);
  const [currentEncounterNotice,setCurrentEncounterNotice]=useState<Awaited<ReturnType<typeof reserveWithFieldNotice>>>();
  function invalidateEncounterSelection(){
    encounterSelectionRevision.current++;
    setCurrentEncounterNotice(undefined);
  }
  const selectedFieldPositionRef = useRef<Position | null>(null);
  function updateSelection(nextSelectionPosition: Position | null) {
    selectedFieldPositionRef.current = nextSelectionPosition;
    setSelectionState(nextSelectionPosition);
  }
  const travelConnection = useRef({revision:0, online:false, ready:false});
  const guidedWalk = useRef<WorldWalk>();
  function discardWalk(clearExit=true) {
    const walk=guidedWalk.current;
    if (!walk) return;
    walk.invalidate();
    guidedWalk.current=undefined;
    renderer.current?.scene.endWorldWalkDisplay(walk.display);
    if (clearExit) {
      updateSelection(null);
      renderer.current?.scene.selectCell(null);
    }
  }
  function setSelected(position:Position|null) {
    // 같은 출구를 다시 눌러도 경로 유형은 바꾸지 않는다. 새 경로 선택은 walk에서 교체한다.
    const current=guidedWalk.current;
    if (current && !current.remaining(client.state,position)) discardWalk(false);
    updateSelection(position);
  }
  function stopWalkingDisplay() {
    discardWalk();
    stopWalking.current = true;
    renderer.current?.scene.endWorldWalkDisplay();
  }
  function cancelWalking() {
    stoppedDestination.current = walking?.route ? selected : null;
    stopWalking.current=true;
    setWalking(w => w && { ...w, stopping: true });
  }
  const readyRequest = useRef<string | null>(null);
  const [clock, setClock] = useState(Date.now()),
    [renderFailed, setRenderFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null),
    renderer = useRef<ReturnType<typeof createGame> | null>(null);
  const currentBattleAttackId = useRef<string | null>(null);
  const currentBattleOverlayMode = useRef<BattleOverlayMode | null>(null);
  const [pendingArrival,setPendingArrival]=useState<{generation:number;scene:string;beat:number}|null>(null);
  const focusStoryRouteOnClose = useRef(false);
  const walkingTarget = useRef<FieldWalkTarget | null>(null);
  const interruptedTarget = useRef<(FieldWalkTarget & {battleId:string;position:Position}) | null>(null);
  const focusExitOnClose = useRef(false);
  const exitButton = useRef<HTMLButtonElement>(null);
  const exitDetails = useRef<HTMLDivElement>(null);
  const storyMoveButton = useRef<HTMLButtonElement>(null);
  const storyRouteDetails = useRef<HTMLDivElement>(null);
  const selectedFieldCommands = useRef<HTMLDivElement>(null);
  const serverOffset = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    client.onState = (receivedGameState) => {
      serverOffset.current = receivedGameState.serverTime * 1000 - Date.now();
      const {hasChangedPlayer, shouldStopWalking, shouldRestoreBattle, pendingBattleReport} =
        resolvePlayerStateTransition(stateRef.current, receivedGameState);
      const previousFieldState = stateRef.current;
      if (previousFieldState && isUpdatedCityMap(previousFieldState, receivedGameState)) {
        const cityLayoutChanged = cityWalkLayoutChanged(previousFieldState, receivedGameState);
        const selectionBecameInvalid = citySelectionChanged(previousFieldState, receivedGameState,
          selectedFieldPositionRef.current, cityLayoutChanged);
        if (cityLayoutChanged || selectionBecameInvalid) stopWalkingDisplay();
        if (citySelectionChanged(previousFieldState, receivedGameState, pendingFieldFocus.current, cityLayoutChanged))
          pendingFieldFocus.current = null;
        if (selectionBecameInvalid) {
          focusExitOnClose.current = false;
          clearFieldCandidates();
          setSelected(null);
          renderer.current?.scene.selectCell(null);
        }
      }
      if (hasChangedPlayer) {
        recentHitNames.current = null;
        clearPlayerInputs();
      }
      if (!stateRef.current || hasChangedPlayer) {
        recentHitNames.current = recallFieldMonster(receivedGameState.me.id, receivedGameState.me.lastResult);
      }
      const guided=guidedWalk.current;
      if (guided && !guided.observe(receivedGameState)) {
        discardWalk(!guided.arrived());
        walkingTarget.current=null;
      }
      // 이동 응답에 별도 중단 기록 없이 전투 상태가 바로 올 수 있다.
      if (walkingTarget.current && !stopWalking.current && shouldRestoreBattle && receivedGameState.battle) {
        interruptedTarget.current = {...walkingTarget.current, battleId:receivedGameState.battle.id,
          position:receivedGameState.me.position};
      }
      if (shouldStopWalking || (walkingTarget.current && shouldRestoreBattle)) {
        stopWalkingDisplay();
        setWalking(null);
      }
      // 서버가 확정한 전투는 입장 명령을 다시 보내지 않고 복구한다.
      if (shouldRestoreBattle) {
        battleReportSceneSnapshot.current = null;
        setBattleReport(null);
        setWorldGeneration(receivedGameState.generation);
        if (location.hash !== PLAYER_PAGE_HASH.world) navigatePlayerPage(PLAYER_PAGE_HASH.world);
      }
      if (pendingBattleReport) {
        battleReportSceneSnapshot.current = pendingBattleReport.finalSceneSnapshot;
        const battle = pendingBattleReport.finalSceneSnapshot?.battle;
        rememberFieldMonster(receivedGameState.me.id, battle, pendingBattleReport.latestBattleResult);
        const hit = pendingBattleReport.latestBattleResult.finalAction;
        recentHitNames.current = battle && hit ? {
          playerId: receivedGameState.me.id,
          battleId: battle.id,
          units: finalHitUnits(battle, pendingBattleReport.latestBattleResult, receivedGameState.me.achievementSeasonId).filter(unit => unit.id === hit.unitId || unit.id === hit.targetId)
            .map(hitNameSource),
        } : null;
        setDrawer(null);
        setSynchronizedOutcome(undefined);
        setBattleReportOpened(pendingBattleReport.finalSceneSnapshot ? null : {pauseReturn: false});
        setBattleReport(pendingBattleReport.latestBattleResult);
      }
      if (stateRef.current?.map.id !== receivedGameState.map.id) {
        const savedPreview = restoreRoutePreview(receivedGameState);
        if (!previousFieldState && savedPreview) {
          setRoutePreview(savedPreview);
        } else {
          setRoutePreview(previous => {
            const route = advanceDeliveryRoute(previous.route, receivedGameState.map.id);
            return route.length ? {...previous, route} : {route:[], delivery:false};
          });
        }
      }
      setCurrentEncounterNotice(previousFieldNotice=>
        previousFieldNotice?.remainsVisible(receivedGameState) ? previousFieldNotice : undefined);
      stateRef.current = receivedGameState;
      setState(receivedGameState);
    };
    client.onStatus = (ready, msg, requiresLogin = false) => {
      setRequiresSessionLogin(requiresLogin);
      if (travelConnection.current.online !== ready) resetCityPairSelection(!ready);
      travelConnection.current.online = ready;
      if (!ready) {
        invalidateEncounterSelection();
        travelConnection.current.revision++;
        discardWalk();
        if (requiresLogin) stopWalkingDisplay();
      }
      setConnected(ready);
      setStatus(msg);
    };
    client.onChat = setChatMessages;
    client.onChatStatus = ready => { if (!ready) setChatReadyKey(null); };
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const stopResume = watchBrowserResume(document, window, () => {
      void client.resumeSession();
    });
    return () => {
      stopWalkingDisplay();
      stopResume();
      clearInterval(timer);
      client.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!usesDevelopmentAccounts && location.pathname === AUTH_CALLBACK) {
      void run(() => loginProgress.prepareSession(async () => {
        const currentAuthorizationRequest = consumeCognitoCallback();
        setPlayerRoute(location.hash);
        await client.authenticateWithCognito(currentAuthorizationRequest);
      }));
    }
  }, []);
  const [pickedFieldPositions,setPickedFieldPositions] = useState<Map<string,Position>>(new Map());
  const [chosenFieldTarget,setChosenFieldTarget] = useState('');
  const [trackedMonsterId, setTrackedMonsterId] = useState<string>();
  const trackedFieldMonster = state && trackedMonsterId ? resolveTrackedFieldMonster(state.monsters, trackedMonsterId) : undefined;
  const activeStoryDestination = storyFieldDestination(state?.me.storyPrologue);
  const nextPreviewExit = state && !state.me.worldDestination?.mapId && !activeStoryDestination
    ? previewNextExit(state.map, deliveryRoute) : undefined;
  const directExit = state && directStoryExit(state.map, activeStoryDestination?.mapId, storyRouteIds);
  const selectedDirectExit = directExit && selected && same(directExit, selected)
    && !hasMonsterSelection(trackedMonsterId, chosenFieldTarget);
  const activeGaramStep = garamStep(state?.me.storyPrologue);
  const storyTravelDestination = activeStoryDestination ?? state?.me.storyPrologue?.destination;
  const storyObjective = activeGaramStep && state
    ? garamObjective(activeGaramStep, outsideStoryRegion(activeGaramStep,state.map.id,state.me.position), t)
    : undefined;
  const achievementsBlockedByRest = state?.me.mode === FIELD_MODE && state.me.fieldRest?.active === true;
  const travelRegionLabel = activeGaramStep && garamTravelLabel(activeGaramStep, t);
  const storyTravelLabel = storyObjective ?? travelRegionLabel ?? activeGaramStep?.label
    ?? state?.me.storyPrologue?.objectiveLabel ?? t('journal.storyShowArrival');
  const usingRegionLabel = storyObjective == null && !!travelRegionLabel;
  const arrivalLines = storyObjectiveLines(storyTravelLabel, activeGaramStep?.label || travelRegionLabel,
    activeGaramStep?.op === BATTLE_STEP);
  const resumeStoryHere = state && !defeatId && canResumeStoryHere(state.me.storyPrologue, state.map.id, state.me.position);
  const selectedStoryDestination = !hasMonsterSelection(trackedMonsterId, chosenFieldTarget)
    && storyTravelDestination && selected && same(selected, storyTravelDestination)
    && state?.map.id === storyTravelDestination.mapId ? storyTravelDestination : null;
  const [exitFailure, setExitFailure] = useState<{connectionId:string; error:ApiError}>();
  useLayoutEffect(() => {
    setExitFailure(undefined);
  }, [selected, state?.generation, state?.me.id, state?.map.id, state?.me.position?.column, state?.me.position?.row]);
  const [storyMoveFailure,setStoryMoveFailure] = useState<Notice>("");
  useEffect(() => {
    setStoryMoveFailure("");
  }, [state?.generation, state?.me.id, state?.map.id, activeGaramStep?.requestId,
    selectedStoryDestination?.column, selectedStoryDestination?.row]);
  const storyTravelRoute = useMemo(() => state && selectedStoryDestination ?
    storyDestinationRoute(state.me.position, selectedStoryDestination, state.map, storyDestinationRegion(state.me.storyPrologue)) : null,
    [state?.me.position, state?.map, selectedStoryDestination, state?.me.storyPrologue]);
  const activeFieldPosition = trackedMonsterId ? trackedFieldMonster?.position ?? null : selected;
  const guided = guidedWalk.current;
  const guidedRoute = state ? guidedSteps(guided,state,activeFieldPosition) : undefined;
  useEffect(() => {
    if (!trackedMonsterId) return;
    renderer.current?.scene.selectCell(trackedFieldMonster?.position ?? null);
    if (!trackedFieldMonster) {
      setSelected(null);
      setTrackedMonsterId(undefined);
      setChosenFieldTarget(FIELD_TARGET_PREFIX.monster + trackedMonsterId);
    }
  }, [trackedMonsterId, trackedFieldMonster?.position.column, trackedFieldMonster?.position.row]);
  const cityPairActive = useRef(false);
  const cityPairBlocked = useRef(true);
  const cityPairWalking = useRef(false);
  function resolveCityPair(currentGameState:State, pickedTargetIds:readonly string[]) {
    return cityOverlapPair(currentGameState,pickedTargetIds,
      currentFacilityKind=>t(`city.${currentFacilityKind}`),
      currentCityExit=>localizedMapName(currentCityExit.targetName ?? currentCityExit.target,
        currentCityExit.targetNameTranslations,getLocale()));
  }
  function clearFieldCandidates() {
    cityPairActive.current = false;
    invalidateEncounterSelection();
    setTrackedMonsterId(undefined);
    setPickedFieldPositions(new Map());
    setChosenFieldTarget('');
  }
  // 보행 중에는 목적지를 유지하고, 정지한 뒤에는 새로 누른 두 후보만 받는다.
  function resetCityPairSelection(connectionIsOffline:boolean) {
    cityPairBlocked.current = connectionIsOffline || cityPairWalking.current;
    renderer.current?.scene.invalidateCityPairPress(cityPairBlocked.current);
    if (!cityPairActive.current) return;
    clearFieldCandidates();
    if (!cityPairWalking.current) {
      setSelected(null);
      renderer.current?.scene.selectCell(null);
    }
  }
  useLayoutEffect(()=>{
    cityPairWalking.current = !!walking;
    resetCityPairSelection(!connected);
  },[connected,!!walking,state?.epoch,state?.me.id]);
  const pendingFieldFocus = useRef<Position | null>(null);
  const menuFacilityFocus = useRef<Position | null>(null);
  const recoveringTown = useRef(false);
  useLayoutEffect(() => {
    if (!townRecoveryRequired) return;
    stopWalkingDisplay();
    setDrawer(null);
    clearFieldCandidates();
    setSelected(null);
    pendingFieldFocus.current = null;
    focusExitOnClose.current = false;
  }, [townRecoveryRequired]);
  useEffect(() => {
    pendingFieldFocus.current = null;
    clearFieldCandidates();
    setSelected(null);
    renderer.current?.scene.selectCell(null);
  }, [state?.generation, state?.location.id, state?.map.id, state?.battle?.id, state?.battle?.turnId]);
  const [storyCaption,setStoryCaption]=useState("");
  const [storyPictures,setStoryPictures]=useState<import("../game/storyDirector.mjs").StoryPicture[]>([]);
  const [playingStoryMusic,setPlayingStoryMusic]=useState<string|null>(null);
  const storyMusicMap=fieldPlayback?playingStoryMusic:state?.me.storyPrologue?.fieldStage?.music;
  const revealOutcome = canRevealBattleOutcome(battleReport?.battleId, synchronizedOutcome, currentBattleActionSettings.busy);
  const outcomeScene = battleReport ? battleReportSceneSnapshot.current : null;
  const currentOutcomeScene = useRef(outcomeScene);
  currentOutcomeScene.current = outcomeScene;

  // 장면이 늦게 생성된 경우에도 일반 상태 갱신과 같은 언어·스토리 복귀 규칙을 사용한다.
  function displayMonsterName(monster: State["monsters"][number]) {
    return fieldMonsterName(localizedMonster(monster, getLocale()), t);
  }

  function applyWorldSceneSnapshot(currentSceneSnapshot: State, currentSceneLocale: ReturnType<typeof getLocale>) {
    if (!renderer.current) return;
    const localizedSceneMap = localizedFieldMap(currentSceneSnapshot.map, currentSceneLocale, t);
    renderer.current.scene.setState(
      localizedMonsters({...currentSceneSnapshot, map: localizedSceneMap}, currentSceneLocale, t),
      observedStoryReturn(pendingStoryReturn.current, currentSceneSnapshot),
    );
    pendingStoryReturn.current = null;
  }
  const musicKey = state && worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby && state.me.mode !== PLAYER_GAME_MODE.away
    ? playbackMusicKey(state, outcomeScene, battleReportIsReady, storyMusicMap, activeGaramStep)
    : null;
  const currentMusicController = useMapBackgroundMusic(musicKey, client);
  const storyVolume=useRef(0);
  storyVolume.current=(currentMusicController.currentMusicPreference?.volume??0)/100;
  useEffect(()=>{
    if(renderer.current)renderer.current.scene.storyVolume=storyVolume.current;
  },[currentMusicController.currentMusicPreference?.volume]);
  useEffect(() => {
    if (!inWorld || !container.current) return;
    setRenderFailed(false);
    setRenderError("");
    setRenderedLocation("");
    const rendererFailureStage = 'renderer-init';
    function disconnectFailedRenderer(currentFailureNotice: ReturnType<typeof rendererFailureNotice>) {
      stopWalkingDisplay();
      setRenderFailed(true);
      client.disconnect();
      setConnected(false);
      setRenderError(currentFailureNotice);
      setStatus(currentFailureNotice);
    }

    const storyPlaybackActive = 'playing';
    return mountWorldRenderer({
      container, renderer,
      loadRendererModule: () => import('../game/createGame'),
      onSelect(selectedFieldPosition, pickedFieldTargets) {
        invalidateEncounterSelection();
        const pickedGameState = stateRef.current;
        const selectedCityPair = pickedGameState && pickedFieldTargets ? resolveCityPair(pickedGameState,pickedFieldTargets) : undefined;
        if (selectedCityPair && cityPairBlocked.current) return;
        if (pickedGameState) cityPairActive.current = !!selectedCityPair?.length;
        const selectedFieldTargets = selectedCityPair ?? (pickedGameState && pickedFieldTargets && pickedFieldTargets.length > 1
          ? readFieldPickTargets(pickedGameState, displayMonsterName).filter(currentFieldTarget => pickedFieldTargets.includes(currentFieldTarget.id))
          : []);
        setTrackedMonsterId(undefined);
        setPickedFieldPositions(new Map(selectedFieldTargets.map(currentFieldTarget =>
          [currentFieldTarget.id, {...currentFieldTarget.position}])));
        setChosenFieldTarget('');
        setSelected(selectedFieldPosition);
      },
      onReady(currentReadyLocation) {
        setRenderedLocation(currentReadyLocation);
        if (stateRef.current?.location.id !== currentReadyLocation) return;
        if (!pendingFieldFocus.current) {
          const route=guidedWalk.current;
          if (route?.visibleRoute(stateRef.current,route.exit))
            renderer.current?.scene.selectCell(route.exit,false,route.display);
          return;
        }
        discardWalk();

        const selectedFieldFocus = pendingFieldFocus.current;
        pendingFieldFocus.current = null;
        // 메뉴를 거치면 준비 전 임시 버튼이 사라지므로 필드가 준비된 뒤 입구 초점을 요청한다.
        if (menuFacilityFocus.current === selectedFieldFocus && stateRef.current &&
            !same(stateRef.current.me.position, selectedFieldFocus)) {
          pendingGuildFocus.current = selectedFieldFocus;
        }
        menuFacilityFocus.current = null;
        renderer.current?.scene.selectCell(selectedFieldFocus, true);
      },
      onFailure(currentFailureMessage, currentFailureDetail) {
        if (currentFailureDetail) reportFrontendError(currentFailureDetail.stage, currentFailureDetail.error, stateRef.current?.map.id);
        stopWalkingDisplay();
        setRenderFailed(true);
        setRenderError(currentFailureMessage);
        setStatus(currentFailureMessage);
      },
      onSceneCreated(currentWorldScene, isRendererActive) {
        setMovingLog(undefined);
        currentWorldScene.onMovingRows = (battleId, rows) => {
          if (isRendererActive()) setMovingLog({battleId, rows});
        };
        currentWorldScene.storyVolume = storyVolume.current;
        currentWorldScene.onStoryCaption = (currentCaptionText, currentCaptionPictures) => {
          if (!isRendererActive()) return;
          setStoryCaption(currentCaptionText);
          setStoryPictures(currentCaptionPictures);
        };
        currentWorldScene.onStoryMusic = currentMusicAsset => { if (isRendererActive()) setPlayingStoryMusic(currentMusicAsset); };
        currentWorldScene.onFieldPlayback = currentPlaybackStatus => {
          if (!isRendererActive()) return;
          if (!currentPlaybackStatus) setPlayingStoryMusic(null);
          setFieldPlayback(currentPlaybackStatus);
          if (currentPlaybackStatus === storyPlaybackActive) {
            setDrawer(previousDrawerSelection => previousDrawerSelection === WORLD_DRAWER_ID.story ? null : previousDrawerSelection);
            setStoryEntryGeneration(stateRef.current?.generation ?? null);
          }
        };
        currentWorldScene.battlePlaybackBlocked = battlePlaybackBlocked.current;
        currentWorldScene.setBattleMode(currentBattleOverlayMode.current, currentBattleAttackId.current);
        const initialSceneSnapshot = currentOutcomeScene.current ?? stateRef.current;
        if (initialSceneSnapshot) applyWorldSceneSnapshot(initialSceneSnapshot, getLocale());
      },
      onContextLost: () => disconnectFailedRenderer({key: 'app.webglReconnect'}),
      onInitializationFailure(worldInitializationError, rendererModuleLoaded) {
        console.error(`[${new Date().toISOString()}/world/renderer-init] 월드 렌더러 초기화 실패`, worldInitializationError);
        reportFrontendError(rendererFailureStage, worldInitializationError, stateRef.current?.map.id);
        disconnectFailedRenderer(rendererFailureNotice(worldInitializationError, rendererModuleLoaded));
      },
      onRelease() {
        setPlayingStoryMusic(null);
        setStoryPictures([]);
        setStoryCaption("");
        setFieldPlayback(null);
      },
    });
  }, [inWorld]);
  useLayoutEffect(() => {
    const currentSceneSnapshot = outcomeScene ?? state;
    if (currentSceneSnapshot) applyWorldSceneSnapshot(currentSceneSnapshot, locale);
    if (battleReport) setSynchronizedOutcome(battleReport.battleId);
  }, [state, locale, battleReport]);
  useEffect(() => {
    if (!revealOutcome || battleReportOpened) return;
    const reportOpeningTimer = window.setTimeout(() => {
      if (!readBattleActionSettings().busy) setBattleReportOpened(previous => previous ?? {pauseReturn: false});
    }, BATTLE_OUTCOME_READING_MS);
    return () => window.clearTimeout(reportOpeningTimer);
  }, [battleReport, battleReportOpened, revealOutcome]);
  // 목적지나 출구를 직접 선택한 뒤 이동 버튼에 초점을 옮긴다.
  useEffect(() => {
    if (drawer || (!focusStoryRouteOnClose.current && !focusExitOnClose.current)) return;
    const exit = focusExitOnClose.current;
    focusExitOnClose.current = false;
    focusStoryRouteOnClose.current = false;
    const button = exit ? exitButton.current : storyMoveButton.current;
    const details = exit ? exitDetails.current : storyRouteDetails.current;
    const target = !button || button.disabled ? details : button;
    target?.focus({preventScroll:true});
  }, [drawer, selected]);
  useEffect(() => {
    if (inWorld && selected && state && !state.battle && !renderer.current?.scene.isPlayingFieldDirection && renderedLocation === state.location.id) {
      selectedFieldCommands.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  }, [selected, inWorld, state?.battle?.id, state?.location.id, renderedLocation]);
  useLayoutEffect(()=>{
    if(!inWorld || !fieldPlayback)return;
    const focus=()=>container.current?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    focus();
    const frame=requestAnimationFrame(focus);
    return ()=>cancelAnimationFrame(frame);
  },[inWorld,fieldPlayback,drawer]);

  const chatKey = state ? chatSessionKey(state) : '';
  const chatPending = inWorld && chatReadyKey !== chatKey;
  const [playerLogoutPending, setPlayerLogoutPending] = useState(false);
  const loadingRequested = !battleReport && (transferPending || (inWorld && !!state &&
    (renderFailed || chatPending || renderedLocation !== state.location.id || !connected || !state.location.roomReady || state.battle?.status === PREPARING_BATTLE_STATUS)));
  const { loading, minimumElapsed } = useMinimumLoading(loadingRequested);
  const showLocationLoading = loading && !battleReport && !playerLogoutPending && (inWorld || transferPending);
  useLayoutEffect(() => {
    travelConnection.current.ready = inWorld && connected && !loading && !loadingRequested;
    if (!inWorld) stopWalkingDisplay();
  }, [inWorld, connected, loading, loadingRequested]);
  const battlePlaybackBlocked = useRef(false);
  useLayoutEffect(() => {
    // 재연결 중 수신한 전투 결과는 로딩 창이 사라진 뒤에만 재생한다.
    battlePlaybackBlocked.current = !battleReport && (loading || loadingRequested);
    if (renderer.current) renderer.current.scene.battlePlaybackBlocked = battlePlaybackBlocked.current;
  }, [loading, loadingRequested, battleReport]);
  useEffect(() => {
    if (pendingArrival || fieldPlayback || !state || storyEntryGeneration !== state.generation || !inWorld || loading || transferPending) return;
    if (busy || walking || state.me.mode !== FIELD_MODE) return;
    const currentFieldScene = renderer.current?.scene;
    if (!currentFieldScene || currentFieldScene.isPlayingFieldDirection) return;
    return currentFieldScene.afterPlayerMovement(() => {
      if (currentFieldScene.isPlayingFieldDirection || stateRef.current !== state) return;
      setStoryEntryGeneration(null);
      if (!showDefeatGuide && requiresStoryAction(state.me)) setDrawer(WORLD_DRAWER_ID.story);
    });
  }, [showDefeatGuide, busy, walking, pendingArrival, fieldPlayback, storyEntryGeneration, inWorld, loading, transferPending, state]);
  const currentLoadingSteps = [
    {label:'app.loadingDestination', complete:!!state && !transferPending},
    {label:'app.loadingMap', complete:!!state && renderedLocation===state.location.id && !renderFailed},
    {label:'app.loadingConnection', complete:connected && !!state?.location.roomReady},
    {label:'app.loadingChat', complete:!!state && !chatPending},
    {label:'app.loadingPreparation', complete:minimumElapsed && state?.battle?.status!==PREPARING_BATTLE_STATUS},
  ];
  const currentCompletedSteps = currentLoadingSteps.filter(currentLoadingStep=>currentLoadingStep.complete).length;

  useEffect(() => {
    if (readyRequest.current) return;
    const pendingReadyAction = resolveBattlePreparation({
      state, inWorld, connected, minimumElapsed, renderedLocation, chatPending, renderFailed,
    });
    if (!pendingReadyAction) return;
    readyRequest.current = pendingReadyAction.battleId;
    setPreparationError(null);
    void client.command(GAME_API_PATH.battleCommands, {action: pendingReadyAction})
      .catch(currentReadyFailure => {
        if (stateRef.current?.battle?.id === pendingReadyAction.battleId) {
          setPreparationError({battleId: pendingReadyAction.battleId, sessionKey: chatKey, reason: currentReadyFailure as Error});
        }
      })
      .finally(() => {
        if (readyRequest.current === pendingReadyAction.battleId) readyRequest.current = null;
      });
  }, [state, inWorld, connected, renderedLocation, renderFailed, clock, minimumElapsed, chatPending]);
  function clearRecoveredStepNotice() {
    setStatus(previous => resolvedStepShortage(previous, client.state) ? '' : previous);
  }
  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      setStatus(e instanceof InvalidAuthorizationRequestError ? {key: "auth.requestExpired"} : e as Error);
    } finally {
      setBusy(false);
    }
  }
  const command = (path: string, body: Record<string, unknown> = {}, currentResultHandler?: FieldCommandHandler, onConflict?: (message:string)=>void) =>
    run(async () => {
      const isWorldTransfer = transferCommandPaths.has(path);
      const exitId = path === GAME_API_PATH.transitions && typeof body.connectionId === 'string' ? body.connectionId : undefined;
      if (exitId) setExitFailure(undefined);
      if (isWorldTransfer) setTransferPending(true);
      try {
        const result = await client.command(path, body);
        currentResultHandler?.(result);
        if (path === GAME_API_PATH.createPlayer) {
          setPlayerPage(PLAYER_SELECTION_PAGE);
          setNickname("");
          const entry = await client.command(ENTER_WORLD_PATH);
          openRestartedStory(entry.state.generation);
        }
        if (path === ENTER_WORLD_PATH) {
          if (recoveringTown.current && !state?.me.openWorldOnly && isIsolatedWorldPosition(result.state)) {
            setStatus({key: 'field.townRecoveryRetry'});
            return;
          }
          setRecoveredEntry(result.worldPositionRecovered === true ? worldRecoveryKey(result.state) : null);
          setWorldGeneration(result.state.generation);
          setStoryEntryGeneration(result.state.generation);
          navigatePlayerPage(PLAYER_PAGE_HASH.world);
        }
        if (path === GAME_API_PATH.transitions && state && (result.state.me.storyPrologue?.lastMarkerActivation !== state.me.storyPrologue?.lastMarkerActivation
            || enteredGaramDestination(state.me.storyPrologue, result.state.me.storyPrologue,
              state.map.id, state.me.position, result.state.map.id, result.state.me.position))) {
          setStoryEntryGeneration(result.state.generation);
        }
        if (path === GAME_API_PATH.resume) navigatePlayerPage(PLAYER_PAGE_HASH.menu);
        return result;
      }
      catch (error) {
        // 실시간 연결 상태가 하단 알림을 덮어도 거절된 출구에서 사유를 다시 읽을 수 있게 한다.
        if (onConflict && error instanceof ApiError && error.status === 409) {
          onConflict(noticeText(error,locale,t));
          if (path === GAME_API_PATH.explore) return;
        }
        if (exitId && error instanceof ApiError && error.status === 409) setExitFailure({connectionId:exitId, error});
        throw error;
      }
      finally { if (isWorldTransfer) setTransferPending(false); }
    });
  async function walk(requestedWalkingDestination: Position | null = selected, requestedWalkingRoute?: Position[],
    worldExit?: State['map']['connections'][number]) {
    if (!state || !requestedWalkingDestination) return;
    clearFieldCandidates();
    setStoryMoveFailure("");
    // 복수 진입 영역은 실제 도착 칸이 바뀌어도 사용자가 선택한 대표 목적지를 유지한다.
    const previous = guidedWalk.current;
    const resume = !requestedWalkingRoute && previous && same(requestedWalkingDestination,previous.exit) ? previous : undefined;
    if (requestedWalkingRoute) discardWalk(false);
    if (!resume) setSelected(requestedWalkingRoute && selectedStoryDestination ? selectedStoryDestination : requestedWalkingDestination);
    const display = resume?.display ?? (worldExit && requestedWalkingRoute && state.me.openWorldOnly
      ? createWorldWalkDisplay(state,worldExit,requestedWalkingRoute) : undefined);
    const guided = resume ?? (display ? trackWorldWalk(display,client,travelConnection.current) : undefined);
    const steps = guided ? guided.remaining(client.state,requestedWalkingDestination)
      : requestedWalkingRoute ?? fieldRoute(state.me.position, requestedWalkingDestination, state.map);
    if (!steps || (worldExit && state.me.openWorldOnly && !guided)) {
      discardWalk();
      throw new LocalizedError(FIELD_ROUTE_UNAVAILABLE);
    }
    guidedWalk.current=guided;
    renderer.current?.scene.selectCell(requestedWalkingDestination,false,display);
    const routeDestinationRevision = guided?.display.revision ?? (requestedWalkingRoute ? state.me.worldDestination?.revision : undefined);
    const travel = fieldTravel(state, client, travelConnection.current, () => stopWalking.current ||
      (!!guided && guidedWalk.current!==guided && !guided.arrived()), routeDestinationRevision, guided?.authorize);
    let keepRoute=false;
    stopWalking.current = false;
    const exit = state.map.connections.find(connection => same(connection, requestedWalkingDestination));
    const origin = {playerId:state.me.id, generation:state.generation, mapId:state.map.id};
    if (requestedWalkingRoute && selectedStoryDestination && activeGaramStep?.requestId) {
      walkingTarget.current = {...origin, story: {requestId:activeGaramStep.requestId,
        sceneId:activeGaramStep.sceneId, destination:selectedStoryDestination}};
    } else {
      walkingTarget.current = exit ? {...origin, exit, routeDestinationRevision} : null;
    }
    setWalking({ completed: 0, total: steps.length, stopping: false, route: steps });
    try {
      const routeCompletionResult = await followFieldRoute(steps, travel, {
        reportCompletedSteps(completedStepCount) {
          setWalking({ completed: completedStepCount, total: steps.length, stopping: stopWalking.current, route: steps });
        },
        pauseBetweenSteps: createFieldMovementPause(),
      });
      if (routeCompletionResult.storyEntryGeneration !== null) {
        if (routeCompletionResult.clearFieldSelection) setSelected(null);
        setStoryEntryGeneration(routeCompletionResult.storyEntryGeneration);
      }
      keepRoute=stopWalking.current && !routeCompletionResult.reachedRouteEnd;
      return routeCompletionResult.reachedRouteEnd;
    } catch (error) {
      keepRoute=isFieldStepFpError(error) || (error instanceof ApiError && error.code===WALK_FP_SHORTAGE);
      // 연결 상태 알림이 갱신돼도 남은 경로 옆에서 거절 사유를 읽을 수 있게 한다.
      if (requestedWalkingRoute && !stopWalking.current && !isFieldStepFpError(error) &&
          (error instanceof ApiError || error instanceof LocalizedError)) {
        setStoryMoveFailure(error);
      }
      throw error;
    } finally {
      walkingTarget.current = null;
      setWalking(null);
      if (guided && guidedWalk.current===guided) {
        if (keepRoute && guided.remaining(client.state,guided.exit)) guided.pause();
        else discardWalk(!guided.arrived());
      }
    }
  }
  async function approachEncounter(monsterId: string) {
    if (!state) return;
    invalidateEncounterSelection();
    const requestedEncounterRevision=encounterSelectionRevision.current;
    const encounterSelectionCurrent=()=>requestedEncounterRevision===encounterSelectionRevision.current && !stopWalking.current;
    const travel = fieldTravel(state, client, travelConnection.current, () => stopWalking.current);
    stopWalking.current = false;
    try {
      await approachMonster(monsterId, {
        state: () => client.state, stopped: () => stopWalking.current,
        move: travel.move, sync: travel.sync,
        reserve: async id => {
          setTransferPending(true);
          try {
            const fieldReservationNotice=await reserveWithFieldNotice(client,id,encounterSelectionCurrent);
            if(fieldReservationNotice?.remainsVisible(client.state) && encounterSelectionCurrent())
              setCurrentEncounterNotice(fieldReservationNotice);
          }
          finally { setTransferPending(false); }
        },
        progress: (completed,total,approachRoute) => setWalking({completed,total,approachRoute,approachMonsterId:monsterId,stopping:false}),
        pause: createFieldMovementPause(),
      });
    } finally { setWalking(null); }
  }
  const detourDistance = state && storyTravelRoute ? storyDetourDistance(state.me.position, storyTravelRoute) : null;
  const routeCost = selectedStoryDestination && storyTravelRoute && state
    ? fieldMovementEstimate(state.map, storyTravelRoute) : null;
  const storyNeedsFp = !!state && !!storyTravelRoute?.length && !canAffordFieldStep(state.map, state.me.fp, storyTravelRoute[0]);
  const storyWait = connected && state && routeCost
    ? storyFpWait(routeCost, state.me, (clock + serverOffset.current) / 1000,
        storyNeedsFp && storyTravelRoute ? fieldMovementEstimate(state.map, [storyTravelRoute[0]]).base : undefined)
    : null;
  const storyFpWarning = state && routeCost
    ? routeFpWarning(routeCost, state.me.fp, storyNeedsFp, {map: state.map, steps: storyTravelRoute}) : null;
  const selectField = (position: Position | null, selectedMonsterId?: string) => {
    clearFieldCandidates();
    setTrackedMonsterId(selectedMonsterId);
    setSelected(position);
    renderer.current?.scene.selectCell(position, true);
  };

  // 준비·취소만 예약 중에도 가능하며 일반 행동은 필드 복귀까지 잠근다.
  const reservationControlsDisabled = !!battleReport || busy || !connected || renderFailed || loading;
  const disabled = reservationControlsDisabled || state?.me.mode === PLAYER_GAME_MODE.reserved;
  const facilityArrival = useRef<HTMLDivElement>(null);
  const nearbyMonsterSummary = useRef<HTMLDivElement>(null);
  const pendingNearbyMonster = useRef<string>();
  // 주변 창을 닫은 직후에만 이름과 비용을 읽는다. 추적 중 좌표 변경에는 초점을 옮기지 않는다.
  useEffect(() => {
    if (drawer || !pendingNearbyMonster.current) return;
    const target = pendingNearbyMonster.current;
    pendingNearbyMonster.current = undefined;
    if (nearbyMonsterSummary.current?.dataset.monsterId === target) nearbyMonsterSummary.current.focus();
  }, [drawer]);
  const nearbyButton = useRef<HTMLButtonElement>(null);
  const pendingGuildFocus = useRef<Position | null>(null);
  const encounterButton = useRef<HTMLButtonElement>(null);
  const pendingApproach = useRef<{id:string; stopped:boolean} | null>(null);
  const pendingExitArrival = useRef<Position | null>(null);
  useLayoutEffect(() => {
    if (walking) {
      if (!pendingExitArrival.current && !pendingApproach.current &&
          (walking.route?.length || walking.approachMonsterId) && !walking.stopping &&
          !drawer && !loading && document.activeElement === document.body) {
        stopButton.current?.focus({preventScroll:true});
      }
      pendingApproach.current = walking.approachMonsterId
        ? {id: walking.approachMonsterId, stopped: walking.stopping} : null;
      pendingExitArrival.current = walking.route?.at(-1) ?? null;
      return;
    }
    if (busy) return;
    const approach = pendingApproach.current;
    pendingApproach.current = null;
    // 추적 대상은 중지 중에도 움직인다. 좌표 대신 같은 개체의 활성 버튼에만 복귀한다.
    if (approach?.stopped && !drawer && !disabled && state?.me.mode === FIELD_MODE &&
        document.activeElement === document.body && encounterButton.current?.dataset.monsterId === approach.id &&
        !encounterButton.current.disabled) {
      encounterButton.current.focus();
    }
    const destination = pendingExitArrival.current;
    const stopped = stoppedDestination.current;
    pendingExitArrival.current = null;
    stoppedDestination.current = null;
    // 사용자가 직접 멈춘 경로만 재출발 버튼으로 복귀한다. 다른 조작에 옮겨간 초점은 유지한다.
    if (!destination || !state || drawer || disabled || !selected || state.me.mode !== FIELD_MODE ||
        document.activeElement !== document.body) return;
    const arrived = same(destination, selected) && same(destination, state.me.position);
    if (!arrived && !(stopped && same(stopped, selected))) return;
    const button = exitButton.current ?? (stopped ? storyMoveButton.current : null);
    if (button && !button.disabled) button.focus();
    else if (arrived && !button) facilityArrival.current?.focus();
  }, [walking, busy, drawer, disabled, loading, selected, state?.me.position, state?.me.mode]);
  const fpReading = useRef(false);
  const nextFpAttempt = useRef(0);
  useEffect(() => {
    const due = state?.me.fpNextChargeAt;
    const showsFieldPoints = state?.me.mode === FIELD_MODE || state?.me.mode === PLAYER_GAME_MODE.inBattle;
    if (!state || !inWorld || disabled || walking || !showsFieldPoints || due == null ||
        clock + serverOffset.current < due * 1000 || fpReading.current || clock < nextFpAttempt.current) return;
    fpReading.current = true;
    void client.refreshFieldPoints(state).catch(() => {
      nextFpAttempt.current = Date.now() + 5000;
    }).finally(() => { fpReading.current = false; });
  }, [clock, state, inWorld, disabled, walking, client]);
  useLayoutEffect(() => {
    if (inWorld && !disabled && !loadingRequested) client.recordInputRecoveryComplete();
  }, [inWorld, disabled, loadingRequested]);
  useEffect(()=>{
    if(!pendingArrival || !state || disabled || fieldPlayback || renderer.current?.scene.isPlayingFieldDirection)return;
    const story=state.me.storyPrologue;
    setPendingArrival(null);
    if(state.generation!==pendingArrival.generation || story?.sceneId!==pendingArrival.scene
      || story.beatIndex!==pendingArrival.beat || !story.markerRegion || story.markerRegion.trigger===STORY_REGION_TRIGGER.exit
      || !shouldConfirmStoryArrival(story,state.map.id,state.me.position,0))return;
    setStoryEntryGeneration(null);
    void run(async()=>{
      try { await client.command(STORY_COMMAND_PATH,{action:STORY_TRAVEL_ACTION.arrive}); }
      finally { if(inWorld)setStoryEntryGeneration(state.generation); }
    });
  },[pendingArrival,state,disabled,fieldPlayback,inWorld]);
  const worldScrollPanel = useRef<HTMLElement>(null);
  // 필드에서 조우 버튼까지 스크롤한 위치가 첫 전투 화면에 남지 않게 한다.
  useLayoutEffect(() => {
    if (state?.me.openWorldOnly && state.battle && worldScrollPanel.current) {
      worldScrollPanel.current.scrollTop = 0;
    }
  }, [state?.battle?.id, state?.me.openWorldOnly]);
  const battle = (battleReport ? battleReportSceneSnapshot.current : state)?.battle;
  // 장면에 새 로그를 전달하기 전 첫 렌더에서도 패널이 사망을 먼저 표시하지 않는다.
  const lastVisibleBattle = useRef<State['battle']>(null);
  const [syncedBattle, setSyncedBattle] = useState<State['battle']>(null);
  const holdHealth = currentBattleActionSettings.enabled && currentBattleActionSettings.skippedBattleId !== battle?.id
    && (currentBattleActionSettings.busy || syncedBattle !== battle);
  const panelBattle = battle && battleDisplayHealth(battle, lastVisibleBattle.current, holdHealth);
  useLayoutEffect(() => {
    lastVisibleBattle.current = panelBattle ?? null;
    setSyncedBattle(battle ?? null);
  }, [battle, panelBattle]);
  const saenyeokPreparation = state && saenyeokBattleReady(state.me);
  const checkStoryWeapon = state && (drawer === WORLD_DRAWER_ID.story || showDefeatGuide) && !state.me.regionReviewActive
    && (saenyeokPreparation || (!activeGaramStep?.traceChapter && isStoryBattlePreparation(state.me)));
  const checkBattleWeapon = state && battle && !battleReport && shouldCheckLongsword(battle, state.me.id, state.me.achievementSeasonId === SAENYEOK_SEASON);
  const weaponScreen = state && (checkStoryWeapon || checkBattleWeapon)
    ? JSON.stringify([state.generation, state.epoch, state.me.id, state.me.version, battle?.id, activeGaramStep?.requestId])
    : null;
  const {equippedBroken:brokenLongsword, needsRepair} = useBrokenLongsword(client, weaponScreen, state?.me.version ?? 0);
  useEffect(() => {
    const battleId = battle?.id;
    if (battleId) return () => resumeBattleActions(battleId);
  }, [battle?.id]);
  const indoorBattleName = depotBattleName(battle?.storySceneId);
  const interruption = state?.me.lastFieldInterruption;
  useLayoutEffect(() => {
    if (inWorld && battle && container.current) return observeBattleMapLayout(container.current);
  }, [inWorld, battle?.id, loading, interruption?.battleId, interruption?.reason]);

  const currentCityPair = state && cityPairActive.current ? resolveCityPair(state,[...pickedFieldPositions.keys()]) : undefined;
  const currentFieldCandidates = state && pickedFieldPositions.size ? (currentCityPair ?? readFieldPickTargets(state, displayMonsterName)).filter(target => {
    const pickedTargetPosition = pickedFieldPositions.get(target.id);
    return pickedTargetPosition && same(target.position, pickedTargetPosition);
  }) : [];
  const selectedPickCandidate = currentFieldCandidates.find(target => target.id === chosenFieldTarget);
  const fieldSelectionExpired = (!!chosenFieldTarget && !selectedPickCandidate) || (!!trackedMonsterId && !trackedFieldMonster);
  const battleCommand = (type: string, targetId?: string, selectedActionIdentifier?: string, requestedAutomaticState?: boolean, skillTargetPosition?: Position) =>
    !readBattleActionSettings().busy && command(GAME_API_PATH.battleCommands, buildBattleCommand(battle, {
      type, targetId, actionId: selectedActionIdentifier, enabled: requestedAutomaticState, position: skillTargetPosition ?? selected,
    }), () => {
      // 좁은 화면에서 확정 버튼까지 스크롤해도 다음 행동은 전장에서 볼 수 있게 한다.
      if (type === BATTLE_ACTION_TYPE.autoPlay ? requestedAutomaticState : battleFocusActions.has(type)) {
        container.current?.scrollIntoView({block:"nearest", inline:"nearest", behavior:"instant"});
      }
    });
  function openRecentBattleMaterials() {
    journalBagView.current = {search: '', page: 0, recentFirst: true};
    setSelectedBagEquipment(null);
    setDrawer(WORLD_DRAWER_ID.bag);
  }

  function previewFacilityEntrance(entrance: Position) {
    // 메뉴를 닫으며 선택한 입구에만 한 번 초점을 넘긴다. 이미 도착한 곳에는 이동 버튼이 없다.
    if (inWorld && state && !same(entrance, state.me.position)) pendingGuildFocus.current = entrance;
    setDrawer(null);
    if (!inWorld) {
      menuFacilityFocus.current = entrance;
      pendingFieldFocus.current = entrance;
      navigatePlayerPage(PLAYER_PAGE_HASH.world);
    }
    selectField(entrance);
  }

  // 출구 선택은 경로 미리보기까지만 진행한다. 이동은 비용 확인 후 직접 시작한다.
  function previewFieldExit(exit: State['map']['connections'][number]) {
    focusExitOnClose.current = inWorld;
    if (!inWorld) pendingFieldFocus.current = exit;
    if (!inWorld) navigatePlayerPage(PLAYER_PAGE_HASH.world);
    setDrawer(null);
    selectField(exit);
  }

  // 같은 세션의 일시적인 재연결은 작성 중인 메시지와 화면 선택을 유지한다.
  function openStoryRouteMap(mapId:string) {
    setFocusStoryExit(true);
    setSelectedWorldDestination(mapId);
    setJournalDestinationOpen(false);
    setDrawer(WORLD_DRAWER_ID.worldMap);
  }

  function clearPlayerInputs() {
    discardWalk();
    renderer.current?.scene.endWorldWalkDisplay();
    setStoryRouteIds([]);
    setRoutePreview({route:[], delivery:false});
    walkingTarget.current = null;
    interruptedTarget.current = null;
    setChat("");
    setNickname("");
    setPlayerPage(PLAYER_SELECTION_PAGE);
    setSelectedBagEquipment(null);
    setFocusStoryExit(false);
    setSelectedWorldDestination(undefined);
    setAcknowledgedDefeat(undefined);
    setPendingArrival(null);
    setStoryEntryGeneration(null);
    setVerifiedDeveloperSession(null);
    setDrawer(null);
    setJournalDestinationOpen(false);
    setSelected(null);
    clearFieldCandidates();
    pendingFieldFocus.current = null;
    pendingStoryReturn.current = null;
    sessionPlayback.current = undefined;
    sessionDialogue.current = null;
    storyReadingBookmark.current = null;
    traceReviewBookmarks.current.clear();
    setReviewReadingBookmarks(undefined);
    automaticPatternDraft.current = null;
    journalBagView.current = undefined;
    journalStoryRequest.current = undefined;
    escortStorage.current = undefined;
  }

  function clearSessionView() {
    clearPlayerInputs();
    setShowLoginHelp(false);
    setCommunityOpen(false);
    stateRef.current = null;
    recentHitNames.current = null;
    battleReportSceneSnapshot.current = null;
    setBattleReport(null);
    setBattleReportOpened(null);
    setSynchronizedOutcome(undefined);
    setWorldGeneration(null);
    setState(null);
    setConnected(false);
    setRequiresSessionLogin(false);
    setChatReadyKey(null);
    setChatMessages([]);
    setPreparationError(null);
    setNeedsDevelopmentPlayer(false);
  }

  async function finishPlayerLogout() {
    // 이전 세션의 로그아웃 응답은 새 플레이어의 화면을 닫지 않는다.
    setPlayerLogoutPending(true);
    try {
      if (!await client.logout()) return;
    } finally {
      setPlayerLogoutPending(false);
    }
    clearSessionView();
    if (!usesDevelopmentAccounts) finishCognitoLogout();
    navigatePlayerPage(PLAYER_PAGE_HASH.players);
    setStatus({key: "app.loggedOut"});
  }

  function startGame() {
    if (!signedInAtWelcome) {
      setShowLoginHelp(true);
      setStatus("");
      return;
    }
    void run(() => loginProgress.prepareGameStart(async () => {
      setStatus("");
      const result = await client.startAuthenticatedGame();
      if (result === LOGIN_REQUIRES_CREATION) setNeedsDevelopmentPlayer(true);
      else if (result) navigatePlayerPage(PLAYER_PAGE_HASH.players);
    }));
  }

  function openAccountPage(action: LoginAction) {
    void run(() => loginProgress.redirect(() => startCognitoLogin(action, locale)));
  }

  function recoverPlayerSession() {
    if (!requiresSessionLogin) {
      void run(() => client.connect());
      return;
    }
    client.disconnect();
    client.tokens = null;
    client.state = null;
    clearSessionView();
    setStatus({key: "app.sessionRelogin"});
    if (usesLocalCognito) openAccountPage(COGNITO_LOGIN_PROMPT);
  }

  const sessionRecoveryButton = <button class="subtle" disabled={busy} aria-busy={busy} onClick={recoverPlayerSession}>
    {busy ? t('app.processing') : t(requiresSessionLogin ? 'common.relogin' : 'app.reconnect')}
  </button>;
  if (loginProgress.pending) return (
    <main class="location-loading">
      <section class="loading-card login-progress" role="status" aria-live="polite">
        <h1>{t(loginProgress.redirecting ? 'auth.openingAccount' : signedInAtWelcome || state ? 'auth.preparingGame' : 'auth.signingIn')}</h1>
        <p>{t(loginProgress.redirecting && usesLocalCognito ? 'auth.checkingLocalLogin' : 'auth.busy')}</p>
        <progress aria-label={t('auth.busy')} />
      </section>
    </main>
  );
  if (requiresSessionLogin && state) return <div class="location-loading" role="alertdialog" aria-modal="true" aria-label={t('app.loginRequired')}>
        <section class="loading-card">
          <h2>{t('app.loginRequired')}</h2>
          <p>{t('app.sessionRelogin')}</p>
          {battle && <p>{t('app.sessionBattle')}</p>}
          {sessionRecoveryButton}
        </section>
      </div>;
  return (
    <div class={`app-shell ${!state ? "login-shell" : inWorld ? "world-shell" : ""}`}
      data-preserve-session={import.meta.env.DEV && (signedInAtWelcome || communityOpen || !!state) ? "" : undefined}>
      {communityOpen && (state || signedInAtWelcome) && !battle && !battleReport && !state?.me.battleId &&
        <CommunityWindow returnHash={communityHash} key={state?.generation} close={()=>setCommunityOpen(false)}
          requestToken={()=>client.requestCommunityAccessToken()}/>}
      {showLocationLoading && <div class="location-loading" role="dialog" aria-modal="true" aria-labelledby="location-loading-title">
        <section class="loading-card" aria-live="polite">
          <h2 id="location-loading-title">{renderFailed ? t('app.loadingFailed') : !connected ? t('common.connecting') : t('app.loading')}</h2>
          {(renderFailed || !connected) && <p class="loading-notice">{renderError || status}</p>}
          <FieldInterruptionNotice interruption={state?.me.lastFieldInterruption} battleId={battle?.id} />
          {preparationError && <p role="alert">{preparationError}</p>}
          {state && connected && <ChatGate key={chatKey} client={client}
            generation={state.generation} epoch={state.epoch} room={state.location.chatRoomId} approved={!chatPending}
            onReady={() => {
              const current = stateRef.current;
              if (current && chatSessionKey(current) === chatKey)
                setChatReadyKey(chatKey);
            }} onExit={() => void run(finishPlayerLogout)} />}
          <div class="loading-progress" role="status">
            <p>{t('app.loadingStepCount',{completed:currentCompletedSteps,total:currentLoadingSteps.length})}</p>
            <progress max={currentLoadingSteps.length} value={currentCompletedSteps} aria-label={t('app.loadingStepCount',{completed:currentCompletedSteps,total:currentLoadingSteps.length})}/>
            <ul>{currentLoadingSteps.map(({label, complete}) => (
              <li key={label} data-complete={complete}>
                <span>{t(label)}</span>
                <strong>{t(complete ? 'app.loadingStepDone' : 'app.loadingStepWaiting')}</strong>
              </li>
            ))}</ul>
            {state?.battle?.status===PREPARING_BATTLE_STATUS&&<p>{t('app.loadingParticipants',{ready:state.battle.ready?.length??0,total:state.battle.participants.length})}</p>}
          </div>
          {!connected && !requiresSessionLogin && !renderFailed && battle && <p>{t('network.battleRecovery')}</p>}
          {walking && !walking.stopping && !connected && !renderFailed && !requiresSessionLogin && <p>{t('field.resumeAfterConnection')}</p>}
          {walking && !renderFailed && !requiresSessionLogin && <button disabled={walking.stopping} onClick={cancelWalking}>
            {t(walking.stopping ? 'field.stopRequested' : 'field.stop')}</button>}
          {renderFailed ? <button onClick={() => location.reload()}>{t('app.reconnect')}</button>
            : !connected && sessionRecoveryButton}
        </section>
      </div>}
      {connected && state?.me.name && <ParcelArrivalNotice key={`${state.me.id}:${state.generation}`}
        currentGameClient={client} currentPlayerIdentifier={state.me.id} openAccountStorage={()=>openAccountStorageCategory('parcels')} />}
      <header>
        <LanguageSelect />
        {state?.me.name && <DirectMessages key={`direct:${state.me.id}:${state.generation}`} currentGameClient={client} currentGameState={state} />}
        <a class="brand" href="/">
          SLIME<span>{t('common.brand')}</span>
        </a>
        <div class="connection">
          {state && <i class={connected ? "online" : ""} aria-hidden="true" />}
          {state ? (connected ? t('common.connected') : t('common.connecting')) : t('common.start')}
        </div>
        {state && <MusicMuteButton compact controller={currentMusicController}/>}
        {state && !connected && !loading && sessionRecoveryButton}
        {(state || signedInAtWelcome) && (
          <button
            class="subtle"
            disabled={busy}
            onClick={() => void run(finishPlayerLogout)}
          >
            {t('common.logout')}</button>
        )}
      </header>
      {!loading && <FieldInterruptionNotice interruption={state?.me.lastFieldInterruption} battleId={battle?.id} />}
      {!state ? (
        <main class="welcome">
          <section class="intro" aria-labelledby="welcome-title">
            <img class="login-illustration" src={loginIllustration}
              alt={t('auth.illustration')} width="1536" height="1024" />
            <div class="intro-copy">
              <h1 id="welcome-title">{t('common.brand')}</h1>
              <p>{t('auth.intro')}</p>
              <small class="ai-creation-notice">{t('common.aiCreationNotice')}</small>
            </div>
          </section>
          <section class="card auth" aria-labelledby="login-title">
            <h2 id="login-title">{t(signedInAtWelcome ? "auth.signedIn" : "auth.welcome")}</h2>
            {signedInAtWelcome && !needsDevelopmentPlayer && <>
              <p class="welcome-subtitle">{t("auth.chooseActivity")}</p>
              <div class="welcome-actions">
                <button type="button" ref={startButton} disabled={busy} onClick={startGame}>
                  {t("auth.startGame")}
                </button>
              </div>
            </>}
            {!signedInAtWelcome && showLoginHelp &&
              <p class="welcome-guidance" role="status">{t("auth.loginFirst")}</p>}
            {(needsDevelopmentPlayer || (!signedInAtWelcome && usesDevelopmentAccounts)) ? (
              <form class="welcome-actions" aria-busy={busy} onSubmit={event => {
                event.preventDefault();
                if (busy) return;
                const fields = new FormData(event.currentTarget);
                event.currentTarget.reset();
                void run(() => loginProgress.prepareSession(async () => {
                  setStatus("");
                  if (!needsDevelopmentPlayer) {
                    await client.authenticateDevelopmentAccount(String(fields.get("username")).trim(), String(fields.get("password")));
                    return;
                  }
                  const created = await client.createDevelopmentPlayer(String(fields.get("nickname")).trim());
                  if (created && client.state) {
                    setNeedsDevelopmentPlayer(false);
                    openRestartedStory(client.state.generation);
                  }
                }));
              }}>
                {needsDevelopmentPlayer ? <>
                  <h3>{t("player.garamStory")}</h3>
                  <label>{t("auth.firstNickname")}<input name="nickname" autoComplete="nickname" required pattern={String.raw`.*\S.*`} maxLength={20} disabled={busy} /></label>
                  <button disabled={busy}>{t("app.playerCreate")}</button>
                  <button type="button" class="secondary" disabled={busy} onClick={() => setNeedsDevelopmentPlayer(false)}>
                    {t("auth.backToStart")}
                  </button>
                </> : <>
                  <p class="welcome-subtitle">{t("auth.localAccount")}</p>
                  <label>{t("auth.username")}<input name="username" autoComplete="username" required maxLength={80} disabled={busy} /></label>
                  <label>{t("auth.password")}<input name="password" type="password" autoComplete="current-password" required maxLength={256} disabled={busy} /></label>
                  <button disabled={busy}>{t("auth.login")}</button>
                </>}
              </form>
            ) : !signedInAtWelcome && (
              <div class="welcome-actions" aria-busy={busy}>
                {usesLocalCognito ? <>
                  <button disabled={busy} onClick={() => openAccountPage(COGNITO_LOGIN_PROMPT)}>{t("auth.login")}</button>
                  <button class="subtle" disabled={busy} onClick={() => openAccountPage(COGNITO_SIGNUP_PROMPT)}>{t("auth.register")}</button>
                </> : <>
                  <button disabled={busy} aria-expanded={showLoginHelp}
                    onClick={() => setShowLoginHelp(!showLoginHelp)}>{t("auth.login")}</button>
                  {showLoginHelp && <>
                    <p class="welcome-subtitle">{t("auth.externalHint")}</p>
                    {EXTERNAL_PROVIDERS.map(provider =>
                      <button key={provider} disabled={busy} onClick={() => openAccountPage(provider)}>{t(`auth.provider${provider}`)}</button>)}
                  </>}
                </>}
              </div>
            )}
            {!needsDevelopmentPlayer && (
              <div class="welcome-actions welcome-community">
                <button type="button" class="secondary" disabled={busy}
                  aria-haspopup={signedInAtWelcome ? "dialog" : undefined}
                  onClick={() => signedInAtWelcome ? setCommunityOpen(true) : location.assign(COMMUNITY_PATH)}>
                  {t("auth.community")}
                </button>
                {!signedInAtWelcome && <p class="welcome-subtitle">{t(returningToCommunity ? "auth.communityReturn" : "auth.communityHint")}</p>}
              </div>
            )}
            <p class="welcome-status" role="status" aria-live="polite">{busy ? t('auth.busy') : status}</p>
          </section>
        </main>
      ) : battleReportIsReady ? (
        <main aria-label={t('app.reportRegion')} />
      ) : state.me.mode === PLAYER_GAME_MODE.away ? (
        <AchievementsPage key={`${client.tokens?.user_id}:${state.me.id}:${state.generation}:${state.epoch}`} client={client} disabled={busy || !connected} onReturn={() => command(GAME_API_PATH.resume)} />
      ) : menuPage ? (
        <main class="lobby field-menu-page">
          <section class="card">
            <div class="field-card-heading"><h1>{t('app.menu')}</h1><button class="secondary" onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.world)}>{t('app.backToMap')}</button></div>
            {state.me.lastPartyDisband?.reason === PARTY_LEADER_OFFLINE && <p role="status">{t("terms.partyDisbandNotice")}</p>}
            {achievementsBlockedByRest && <p role="status">{t('achievements.stopRestToOpen')}</p>}
            <nav class="field-menu-actions" aria-label={t('app.gameMenu')}>
              <button class="secondary" aria-haspopup="dialog" onClick={()=>setCommunityOpen(true)}>{t("auth.community")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.player)}>{t("player.identity")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => {journalBagView.current = undefined;setSelectedBagEquipment(null);setDrawer(WORLD_DRAWER_ID.bag);}}>{t("app.bag")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => openAccountStorageCategory()}>{t("rewards.title")}</button>
              <button class="secondary" onClick={()=>navigatePlayerPage(PLAYER_PAGE_HASH.automaticPattern)}>{t('battle.patternTitle')}</button>
              {costumesAvailable && <button class="secondary" onClick={()=>navigatePlayerPage(PLAYER_PAGE_HASH.costumes)}>{t('wardrobe.title')}</button>}
              <button class="secondary" disabled={disabled || state.me.mode !== FIELD_MODE || achievementsBlockedByRest} onClick={() => command(GAME_API_PATH.away)}>{t('common.achievements')}</button>
            </nav>
          </section>
          <section class="card">
            <h2>{t('app.adventureMenu')}</h2>
            <nav class="field-menu-actions" aria-label={t('app.adventureMenu')}>
              <button class="secondary" aria-haspopup="dialog" onClick={() => {
                journalBagView.current = undefined;
                journalStoryRequest.current = undefined;
                setDrawer(WORLD_DRAWER_ID.journal);
              }}>{t("journal.title")}</button>
              {canOpenCharacterStory(state.me) && <button class="secondary" aria-haspopup="dialog" onClick={() => {
                // 대사를 넘기기 전에 필드 렌더러가 이전 장면을 관찰할 수 있어야 한다.
                if(state.me.mode===FIELD_MODE && !state.battle){
                  setRenderedLocation("");
                  navigatePlayerPage(PLAYER_PAGE_HASH.world);
                }
                setDrawer(WORLD_DRAWER_ID.story);
              }}>{t("journal.storyTitle")}</button>}
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.party)}>{t("app.partyHeading")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.loans)}>{t("loans.title")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.facilities)}>{t("city.guideTitle")}</button>
            </nav>
          </section>
          <section class="card">
            <h2>{t('app.preferencesHeading')}</h2>
            <nav class="field-menu-actions" aria-label={t('app.preferencesHeading')}>
              <button class="secondary" onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.gameSettings)}>{t("app.gameSettings")}</button>
              {!state.me.openWorldOnly && <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.snapshots)}>{t("app.snapshotTitle")}</button>}
              <button class="secondary" onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.terms)}>{t("terms.title")}</button>
            </nav>
          </section>
          <DeveloperToolsPanel onFieldPointsFilled={clearRecoveredStepNotice} key={`developer:${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client} onStoryReviewChanged={changeStoryReviewBookmarks} onStoryRestarted={openRestartedStory} onAccessVerified={() => setVerifiedDeveloperSession(currentDeveloperSession)} actionsAreDisabled={disabled}><RenderPerformanceSettings {...currentPerformanceSettings}/></DeveloperToolsPanel>
        </main>
      ) : automaticPatternPage ? (
        <main class="lobby field-menu-page">
          <div class="field-card-heading"><h1>{t('battle.patternTitle')}</h1><button class="secondary" onClick={()=>navigatePlayerPage(PLAYER_PAGE_HASH.menu)}>{t('app.menu')}</button></div>
          <p>{t('app.patternDraftHelp')}</p>
          <AutomaticBattlePatternPanel showPanelHeading={false} key={`pattern:${currentDraftIdentity}`} currentPlayerState={state.me} currentActionsDisabled={disabled} submitPatternCommand={command}
            initialDraftRules={automaticPatternDraft.current?.rules} onDraftRulesChange={currentDraftRules=>{automaticPatternDraft.current=currentDraftRules?{identity:currentDraftIdentity,rules:structuredClone(currentDraftRules)}:null;}}/>
        </main>
      ) : costumeInventoryPage ? (
        <main class="lobby field-menu-page">
          <div class="field-card-heading"><h1>{t('wardrobe.title')}</h1><button class="secondary" onClick={()=>navigatePlayerPage(PLAYER_PAGE_HASH.menu)}>{t('app.menu')}</button></div>
          <CostumeInventoryPanel showPanelHeading={false} key={`wardrobe:${state.generation}:${state.epoch}:${state.me.id}:${state.me.mode}`} gameSessionClient={client} actionsAreDisabled={disabled}/>
        </main>
      ) : userTermsPage ? (
        <main class="lobby field-menu-page"><article class="card" aria-labelledby="user-terms-title">
          <div class="field-card-heading"><h1 id="user-terms-title">{t('terms.title')}</h1>
            <button class="secondary" onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.menu)}>{t('terms.backToMenu')}</button></div>
          <h2>{t('terms.operationHeading')}</h2>
          <p>{t('terms.operationPolicy')}</p>
          <h2>{t('terms.connectionLimitHeading')}</h2>
          <p>{t('terms.connectionLimitPolicy')}</p>
          <h2>{t('terms.seasonLoginHeading')}</h2>
          <p>{t('terms.seasonLoginPolicy')}</p>
          <p>{t('terms.currentSeason')}</p>
          <h2>{t('terms.partyInactivityHeading')}</h2>
          <p>{t('terms.partyInactivityPolicy')}</p>
          <p>{t('terms.pendingNotice')}</p>
          <h2>{t('terms.reportHeading')}</h2>
          <p>{t('terms.reportPolicy')}</p>
          <p>{t('terms.reportDetails')}</p>
          <h2>{t('terms.retentionHeading')}</h2>
          <p>{t('terms.retentionPolicy')}</p>
          <p>{t('terms.supportLimits')}</p>
          <h2>{t('terms.dataLossHeading')}</h2>
          <p>{t('terms.dataLossPolicy')}</p>
          <p>{t('app.snapshotReviewPolicy')}</p>
        </article></main>
      ) : gameSettingsPage ? (
        <main class="lobby field-menu-page"><section class="card">
          <div class="field-card-heading"><h1>{t('app.gameSettings')}</h1>
            <button class="secondary" onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.menu)}>{t('app.menu')}</button></div>
          <MapMusicSettingsControl currentMusicController={currentMusicController}/>
          <BattleActionSettings/>
        </section></main>
      ) : settingsPage ? (
        <main class="lobby player-lobby">
          <section class="card">
            <h1>{t('common.settings')}</h1>
            <nav class="player-settings-navigation" aria-label={t('app.playerNavigation')}>
            <button class="secondary" aria-haspopup="dialog" onClick={() => openAccountStorageCategory()}>{t("rewards.title")}</button>
            <button class="secondary" disabled={busy} onClick={() => {
              setPlayerPage(PLAYER_SELECTION_PAGE);
              returningPlayerGeneration.current = state.generation;
              navigatePlayerPage(worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby ? PLAYER_PAGE_HASH.menu : PLAYER_PAGE_HASH.players);
            }}>{worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby ? t('app.back') : t('app.playerSelectLink')}</button>
            </nav>
            <PlayerSettings me={state.me} disabled={disabled} command={command} gameSessionClient={client} expanded />
          </section>
        </main>
      ) : townRecoveryRequired ? (
        <main class="lobby"><section class="card">
          <h1>{t('field.townRecoveryTitle')}</h1>
          <p>{t('field.townRecoveryHelp')}</p>
          <button disabled={busy || !connected || loading} onClick={async () => {
            if (recoveringTown.current || client.state !== state || !connected || busy) return;
            recoveringTown.current = true;
            try { await command(ENTER_WORLD_PATH); }
            finally { recoveringTown.current = false; }
          }}>{t('field.townRecoveryEnter')}</button>
          <p role="status">{busy ? t('auth.busy') : status}</p>
          <button class="secondary" disabled={busy} onClick={() => void run(finishPlayerLogout)}>{t('common.logout')}</button>
        </section></main>
      ) : !inWorld ? (
        <StartMenu serverNow={(clock + serverOffset.current) / 1000} openCommunity={()=>setCommunityOpen(true)} resumePlayerSelection={returningPlayerGeneration.current === state.generation} client={client} me={state.me} disabled={disabled} settings={<>
          <MapMusicSettingsControl currentMusicController={currentMusicController}/>
          <BattleActionSettings/>
        </>}>
        <main class={`lobby ${state.me.name ? "player-lobby" : ""}`}>
          <section class="card">
            <h1>{playerPage === PLAYER_SELECTION_PAGE ? t('app.playerSelect') : playerPage === PLAYER_CREATION_PAGE ? t('app.playerCreate') : t('common.settings')}</h1>
            {playerPage === PLAYER_SELECTION_PAGE ? (
              state.me.name ? <>
                <PlayerSelectionCard currentPlayerState={state.me} actionsAreDisabled={disabled}
                  openPlayerSettings={() => navigatePlayerPage(PLAYER_PAGE_HASH.settings)}
                  openAccountRewards={() => openAccountStorageCategory()}
                  enterCurrentWorld={() => command(ENTER_WORLD_PATH)} />
                {canOpenCharacterStory(state.me) && <p class="growth-help">{t('app.playerLimit')}</p>}
              </> : <div class="player-select-empty">
                <p>{t('app.noPlayer')}</p>
                <button disabled={disabled} onClick={() => { setNickname(state.me.nickname ?? ""); setPlayerPage(PLAYER_CREATION_PAGE); }}>{t('app.playerCreate')}</button>
                <p class="growth-help">{t('app.createLimit')}</p>
              </div>
            ) : playerPage === PLAYER_CREATION_PAGE && !state.me.name ? (
              <form onSubmit={event => { event.preventDefault(); if (!disabled && nickname.trim()) void command(GAME_API_PATH.createPlayer, { nickname: nickname.trim() }); }}>
                <h2>{protagonistName(state.me, locale, t('common.heroName'))}</h2>
                <label>{t('common.accountNickname')}<input aria-label={t('common.accountNickname')} maxLength={20} value={nickname}
                  disabled={busy} onInput={event => setNickname(event.currentTarget.value)} autoFocus /></label>
                <button type="submit" disabled={disabled || !nickname.trim()}>{busy ? t('app.creating') : t('app.playerCreate')}</button>
                <button type="button" class="secondary" disabled={busy} onClick={() => setPlayerPage(PLAYER_SELECTION_PAGE)}>{t('app.playerSelectLink')}</button>
              </form>
            ) : <>
              <button class="secondary" disabled={busy} onClick={() => setPlayerPage(PLAYER_SELECTION_PAGE)}>{t('app.playerSelectLink')}</button>
              <PlayerSettings me={state.me} disabled={disabled} command={command} gameSessionClient={client} expanded />
            </>}
            {state.me.lastResult && (
              <RecentBattleResult names={recentHitNames.current} player={state.me} definitions={state.me.skillDefinitions} key={state.me.lastResult.battleId} result={state.me.lastResult}/>
            )}
          </section>
        <DeveloperToolsPanel onFieldPointsFilled={clearRecoveredStepNotice} key={`developer-selection:${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client} onStoryReviewChanged={changeStoryReviewBookmarks} onStoryRestarted={openRestartedStory} onAccessVerified={() => setVerifiedDeveloperSession(currentDeveloperSession)} actionsAreDisabled={disabled}><RenderPerformanceSettings {...currentPerformanceSettings}/></DeveloperToolsPanel>
        </main>
        </StartMenu>
      ) : (
        <main class="world-layout world-layout--immersive">
          <section ref={worldScrollPanel} class={`world ${battle ? "is-battle" : "is-field"}`}>
            <div class="world-title">
              <div>
                <div class="eyebrow">
                  {battle ? "ENCOUNTER / BATTLE" : "EXPLORE / CHANNEL"}
                </div>
                <h2>
                  {battle
                    ? t('app.battleHeading',{name:indoorBattleName ? t(indoorBattleName) : battle.field.name || t('app.battlefield'),round:battle.round})
                    : localizedMapName(state.map.name, state.map.nameTranslations, locale)}
                </h2>
                {state.me.openWorldOnly && <WorldSeasonNotice season={state.me.worldSeason}
                  now={(clock + serverOffset.current) / 1000} locale={locale} t={t}/>}
                {!battle && state.channel && <small class="current-channel-address">{t('channels.current',{address:state.channel.address})}</small>}
              </div>
            {!battle && fieldPlayback ? <nav class="story-playback-controls" aria-label={t('journal.fieldDirection')}>
              <button class="secondary compact" onClick={()=>renderer.current?.scene.controlFieldPlayback(fieldPlayback===FIELD_PLAYBACK_PAUSED ? FIELD_PLAYBACK_COMMAND.resume : FIELD_PLAYBACK_COMMAND.pause)}>
                {t(fieldPlayback===FIELD_PLAYBACK_PAUSED?"journal.resumeDirection":"journal.pauseDirection")}
              </button>
              <button class="secondary compact" disabled={renderer.current?.scene.canSkipFieldDirection===false} onClick={()=>renderer.current?.scene.controlFieldPlayback("skip")}>{t('journal.skipDirection')}</button>
            </nav> :
              <nav class="map-menu" aria-label={t('app.mapMenu')}>
                {battle && <BattleActionSettings compact battleId={battle.id}/>}
                {!battle && <button class="secondary compact" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.player)}>{state.me.name} · {t("player.identity")}</button>}
                <span class="world-resources">{battle && `${state.me.name} · `}CP {state.me.cp} · ◈ {state.me.coins}P</span>
              </nav>}
              {!battle && <FieldPoints connected={connected} fieldRest={state.me.fieldRest} fp={state.me.fp} max={state.me.fpMax} hp={state.me.hp} maxHp={state.me.maxHp} healthRecoveryPending={!showDefeatGuide && state.me.healthRecoveryPending} nextChargeAt={state.me.fpNextChargeAt} now={(clock + serverOffset.current) / 1000} />}
            </div>
            <div class={`map-stage card ${battle ? "battle-map-card" : "field-map-card"}`} role="region" aria-label={battle ? t('app.battleMap') : state.map.safeTown ? t('app.townMap') : t('app.fieldMap')}>
              {!battle && fieldPlayback && (storyCaption||storyPictures.length>0)&&<div role="status" class="story-field-caption">
                {storyPictures.map(picture=><img key={JSON.stringify([picture.actor, picture.asset])} alt={picture.alt}
                  class={picture.actor?"story-portrait":"story-illustration"}
                  src={(import.meta.env.VITE_API_BASE_URL||"")+GAME_API_PATH.storyIllustrations+encodeURIComponent(picture.asset)}/>)}
                {storyCaption}
              </div>}
              {(battle || !fieldPlayback) && !currentBattleActionSettings.busy && <nav class="map-camera-controls" aria-label={t('app.cameraControls')}>
                <button class="secondary compact" aria-label={t('app.zoomOut')} onClick={() => renderer.current?.scene.adjustZoom(-MAP_ZOOM_STEP)}>−</button>
                <button class="secondary compact" aria-label={t('app.zoomIn')} onClick={() => renderer.current?.scene.adjustZoom(MAP_ZOOM_STEP)}>＋</button>
                <button class="secondary compact camera-focus-player" onClick={() => renderer.current?.scene.focusPlayer()}>
                  {t('app.focusPlayer')}
                </button>
                <button
                  class="secondary compact"
                  aria-label={t('app.resetView')} title={t('app.resetView')}
                  onClick={() => renderer.current?.scene.resetCameraView()}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="1" /></svg>
                </button>
              </nav>}
              {battle && currentBattleActionSettings.busy && <div class="map-camera-controls">
                <button class="secondary compact battle-skip-action" onClick={()=>skipPendingBattleActions(battle.id)}>{t('app.battleActionSkip')}</button>
              </div>}
              <div class="canvas-wrap" ref={container} tabIndex={0} role="region" aria-label={t('app.mapExplore')} />
</div>
            {battle?.status === ACTIVE_BATTLE_STATUS && !battleReport && <BattleTurnOrder battle={panelBattle ?? battle} selected={selected}
              disabled={disabled || currentBattleActionSettings.busy}
              select={position => { renderer.current?.scene.selectCell(position, true); setSelected(position); }} />}
            {(battle || !compactWorldLayout) && <MapViewportReturn currentMapReference={container}/>}
      {inWorld&&currentPerformanceSettings.currentDisplayEnabled&&<RenderPerformanceOverlay currentLoadingActive={loading} currentMovementRequested={!!walking}/>}

            {!battle && <section class="card field-command-dock field-control-card" aria-label={t(state.map.safeTown ? 'app.townControls' : 'app.fieldControls')}>
              {showDefeatGuide && retryGuide && <div class="story-defeat-guide">
                <div role="status">
                  <strong>{t('journal.storyDefeat')}</strong>
                  {brokenLongsword && (!saenyeokPreparation || drawer !== WORLD_DRAWER_ID.story) && <p class="story-weapon-warning">
                    {saenyeokPreparation ? t('journal.saenyeokBrokenSword') : t('journal.storyBrokenLongsword')}
                  </p>}
                  {(isHealthDepleted(state.me) || state.me.healthRecoveryPending) && <p>{recoveryGuide(state.me,t)}</p>}
                  <p>{t(storyRetryAdvice(state.me))}</p>
                  {retryGuide.warnFp && <p>{t('journal.storyRetryFp')}</p>}
                </div>
                <FieldRestControls currentPlayerState={state.me}
                  actionsAreDisabled={disabled || !!walking} submitRestCommand={commandPathValue => command(commandPathValue)} />
                <button class="secondary" onClick={()=>setDrawer(WORLD_DRAWER_ID.player)}>{t('journal.storyGrow')}</button>
                <button disabled={disabled || !!walking || isHealthDepleted(state.me) || state.me.healthRecoveryPending}
                  onClick={()=>void run(async()=>{
                    if (!defeatId || !await prepareStoryRetry(client,defeatId)) return;
                    setAcknowledgedDefeat(defeatId);
                    setDrawer(WORLD_DRAWER_ID.story);
                  })}>{t(battleRetryHereLabel(state.me, state.map.id) ?? retryGuide.label)}</button>
                <button class="secondary" onClick={()=>setAcknowledgedDefeat(defeatId)}>{t('journal.storyLater')}</button>
              </div>}
              {recoveredEntry && recoveredEntry === worldRecoveryKey(state) && <div role="status">
                <p>{t('field.worldPositionRecovered')}</p>
                <button class="secondary compact" onClick={() => setRecoveredEntry(null)}>{t('common.close')}</button>
              </div>}
              <FieldEventShortcuts state={state} selectedMonsterId={trackedMonsterId} selected={activeFieldPosition} select={selectField} disabled={loading || !!walking} />
              {activeGaramStep?.firstEscort && !activeStoryDestination && <div class="story-arrival-objective">
                <strong>{storyTravelLabel}</strong>
                <button class="secondary compact" disabled={disabled || !!walking}
                  onClick={() => setDrawer(WORLD_DRAWER_ID.story)}>{t('journal.garamResumeHere')}</button>
              </div>}
              {!storyTravelDestination && state.me.storyPrologue?.markerRegion?.trigger===STORY_REGION_TRIGGER.exit &&
                <strong role="status">{state.me.storyPrologue.currentRequirement?.label}</strong>}
              {activeStoryDestination && state.me.storyPrologue && <div class="story-arrival-objective">
                <strong>{usingRegionLabel ? storyTravelLabel : t('journal.storyArrivalObjective', {objective:arrivalLines.objective ?? storyTravelLabel})}
                  {arrivalLines.objective !== storyTravelLabel && <small style={{display:'block'}}>{arrivalLines.detail}</small>}
                </strong>
                {state.me.storyPrologue.arrivalReward && <p>{state.me.storyPrologue.arrivalReward.alreadyClaimed
                  ? t('journal.storyArrivalRewardClaimed') : t(state.me.storyPrologue.arrivalReward.status === PENDING_ARRIVAL_REWARD ? 'journal.storyArrivalRewardAlreadyPending' : 'journal.storyArrivalReward', {amount:state.me.storyPrologue.arrivalReward.moneyP})}</p>}
                {!(selectedStoryDestination && storyTravelRoute && !walking) && (!selectedDirectExit || resumeStoryHere) && <button class="secondary compact" disabled={disabled || !!walking} onClick={() => {
                  if (resumeStoryHere) {
                    selectField(null);
                    setStoryEntryGeneration(state.generation);
                  } else if (state.map.id === activeStoryDestination.mapId) selectField(activeStoryDestination);
                  else if (directExit) previewFieldExit(directExit);
                  else openStoryRouteMap(activeStoryDestination.mapId);
                }}>{resumeStoryHere ? t('journal.garamResumeHere') : directExit
                  ? t('app.worldMapSelectExit', {place:localizedMapName(directExit.targetName ?? directExit.target, directExit.targetNameTranslations, locale)})
                  : t('journal.storyShowArrival')}</button>}
              </div>}
              {state.me.openWorldOnly && state.me.worldDestination?.mapId && !selected && !walking &&
                !state.reservation && !showDefeatGuide && !state.me.battleId &&
                <button class="secondary compact" disabled={disabled} onClick={()=>{
                  setFocusStoryExit(false);
                  setSelectedWorldDestination(state.me.worldDestination?.mapId ?? undefined);
                  setJournalDestinationOpen(false);
                  setDrawer(WORLD_DRAWER_ID.worldMap);
                }}>{t('app.compareNextLeg')}</button>}
              {nextPreviewExit && deliveryRoute.length > 2 && destinationNames && !state.reservation && !showDefeatGuide &&
                !hasMonsterSelection(trackedMonsterId, chosenFieldTarget) && (!selected || same(nextPreviewExit,selected)) &&
                (!walking || same(nextPreviewExit,walking.route?.at(-1) ?? state.me.position)) &&
                <small>{t('app.routeDestinationProgress',{place:destinationNames[locale],count:deliveryRoute.length-1})}</small>}
              {nextPreviewExit && !selected && !walking && !state.reservation && !showDefeatGuide &&
                <button class="secondary compact" disabled={disabled} onClick={() => previewFieldExit(nextPreviewExit)}>
                  {t('app.worldMapSelectExit', {place:localizedMapName(nextPreviewExit.targetName ?? nextPreviewExit.target, nextPreviewExit.targetNameTranslations, locale)})}
                </button>}
              <div ref={selectedFieldCommands} class="field-selected-commands">
              {selectedStoryDestination && storyTravelRoute && !walking && <div class="story-route-summary">
                <div id="story-route-details" ref={storyRouteDetails} tabIndex={-1}>
                {!activeStoryDestination && !isStoryReturnAction(state.me.storyPrologue?.objectiveAction ?? '') &&
                  <strong>{storyTravelLabel}</strong>}
                {state.me.storyPrologue?.observations?.map(finding => <p key={finding}>{finding}</p>)}
                {routeCost && <div class="field-route-facts">
                  <strong>{t('field.routeDestination', storyTravelRoute.at(-1) ?? state.me.position)}</strong>
                  <span>{storyRouteLengthLabel(storyTravelRoute.length, detourDistance)}</span>
                  <small>{formatFieldRouteCost(routeCost)}</small>
                </div>}
                {state.me.fieldRest?.active && storyTravelRoute.length > 0 && <p role="status">{t('field.stopRestToMove')}</p>}
                {storyMoveFailure && !storyNeedsFp && !state.me.fieldRest?.active && <p role="alert">
                  {t('field.storyMoveStopped')} {noticeText(storyMoveFailure,locale,t)}
                </p>}
                {storyFpWarning && <p class="field-unavailable" role="status">{storyFpWarning}</p>}
                {storyWait && <small>{storyWait}</small>}
                {storyNeedsFp && <p role="status">{t('field.insufficientFp')}</p>}
                </div>
                <button ref={storyMoveButton} aria-describedby="story-route-details" disabled={disabled || storyNeedsFp || storyMovementLocked(state.me, storyTravelRoute.length)} onClick={() => void run(async () => {
                  const currentRouteDestination = storyTravelRoute.at(-1) ?? state.me.position;
                  const reached = await walk(currentRouteDestination, storyTravelRoute);
                  if (reached && client.state?.me.mode === FIELD_MODE && same(client.state.me.position, currentRouteDestination)) {
                    if (shouldConfirmStoryArrival(client.state.me.storyPrologue, client.state.map.id,
                        client.state.me.position, storyTravelRoute.length)) {
                      await client.command(STORY_COMMAND_PATH, {action:STORY_TRAVEL_ACTION.arrive});
                    }
                    setSelected(null);
                    if (defeatId) setAcknowledgedDefeat(defeatId);
                    setStoryEntryGeneration(client.state.generation);
                  }
                })}>{activeGaramStep && !storyTravelRoute.length ? t('journal.garamResumeHere') : t('journal.confirmRoute')}</button>
                {activeGaramStep && <button class="secondary compact" aria-label={t('field.clearSelection')} onClick={() => selectField(null)}>{t('field.clear')}</button>}
              </div>}
              {selectedStoryDestination && !storyTravelRoute && !walking && <div role="status">
                {!activeStoryDestination && <strong>{storyTravelLabel}</strong>}
                <p>{t('field.noApproach')}</p>
                <button class="secondary compact" aria-label={t('field.clearSelection')} onClick={() => selectField(null)}>{t('field.clear')}</button>
              </div>}
              {!walking && currentFieldCandidates.length > 0 && <nav class="field-control-actions" aria-label={t('field.pickTarget')}>
                {currentFieldCandidates.map(target => <button key={target.id} class="secondary compact" aria-pressed={chosenFieldTarget === target.id}
                  onClick={() => {invalidateEncounterSelection();setChosenFieldTarget(target.id);setSelected(target.position);renderer.current?.scene.selectCell(target.position);}}>{fieldPickButtonLabel(target, currentFieldCandidates)}</button>)}
              </nav>}
              {currentEncounterNotice?.remainsVisible(state)
                ? <p role="status">{t(currentEncounterNotice.key)}</p>
                : fieldSelectionExpired && <p role="status">{t('field.targetChanged')}</p>}
              {(!selectedStoryDestination || walking) && <>
              {(!resumeStoryHere || !activeStoryDestination || (activeFieldPosition && !fieldSelectionExpired)) && (
                <FieldSelectionHelp onOpenEntrance={!disabled && !fieldSelectionExpired ? selectField : undefined} walking={walking} guidedRoute={guidedRoute} currentFieldState={state} selectedFieldPosition={fieldSelectionExpired ? null : activeFieldPosition} />
              )}
              <FieldSelection exitFailure={exitFailure && {connectionId:exitFailure.connectionId, message:noticeText(exitFailure.error,locale,t)}} nearbyMonsterSummary={nearbyMonsterSummary} facilityArrival={facilityArrival} nearbyButton={nearbyButton} onOpenCardStorage={() => openAccountStorageCategory()} guidedRoute={guidedRoute} stopButton={stopButton} encounterButton={encounterButton} exitButton={exitButton} pendingGuildFocus={loading || loadingRequested ? undefined : pendingGuildFocus} exitDetails={exitDetails} chosenFieldTarget={trackedMonsterId ? FIELD_TARGET_PREFIX.monster + trackedMonsterId : selectedPickCandidate?.id} chosenTargetName={selectedPickCandidate?.name} state={state} selected={fieldSelectionExpired ? null : activeFieldPosition} disabled={disabled} gameSessionClient={client} now={(clock + serverOffset.current) / 1000}
                disabledReason={renderFailed ? t('app.reconnectHelp') : !connected ? t('app.connectingHelp') : loading ? t('app.preparingMap') : t('app.processing')}
                select={selectField} command={command} walking={walking} walk={requestedWalkingDestination => {if (guided===guidedWalk.current) void run(()=>walk(requestedWalkingDestination));}} encounter={id => void run(() => approachEncounter(id))}
                stop={showLocationLoading ? undefined : cancelWalking} />
              </>}
              </div>
              <div class="field-travel-actions">
                <button ref={nearbyButton} class="secondary" aria-haspopup="dialog" disabled={loading} onClick={() => setDrawer(WORLD_DRAWER_ID.nearby)}><FieldDockIcon name="nearby"/>{state.reservation ? t('common.encounter') : t('common.nearby')}</button>
                <button class="secondary" aria-haspopup="dialog" disabled={loading} onClick={() => {setFocusStoryExit(false); setSelectedWorldDestination(state.me.worldDestination?.mapId ?? activeStoryDestination?.mapId ?? previewDestination);setJournalDestinationOpen(false);setDrawer(WORLD_DRAWER_ID.worldMap);}}><FieldDockIcon name="map"/>{t('app.worldMap')}</button>
                {!showDefeatGuide && <FieldRestControls currentPlayerState={state.me}
                  actionsAreDisabled={disabled || !!walking} submitRestCommand={commandPathValue => command(commandPathValue)} />}
                {!showDefeatGuide && !disabled && !walking && !activeFieldPosition && !state.map.safeTown &&
                  <FieldRestHint player={state.me} />}
              </div>
              <nav class="field-player-actions" aria-label={t('app.gameMenu')}>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.player)}><FieldDockIcon name="player"/>{t("player.identity")}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => {journalBagView.current = undefined;setSelectedBagEquipment(null);setDrawer(WORLD_DRAWER_ID.bag);}}><FieldDockIcon name="bag"/>{t("app.bag")}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.chat)}><FieldDockIcon name="chat"/>{t('common.channelChat')}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer(WORLD_DRAWER_ID.channels)}><FieldDockIcon name="channel"/>{t('channels.open')}</button>
                <button class="secondary" disabled={loading} onClick={() => navigatePlayerPage(PLAYER_PAGE_HASH.menu)}><FieldDockIcon name="menu"/>{t('app.menu')}</button>
              </nav>
              <div class="field-support-actions"><FieldFirstAid currentGameState={state} actionsAreDisabled={disabled || !!walking}
                submitFirstAidCommand={(currentBatchIdentifier) => command(GAME_API_PATH.firstAid,currentBatchIdentifier?{batchId:currentBatchIdentifier}:{})} /></div>

</section>}
            {!battle && <SpectatorBattleView currentGameState={state} gameSessionClient={client}
              leaveSpectatorBattle={battleId => command(GAME_API_PATH.leaveSpectator, {battleId})}/>}
            {battle && battleReport && revealOutcome && <section class="card battle-outcome" data-outcome={battleReport.result} aria-label={t('app.reportRegion')}>
              <strong role="status">{t(RESULT_NAMES[battleReport.result] ?? battleReport.result)}</strong>
              <FinalHitSummary showFinalHitLabel={!battleReportIsReady && battleReport.battleId === battle.id &&
                state.me.achievementSeasonId === SAENYEOK_SEASON &&
                battleReport.result === BATTLE_WIN && !!battleReport.storySceneId && battleReport.storySceneId === battle.storySceneId}
                hit={battleReport.finalAction} definitions={state.me.skillDefinitions} units={finalHitUnits(battle, battleReport, state.me.achievementSeasonId)}/>
              <button onClick={() => { if (!readBattleActionSettings().busy) setBattleReportOpened({pauseReturn: true}); }}>{t('battle.openBattleReport')}</button>
            </section>}
            {battle && !battleReport && <BattlePanel movingRows={movingLog?.battleId === battle.id ? movingLog?.rows : undefined} brokenLongsword={brokenLongsword} me={state.me} battle={panelBattle ?? battle} actor={state.me.id} monsterLoreLevel={state.me.skills.monster_lore ?? 0} selected={selected}
              disabled={disabled || currentBattleActionSettings.busy || state.me.requiresStartSpawn} onMode={(mode, selectedAttackId) => {
                currentBattleOverlayMode.current=mode;
                currentBattleAttackId.current=selectedAttackId;
                renderer.current?.scene.setBattleMode(mode,selectedAttackId);
              }}
              select={p => { renderer.current?.scene.selectCell(p); setSelected(p); }} execute={battleCommand} />}
            {!battleReport && battle?.status === ACTIVE_BATTLE_STATUS && <SpectatorBattleChat heroName={protagonistName(state.me, locale, t('common.heroName'))} key={battle.id} gameSessionClient={client}
              currentBattleIdentifier={battle.id} latestMessageIdentifier={state.spectatorChatRevision}/>}
            {!battle && <>
            <FieldMapHelp currentFieldState={state} walking={walking} />
            </>}
            {state.me.requiresStartSpawn && <p class="result">{t('app.settlementHelp')}</p>}
          </section>
          {!battle && compactWorldLayout && <MapViewportReturn currentMapReference={container}/>}
        </main>
      )}
          {state && drawer
            && !(drawer === WORLD_DRAWER_ID.nearby && (state.spectating || state.me.spectatorResult))
            && !(drawer === WORLD_DRAWER_ID.story && (!canOpenCharacterStory(state.me) || fieldPlayback || loading))
            && (inWorld || menuPage || drawer === WORLD_DRAWER_ID.rewards) && <WorldDrawer
            key={drawer === WORLD_DRAWER_ID.storageSkills || drawer === WORLD_DRAWER_ID.storyGrowth || drawer === WORLD_DRAWER_ID.story ? drawer : undefined}
            suspended={drawer === WORLD_DRAWER_ID.nearby && loading && !battleReport}
            preventDismissal={drawer === WORLD_DRAWER_ID.story && !defeatId && lockStoryDrawer(state.me)}
            title={t(worldDrawerTitleKey(drawer,
              activeGaramStep?.sceneId === OPENING_SCENE_ID ||
              (!state.me.storyPrologue && !!state.me.storyProloguePending)
            ))}
            onClose={() => {
              if (drawer === WORLD_DRAWER_ID.storageSkills) {
                openAccountStorageCategory(undefined, pendingSkillReturn.current);
                return;
              }
              const returnFromGrowth = drawer === WORLD_DRAWER_ID.storyGrowth && (isStoryBattlePreparation(state.me) || activeGaramStep?.fieldPractice);
              const returnFromCards = drawer === WORLD_DRAWER_ID.rewards && escortStorage.current && escortStorage.current === activeGaramStep?.requestId;
              const returnFromJournal = drawer === WORLD_DRAWER_ID.journal && journalStoryRequest.current !== undefined
                && journalStoryRequest.current === activeGaramStep?.requestId;
              journalBagView.current = undefined;
              journalStoryRequest.current = undefined;
              escortStorage.current = undefined;
              setDrawer(returnFromGrowth || returnFromCards || returnFromJournal ? WORLD_DRAWER_ID.story : null);
              setJournalDestinationOpen(false);
            }}>
            {!state.me.openWorldOnly && drawer === WORLD_DRAWER_ID.snapshots && <PlayerSaveSlots key={JSON.stringify([state.me.id,state.generation,state.me.achievementSeasonId,state.me.worldSeason?.startsAt,state.me.worldSeason?.policyVersion])} client={client} seasonId={state.me.achievementSeasonId}/>}
            {drawer === WORLD_DRAWER_ID.facilities && <CityFacilityGuide currentGameState={state}
              onSelectFacilityEntrance={state.me.mode === FIELD_MODE && !battle ? previewFacilityEntrance : undefined}/>}
            {drawer === WORLD_DRAWER_ID.story && state.me.regionReviewActive &&
              <p role="status">{t('journal.regionReviewPaused')}</p>}
            {drawer === WORLD_DRAWER_ID.story && !state.me.regionReviewActive && <section class="story-reader">{!state.me.storyProloguePending && !state.me.storyPrologue && <p>{t('journal.storyPremise')}</p>}
              {activeGaramStep?.sceneId === EXPEDITION_FORMATION_ACTION.scene && activeGaramStep.stepId === EXPEDITION_FORMATION_ACTION.step && !battle && <>
                <p>{t('journal.expeditionFormation')}</p>
                <PartyFormationPanel key={activeGaramStep.requestId} showPartyCount={false} gameSessionClient={client}
                  actionsAreDisabled={disabled || !!walking || !!fieldPlayback || state.me.mode !== FIELD_MODE}/>
              </>}
              <StoryProloguePanel serverNow={(clock + serverOffset.current) / 1000} brokenLongsword={brokenLongsword} needsRepair={needsRepair} openEscortCards={() => {
                  escortStorage.current = activeGaramStep?.requestId;
                  openAccountStorageCategory();
                }} openBattleGrowth={() => setDrawer(WORLD_DRAWER_ID.storyGrowth)}
                changeBattleRest={path => client.command(path)} sessionDialogue={sessionDialogue} sessionPlayback={sessionPlayback} storyReadingBookmark={storyReadingBookmark} reviewReadingBookmarks={activeReviewBookmarks} resumeFieldMovement={() => {
                if (activeGaramStep && directExit) {
                  previewFieldExit(directExit);
                  return;
                }
                navigatePlayerPage(PLAYER_PAGE_HASH.world);
                if (activeGaramStep && activeStoryDestination) {
                  if (state.map.id !== activeStoryDestination.mapId) {
                    openStoryRouteMap(activeStoryDestination.mapId);
                    return;
                  }
                  focusStoryRouteOnClose.current = inWorld;
                  if (!inWorld) pendingFieldFocus.current = activeStoryDestination;
                  selectField(activeStoryDestination);
                }
                setDrawer(null);
              }} openQuestJournal={() => {
                journalBagView.current = undefined;
                journalStoryRequest.current = activeGaramStep?.requestId;
                setDrawer(WORLD_DRAWER_ID.journal);
              }} currentPlayerData={state.me} currentFieldMap={state.map} actionsAreDisabled={disabled || !!walking || !!fieldPlayback}
                advanceStoryScene={async action => {
                  if ((action === STORY_TRAVEL_ACTION.arrive || isStoryReturnAction(action)) && state.me.storyPrologue?.destination) {
                    const target = state.me.storyPrologue.destination;
                    if (state.map.id !== target.mapId) {
                      openStoryRouteMap(target.mapId);
                      return;
                    }
                    if (!inWorld) pendingFieldFocus.current = target;
                    navigatePlayerPage(PLAYER_PAGE_HASH.world);
                    setDrawer(null);
                    selectField({column:target.column, row:target.row});
                    return;
                  }
                  const step = garamStep(state.me.storyPrologue);
                  const result = await client.command(STORY_COMMAND_PATH, step ? {action, stepRequestId:step.requestId} : {action});
                  if (step) {
                    if (result.state.battle) setDrawer(null);
                    const transferGeneration = storyTransferGeneration(state, result.state);
                    if (transferGeneration !== null) setStoryEntryGeneration(transferGeneration);
                    return;
                  }
                  const previousStory = state.me.storyPrologue;
                  const updatedStory = result.state.me.storyPrologue;
                  if(updatedStory && arrivalAfterDirection(previousStory,updatedStory,result.state.map.id,result.state.me.position)){
                    // 도착 확인 전의 중간 화면이 연출 종료 직후 다시 열리지 않게 한다.
                    if (inWorld) setDrawer(null);
                    setStoryEntryGeneration(result.state.generation);
                    setPendingArrival({generation:result.state.generation,scene:updatedStory.sceneId,beat:updatedStory.beatIndex!});
                  }
                  const returnChoice = previousStory?.presentation?.returnToField;
                  if (action === CONTINUE_STORY_ACTION && previousStory && returnChoice &&
                      updatedStory?.sceneChoices?.[previousStory.sceneId] === returnChoice &&
                      (previousStory.sceneId !== updatedStory.sceneId || updatedStory.releaseComplete)) {
                    setDrawer(null);
                    if (updatedStory.releaseComplete && menuPage) navigatePlayerPage(PLAYER_PAGE_HASH.world);
                  }
                  if (action === BEGIN_ENCOUNTER_ACTION) {
                    setDrawer(null);
                    setWorldGeneration(result.state.generation);
                    navigatePlayerPage(PLAYER_PAGE_HASH.world);
                  }
                }} />
              </section>}
            {(drawer === WORLD_DRAWER_ID.player || drawer === WORLD_DRAWER_ID.storageSkills || drawer === WORLD_DRAWER_ID.storyGrowth) && !battle && (
              <PlayerSettings key={drawer} expanded
                previewWorkshop={drawer === WORLD_DRAWER_ID.player && state.me.mode === FIELD_MODE && !walking && !state.reservation
                  ? previewFacilityEntrance : undefined}
                initialPlayerCategory={drawer === WORLD_DRAWER_ID.storageSkills || (drawer === WORLD_DRAWER_ID.storyGrowth && activeGaramStep?.fieldPractice) ? "skills" : "attributes"}
                me={state.me} gameSessionClient={client} disabled={disabled || !!walking} command={command} />
            )}
            {drawer === WORLD_DRAWER_ID.channels && <ChannelPanel key={channelListingContext(state) ?? undefined} gameSessionClient={client}
              currentGameState={state} actionsAreDisabled={disabled || !!walking} onChannelTransferChange={setTransferPending} />}
            {drawer === WORLD_DRAWER_ID.worldMap && journalDestinationOpen && <button class="secondary" onClick={()=>{setDrawer(WORLD_DRAWER_ID.journal);setJournalDestinationOpen(false);}}>{t('journal.returnToJournal')}</button>}
            {drawer === WORLD_DRAWER_ID.worldMap && <WorldMapPanel now={(clock + serverOffset.current) / 1000} key={`${state.me.id}:${state.generation}`} gameSessionClient={client} currentMapIdentifier={state.map.id} deliveryCityId={journalDestinationOpen ? selectedWorldDestination : deliveryCityId} initialSelectedMapIdentifier={selectedWorldDestination} focusInitialExit={focusStoryExit}
              previewDestination={!activeStoryDestination && !journalDestinationOpen ? previewDestination : undefined}
              onClearPreview={()=>{
                rememberRoutePreview(state, {route:[], delivery:false});
                setRoutePreview({route:[], delivery:false});
                setSelectedWorldDestination(undefined);
                if (nextPreviewExit && selected && same(nextPreviewExit, selected)) selectField(null);
              }}
              routeConnectionState={travelConnection.current}
              destination={state.me.worldDestination} destinationDisabled={disabled || !!walking || !!state.me.battleId}
              onWalkRoute={(exit,steps)=>{
                previewFieldExit(exit);
                if (steps.length) void run(()=>walk(exit,steps,exit));
              }}
              onDestinationChange={(mapId,expectedRevision)=>command(GAME_API_PATH.worldDestination,{mapId,expectedRevision},()=>{
                // 해제가 승인된 뒤에만 출구 선택을 지운다. 보행 중지는 재출발을 위해 선택을 유지한다.
                if (mapId !== null || !selected || !state.map.connections.some(exit=>same(exit, selected))) return;
                selectField(null);
              })}
              fieldConnections={state.map.connections} onSelectExit={(exit, routeIds, destinationNames) => {
                const deliveryTarget = journalDestinationOpen ? selectedWorldDestination : deliveryCityId;
                const preview = {...previewExitRoute(state.map.id, routeIds, deliveryTarget), destinationNames};
                rememberRoutePreview(state, preview);
                setRoutePreview(preview);
                if (routeIds.at(-1) === activeStoryDestination?.mapId) setStoryRouteIds(routeIds);
                previewFieldExit(exit);
              }} />}
            {drawer === WORLD_DRAWER_ID.equipment && selectedBagEquipment && <EquipmentPanel key={`${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client}
              actionsAreDisabled={disabled || !!walking || !!state.me.battleId || !allowedEquipmentModes.includes(state.me.mode)}
              playerStateVersion={state.me.version} initialBagSelection={selectedBagEquipment} returnToBagSelection={() => setDrawer(WORLD_DRAWER_ID.bag)}/>}
            {drawer === WORLD_DRAWER_ID.journal && journalBagView.current &&
              <button class="secondary" onClick={() => setDrawer(WORLD_DRAWER_ID.bag)}>{t('equipment.returnToBag')}</button>}
            {drawer === WORLD_DRAWER_ID.bag && <BagPanel initialMaterialView={journalBagView.current} openQuestJournal={view => {
              setSelectedBagEquipment(null);
              journalBagView.current = view;
              journalStoryRequest.current = undefined;
              setDrawer(WORLD_DRAWER_ID.journal);
            }} initialBagSelection={selectedBagEquipment} openEquipmentLoadout={currentBagSelection => {journalBagView.current = undefined;setSelectedBagEquipment(currentBagSelection);setDrawer(WORLD_DRAWER_ID.equipment);}} key={`${state.me.id}:${state.generation}`} me={state.me} gameSessionClient={client}
              actionsAreDisabled={disabled || !!walking} submitProtection={(change, onSuccess) => command(GAME_API_PATH.protectMaterial, change, onSuccess)}
              submitConsumableUse={currentItemIdentifier => command(GAME_API_PATH.useConsumable,{itemId:currentItemIdentifier})} />}
            {(drawer === WORLD_DRAWER_ID.journal || drawer === WORLD_DRAWER_ID.worldMap && journalDestinationOpen) && <div hidden={drawer !== "journal"} key={`${client.tokens?.user_id}:${state.generation}:${state.epoch}:${state.me.id}`}><MainEventJournal
              previewEntrance={state.me.mode === FIELD_MODE && !battle && !walking && !state.reservation ? previewFacilityEntrance : undefined}
              serverNow={(clock + serverOffset.current) / 1000} playerStateVersion={state.me.version} gameSessionClient={client} actionsAreDisabled={busy || !connected} onShowDestinationCity={(cityId, trigger) => {
                journalDestinationTrigger.current = trigger;
                setFocusStoryExit(false);
                setSelectedWorldDestination(cityId);
                setJournalDestinationOpen(true);
                setDrawer(WORLD_DRAWER_ID.worldMap);
              }} /></div>}
            {drawer === WORLD_DRAWER_ID.loans && <BorrowedLoansPanel key={JSON.stringify([client.tokens?.user_id,state.me.id,state.generation])} gameSessionClient={client} actionsAreDisabled={busy || !connected} />}
            {drawer === WORLD_DRAWER_ID.rewards && <AccountRewardsPanel
              pendingSkillReturn={pendingSkillReturn}
              onViewSkills={(inWorld || menuPage) && state.me.mode === FIELD_MODE && !battle && !walking && !state.reservation
                ? () => {
                  pendingSkillReturn.current = state.me.id;
                  setDrawer(WORLD_DRAWER_ID.storageSkills);
                } : undefined}
              previewBookshop={state.me.mode === FIELD_MODE && !battle && !walking && !state.reservation ? previewFacilityEntrance : undefined}
              initialStorageCategory={initialStorageCategory} key={JSON.stringify([client.tokens?.user_id,state.me.id,state.generation])} gameSessionClient={client} actionsAreDisabled={busy || !connected} />}
            {drawer === WORLD_DRAWER_ID.nearby && !battle && <FieldPanel previewExit={previewFieldExit} previewFacility={previewFacilityEntrance} gameSessionClient={client} state={state} selectedMonsterId={trackedMonsterId} selected={activeFieldPosition} disabled={state.reservation ? reservationControlsDisabled : disabled} now={(clock + serverOffset.current) / 1000}
              select={(position, monsterId) => {
                pendingNearbyMonster.current = monsterId;
                selectField(position, monsterId);
                setDrawer(null);
              }} command={command} />}
            {drawer === WORLD_DRAWER_ID.party && !battle && (
              <section class="card">
                <PartyFormationPanel key={JSON.stringify([state.generation,state.epoch,state.me.id,state.location.id,state.me.position.column,state.me.position.row])}
                  gameSessionClient={client} actionsAreDisabled={disabled || !!walking || state.me.mode !== FIELD_MODE} embeddedPanelEnabled/>
                {state.party ? (
                  <>
                    <p>
                      {t('app.partySummary',{count:state.party.members.length,leader:state.members.find(currentPartyMember => currentPartyMember.id === state.party?.leader)?.name ?? t('app.unknownPartyMember')})}
                    </p>
                    <button
                      class="secondary"
                      disabled={disabled}
                      onClick={() =>
                        command(GAME_API_PATH.partyCommands, { action: "LEAVE" })
                      }
                    >
                      {t('app.leaveParty')}
                    </button>
                    {state.party.leader === state.me.id && (
                      <button
                        class="secondary"
                        disabled={disabled}
                        onClick={() =>
                          command(GAME_API_PATH.partyCommands, {
                            action: "DISBAND",
                          })
                        }
                      >
                        {t('app.disbandParty')}
                      </button>
                    )}
                  </>
                ) : <p>{t('app.onlinePartyUnavailable')}</p>}

              </section>
            )}
            {drawer === WORLD_DRAWER_ID.chat && <ChatPanel heroName={protagonistName(state.me, locale, t('common.heroName'))} title={battle ? t('common.battleChat') : state.channel
              ? t('channels.chatLocation', {map: localizedMapName(state.map.name, state.map.nameTranslations, locale), address: state.channel.address})
              : t('common.channelChat')}
              messages={chatMessages} value={chat} disabled={disabled || chatReadyKey !== chatKey} onChange={setChat}
              onSubmit={() => void run(async () => {
                await client.command(GAME_API_PATH.messages, { text: chat });
                setChat(currentDraftText => currentDraftText === chat ? "" : currentDraftText);
              })} />}

            {drawer === WORLD_DRAWER_ID.nearby && !battle && state.me.lastResult && (
              <RecentBattleResult openMaterials={openRecentBattleMaterials} names={recentHitNames.current} player={state.me} definitions={state.me.skillDefinitions} key={state.me.lastResult.battleId} result={state.me.lastResult}/>
            )}
          </WorldDrawer>}
      {battleReportIsReady && battleReport && <BattleReport defeatGuideBattleId={showDefeatGuide ? defeatId : undefined} returnsToStory={storyReturnGeneration !== null} initiallyPaused={battleReportOpened.pauseReturn} key={battleReport.battleId} result={battleReport} definitions={state?.me.skillDefinitions} units={battle && state ? finalHitUnits(battle, battleReport, state.me.achievementSeasonId) : undefined} onReturn={() => {
        const interrupted = interruptedTarget.current;
        interruptedTarget.current = null;
        if (state && interrupted) {
          const destination = destinationAfterEncounter(interrupted, state, battleReport.battleId);
          if (destination) {
            pendingFieldFocus.current = destination;
            setSelected(destination);
          }
        }
        pendingStoryReturn.current=battleReportSceneSnapshot.current;
        battleReportSceneSnapshot.current = null;
        setRenderedLocation("");
        setChatReadyKey(null);
        setBattleReport(null);
        if (storyReturnGeneration !== null) setStoryEntryGeneration(storyReturnGeneration);
        navigatePlayerPage(PLAYER_PAGE_HASH.world);
      }} />}
      <footer role="status">
        <span class={connected ? "status-light" : ""}>●</span>{" "}
        {busy ? t('app.commandBusy') : status}
      </footer>
    </div>
  );
}
