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
      viewBox={`0 0 ${maze.rows[0].length * unit} ${maze.rows.length * unit}`}>
      {maze.rows.map((row, y) => [...row].map((tile, x) =>
        <g key={x+'-'+y} transform={`translate(${x*unit} ${y*unit})`}>
          <rect width="24" height="24" fill={tile === '#' ? '#10252d' : '#48636a'}/>
          {tile === '#' && <rect x="1" y="1" width="22" height="20" rx="3" fill="#203b44" stroke="#335059"/>}
          {tile === maze.target && <path d="M12 2 L22 12 L12 22 L2 12 Z" fill="#ffd16b" stroke="#694925"/>}
          {x === maze.x && y === maze.y && <circle cx="12" cy="12" r="8" fill="#57f3d1" stroke="#092229" strokeWidth="2"/>}
        </g>))}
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
