import type {NpcQuestEntry} from './npc-dialogue-validation.mjs';
import type {TimedEventEntry} from './timed-event-validation.mjs';

const READY = 'ready';
const LOCAL = 'local';
const MAIN = 'main';

export const preferenceLabels = {
  [READY]:'guild.preferReady',
  [LOCAL]:'guild.preferLocal',
  [MAIN]:'guild.preferMain',
  random:'guild.preferRandom',
  season:'guild.preferSeason',
} as const;
export type GuildPreference = keyof typeof preferenceLabels;
export const guildPreferences = Object.keys(preferenceLabels) as GuildPreference[];

export function matchesPreference(entry:NpcQuestEntry|TimedEventEntry, cityId:string|undefined,
                                  preferences:GuildPreference[] = []) {
  if (!entry.action) return false;
  return preferences.some(option=>{
    switch (option) {
      case READY: return entry.canExecute;
      case LOCAL: return !!cityId && entry.destination?.cityId === cityId;
      case MAIN: return !('offerId' in entry);
      default: return 'offerId' in entry && entry.type === option;
    }
  });
}
