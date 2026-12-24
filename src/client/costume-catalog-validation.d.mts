export type CostumeCatalogEntry = {
    costumeId: string;
    version: number;
    designId: string;
    designVersion: number;
    ageVerificationRequired?: boolean;
    minimumRequiredAge?: number | null;
    nameTranslations: Record<'ko' | 'en', string>;
    descriptionTranslations: Record<'ko' | 'en', string>;
};
export type CostumeCatalogPage = {
    version: 2;
    defaultCostumeId: string;
    entries: CostumeCatalogEntry[];
};
export declare function parseCostumeCatalog(currentResponseValue: unknown): CostumeCatalogPage;
