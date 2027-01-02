import {CHARGE_ACTION} from './skillText';
import {ATTACK_SKILL_ID} from './gameContract';

const englishActionNames: Readonly<Record<string, string>> = {
  body_check: 'Body Check', [CHARGE_ACTION]: 'Charge', crouch: 'Crouch', retreat: 'Retreat',
  fire_bolt: 'Ember Bolt', fire_lance: 'Fire Lance', fire_burst: 'Focused Flame',
  ice_shard: 'Ice Shard', ice_lance: 'Ice Lance', ice_piercer: 'Piercing Icicle',
  healing_weave: 'Wound Weave', healing_mend: 'Close Wounds', healing_restore: 'Restore Life',
  weakening_magic_1: 'Sap Strength', weakening_magic_2: 'Suppress Strength', weakening_magic_3: 'Seal Strength',
  enhancement_magic_1: 'Weave Barrier', enhancement_magic_2: 'Wrap Barrier', enhancement_magic_3: 'Harden Barrier',
  hunting_strike: 'Subdue Prey', hunting_ambush: 'Ambush', hunting_draining_bite: 'Devouring Bite',
  escort_protect: 'Protect', escort_rally_guard: 'Lead Defense', escort_swap_positions: 'Swap Positions',
  longsword_sweep: 'Sweeping Slash', longsword_crushing_cut: 'Crushing Slash',
  [ATTACK_SKILL_ID.longswordGuard]: 'Longsword Guard',
  [ATTACK_SKILL_ID.physicalGuard]: 'Guard',
  [ATTACK_SKILL_ID.longswordParry]: 'Parry',
  [ATTACK_SKILL_ID.longswordPoint]: 'Point the Blade',
  [ATTACK_SKILL_ID.longswordDouble]: 'Turning Slash',
  [ATTACK_SKILL_ID.longswordDisengage]: 'Disengage',
  [ATTACK_SKILL_ID.longswordWindPath]: 'Wind Path',
  [ATTACK_SKILL_ID.longswordReturnWind]: 'Return Wind',
  [ATTACK_SKILL_ID.longswordThrust]: 'Thrust',
  [ATTACK_SKILL_ID.longswordCut]: 'Slash',
  [ATTACK_SKILL_ID.longswordHarassingCut]: 'Harassing Slash',
  [ATTACK_SKILL_ID.longswordGapThrust]: 'Gap Thrust',
  [ATTACK_SKILL_ID.spearThrust]: 'Spear Thrust',
  [ATTACK_SKILL_ID.longswordStrongStrike]: 'Power Strike',
  [ATTACK_SKILL_ID.longswordPushKick]: 'Push Kick',
};

export function localizedActionName(action: {actionId: string; name: string}, locale: string) {
  const translated = englishActionNames[action.actionId];
  return locale === 'en' && typeof translated === 'string' ? translated : action.name;
}
