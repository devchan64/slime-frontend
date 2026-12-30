export function hasExplorationSkill(currentOptionRecord: {skillAvailable?: boolean; range: number}): boolean;
export function validateExplorationResult(currentResultRecord: unknown,currentMapIdentifier:string,currentResourceKind:string,currentTargetPosition:{column:number;row:number}): {succeeded:boolean;fpCost:number;nextAttemptAt:number;reward:null|{kind:string;itemId?:string;quantity?:number;amountP?:number}};
export function describeExplorationReward(currentResultRecord:ReturnType<typeof validateExplorationResult>,currentBagItems:unknown,currentLocaleCode?:string):string;
export const MINERAL_RESOURCE_KIND: 'mineral';
export function needsExplorationCardHint(currentExplorationOptions: Record<string, {skillAvailable?: boolean; skillId: string}>, currentPlayerSkills: Record<string, number>): boolean;
