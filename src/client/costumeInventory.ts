import {type CostumeCatalogEntry} from './costumeCatalog';
export type OwnedCostumeEntry=CostumeCatalogEntry&{source:'parcel'|'shop';acquiredAt:number};
export type CostumeInventoryPage={playerVersion:number;defaultCostumeId:string;entries:OwnedCostumeEntry[]};
export {parseCostumeInventory} from './costume-inventory-validation.mjs';
