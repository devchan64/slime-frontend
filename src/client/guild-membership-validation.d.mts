export type GuildMembershipSummary = {guildId:'adventurers-guild';playerId:string;certificateStatus:'ISSUED'};
export function validateGuildMembership(currentMembershipValue:unknown,currentPlayerIdentifier:string):GuildMembershipSummary|null|undefined;
