import type {GuildRecruitmentPage} from './guildRecruitment';
export const GUILD_RECRUITMENT_PATH: string;
export function guildRegistrationPath(currentFacilityIdentifier: string): string;
export function parseGuildRecruitmentPage(currentResponseValue:unknown,minimumPlayerVersion?:number):GuildRecruitmentPage;
export function validateGuildRegistrationResult(currentResponseValue:unknown,currentCityIdentifier:string,currentRegistrationEnabled:boolean):void;
