/** Havok sorts what can touch what by these. Vehicles never touch the land through Havok: their own tyres do that. */
export const LAYER = { land: 1, thing: 2, vehicle: 4 } as const;
