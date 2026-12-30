import {WORLD_TRAINING_STAFF} from '../client/worldSeriesContract';

// 작은 슬롯에서도 재질과 외곽선이 구분되도록 같은 광원과 테두리를 쓴다.
function thumbnail(light: string, mid: string, dark: string, shape: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs><radialGradient id="paint" cx="32%" cy="21%" r="82%">
      <stop stop-color="${light}"/><stop offset=".56" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
    </radialGradient></defs>
    <ellipse cx="32" cy="54" rx="24" ry="5" fill="#061718" opacity=".42"/>
    <g stroke="#281f22" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="url(#paint)">${shape}</g>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export const itemThumbnails = new Map([
  [WORLD_TRAINING_STAFF, thumbnail('#ffdc8d','#bd763b','#673420',`
    <g transform="rotate(42 32 32)">
      <path d="M29 63L28 14Q20 3 29 0Q40 -4 39 9L36 15L35 63Q32 67 29 63Z"/>
      <path d="M30 58L30 18M27 8Q26 3 32 3" stroke="#ffdf9b" fill="none"/>
      <path d="M27 13L37 12L37 18L27 19Z" fill="#429c94"/>
      <path d="M28 15L35 14" stroke="#99ead4"/>
      <path d="M36 16Q46 15 49 24L44 22L42 26Q42 20 36 18Z" fill="#47b8ac"/>
      <path d="M27 35L37 34L36 48L28 49Z" fill="#663d2f"/>
      <path d="M29 37L35 39M29 41L35 43M29 45L34 47" stroke="#da9f5e"/>
      <path d="M28 59L36 58L36 63Q32 67 28 63Z" fill="#b47b46"/>
    </g>`)],
  ['snail-mucus', thumbnail('#e6ffdc','#66dbb3','#166364',`
    <path d="M8 43Q10 37 19 36C26 31 24 17 38 8C34 23 50 24 49 36C67 40 59 53 43 54C34 60 2 56 8 43Z"/>
    <path d="M13 44Q19 39 22 40M26 32Q27 24 32 21M28 51Q38 54 44 49" stroke="#eaffda" stroke-width="3" fill="none"/>
    <circle cx="15" cy="24" r="5"/><circle cx="42" cy="36" r="3" fill="#c6ffe1" stroke="none"/>`)],
  ['poison-cap', thumbnail('#ffb9cd','#bf448b','#512263',`
    <path fill="#f0d496" d="M26 28Q33 41 20 51Q26 60 42 53Q35 40 39 27Z"/>
    <path d="M5 33Q8 21 23 10Q33 2 45 16L59 32Q57 42 33 38Q8 43 5 33Z"/>
    <path d="M11 35Q31 26 53 35Q31 41 11 35Z" fill="#772649"/>
    <g stroke="none" fill="#fff0bf"><ellipse cx="25" cy="16" rx="5" ry="3"/><circle cx="16" cy="26" r="3"/><circle cx="39" cy="22" r="4"/><circle cx="49" cy="28" r="2"/></g>
    <path d="M30 40L28 49" stroke="#b27950"/>`)],
  ['snail-shell', thumbnail('#fff0b8','#d89352','#733e2b',`
    <path d="M12 47C0 30 14 6 35 8C55 8 61 27 54 40L60 49Q53 58 37 52Q23 59 12 47Z"/>
    <path d="M38 51C15 57 5 27 24 19C45 9 54 39 36 42C21 45 21 24 34 28Q40 30 34 35" stroke="#7c422e" stroke-width="3" fill="none"/>
    <path d="M13 24Q19 12 33 12M23 24L27 21M19 37Q16 31 19 28" stroke="#ffe7ad" stroke-width="3" fill="none"/>
    <path d="M42 50Q47 38 56 41L60 49Q54 54 42 50Z" fill="#462b27" stroke="#efb56d"/>`)],
  ['hunting-knife', thumbnail('#fffef4','#c0dbe2','#53788c',`
    <path d="M19 37L55 5Q57 26 29 45Z"/><path d="M27 40L51 14Q46 29 30 42" fill="#f6ffff" stroke="none"/>
    <path d="M8 50L21 36L28 44L15 58Q6 59 8 50Z" fill="#92512e"/>
    <path d="M15 35L19 31L34 46L30 50Z" fill="#efba60"/>
    <path d="M13 47L19 53M17 43L23 49M9 52L14 57" stroke="#edbc7c"/>`)],
  ['capture-snare', thumbnail('#fff4bd','#da9b4f','#795036',`
    <g fill="none"><path id="loop" d="M49 53C22 45 11 12 34 10C61 7 65 44 25 49C6 52 4 25 18 20C37 13 46 52 11 55" stroke-width="9"/>
    <use href="#loop" stroke="#c18a49" stroke-width="6"/><use href="#loop" stroke="#ffe1a1" stroke-dasharray="3 4" stroke-width="3"/></g>
    <path d="M31 38L39 33L46 44L37 50Z"/><path d="M35 39L41 35M37 43L43 39" stroke="#fff0ba"/>`)],
  ['folding-trap', thumbnail('#fff8db','#aabac0','#46516b',`
    <path d="M5 39L32 26L59 39L33 56Z" fill="#91613c"/><path d="M6 38L10 19L16 26L22 15L26 23L33 12L36 30Z"/>
    <path d="M58 38L55 20L49 28L44 17L40 24L33 12L34 30Z"/>
    <path d="M6 38L33 49L59 38L57 45L33 59L7 45Z"/><ellipse cx="33" cy="37" rx="10" ry="5" fill="#e9aa51"/>
    <path d="M12 33L30 24M39 26L54 34" stroke="#e8f6ff"/>`)],
]);
