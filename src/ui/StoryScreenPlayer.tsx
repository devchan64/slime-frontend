import type {ComponentChildren} from 'preact';
import {useEffect, useRef, useState} from 'preact/hooks';
import {useTranslation} from '../i18n';

// 한 화면만 받아 재생한다. 다음 장면·분기와 저장 위치는 호출자가 결정한다.
export type StoryPlaybackScreen = {
  sceneId: string;
  beatIndex?: number;
  propImage?: {url: string; alt: string; kind?: 'scene'};
  speaker?: string;
  speakerPortrait?: string;
  line?: string;
  narration?: string;
  readingTurns?: readonly {speaker: string; line: string; speakerPortrait?: string; propImage?: StoryPlaybackScreen['propImage']}[];
  question?: string | null;
  options?: Record<string, string>;
  optionOrder?: readonly string[];
  canSkip?: boolean;
};

export function storySpeakerLabel(currentSpeakerName: string | undefined, playerDisplayName: string) {
  if (!currentSpeakerName || currentSpeakerName === '지문') return null;
  return <strong>{currentSpeakerName === '주인공' ? playerDisplayName : currentSpeakerName}</strong>;
}

export function StoryScreenPlayer({
  currentStoryScreen: screen, actionsAreDisabled, onStoryAction: submitAction, imageBaseUrl = '',
  primaryStoryAction, beforePrimaryAction, children, allowAutomaticPlayback, fallbackIllustration,
}: {
  currentStoryScreen: StoryPlaybackScreen;
  allowAutomaticPlayback?: boolean;
  fallbackIllustration?: StoryPlaybackScreen['propImage'];
  actionsAreDisabled: boolean;
  onStoryAction: (storyActionId: string) => void;
  imageBaseUrl?: string;
  primaryStoryAction?: {id: string; label: string; disabled?: boolean};
  beforePrimaryAction?: ComponentChildren;
  children?: ComponentChildren;
}) {
  const {t: translateStoryText} = useTranslation();
  // Read the passage before exposing this slot's original line, choice or field action.
  const slot = JSON.stringify([screen.sceneId, screen.beatIndex, screen.narration]);
  const [cursor, setCursor] = useState({slot, page: 0});
  const page = cursor.slot === slot ? cursor.page : 0;
  useEffect(() => {
    if (cursor.slot !== slot) setCursor({slot, page: 0});
  }, [cursor.slot, slot]);
  const turn = screen.readingTurns?.[page];
  const currentStoryScreen: StoryPlaybackScreen = turn
    ? {sceneId: screen.sceneId, beatIndex: screen.beatIndex, propImage: screen.propImage, ...turn}
    : screen;
  const onStoryAction = (action: string) => {
    if (turn) {
      if (action === 'CONTINUE') setCursor({slot, page: page + 1});
      return;
    }
    submitAction(action);
  };
  const storyQuestionHeading = useRef<HTMLHeadingElement>(null);
  const currentScreenImage = currentStoryScreen.propImage ?? fallbackIllustration;
  const currentScreenChoices = currentStoryScreen.options ?? {};
  const orderedChoiceKeys = currentStoryScreen.optionOrder ?? Object.keys(currentScreenChoices);
  const currentChoiceIdentity = JSON.stringify(orderedChoiceKeys);
  useEffect(() => {
    storyQuestionHeading.current?.focus();
  }, [currentStoryScreen.sceneId, currentStoryScreen.beatIndex, currentChoiceIdentity]);

  const [automaticPlaybackEnabled, setAutomaticPlayback] = useState(false);
  const [readingSpeedMultiplier, setReadingSpeed] = useState(1);
  const [imageViewMode, setImageViewMode] = useState<'normal'|'large'|'hidden'>('normal');
  const imageViewerReference = useRef<HTMLDialogElement>(null);
  const dialogueTextReference = useRef<HTMLDivElement>(null);
  const dialogueTurnReference = useRef<HTMLDivElement>(null);
  const lastAutomaticTurn = useRef('');
  const currentTurnKey = JSON.stringify([currentStoryScreen.sceneId,currentStoryScreen.beatIndex,
    page,!!turn,currentStoryScreen.speaker,currentStoryScreen.line]);
  useEffect(() => {
    if (dialogueTextReference.current) dialogueTextReference.current.scrollTop = 0;
    if (imageViewerReference.current?.open) setImageViewMode('normal');
  }, [currentTurnKey]);
  const automaticTurnAllowed = allowAutomaticPlayback && currentStoryScreen.line && !primaryStoryAction &&
    !orderedChoiceKeys.length && imageViewMode === 'normal';
  useEffect(() => {
    if (!automaticTurnAllowed) setAutomaticPlayback(false);
    if (!automaticTurnAllowed || !automaticPlaybackEnabled || actionsAreDisabled || lastAutomaticTurn.current === currentTurnKey) return;
    const readingTimer = window.setTimeout(() => {
      if (document.hidden) { setAutomaticPlayback(false); return; }
      lastAutomaticTurn.current = currentTurnKey;
      onStoryAction('CONTINUE');
    }, (1800 + (currentStoryScreen.line?.length ?? 0)*85)/readingSpeedMultiplier);
    return () => window.clearTimeout(readingTimer);
  }, [currentTurnKey, automaticTurnAllowed, automaticPlaybackEnabled, actionsAreDisabled, readingSpeedMultiplier]);
  useEffect(() => {
    const currentViewer = imageViewerReference.current;
    if (imageViewMode !== 'normal' && currentViewer && !currentViewer.open) currentViewer.showModal();
    if (imageViewMode === 'normal') currentViewer?.close();
  }, [imageViewMode]);
  useEffect(() => {
    const currentDrawer = dialogueTurnReference.current?.closest('dialog');
    if (!currentDrawer) return;
    const handleStoryKey = (event: KeyboardEvent) => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      if (event.defaultPrevented || actionsAreDisabled || event.altKey || event.ctrlKey || event.metaKey ||
          !(event.target instanceof Element) || event.target.closest('button,summary,input,select,textarea,a,details') ||
          imageViewMode !== 'normal' || !['Enter',' '].includes(event.key)) return;
      event.preventDefault();
      setAutomaticPlayback(false);
      onStoryAction('CONTINUE');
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
    {currentScreenImage && <button class="story-image-trigger" aria-label={translateStoryText('journal.enlargeImage')}
      onClick={() => setImageViewMode('large')}>
      <img class={currentScreenImage.kind === 'scene' ? 'story-character-scene' : 'story-prop'}
        src={imageBaseUrl + currentScreenImage.url} alt={currentScreenImage.alt} />
    </button>}
    {currentScreenImage && imageViewMode !== 'normal' && <dialog class="story-image-viewer" ref={imageViewerReference}
      aria-label={currentScreenImage.alt} onCancel={event => {event.preventDefault(); event.stopPropagation(); setImageViewMode('normal');}}>
      <button class="story-image-trigger" aria-label={translateStoryText(imageViewMode === 'hidden' ? 'journal.showControls' : 'journal.hideControls')}
        onClick={() => setImageViewMode(imageViewMode === 'hidden' ? 'large' : 'hidden')}>
        <img src={imageBaseUrl + currentScreenImage.url} alt={currentScreenImage.alt}/>
      </button>
      {imageViewMode === 'large' && <div class="field-menu-actions">
        <button class="secondary compact" onClick={() => setImageViewMode('hidden')}>{translateStoryText('journal.hideControls')}</button>
        <button class="compact" onClick={() => setImageViewMode('normal')}>{translateStoryText('journal.returnStory')}</button>
      </div>}
    </dialog>}
    {!screen.readingTurns?.length && screen.narration && <p class="story-narration">{screen.narration}</p>}
    {currentStoryScreen.line && <div class="story-dialogue-turn" ref={dialogueTurnReference}>
      <div class="story-speaker-line" tabIndex={0} ref={dialogueTextReference}>
        {currentStoryScreen.speaker && currentStoryScreen.speaker !== '지문' &&
          <span class="story-speaker-portrait" aria-hidden="true">
            <svg viewBox="0 0 80 80" fill="currentColor" focusable="false">
              <path d="M12 80v-7q1-11 16-16l4-2v-6q-6-5-7-15c-2-15 4-23 15-23s17 8 15 23q-1 10-7 15v6l4 2q15 5 16 16v7Z" />
              <path d="M14 80v-6q0-9 15-16l11 11 11-11q15 7 15 16v6Z" fill="var(--ui-surface-raised, #18383e)" />
            </svg>
            {currentStoryScreen.speakerPortrait && <img key={currentStoryScreen.speakerPortrait}
              src={imageBaseUrl + currentStoryScreen.speakerPortrait} alt="" width="80" height="80"
              onError={portraitLoadEvent => { portraitLoadEvent.currentTarget.hidden = true; }} />}
          </span>}
        <div>{storySpeakerLabel(currentStoryScreen.speaker, translateStoryText('common.heroName'))}
          <p>{currentStoryScreen.line}</p></div>
      </div>
      <button autoFocus disabled={actionsAreDisabled} onClick={() => {setAutomaticPlayback(false); onStoryAction('CONTINUE');}}>{translateStoryText('journal.nextLine')}</button>
    </div>}
    {automaticTurnAllowed && <div class="field-menu-actions">
      <button class="secondary compact" aria-pressed={automaticPlaybackEnabled} disabled={actionsAreDisabled}
        onClick={() => {lastAutomaticTurn.current = ''; setAutomaticPlayback(!automaticPlaybackEnabled);}}>{translateStoryText('journal.autoPlay')}</button>
      <button class="secondary compact" aria-label={translateStoryText('journal.playbackRate',{rate:readingSpeedMultiplier})}
        onClick={() => setReadingSpeed(readingSpeedMultiplier === 1 ? 1.5 : readingSpeedMultiplier === 1.5 ? 2 : 1)}>{readingSpeedMultiplier}×</button>
    </div>}
    {!turn && children}
    {orderedChoiceKeys.length > 0 && <>
      <h4 ref={storyQuestionHeading} tabIndex={-1}>{currentStoryScreen.question ?? translateStoryText('journal.chooseAction')}</h4>
      <div class="story-screen-choices">{orderedChoiceKeys.map(storyChoiceKey =>
        <button key={storyChoiceKey} disabled={actionsAreDisabled}
          onClick={() => onStoryAction(storyChoiceKey)}>{currentScreenChoices[storyChoiceKey]}</button>)}</div>
    </>}
    {!turn && beforePrimaryAction}
    {!turn && primaryStoryAction && <button disabled={actionsAreDisabled || primaryStoryAction.disabled}
      onClick={() => onStoryAction(primaryStoryAction.id)}>{primaryStoryAction.label}</button>}
    {currentStoryScreen.canSkip && <button class="secondary compact" disabled={actionsAreDisabled}
      onClick={() => onStoryAction('SKIP_DIALOGUE')}>{translateStoryText('journal.skipDialogue')}</button>}
  </>;
}
