import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CharacterSupportedState, PhysicsCharacterController } from '@babylonjs/core/Physics/v2/characterController';
import type { Scene } from '@babylonjs/core/scene';
import settings from '../data/player.json';
import { facing } from './facing';
import type { Clock } from './clock';
import type { Input } from './input';

/** Under the world, out of everything's way. */
const AWAY = new Vector3(0, -500, 0);
const DOWN = new Vector3(0, -1, 0);
const GRAVITY = new Vector3(0, -9.81, 0);

/** The player on foot: a solid capsule walking the ground, seen from its own eyes. */
export class Walker {
  readonly camera: UniversalCamera;
  /** Degrees; 0 looks south. */
  heading: number;
  /** Degrees; positive looks down. */
  tilt = 4;
  private readonly body: PhysicsCharacterController;
  private readonly before = Vector3.Zero();
  private readonly after = Vector3.Zero();
  private on = true;

  constructor(scene: Scene, input: Input, feet: Vector3, heading: number, step: number, private readonly clock: Clock) {
    this.heading = heading;
    this.body = new PhysicsCharacterController(feet.add(new Vector3(0, settings.height / 2 + 0.05, 0)), { capsuleHeight: settings.height, capsuleRadius: settings.radius }, scene);
    this.body.keepContactTolerance = 0.01; // at Babylon's own 0.1 the player comes to rest up to 15 cm in the air
    this.body.maxSlopeCosine = Math.cos((settings.steepest_deg * Math.PI) / 180);
    this.camera = new UniversalCamera('eyes', Vector3.Zero(), scene);
    this.camera.inputs.clear();
    this.camera.minZ = 0.15; // just inside the player's own width, so nothing can be seen through; closer costs sharpness far away
    this.camera.maxZ = 2000;
    this.camera.fov = (settings.view_deg * Math.PI) / 180;
    this.stand(feet, heading);

    let wish = input.take();
    scene.onBeforeRenderObservable.add(() => {
      if (!this.on) return;
      wish = input.take();
      this.heading = (this.heading + (wish.turn * 180) / Math.PI + 360) % 360;
      this.tilt = Math.max(-85, Math.min(85, this.tilt + (wish.tilt * 180) / Math.PI));
      this.aim();
    });
    scene.onAfterPhysicsObservable.add(() => {
      if (!this.on) return;
      const dt = step;
      const [fx, fz] = facing(this.heading);
      const speed = wish.run ? settings.run_mps : settings.walk_mps;
      const want = new Vector3((fx * wish.ahead - fz * wish.right) * speed, 0, (fz * wish.ahead + fx * wish.right) * speed);
      const under = this.body.checkSupport(dt, DOWN);
      const now = this.body.getVelocity();
      if (under.supportedState === CharacterSupportedState.SUPPORTED) {
        this.body.setVelocity(this.body.calculateMovement(dt, new Vector3(fx, 0, fz), under.averageSurfaceNormal, now, under.averageSurfaceVelocity, want, Vector3.UpReadOnly));
      } else {
        this.body.setVelocity(now.add(GRAVITY.scale(dt)));
      }
      this.body.integrate(dt, under, GRAVITY);
      this.before.copyFrom(this.after);
      this.after.copyFrom(this.body.getPosition());
    });
  }

  /** Where the feet are. */
  get feet(): Vector3 {
    return this.body.getPosition().subtract(new Vector3(0, settings.height / 2, 0));
  }

  /** True while the player is on foot. Off, they are sitting in something and it moves them. */
  get walking(): boolean {
    return this.on;
  }
  set walking(yes: boolean) {
    this.on = yes;
    if (!yes) this.body.setPosition(AWAY); // so nothing can bump into somebody who is sitting down
  }

  /** Put the player down somewhere else, standing still. */
  stand(feet: Vector3, heading: number): void {
    this.body.setPosition(feet.add(new Vector3(0, settings.height / 2 + 0.05, 0)));
    this.body.setVelocity(Vector3.Zero());
    this.before.copyFrom(this.body.getPosition());
    this.after.copyFrom(this.before);
    this.heading = heading;
    this.aim();
  }

  /** Point the camera. Physics runs in fixed steps, so the eyes glide between the last two to stay smooth on any screen. */
  private aim(): void {
    const eyes = Vector3.Lerp(this.before, this.after, this.clock.late).addInPlaceFromFloats(0, settings.eyes - settings.height / 2, 0);
    const [fx, fz] = facing(this.heading);
    const t = (this.tilt * Math.PI) / 180;
    this.camera.upVector.copyFrom(Vector3.UpReadOnly);
    this.camera.fov = (settings.view_deg * Math.PI) / 180;
    this.camera.position.copyFrom(eyes);
    this.camera.setTarget(eyes.addInPlaceFromFloats(fx * Math.cos(t), -Math.sin(t), fz * Math.cos(t)));
  }
}
