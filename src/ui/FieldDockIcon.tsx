const paths = {
  flag: 'M5 21V4Q9 1 14 4T21 4V14Q17 17 12 14T5 14',
  paw: 'M6 15Q12 5 18 15Q22 23 12 20Q2 23 6 15Z M4 9a1 1 0 1 0 0 .1 M9 5a1 1 0 1 0 0 .1 M15 5a1 1 0 1 0 0 .1 M20 9a1 1 0 1 0 0 .1',
  nearby: 'M12 3a9 9 0 1 0 .1 0M16 8l-2.5 5.5L8 16l2.5-5.5Z',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15',
  player: 'M12 3a4 4 0 1 0 .1 0M4 21v-2a8 6 0 0 1 16 0v2Z',
  bag: 'M9 6V5a3 3 0 0 1 6 0v1M5 21V10a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v11ZM8 21v-7h8v7M9 10h6',
  chat: 'M3 4h18v13H10l-6 4v-4H3ZM7 9h10M7 13h6',
  channel: 'M3 7h17l-4-4M21 17H4l4 4',
  menu: 'M4 6h16M4 12h16M4 18h16',
};

export function FieldDockIcon({name}: {name:keyof typeof paths}) {
  return <svg class="field-dock-icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <path d={paths[name]}/>
  </svg>;
}
