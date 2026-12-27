import { describe, expect, it } from 'vitest';
import { RoadNet, yields, type Turn } from '../../../../apps/game/src/traffic/net';
import { RoadPath } from '../../../../apps/game/src/world/roads';
import { MAP, NET } from './kit';

/** m to the right of the middle of the road, for someone going the way the lane goes. */
const side = (r: RoadPath, x: number, z: number, way: number) => r.nearest(x, z).right * way;
const cross = NET.junctions.find((j) => Math.hypot(j.x, j.z) < 1)!, tee = NET.junctions.find((j) => j.z < -100)!;
const turn = (j: typeof cross, road: string, way: number, to: Turn['side']) => j.turns.find((t) => t.from.road.road.id === road && t.from.way === way && t.side === to)!;

describe('a road', () => {
  it.each(MAP.roads.map((r) => [r.id, new RoadPath(r)] as const))('%s finds the place it was asked about', (_, r) => {
    for (let s = 1; s < r.length; s += 17) { const p = r.at(s), q = r.nearest(p.x - p.tz * 2, p.z + p.tx * 2); expect(q.s).toBeCloseTo(s, 1); expect(q.right).toBeCloseTo(2, 2); expect(Math.hypot(p.tx, p.tz)).toBeCloseTo(1, 6); }
  });
  it('has an unbroken centre line through its bends and a broken one on its straights', () => { const r = new RoadPath(MAP.roads.find((q) => q.loop)!); for (let s = 0; s < r.length; s += 5) if (r.at(s).curve) expect(r.solid(s)).toBe(true); expect(r.solid(100)).toBe(false); });
});

describe('the lanes', () => {
  it('are all on the left', () => { for (const l of NET.lanes) for (let s = 0; s <= l.length; s += 11) { const p = l.at(s); expect(side(l.road, p.x, p.z, l.way), l.id).toBeCloseTo(-l.road.road.width / 4, 2); } });
  it('run on through every turn without a jump or a kink', () => {
    for (const j of NET.junctions) for (const t of j.turns) { const a = t.from.at(t.from.length), b = t.at(0), c = t.at(t.length), d = t.to.at(0); expect(Math.hypot(a.x - b.x, a.z - b.z) + Math.hypot(c.x - d.x, c.z - d.z)).toBeLessThan(0.01); expect(a.tx * b.tx + a.tz * b.tz).toBeGreaterThan(0.99); expect(c.tx * d.tx + c.tz * d.tz).toBeGreaterThan(0.99); }
  });
  it('meet at four T-junctions and one crossroads', () => { expect(NET.junctions.map((j) => [j.arms.length, j.turns.length]).sort()).toEqual([[3, 6], [3, 6], [3, 6], [3, 6], [4, 12]]); });
  it('are found again from where a vehicle is and which way it faces', () => { const l = NET.lanes[3]!, p = l.at(40), q = NET.locate(p.x, p.z, p.tx, p.tz)!; expect(q.lane).toBe(l); expect(q.s).toBeCloseTo(40, 1); expect(NET.locate(p.x, p.z, -p.tx, -p.tz)).toBeNull(); });
  it('work without any junction', () => { const n = new RoadNet([MAP.roads.find((r) => r.loop)!]); expect(n.lanes).toHaveLength(2); expect(n.lanes[0]!.next).toEqual([n.lanes[0]]); });
});

describe('who gives way', () => {
  it('the road that ends gives way to the one that goes on, never the other way', () => { for (const a of tee.turns) for (const b of tee.turns) if (a.minor !== b.minor && a.clashes.has(b)) expect(yields(a, b)).toBe(a.minor); expect(tee.turns.filter((t) => t.minor)).toHaveLength(2); });
  it('at an unmarked crossroads, to the right', () => {
    const south = turn(cross, 'north-south', 1, 'ahead'), west = turn(cross, 'east-west', -1, 'ahead'), east = turn(cross, 'east-west', 1, 'ahead'); // heading south, your right hand is to the west, and who comes from there is heading east
    expect(yields(south, east)).toBe(true); expect(yields(east, south)).toBe(false); expect(yields(south, west)).toBe(false); expect(yields(west, south)).toBe(true);
  });
  it('turning right, to anyone coming the other way', () => {
    const right = turn(cross, 'north-south', 1, 'right'), oncoming = turn(cross, 'north-south', -1, 'ahead'), theirRight = turn(cross, 'north-south', -1, 'right');
    expect(yields(right, oncoming)).toBe(true); expect(yields(oncoming, right)).toBe(false); expect(yields(right, theirRight)).toBe(false); expect(yields(turn(cross, 'north-south', 1, 'left'), oncoming)).toBe(false);
  });
});
