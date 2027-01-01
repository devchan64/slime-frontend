import {storyIllustration} from '../client/storyIllustration';
import {ReadingPlayback, readingDelayMs, readingFrame} from '@slime/engine/story';
import {displaySpeakerPortrait} from './speakerPortrait';
import type {ComponentChildren} from 'preact';
import {recentStoryLines, type ReadLine} from "../client/recentStoryLines";
import {createContext} from "preact";
import {useContext, useLayoutEffect, useEffect, useRef, useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
// 요청마다 교체되는 대사 패널은 같은 대화 구간의 마지막 발화만 공유한다.
export const DialogueContext = createContext<{current: ReadLine[]} | null>(null);
const STORY_IMAGE_MODE = {
  normal: 'normal',
  hidden: 'hidden',
  large: 'large',
} as const;
const STORY_SCENE_IMAGE = 'scene';

const ANONYMOUS_PORTRAIT = new URL('../assets/story/anonymous-main.png', import.meta.url).href;
const NARRATOR = '지문';
const PROTAGONIST = '주인공';
const NUMBERED_STORY_ROLE = /^([가-힣]+(?: [가-힣]+)*)[0-9]+$/;

const CONTINUE_READING = 'CONTINUE';

// 한 화면만 받아 재생한다. 다음 장면·분기와 저장 위치는 호출자가 결정한다.
export type StoryPlaybackScreen = {
  sceneId: string;
  beatIndex?: number;
  textOnly?: boolean;
  finalTextOnly?: boolean;
  finalPropImage?: StoryPlaybackScreen['propImage'];
  propImage?: {url: string; alt: string; kind?: 'scene'};
  speaker?: string;
  speakerPortrait?: string;
  line?: string;
  narration?: string;
  readingTurns?: readonly {speaker: string; line: string; speakerPortrait?: string; textOnly?: boolean; propImage?: StoryPlaybackScreen['propImage']}[];
  question?: string | null;
  options?: Record<string, string>;
  optionOrder?: readonly string[];
  optionDescriptions?: Record<string, string>;
  compareRoutes?: boolean;
  canSkip?: boolean;
};

// 행동과 결과의 구분만 바꾼다. 구분자가 없는 번역은 원문을 그대로 표시한다.
function routeChoiceLabel(label: string) {
  const parts = label.match(/^(.+?)(?:[:：]|\s+—)\s*(.+)$/u);
  if (!parts) return label;
  return <><strong>{parts[1]}</strong> <span>{parts[2]}</span></>;
}

export function storySpeakerLabel(currentSpeakerName: string | undefined, playerDisplayName: string) {
  if (!currentSpeakerName || currentSpeakerName === NARRATOR) return null;
  // 초상화와 재생 기록은 원래 화자 키를 쓰고, 표시할 때만 배역 번호를 뺀다.
  const label = currentSpeakerName === PROTAGONIST
    ? playerDisplayName
    : currentSpeakerName.replace(NUMBERED_STORY_ROLE, '$1');
  return <strong>{label}</strong>;
}

function StoryImageButton({imageSourceUrl, imageDescriptionText, imageDisplayClass, imageActionLabel,
  currentSceneIdentifier, handleImageClick, pauseAutomaticPlayback, onIllustrationReady}: {
  imageSourceUrl: string; imageDescriptionText: string; imageDisplayClass?: string; imageActionLabel: string;
  currentSceneIdentifier: string; handleImageClick: () => void; pauseAutomaticPlayback: () => void; onIllustrationReady?: () => void;
}) {
  const {t: translateStoryText} = useTranslation();
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [imageCheckResult, setImageCheckResult] = useState('');
  const [imageRetryCount, setImageRetryCount] = useState(0);
  const [imageCopyStatus, setImageCopyStatus] = useState('');
  const [loadedImageSource, setLoadedImageSource] = useState('');
  const imageButtonReference = useRef<HTMLButtonElement>(null);
  // 같은 주소로 다시 열린 그림도 이전에 닫힌 버튼의 로드 이벤트와 구분한다.
  const imageButtonMounted = useRef(true);
  useLayoutEffect(() => {
    imageButtonMounted.current = true;
    return () => { imageButtonMounted.current = false; };
  }, []);
  useEffect(() => {
    if (!imageLoadFailed) {
      if (imageRetryCount) imageButtonReference.current?.focus();
      return;
    }
    // img 오류 이벤트에는 HTTP 상태가 없어 실패한 주소만 한 번 더 확인한다.
    const imageCheckController = new AbortController();
    const imageCheckTimeout = window.setTimeout(() => imageCheckController.abort(), 8000);
    let imageCheckActive = true;
    async function checkFailedImage() {
      try {
        const imageCheckResponse = await fetch(imageSourceUrl, {cache: 'no-store', signal: imageCheckController.signal});
        const imageContentType = imageCheckResponse.headers.get('content-type')?.split(';')[0];
        const imageErrorBody = imageContentType === 'application/json' && !imageCheckResponse.ok
          ? await imageCheckResponse.json().catch(() => null) : null;
        const imageErrorMessage = typeof imageErrorBody?.detail === 'string' ? imageErrorBody.detail.slice(0, 160) : '';
        if (imageCheckActive) setImageCheckResult([`HTTP ${imageCheckResponse.status}`, imageContentType, imageErrorMessage].filter(Boolean).join(' · '));
      } catch {
        if (imageCheckActive) setImageCheckResult(translateStoryText('journal.imageNetworkError'));
      } finally {
        window.clearTimeout(imageCheckTimeout);
      }
    }
    void checkFailedImage();
    return () => {
      imageCheckActive = false;
      window.clearTimeout(imageCheckTimeout);
      imageCheckController.abort();
    };
  }, [imageLoadFailed, imageSourceUrl, imageRetryCount]);
  if (imageLoadFailed) {
    const imageFailureTitle = translateStoryText('journal.imageLoadFailed');
    const imageSceneDetails = `${currentSceneIdentifier} · ${imageSourceUrl.split('?')[0].split('/').pop()}`;
    const imageResponseDetails = `${translateStoryText('journal.imageRecheck')} · ${imageCheckResult || '…'}`;
    async function copyImageFailure() {
      try {
        await navigator.clipboard.writeText([imageFailureTitle, imageDescriptionText, imageSceneDetails,
          imageResponseDetails, imageSourceUrl].join('\n'));
        setImageCopyStatus(translateStoryText('journal.imageErrorCopied'));
      } catch {
        setImageCopyStatus(translateStoryText('journal.imageCopyFailed'));
      }
    }
    return <section class="story-image-error">
      <div role="status">
        <strong>{imageFailureTitle}</strong>
        <div>{imageDescriptionText}</div>
        <div>{imageSceneDetails}</div>
        <div>{imageResponseDetails}</div>
        <code>{imageSourceUrl}</code>
      </div>
      <button type="button" class="secondary" disabled={!imageCheckResult}
        onClick={copyImageFailure}>{translateStoryText('journal.copyImageError')}</button>
      <button type="button" class="secondary" onClick={() => {
        setLoadedImageSource('');
        setImageCopyStatus('');
        setImageCheckResult('');
        setImageRetryCount(value => value + 1);
        setImageLoadFailed(false);
      }}>{translateStoryText('journal.retryImage')}</button>
      <div role="status">{imageCopyStatus}</div>
    </section>;
  }
  return <button type="button" ref={imageButtonReference} class="story-image-trigger" aria-label={imageActionLabel}
    aria-busy={loadedImageSource !== imageSourceUrl} onClick={handleImageClick}>
    <img key={imageSourceUrl} class={imageDisplayClass} src={imageSourceUrl} alt={imageDescriptionText}
      style={{visibility: loadedImageSource === imageSourceUrl ? 'visible' : 'hidden'}}
      onLoad={() => {
        if (!imageButtonMounted.current) return;
        setLoadedImageSource(imageSourceUrl);
        onIllustrationReady?.();
      }}
      onError={() => {
        if (!imageButtonMounted.current) return;
        pauseAutomaticPlayback();
        setImageLoadFailed(true);
      }} />
  </button>;
}

const STORY_PROGRESS_DELAY_MS = 500;

// 짧은 대화 전환에서는 안내가 깜빡이지 않도록 요청이 끝나면 타이머도 함께 해제한다.
function StoryCommandProgress() {
  const {t} = useTranslation();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), STORY_PROGRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <small role="status">{t('app.commandBusy')}</small> : null;
}

