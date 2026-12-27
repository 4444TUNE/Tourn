import type { Scene } from '@babylonjs/core/scene';

/**
 * Where the picture is between two physics steps. Physics runs in fixed steps so the game plays the same on any screen;
 * drawing between the last two keeps it smooth. `late` goes from 0 (the step before) to 1 (the newest step).
 */
export class Clock {
  private behind = 0;

  constructor(scene: Scene, private readonly step: number) {
    scene.onAfterPhysicsObservable.add(() => { this.behind -= step; });
    scene.onBeforeRenderObservable.add(() => { this.behind = Math.max(0, Math.min(step, this.behind + Math.min(1, scene.getEngine().getDeltaTime() / 1000))); });
  }

  get late(): number { return Math.min(1, Math.max(0, this.behind / this.step)); }
}
