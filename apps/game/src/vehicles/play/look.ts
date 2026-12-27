/** What a drawn vehicle has to be able to do, whether it is a finished model or the plain test chassis. */
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Dent } from '../sim/damage';
import type { Vehicle } from '../sim/vehicle';
import type { LampState } from './lamps';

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
  /** Hide what would block the driver's own view. */
  inside(yes: boolean): void;
  dispose(): void;
}
