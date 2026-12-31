import {openReading, type ReadingPlayback} from '@slime/engine/story';
import {useState} from 'preact/hooks';
import type {CharacterStep, StoryReadingBookmark} from '../client/characterStoryStep';
import {fieldStoryScreen} from '../client/fieldStoryScreen';
import {TRACE_SEASON} from '../client/worldSeriesContract';
import {fieldSpeakerPortrait} from './fieldSpeakerPortrait';
import {StoryScreenPlayer} from './StoryScreenPlayer';
import {STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';
import {useTranslation} from '../i18n';
import {fieldOverview} from './fieldStoryArt';

export function FieldStoryReader({step,hero,mapId,mapName,disabled,submit,bookmark,playback,readingKey}:{
  step:CharacterStep; hero:string; mapId:string; mapName:string; disabled:boolean;
  submit:(action:string)=>void; bookmark?:StoryReadingBookmark; playback?:ReadingPlayback; readingKey:string;
}) {
  const {t}=useTranslation();
  const reading=openReading(readingKey,{memory:bookmark,playback});
  const [page]=useState(()=>reading.restore());
  const options=step.action
    ? [...(step.options ?? []),{id:step.action,label:step.traceAction ?? t('journal.traceAdvance')}]
    : step.options;
  const screen=fieldStoryScreen({...step,options});
  const art=fieldOverview[mapId];
  // 트레이스의 기존 진행 응답에는 characterStory가 없고, 다른 필드 대본은 편 ID를 보낸다.
  const storyId = step.characterStory ?? TRACE_SEASON;
  return <StoryScreenPlayer currentStoryScreen={screen} heroName={hero} actionsAreDisabled={disabled}
      renderSpeakerPortrait={storySpeakerName => fieldSpeakerPortrait(storyId, storySpeakerName)}
      imageBaseUrl={screen.propImage || screen.finalPropImage || screen.readingTurns?.some(turn => turn.propImage) ? import.meta.env.VITE_API_BASE_URL || "" : ""}
      initialReadingPage={page} onReadingPageChange={reading.save} onPlaybackChange={reading.save}
      readingPlayback={playback} allowAutomaticPlayback={!!step.requestId}
      fallbackIllustration={art ? {url:art,alt:mapName,kind:'scene'} : undefined}
      onStoryAction={action=>{
        if (options?.some(option=>option.id===action)) submit(action);
      }}>
      {step.status===STORY_PLAYBACK_STATUS.completed && <strong>{t('journal.completed')}</strong>}
    </StoryScreenPlayer>;
}
