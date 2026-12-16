// 지도 카드의 위아래 테두리 2px과 상태바 앞의 여백 8px을 남긴다.
export function battleMapMaxWidth(top: number, bottom: number) {
  const canvasHeight = Math.max(0, bottom - top - 8 - 2);
  return Math.floor(canvasHeight * 4 / 3) + 2;
}

export function observeBattleMapLayout(canvas: HTMLElement) {
  const card = canvas.closest<HTMLElement>('.battle-map-card');
  const world = card?.closest<HTMLElement>('.world.is-battle');
  const shell = world?.closest('.world-shell');
  const footer = shell?.querySelector('footer');
  if (!card || !world || !shell || !footer) return;

  const measure = () => {
    // 전투 기록을 스크롤해도 최초 표시 위치를 기준으로 크기를 유지한다.
    const top = card.getBoundingClientRect().top + window.scrollY + world.scrollTop;
    const bottom = Math.min(window.innerHeight, footer.getBoundingClientRect().top);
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
