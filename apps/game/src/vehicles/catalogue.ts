/** Every vehicle, engine, gearbox, tyre, surface and part in the game, read from src/data/vehicles/. */
import adapters from '../data/vehicles/adapters.json';
import engines from '../data/vehicles/engines.json';
import gearboxes from '../data/vehicles/gearboxes.json';
import names from '../data/vehicles/names.json';
import parts from '../data/vehicles/parts.json';
import surfaces from '../data/vehicles/surfaces.json';
import tyres from '../data/vehicles/tyres.json';
import vehicles from '../data/vehicles/vehicles.json';
import { named } from './names';
import type { Catalogue } from './types';

/** The catalogue under our own names: what a build made with VITE_NAMES=own shows. */
export const PLAIN = {
  vehicles: vehicles.items, engines: engines.items, gearboxes: gearboxes.items, tyres: tyres.items,
  surfaces: surfaces.items, parts: parts.items, adapters: adapters.items,
} as unknown as Catalogue;

/** The catalogue the game uses, under the cars' real names. The test is written so that an own-name build drops the real ones from its files. */
export const CATALOGUE = import.meta.env.VITE_NAMES === 'own' ? PLAIN : named(PLAIN, names);
