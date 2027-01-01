// 시트의 행 순서와 실제 그림 사이의 여백을 기준으로 한다.
const SKILL_ROWS: readonly (readonly string[])[] = [
  ['literacy', 'mathematics', 'science', 'speaking', 'commerce'],
  ['physical_activity', 'longsword_technique', 'escort_tactics', 'first_aid', 'healing_magic'],
  ['fire_magic', 'ice_magic', 'scouting', 'hunting', 'monster_lore'],
  ['monster_dissection', 'mineral_exploration', 'treasure_exploration', 'byeorakgaji', 'dalmaji'],
  ['galdaechum', 'hanjulgi', 'seongmunjigi', 'ttangullim', 'yeoul'],
];
const COLUMN_EDGES = [0, 258, 499, 753, 995, 1254];
const ROW_EDGES = [0, 259, 505, 750, 987, 1254];

function backgroundAxis(edges: number[], index: number) {
  const total = edges[edges.length - 1];
  const size = edges[index + 1] - edges[index];
  return { scale: total / size * 100 + '%', position: edges[index] / (total - size) * 100 + '%' };
}

export const skillIconStyles = new Map(SKILL_ROWS.flatMap((row, y) => row.map((id, x) => {
  const horizontal = backgroundAxis(COLUMN_EDGES, x);
  const vertical = backgroundAxis(ROW_EDGES, y);
  return [id, {
    backgroundSize: horizontal.scale + ' ' + vertical.scale,
    backgroundPosition: horizontal.position + ' ' + vertical.position,
  }] as const;
})));

// 기존 시트 좌표는 유지하고 보호막과 균열을 작은 크기에서도 모양으로 구분한다.
const supportIcons = {
  enhancement_magic: `<path d="M22 4 38 10V21Q37 32 22 40Q7 32 6 21V10Z" fill="#124c62" stroke="#f3d297" stroke-width="2"/>
    <path d="M22 8 34 13V21Q33 30 22 36Z" fill="#267d91"/>
    <path d="M22 10 25 19 33 22 25 25 22 34 19 25 11 22 19 19Z" fill="#91ffff"/>
    <path d="M22 16 26 22 22 28 18 22Z" fill="#fffde7"/>`,
  weakening_magic: `<path d="M20 4 6 10V21Q7 30 18 37L15 26 21 20 15 14Z" fill="#623683" stroke="#e0b0ff" stroke-width="2"/>
    <path d="M28 6 38 10V21Q37 31 24 39L27 27 23 24 30 18 24 13Z" fill="#45265f" stroke="#bb81f0" stroke-width="2"/>
    <path d="M27 2 16 16 22 20 15 29 21 27 20 41 27 24 22 23 29 17 23 13Z" fill="#ffc18b"/>`,
};
for (const [skillId, paths] of Object.entries(supportIcons)) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">'+paths+'</svg>';
  const style = {backgroundImage:'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")',
    backgroundSize:'100% 100%', backgroundPosition:'center'};
  skillIconStyles.set(skillId, style);
}
