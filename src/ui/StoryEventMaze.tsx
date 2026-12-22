import scenery from '../game/terrain/scenery.asset-list.yaml';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';

type Maze = NonNullable<NonNullable<State['me']['storyPrologue']>['eventMaze']>;
const directions = [
  ['N', '↑', 2, 1, 'journal.mazeNorth'], ['W', '←', 1, 2, 'journal.mazeWest'],
  ['E', '→', 3, 2, 'journal.mazeEast'], ['S', '↓', 2, 3, 'journal.mazeSouth'],
] as const;

export function StoryEventMaze({maze, disabled, move}: {
  maze: Maze; disabled: boolean; move: (action:string) => Promise<void>;
}) {
  const {t} = useTranslation();
  const unit = 24;
  return <section class="story-scene">
    <strong aria-live="polite">{maze.hint}</strong>
    <svg role="img" aria-label={t('journal.mazeKey')} style={{width:'100%', maxHeight:'35vh'}}
      viewBox={`0 -6 ${maze.rows[0].length * unit} ${maze.rows.length * unit + 6}`}>
      {maze.rows.map((row, y) => [...row].map((tile, x) => {
        const elevation = maze.elevations?.[y]?.[x] ?? (tile === '#' ? 2 : 0);
        const lift = elevation * 3;
        return <g key={x+'-'+y} transform={`translate(${x*unit} ${y*unit})`}>
          <rect width="24" height="24" fill="#48636a"/>
          {lift > 0 && <g transform={`translate(0 ${-lift})`}>
            <rect width="24" height={24+lift} rx="2" fill="#10252d"/>
            <rect x="0.5" y="0.5" width="23" height="23" rx="2" fill="#263f49" stroke="#59717a"/>
            <path d="M2 2 H22" stroke="#849aa1"/>
          </g>}
          {tile === maze.target && <path d="M12 2 L22 12 L12 22 L2 12 Z" fill="#ffd16b" stroke="#694925"/>}
          {x === maze.x && y === maze.y && <circle cx="12" cy="12" r="8" fill="#57f3d1" stroke="#092229" strokeWidth="2"/>}
        </g>;
      }))}
      {maze.partitions?.map(([x, y]) =>
        <image key={x+'-'+y} href={scenery.town_low_fence_v1}
          x={x*unit} y={y*unit-3} width={unit} height={unit} />)}
    </svg>
    <small>{t('journal.mazeKey')}</small>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3, 48px)',gap:4,justifyContent:'center'}}>
      {directions.map(([dir, arrow, column, row, label]) =>
        <button key={dir} style={{gridColumn:column,gridRow:row,height:48,padding:0,fontSize:24}}
          disabled={disabled || !maze.moves[dir]} aria-label={t(label)}
          onClick={() => void move(maze.moves[dir])}>{arrow}</button>)}
    </div>
  </section>;
}
