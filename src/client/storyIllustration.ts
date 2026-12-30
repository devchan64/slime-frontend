type PicturePage<T> = {finalTextOnly?: boolean; textOnly?: boolean; propImage?: T};

// 개별 대사의 그림은 단계 기본값보다 우선한다. 대본 전용이면 배경과 초상화를 함께 숨긴다.
export function storyIllustration<T>(screen: PicturePage<T>, turn?: PicturePage<T> | null, fallback?: T) {
  const textOnly = (!turn && screen.finalTextOnly === true) ||
    turn?.textOnly === true || (turn?.propImage == null && screen.textOnly === true);
  const image = textOnly ? undefined : turn?.propImage ?? screen.propImage ?? fallback;
  return {textOnly, image};
}