export function StoryScreenPlayer({
  heroName, renderSpeakerPortrait, currentStoryScreen: screen, actionsAreDisabled, onStoryAction: submitAction, imageBaseUrl = '',
  showCommandProgress, primaryStoryAction, beforePrimaryAction, afterChoices, showControlsWhileReading=false, children, pauseAutomaticPlayback=false, waitForIllustration=false, allowAutomaticPlayback, fallbackIllustration,
  hidePortraitOnTextOnly = false, readingPlayback, onPlaybackChange, onReadLine, initialReadingPage = 0, onReadingPageChange,
}: {
  heroName?: string;
  renderSpeakerPortrait?: (storySpeakerName:string) => ComponentChildren;
  hidePortraitOnTextOnly?: boolean;
  currentStoryScreen: StoryPlaybackScreen;
  readingPlayback?: ReadingPlayback;
  onReadLine?: (page:number, speaker:string, line:string) => void;
  onPlaybackChange?: (page: number) => void;
  initialReadingPage?: number;
  onReadingPageChange?: (nextReadingPage: number) => void;
  pauseAutomaticPlayback?: boolean;
  waitForIllustration?: boolean;
  allowAutomaticPlayback?: boolean;
  fallbackIllustration?: StoryPlaybackScreen['propImage'];
  actionsAreDisabled: boolean;
  onStoryAction: (storyActionId: string) => void;
  imageBaseUrl?: string;
  showCommandProgress?: boolean;
  primaryStoryAction?: {id: string; label: string; disabled?: boolean; autoFocus?: boolean};
  showControlsWhileReading?: boolean;
  beforePrimaryAction?: ComponentChildren;
  afterChoices?: ComponentChildren;
  children?: ComponentChildren;
}) {
  const {t: translateStoryText} = useTranslation();
  // Read the passage before exposing this slot's original line, choice or field action.
  const slot = JSON.stringify([screen.sceneId, screen.beatIndex, screen.narration]);
  const [cursor, setCursor] = useState({slot, page: initialReadingPage});
  const {page, turn, nextPage} = readingFrame(screen.readingTurns, cursor.slot === slot ? cursor.page : 0);
  useEffect(() => {
    if (cursor.slot !== slot) setCursor({slot, page: 0});
  }, [cursor.slot, slot]);
  const currentStoryScreen: StoryPlaybackScreen = turn
    ? {sceneId: screen.sceneId, beatIndex: screen.beatIndex, propImage: screen.propImage, ...turn}
    : screen;
  const onStoryAction = (action: string) => {
    if (!actionsAreDisabled && action === CONTINUE_READING && currentStoryScreen.line) {
      onReadLine?.(page, currentStoryScreen.speaker ?? NARRATOR, currentStoryScreen.line);
    }
    if (nextPage !== null) {
      if (action === CONTINUE_READING && !actionsAreDisabled) {
        setCursor({slot, page: nextPage});
        onReadingPageChange?.(nextPage);
      }
      return;
    }
    submitAction(action);
  };
  const primaryButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const hasLine = !!currentStoryScreen.line;
  const primaryReady = !!primaryStoryAction?.autoFocus && !primaryStoryAction.disabled;
  useEffect(() => {
    if (actionsAreDisabled) return;
    const button = hasLine ? nextButton.current : primaryReady ? primaryButton.current : null;
    // 조사나 휴식 종료 뒤 기존 버튼이 사라졌을 때만 복원하고 사용자가 옮긴 초점은 유지한다.
    if (button && button.ownerDocument.activeElement === button.ownerDocument.body) {
      button.focus();
    }
  }, [slot, page, actionsAreDisabled, hasLine, primaryReady]);
  const storyQuestionHeading = useRef<HTMLHeadingElement>(null);
  const {image: currentScreenImage, textOnly} = storyIllustration(screen, turn, fallbackIllustration);
  const currentScreenChoices = currentStoryScreen.options ?? {};
  const orderedChoiceKeys = currentStoryScreen.optionOrder ?? Object.keys(currentScreenChoices);
  const currentChoiceIdentity = JSON.stringify(orderedChoiceKeys);
  useEffect(() => {
    storyQuestionHeading.current?.focus();
  }, [currentStoryScreen.sceneId, currentStoryScreen.beatIndex, currentChoiceIdentity]);

  const localPlayback = useRef<ReadingPlayback | undefined>(undefined);
  const playback = readingPlayback ?? (localPlayback.current ??= new ReadingPlayback(screen.sceneId));
  const [automaticPlaybackEnabled, showAutomaticPlayback] = useState(playback.automatic);
  const [readingSpeedMultiplier, showReadingSpeed] = useState(playback.speed);
  const cancelPendingReading = useRef<(() => void) | null>(null);
  function setAutomaticPlayback(enabled:boolean) {
    if (!enabled && waitForIllustration) cancelPendingReading.current?.();
    if (playback.automatic === enabled) return;
    showAutomaticPlayback(playback.setAutomatic(enabled));
    onPlaybackChange?.(page);
  }
  function cycleReadingSpeed() {
    showReadingSpeed(playback.cycleSpeed());
    onPlaybackChange?.(page);
  }
  const [expandedStoryImage, setExpandedStoryImage] = useState<{key:string; mode:'large'|'hidden'} | null>(null);
  const imageViewerReference = useRef<HTMLDialogElement>(null);
  const dialogueTurnReference = useRef<HTMLDivElement>(null);
  const lastAutomaticTurn = useRef('');
  const currentTurnKey = JSON.stringify([currentStoryScreen.sceneId,currentStoryScreen.beatIndex,
    page,!!turn,currentStoryScreen.speaker,currentStoryScreen.line]);
  const localLines = useRef<ReadLine[]>([]);
  const history = useContext(DialogueContext) ?? localLines;
  const previousLines = useRef<HTMLDivElement>(null);
  const visibleLines = recentStoryLines(history.current, currentStoryScreen.line && !orderedChoiceKeys.length
    ? {sceneId: screen.sceneId, key: currentTurnKey, speaker: currentStoryScreen.speaker, line: currentStoryScreen.line}
    : undefined);
  useLayoutEffect(() => {
    history.current = visibleLines;
  });
  useLayoutEffect(() => {
    const list = previousLines.current;
    const drawer = list?.closest('dialog');
    if (!list || !drawer) return;
    // 현재 줄과 상단 조작을 모두 표시할 수 있을 때만 과거 발화를 한 줄씩 추가한다.
    const rows = Array.from(list.children) as HTMLElement[];
    const fit = () => {
      for (const row of rows) row.hidden = true;
      for (const row of [...rows].reverse()) {
        row.hidden = false;
        if (drawer.scrollHeight > drawer.clientHeight || drawer.getBoundingClientRect().bottom > window.innerHeight) {
          row.hidden = true;
          break;
        }
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(drawer);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [currentTurnKey, currentScreenImage?.url, orderedChoiceKeys.length]);
  const currentImageKey = JSON.stringify([currentTurnKey, imageBaseUrl, currentScreenImage?.url]);
  const imageViewMode = expandedStoryImage?.key === currentImageKey ? expandedStoryImage.mode : STORY_IMAGE_MODE.normal;
  const setImageViewMode = (mode:'normal'|'large'|'hidden') =>
    setExpandedStoryImage(mode === STORY_IMAGE_MODE.normal ? null : {key:currentImageKey, mode});
  useEffect(() => {
    setExpandedStoryImage(previous => previous?.key === currentImageKey ? previous : null);
  }, [currentImageKey]);
  // 새 그림이 보인 뒤부터 발화 시간을 잰다. 수동 넘기기는 로딩 중에도 허용한다.
  const visibleIllustrationUrl = currentScreenImage && imageBaseUrl + currentScreenImage.url;
  const [readyIllustrationUrl, setReadyIllustrationUrl] = useState<string>();
  useLayoutEffect(() => {
    if (waitForIllustration) setReadyIllustrationUrl(undefined);
  }, [waitForIllustration, visibleIllustrationUrl]);
  const waitingForIllustration = waitForIllustration && !!visibleIllustrationUrl && readyIllustrationUrl !== visibleIllustrationUrl;
  // 새녘은 백그라운드 시간을 읽기 시간으로 쓰지 않는다. 복귀 후 직접 다시 켠다.
  useLayoutEffect(() => {
    if (!waitForIllustration || !automaticPlaybackEnabled) return;
    const pauseHiddenPlayback = () => {
      if (document.hidden) setAutomaticPlayback(false);
    };
    pauseHiddenPlayback();
    document.addEventListener('visibilitychange', pauseHiddenPlayback);
    return () => {
      document.removeEventListener('visibilitychange', pauseHiddenPlayback);
      cancelPendingReading.current?.();
    };
  }, [waitForIllustration, automaticPlaybackEnabled, playback, currentTurnKey]);
  const automaticTurnAllowed = allowAutomaticPlayback && currentStoryScreen.line && !primaryStoryAction &&
    !orderedChoiceKeys.length && imageViewMode === STORY_IMAGE_MODE.normal;
  useEffect(() => {
    // 선택·전투 대기 중에는 다음 대사를 예약하지 않고 사용자가 켠 재생 설정은 유지한다.
    if (imageViewMode !== STORY_IMAGE_MODE.normal) setAutomaticPlayback(false);
    if (waitingForIllustration || pauseAutomaticPlayback || !automaticTurnAllowed || !automaticPlaybackEnabled || actionsAreDisabled || lastAutomaticTurn.current === currentTurnKey) return;
    if (waitForIllustration && !playback.automatic) return;
    // 빠르게 다시 켜도 이미 취소된 콜백은 새 예약을 대신 실행할 수 없다.
    function cancelReadingTimer() {
      if (cancelPendingReading.current !== cancelReadingTimer) return;
      cancelPendingReading.current = null;
      window.clearTimeout(readingTimer);
    }
    const readingTimer = window.setTimeout(() => {
      if (waitForIllustration && cancelPendingReading.current !== cancelReadingTimer) return;
      if (waitForIllustration) cancelReadingTimer();
      if (document.hidden) { setAutomaticPlayback(false); return; }
      lastAutomaticTurn.current = currentTurnKey;
      onStoryAction(CONTINUE_READING);
    }, readingDelayMs(currentStoryScreen.line ?? '', readingSpeedMultiplier));
    if (!waitForIllustration) return () => window.clearTimeout(readingTimer);
    cancelPendingReading.current = cancelReadingTimer;
    return cancelReadingTimer;
  }, [currentTurnKey, waitForIllustration, playback, waitingForIllustration, pauseAutomaticPlayback, imageViewMode, automaticTurnAllowed, automaticPlaybackEnabled, actionsAreDisabled, readingSpeedMultiplier]);
  useEffect(() => {
    const currentViewer = imageViewerReference.current;
    if (imageViewMode !== STORY_IMAGE_MODE.normal && currentViewer && !currentViewer.open) currentViewer.showModal();
    if (imageViewMode === STORY_IMAGE_MODE.normal) currentViewer?.close();
  }, [imageViewMode]);
  useEffect(() => {
    const currentDrawer = dialogueTurnReference.current?.closest('dialog');
    if (!currentDrawer) return;
    const handleStoryKey = (event: KeyboardEvent) => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      if (event.defaultPrevented || actionsAreDisabled || event.altKey || event.ctrlKey || event.metaKey ||
          !(event.target instanceof Element) || event.target.closest('button,summary,input,select,textarea,a,details') ||
          imageViewMode !== STORY_IMAGE_MODE.normal || !['Enter',' '].includes(event.key)) return;
      event.preventDefault();
      setAutomaticPlayback(false);
      onStoryAction(CONTINUE_READING);
    };
    const pauseStoryReading = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('details')) setAutomaticPlayback(false);
    };
    currentDrawer.addEventListener('keydown', handleStoryKey);
    currentDrawer.addEventListener('click', pauseStoryReading);
    return () => {
      currentDrawer.removeEventListener('keydown', handleStoryKey);
      currentDrawer.removeEventListener('click', pauseStoryReading);
    };
  }, [onStoryAction, actionsAreDisabled, imageViewMode, currentTurnKey]);

  return <>
    <div class="story-main-actions">
      {automaticTurnAllowed && <div class="field-menu-actions story-playback-controls">
        <button class="secondary compact" aria-pressed={automaticPlaybackEnabled} disabled={actionsAreDisabled}
          onClick={() => {lastAutomaticTurn.current = ''; setAutomaticPlayback(!automaticPlaybackEnabled);}}>{translateStoryText('journal.autoPlay')}</button>
        <button class="secondary compact" aria-label={translateStoryText('journal.playbackRate',{rate:readingSpeedMultiplier})}
          onClick={cycleReadingSpeed}>{readingSpeedMultiplier}×</button>
      </div>}
      {currentStoryScreen.line && <button ref={nextButton} autoFocus disabled={actionsAreDisabled} onClick={() => {setAutomaticPlayback(false); onStoryAction(CONTINUE_READING);}}>{translateStoryText('journal.nextLine')}</button>}
      {(!turn || showControlsWhileReading) && beforePrimaryAction}
      {!turn && primaryStoryAction && <button ref={primaryButton} autoFocus={primaryStoryAction.autoFocus} disabled={actionsAreDisabled || primaryStoryAction.disabled}
        onClick={() => onStoryAction(primaryStoryAction.id)}>{primaryStoryAction.label}</button>}
      {currentStoryScreen.canSkip && <button class="secondary compact" disabled={actionsAreDisabled}
        onClick={() => onStoryAction('SKIP_DIALOGUE')}>{translateStoryText('journal.skipDialogue')}</button>}
    </div>
    {showCommandProgress && <StoryCommandProgress/>}
    {orderedChoiceKeys.length > 0 && <>
      <h4 ref={storyQuestionHeading} tabIndex={-1} autoFocus aria-live="polite">{currentStoryScreen.question ?? translateStoryText('journal.chooseAction')}</h4>
      <div class="story-screen-choices" data-compare-routes={currentStoryScreen.compareRoutes || undefined}>{orderedChoiceKeys.map(storyChoiceKey =>
        <button key={storyChoiceKey} disabled={actionsAreDisabled}
          aria-label={currentStoryScreen.optionDescriptions?.[storyChoiceKey]}
          onClick={() => onStoryAction(storyChoiceKey)}>
          {currentStoryScreen.compareRoutes ? routeChoiceLabel(currentScreenChoices[storyChoiceKey]) : currentScreenChoices[storyChoiceKey]}
        </button>)}</div>
    </>}
    {afterChoices}
    {currentScreenImage && <StoryImageButton key={imageBaseUrl + currentScreenImage.url}
      imageSourceUrl={imageBaseUrl + currentScreenImage.url} imageDescriptionText={currentScreenImage.alt}
      currentSceneIdentifier={screen.sceneId} pauseAutomaticPlayback={() => setAutomaticPlayback(false)}
      onIllustrationReady={waitForIllustration ? () => setReadyIllustrationUrl(visibleIllustrationUrl) : undefined}
      imageDisplayClass={currentScreenImage.kind === STORY_SCENE_IMAGE ? 'story-character-scene' : 'story-prop'}
      imageActionLabel={translateStoryText('journal.enlargeImage')} handleImageClick={() => {
        if (waitForIllustration) setAutomaticPlayback(false);
        setImageViewMode(STORY_IMAGE_MODE.large);
      }} />}
    {currentScreenImage && imageViewMode !== STORY_IMAGE_MODE.normal && <dialog class="story-image-viewer" ref={imageViewerReference}
      aria-label={currentScreenImage.alt} onCancel={event => {event.preventDefault(); event.stopPropagation(); setImageViewMode(STORY_IMAGE_MODE.normal);}}>
      <StoryImageButton key={imageBaseUrl + currentScreenImage.url}
        imageSourceUrl={imageBaseUrl + currentScreenImage.url} imageDescriptionText={currentScreenImage.alt}
        currentSceneIdentifier={screen.sceneId} pauseAutomaticPlayback={() => setImageViewMode(STORY_IMAGE_MODE.large)}
        imageActionLabel={translateStoryText(imageViewMode === STORY_IMAGE_MODE.hidden ? 'journal.showControls' : 'journal.hideControls')}
        handleImageClick={() => setImageViewMode(imageViewMode === STORY_IMAGE_MODE.hidden ? STORY_IMAGE_MODE.large : STORY_IMAGE_MODE.hidden)} />
      {imageViewMode === STORY_IMAGE_MODE.large && <div class="field-menu-actions">
        <button class="secondary compact" onClick={() => setImageViewMode(STORY_IMAGE_MODE.hidden)}>{translateStoryText('journal.hideControls')}</button>
        <button class="compact" onClick={() => setImageViewMode(STORY_IMAGE_MODE.normal)}>{translateStoryText('journal.returnStory')}</button>
      </div>}
    </dialog>}
    {!screen.readingTurns?.length && screen.narration && <p class="story-narration">{screen.narration}</p>}
    {currentStoryScreen.line && <div class="story-dialogue-turn" ref={dialogueTurnReference}>
      {visibleLines.length > 1 && <div ref={previousLines} class="story-recent-lines">
        {visibleLines.slice(0, -1).map((previous, index) =>
          <p key={index}>{storySpeakerLabel(previous.speaker, heroName ?? translateStoryText('common.heroName'))} {previous.line}</p>)}
      </div>}
      <div class="story-speaker-line">
        {!(hidePortraitOnTextOnly && textOnly) && currentStoryScreen.speaker && currentStoryScreen.speaker !== NARRATOR &&
          (currentStoryScreen.speakerPortrait || currentStoryScreen.speaker !== PROTAGONIST) &&
          <span class="story-speaker-portrait" aria-hidden="true">
            {(!currentStoryScreen.speakerPortrait && renderSpeakerPortrait?.(currentStoryScreen.speaker)) ||
            <img key={currentStoryScreen.speakerPortrait}
              src={currentStoryScreen.speakerPortrait ? imageBaseUrl + currentStoryScreen.speakerPortrait : ANONYMOUS_PORTRAIT} alt="" width="80" height="80"
              onLoad={currentStoryScreen.speakerPortrait ? event => displaySpeakerPortrait(event.currentTarget) : undefined}
              onError={portraitLoadEvent => { portraitLoadEvent.currentTarget.hidden = true; }} />}
            {currentStoryScreen.speakerPortrait && <canvas key={currentStoryScreen.speakerPortrait + "-background"} hidden />}
          </span>}
        <div>{storySpeakerLabel(currentStoryScreen.speaker, heroName ?? translateStoryText('common.heroName'))}
          <p>{currentStoryScreen.line}</p></div>
      </div>
    </div>}
    {!turn && children}
  </>;
}
