export function guildFacilityPaths(currentFacilityIdentifier:string): {
  materials:string;
  materialQuote(selectedMaterialIdentifier:string, selectedSaleQuantity:number|string):string;
  materialSales:string;
  citizenshipQuote:string;
  citizenshipPurchases:string;
  registration:string;
};
export function guildSaleResultPath(originalRequestIdentifier:string):string;
export function travelerPermitPaths(currentGuardIdentifier:string): {quote:string;barter:string;purchases:string};
