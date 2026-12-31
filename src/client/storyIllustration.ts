type PicturePage<T> = {finalTextOnly?: boolean; finalPropImage?: T; textOnly?: boolean; propImage?: T};

// 계속 버튼과 합친 마지막 발화도 앞 발화와 같은 규칙을 쓴다. 초상화는 재생기가 별도로 결정한다.
export function storyIllustration<T>(screen: PicturePage<T>, turn?: PicturePage<T> | null, fallback?: T) {
  const override = turn ? turn.propImage : screen.finalPropImage;
  const hidden = turn ? turn.textOnly : screen.finalTextOnly;
  const textOnly = hidden === true || (override == null && screen.textOnly === true);
  const image = textOnly ? undefined : override ?? screen.propImage ?? fallback;
  return {textOnly, image};
}
