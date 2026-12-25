import { useTranslation } from '../i18n';
import {depotBattleName} from './depotLocation';

const TYPES = [
  { kind: "grass", icon: "⋎" },
  { kind: "dew", icon: "≈" },
  { kind: "flowers", icon: "✿" },
  { kind: "road", icon: "─" },
] as const;

export function TerrainLegend({storySceneId}:{storySceneId?:string} = {}) {
  const { t } = useTranslation();
  const room = depotBattleName(storySceneId);
  if (room) return <div class="terrain-legend" aria-label={t('field.legend')}>
    <span>{t(room)}</span>
    <small>{t('battle.depotFloorHelp')}</small>
  </div>;
  return <div class="terrain-legend" aria-label={t('field.legend')}>
    {TYPES.map(({ kind, icon }) => <span key={kind}><b class={`legend-${kind}`} aria-hidden="true">{icon}</b>{t(`field.${kind}`)}</span>)}
    <small>{t('field.guidance')}</small>
  </div>;
}
