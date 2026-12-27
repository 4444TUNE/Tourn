/** Every vehicle, engine, gearbox, tyre, surface and part in the game, read from src/data/vehicles/. */
import adapters from '../data/vehicles/adapters.json';
import engines from '../data/vehicles/engines.json';
import gearboxes from '../data/vehicles/gearboxes.json';
import parts from '../data/vehicles/parts.json';
import surfaces from '../data/vehicles/surfaces.json';
import tyres from '../data/vehicles/tyres.json';
import vehicles from '../data/vehicles/vehicles.json';
import type { Catalogue } from './types';

export const CATALOGUE = {
  vehicles: vehicles.items, engines: engines.items, gearboxes: gearboxes.items, tyres: tyres.items,
  surfaces: surfaces.items, parts: parts.items, adapters: adapters.items,
} as unknown as Catalogue;
