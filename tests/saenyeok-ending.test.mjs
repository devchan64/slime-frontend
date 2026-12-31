import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  entryPoints: ['src/ui/PlayerSelectionCard.tsx'], bundle: true, write: false, format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'card-fixtures', setup(builder) {
    builder.onResolve({filter: /^(\.\.\/i18n|\.\/PlayerIdlePortrait|\.\/PlayerDeparture)$/},
      ({path}) => ({path, namespace: 'fixture'}));
    builder.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useTranslation = () => ({t: key => key, locale:'ko'});
      export const PlayerIdlePortrait = () => null;
      export const PlayerDeparture = () => null;
    `}));
  }}],
});
const {PlayerSelectionCard} = await import('data:text/javascript;base64,' +
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const ending = {
  achievementSeasonId:'saenyeok', worldSeries:{seasonId:'saenyeok', qualified:true},
  storyPrologue:{characterStory:'saenyeok', status:'COMPLETED', traceJourney:{endingReached:true},
    traceLines:[{text:'마지막 대사'}]},
};

function guidance(player) {
  const card = PlayerSelectionCard({currentPlayerState:player});
  return card.props.children[0].props.children[1].props.children.at(-1).props.children;
}

test('새녘 본편의 완결 후 재접속에도 마지막 대사 재열람을 안내한다', () => {
  assert.equal(guidance(ending), 'app.saenyeokEndingRead');
  assert.equal(guidance(JSON.parse(JSON.stringify(ending))), 'app.saenyeokEndingRead');
});

test('완결 전이나 검수 중, 다른 편과 오픈월드에서는 기존 안내를 유지한다', () => {
  for (const change of [
    {status:'WAIT_INPUT'}, {traceJourney:{endingReached:false}}, {traceReview:true},
    {traceTravel:true}, {traceLines:[]}, {characterStory:'feinn'},
  ]) {
    assert.equal(guidance({...ending, storyPrologue:{...ending.storyPrologue,...change}}), 'app.continueAdventure');
  }
  for (const change of [
    {storyPrologue:null}, {regionReviewActive:true}, {developerStoryReplayActive:true},
    {worldSeries:{seasonId:'saenyeok',qualified:false}}, {openWorldOnly:true}, {playMode:'WORLD_STORY'},
    {achievementSeasonId:'trace'}, {achievementSeasonId:'initial'}, {achievementSeasonId:'feinn'},
  ]) {
    assert.equal(guidance({...ending,...change}), 'app.continueAdventure');
  }
});
