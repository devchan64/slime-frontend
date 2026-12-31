// 2160×1080 원화의 얼굴 중심을 기준으로 180px 정사각형만 노출한다.
const STORY_CHARACTER_PORTRAITS = {
  'player.garamStory': [570, 326],
  'app.trace': [230, 337],
  'app.saenyeok': [1242, 292],
  'app.meari': [905, 328],
  'app.feinn': [1920, 263],
  'app.signa': [1580, 310],
} as const;

export function StoryCharacterPortrait({story}: {story: keyof typeof STORY_CHARACTER_PORTRAITS}) {
  const [x, y] = STORY_CHARACTER_PORTRAITS[story];
  return <span aria-hidden="true" class="story-face" style={{
    backgroundPosition: ((x - 90) / 1980 * 100) + '% ' + ((y - 90) / 900 * 100) + '%',
  }} />;
}
