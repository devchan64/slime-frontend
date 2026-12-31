import {interviewScreen} from '../client/saenyeokInterviews';
import {openReading, type ReadingPlayback} from '@slime/engine/story';
import {useState} from 'preact/hooks';
import type {CharacterStep, StoryReadingBookmark} from '../client/characterStoryStep';
import {fieldStoryScreen} from '../client/fieldStoryScreen';
import {FEINN_SEASON, SAENYEOK_SEASON, TRACE_SEASON} from '../client/worldSeriesContract';
import {fieldSpeakerPortrait} from './fieldSpeakerPortrait';
import {StoryScreenPlayer} from './StoryScreenPlayer';
import {STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';
import {useTranslation} from '../i18n';
import {fieldOverview} from './fieldStoryArt';

export function FieldStoryReader({justSubmitted,step,hero,mapId,mapName,disabled,submit,bookmark,playback,readingKey}:{
  justSubmitted?:boolean; step:CharacterStep; hero:string; mapId:string; mapName:string; disabled:boolean;
  submit:(action:string)=>void; bookmark?:StoryReadingBookmark; playback?:ReadingPlayback; readingKey:string;
}) {
  const {t}=useTranslation();
  const reading=openReading(readingKey,{memory:bookmark,playback});
  const options=step.action
    ? [...(step.options ?? []),{id:step.action,label:step.traceAction ?? t('journal.traceAdvance')}]
    : step.options;
  const screen=interviewScreen(step, fieldStoryScreen({...step,options}), t);
  const completedEnding = step.characterStory === SAENYEOK_SEASON &&
    step.status === STORY_PLAYBACK_STATUS.completed && step.traceJourney?.endingReached &&
    !step.traceReview && !options?.length;
  const turns = screen.readingTurns ?? [];
  const [replay, setReplay] = useState(0);
  const [page]=useState(()=>{
    if (completedEnding && justSubmitted) return turns.length;
    const savedReadingPage = reading.restore();
    const endingLineCount = screen.readingTurns?.length ?? 0;
    // 완결 대사를 다 읽고 창을 다시 열 때만 처음으로 돌아간다.
    if (step.characterStory === SAENYEOK_SEASON && step.status === STORY_PLAYBACK_STATUS.completed &&
        step.traceJourney?.endingReached && !step.traceReview && !options?.length &&
        endingLineCount > 0 && savedReadingPage === endingLineCount) return 0;
    return savedReadingPage;
  });
  const last = turns.at(-1);
  if (completedEnding && last) {
    screen.finalPropImage = last.propImage;
    screen.finalTextOnly = last.textOnly;
  }
  const art=fieldOverview[mapId];
  // 트레이스의 기존 진행 응답에는 characterStory가 없고, 다른 필드 대본은 편 ID를 보낸다.
  const storyId = step.characterStory ?? TRACE_SEASON;
  const hasTraceIllustration = storyId === TRACE_SEASON && !!step.traceLines?.some(line => line.propImage);
  return <StoryScreenPlayer key={replay} currentStoryScreen={screen} heroName={hero} actionsAreDisabled={disabled}
      hidePortraitOnTextOnly={storyId === FEINN_SEASON || (storyId === TRACE_SEASON && !!step.textOnly)}
      renderSpeakerPortrait={storySpeakerName => fieldSpeakerPortrait(storyId, storySpeakerName)}
      imageBaseUrl={screen.propImage || screen.finalPropImage || screen.readingTurns?.some(turn => turn.propImage) ? import.meta.env.VITE_API_BASE_URL || "" : ""}
      initialReadingPage={replay ? 0 : page} onReadingPageChange={reading.save} onPlaybackChange={reading.save}
      readingPlayback={playback} waitForIllustration={storyId === SAENYEOK_SEASON || hasTraceIllustration} allowAutomaticPlayback={!!step.requestId}
      fallbackIllustration={art ? {url:art,alt:mapName,kind:'scene'} : undefined}
      onStoryAction={action=>{
        if (options?.some(option=>option.id===action)) submit(action);
      }}>
      {step.status===STORY_PLAYBACK_STATUS.completed && <strong>{t('journal.completed')}</strong>}
      {completedEnding && last && <>
        <p>{last.line}</p>
        <button disabled={disabled} onClick={() => {
          reading.save(0);
          setReplay(replay + 1);
        }}>{t('journal.readEndingAgain')}</button>
      </>}
    </StoryScreenPlayer>;
}
