/** The lights of one vehicle: what the driver has switched on, what the pedals light up, and what has been broken. */
import tune from '../../data/driving.json';
import type { Wear } from '../sim/damage';

export type Beam = 'off' | 'low' | 'high';
export type Indicator = 'off' | 'left' | 'right' | 'hazard';
/** Each lamp from 0 to 1, in the order the lamp strip on a model lists them. */
export const LAMPS = ['headLeft', 'headRight', 'tailLeft', 'tailRight', 'brakeLeft', 'brakeRight', 'turnLeft', 'turnRight', 'reverse', 'dash', 'parkLeft', 'parkRight', 'plate'] as const;
export type LampState = Record<(typeof LAMPS)[number], number>;

const BEAMS: Beam[] = ['off', 'low', 'high'];

export class Lamps {
  beam: Beam = 'off';
  indicator: Indicator = 'off';
  private clock = 0;
  private turned = false;
  readonly state: LampState = { headLeft: 0, headRight: 0, tailLeft: 0, tailRight: 0, brakeLeft: 0, brakeRight: 0, turnLeft: 0, turnRight: 0, reverse: 0, dash: 0, parkLeft: 0, parkRight: 0, plate: 0 };

  /** Off, low beam, high beam, and round again. */
  next(): Beam { return (this.beam = BEAMS[(BEAMS.indexOf(this.beam) + 1) % BEAMS.length]!); }

  /** Press an indicator: the same one again turns it off. */
  signal(want: Exclude<Indicator, 'off'>): void {
    this.indicator = this.indicator === want ? 'off' : want; this.clock = 0; this.turned = false;
  }

  /**
   * Once a step.
   * @param steer the steering, -1 left to 1 right: the stalk clicks back after the corner, as a real one does.
   */
  update(dt: number, on: { brake: boolean; reverse: boolean; steer: number; power: boolean }, broken?: Wear['lights']): LampState {
    if (this.indicator === 'left' || this.indicator === 'right') {
      const into = on.steer * (this.indicator === 'right' ? 1 : -1);
      if (into > tune.lamps.cancel_from) this.turned = true;
      else if (this.turned && into < tune.lamps.cancel_below) { this.indicator = 'off'; this.turned = false; }
    }
    this.clock += dt;
    const every = 60 / tune.lamps.flashes_per_minute, lit = this.indicator !== 'off' && this.clock % every < every / 2;
    const works = (part: keyof Wear['lights']) => (broken && broken[part] >= 0.7 ? 0 : 1), s = this.state;
    const head = this.beam === 'high' ? 1 : this.beam === 'low' ? 0.62 : 0, tail = this.beam === 'off' ? 0 : 1, brake = on.brake && on.power ? 1 : 0;
    s.headLeft = head * works('frontLeft'); s.headRight = head * works('frontRight');
    s.tailLeft = tail * works('rearLeft'); s.tailRight = tail * works('rearRight');
    s.parkLeft = tail * works('frontLeft'); s.parkRight = tail * works('frontRight'); s.plate = tail; // the white parkers in front and the lamp over the number plate come on with the tail lamps
    s.brakeLeft = brake * works('rearLeft'); s.brakeRight = brake * works('rearRight');
    s.turnLeft = lit && this.indicator !== 'right' ? 1 : 0; s.turnRight = lit && this.indicator !== 'left' ? 1 : 0;
    s.reverse = on.reverse && on.power ? 1 : 0; s.dash = on.power ? 1 : 0;
    return s;
  }
}
