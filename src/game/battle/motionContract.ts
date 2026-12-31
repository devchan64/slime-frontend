export const BATTLE_PRESENTATION_MOTION = {
  melee: 'melee', ranged: 'ranged', support: 'support', slash: 'slash', thrust: 'thrust',
  pushKick: 'push-kick', heavySlash: 'heavy-slash', risingSlash: 'rising-slash',
  strongStrike: 'strong-strike', parry: 'parry', monster: 'monster', none: 'none',
} as const;
export const BATTLE_HIT_OUTCOME = {guarded: 'guarded', miss: 'miss', immune: 'immune'} as const;

const spectatorMeleeMotions = new Set<string>([
  BATTLE_PRESENTATION_MOTION.melee, BATTLE_PRESENTATION_MOTION.slash,
  BATTLE_PRESENTATION_MOTION.pushKick, BATTLE_PRESENTATION_MOTION.heavySlash,
  BATTLE_PRESENTATION_MOTION.risingSlash, BATTLE_PRESENTATION_MOTION.thrust,
  BATTLE_PRESENTATION_MOTION.strongStrike, BATTLE_PRESENTATION_MOTION.parry,
]);

export function isSpectatorMeleeMotion(currentSceneMotion: string) {
  return spectatorMeleeMotions.has(currentSceneMotion);
}
