import {BagItemIcon} from './BagItemIcon';
import { battleMaterialName } from '../client/battleMaterialName';
import { useTranslation } from '../i18n';
import type { PartyRewardReportData } from '../client/types';
const GUILD_REWARD_RECIPIENT = 'guild';
const PARTY_REWARD_ROLE = {
  initiator: 'initiator',
  supporter: 'supporter',
} as const;

export function PartyRewardReport({ rewardReportData }: { rewardReportData: PartyRewardReportData }) {
  const { t: translateRewardText, locale: selectedLocaleCode } = useTranslation();
  return <section class="party-reward-report">
    <h3>{translateRewardText('battle.distributionTitle')}</h3>
    {rewardReportData.materials.length === 0 && <p>{translateRewardText('battle.noLoot')}</p>}
    {rewardReportData.materials.map(materialReportEntry => <article key={materialReportEntry.materialId}>
      <h4><BagItemIcon kind="material" itemId={materialReportEntry.materialId}/>{battleMaterialName(materialReportEntry, selectedLocaleCode)}</h4>
      <p>{translateRewardText('battle.distributionQuantities', { total: materialReportEntry.quantity, mine: materialReportEntry.mineQuantity })}</p>
      <ul>{materialReportEntry.recipients.map(recipientReportEntry => <li key={recipientReportEntry.id}>
        <span>{recipientReportEntry.name} · {translateRewardText(recipientReportEntry.recipientKind === GUILD_REWARD_RECIPIENT ? 'battle.distributionGuild' : recipientReportEntry.role === PARTY_REWARD_ROLE.initiator ? 'battle.distributionInitiator' : 'battle.distributionSupporter')}</span>
        <strong>×{recipientReportEntry.quantity}</strong>
      </li>)}</ul>
      <details><summary>{translateRewardText('battle.distributionDetails')}</summary>
        <ol>{materialReportEntry.allocations.map(allocationReportEntry => <li key={allocationReportEntry.itemSequence}>
          {translateRewardText('battle.distributionRoll', { sequence: allocationReportEntry.itemSequence,
            face: allocationReportEntry.diceFace,
            name: materialReportEntry.recipients.find(recipientReportEntry => recipientReportEntry.id === allocationReportEntry.recipientId)!.name })}
        </li>)}</ol>
      </details>
    </article>)}
    {rewardReportData.materials.some(materialReportEntry => materialReportEntry.recipients.some(recipientReportEntry => recipientReportEntry.role === PARTY_REWARD_ROLE.supporter && recipientReportEntry.recipientKind !== GUILD_REWARD_RECIPIENT)) &&
      <p class="party-reward-note">{translateRewardText('battle.distributionMailbox')}</p>}
    {rewardReportData.materials.some(materialReportEntry => materialReportEntry.recipients.some(recipientReportEntry => recipientReportEntry.recipientKind === GUILD_REWARD_RECIPIENT)) &&
      <p class="party-reward-note">{translateRewardText('battle.distributionGuildStorage')}</p>}
  </section>;
}
