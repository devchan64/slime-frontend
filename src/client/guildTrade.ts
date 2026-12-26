export type GuildMaterialCatalog={playerVersion:number;policyVersion:number;maximumQuantity:number;items:{materialId:string;quantity:number;unitPriceP:number;nameTranslations:{ko:string;en:string}}[]};
export type GuildMaterialQuote={playerVersion:number;policyVersion:number;materialId:string;quantity:number;unitPriceP:number;totalPriceP:number;maximumQuantity:number};
export {parseGuildMaterialCatalog,parseGuildMaterialQuote,validateGuildSaleReceipt,parseCitizenshipPriceQuote,canUseCitizenshipQuote,validateCitizenshipPurchaseReceipt} from './guild-trade-validation.mjs';
