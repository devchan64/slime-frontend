import {actionIcons, cardKnowledge, knowledgeIcons} from './playerGrowthIcons';

type IconSource = {knowledgeId: string} | {actionId: string} | {cardId: string};

export function ProgressIcon(source: IconSource) {
  const icon = 'actionId' in source ? actionIcons.get(source.actionId)
    : 'cardId' in source ? knowledgeIcons.get(cardKnowledge.get(source.cardId) ?? '')
    : knowledgeIcons.get(source.knowledgeId);
  return icon ? <span class={`progress-icon ${icon}`} aria-hidden="true" /> : null;
}
