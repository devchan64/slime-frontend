const PREVIOUS_LINE_LIMIT = 2;

export type ReadLine = {sceneId:string; key:string; speaker?:string; line:string};

// 실제로 표시된 줄만 보관한다. 선택·이동·전투 화면에서는 대화가 끊어진다.
export function recentStoryLines(history:readonly ReadLine[], current?:ReadLine):ReadLine[] {
  if (!current) return [];
  const last = history.at(-1);
  if (last?.sceneId !== current.sceneId) return [current];
  if (last.key === current.key) return [...history];
  return [...history.slice(-PREVIOUS_LINE_LIMIT), current];
}
