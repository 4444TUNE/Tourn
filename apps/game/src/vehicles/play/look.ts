/** What a drawn vehicle has to be able to do, whether it is a finished model or the plain test chassis. */
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Dent, Point } from '../sim/damage';
import type { Vehicle } from '../sim/vehicle';
import type { LampState } from './lamps';

/** Something that opens: a door, the bonnet, the tailgate. */
export interface Way { id: string; /** What a person would call it, to follow "open the". */ name: string }

export interface Look {
  /** Chassis origin: on the ground at rest, middle of the wheelbase; x left, y up, z forward. */
  root: TransformNode;
  /** Meshes that throw shadows. */
  casts: AbstractMesh[];
  /** Move the wheels, axles, springs and steering wheel. Each function gives the smoothed value for wheel i. */
  pose(v: Vehicle, travel: (i: number) => number, angle: (i: number) => number, steer: (i: number) => number): void;
  light(s: LampState): void;
  /** Bend the bodywork to match these dents; none puts it back as new. */
  bend(dents: readonly Dent[]): void;
  /** Everything on it that opens. Empty on a test chassis. */
  ways: readonly Way[];
  /** Swing one of them, 0 shut to 1 wide open. */
  open(id: string, share: number): void;
  /** Where a hand would take hold of it now, in chassis axes. */
  hand(id: string): Point | null;
  /** Hide what would block the driver's own view. */
  inside(yes: boolean): void;
  dispose(): void;
}
