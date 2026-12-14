import * as bs58module from 'bs58';

/** bs58 v6 ships ESM + CJS with a default export; normalize both shapes. */
type Codec = { encode(b: Uint8Array): string; decode(s: string): Uint8Array };
const mod = bs58module as unknown as Codec & { default?: Codec };
export const base58: Codec = mod.default ?? mod;
