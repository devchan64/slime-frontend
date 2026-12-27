export const BAG_USE_ACTION: Readonly<{restoreHp: 'RESTORE_HP'; placeMarker: 'PLACE_MARKER'}>;
export const PERSONAL_MARKER_KIND: Readonly<{route: 'ROUTE'; light: 'LIGHT'}>;
export function isPersonalMarkerKind(receivedMarkerKind: unknown): boolean;
export function hasValidBagAction(currentBagItem: Record<string, unknown>, options?: {exactFields?: boolean}): boolean;
