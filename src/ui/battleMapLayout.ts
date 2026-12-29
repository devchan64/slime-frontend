// 지도 카드의 위아래 테두리 2px과 상태바 앞의 여백 8px을 남긴다.
export function battleMapMaxWidth(top: number, bottom: number) {
  const canvasHeight = Math.max(0, bottom - top - 8 - 2);
  return Math.floor(canvasHeight * 4 / 3) + 2;
}

export function observeBattleMapLayout(canvas: HTMLElement) {
  const card = canvas.closest<HTMLElement>('.battle-map-card');
  const world = card?.closest<HTMLElement>('.world.is-battle');
  const shell = world?.closest('.world-shell');
  const footer = shell?.querySelector(':scope > footer');
  if (!card || !world || !shell || !footer) return;

  const measure = () => {
    // 전투 기록을 스크롤해도 최초 표시 위치를 기준으로 크기를 유지한다.
    const top = card.getBoundingClientRect().top + window.scrollY + world.scrollTop;
    // 결정타와 결과 카드 사이에는 패널이 사라져 상태바 위치가 움직일 수 있다.
    // 상태바 이동으로 전장이 축소되지 않도록 화면 높이에서 상태바 높이만 뺀다.
    const bottom = window.innerHeight - footer.getBoundingClientRect().height;
    const width = battleMapMaxWidth(top, bottom) + 'px';
    if (card.style.maxWidth !== width) card.style.maxWidth = width;
  };
  const observer = new ResizeObserver(measure);
  for (const element of shell.querySelectorAll(':scope > header, :scope > .result, .is-battle > .world-title, :scope > footer')) {
    observer.observe(element, {box: 'border-box'});
  }
  window.addEventListener('resize', measure);
  measure();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', measure);
    card.style.removeProperty('max-width');
  };
}
