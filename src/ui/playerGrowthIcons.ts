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
