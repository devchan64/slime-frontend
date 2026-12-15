import { useTranslation } from '../i18n';
const TYPES = [
  { kind: "grass", icon: "⋎" },
  { kind: "dew", icon: "≈" },
  { kind: "flowers", icon: "✿" },
  { kind: "road", icon: "─" },
] as const;

export function TerrainLegend() {
  const { t } = useTranslation();
  return <div class="terrain-legend" aria-label={t('field.legend')}>
    {TYPES.map(({ kind, icon }) => <span key={kind}><b class={`legend-${kind}`} aria-hidden="true">{icon}</b>{t(`field.${kind}`)}</span>)}
    <small>{t('field.guidance')}</small>
  </div>;
}
