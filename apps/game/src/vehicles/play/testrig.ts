/**
 * The test chassis: what a vehicle looks like before its real model has been built and approved. An open frame in the
 * shape of that vehicle, worked out from its own data: true wheelbase, track, tyres, ride height, seats, engine size and
 * suspension type, so what you see moving is what the simulation is doing. It is a test-ground vehicle, not a finished one.
 */
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { Spec, WheelSpec } from '../spec';
import { LAMPS, type LampState } from './lamps';
import type { Look } from './look';
import { Panels } from './panels';
import { Shapes } from './shapes';

type P = [number, number, number];
/** The palette: colour, roughness, metalness. The paint square is each vehicle's own; the lamp squares follow. */
const PALETTE = {
  paint: ['#ffffff', 0.38, 0], frame: ['#26282a', 0.5, 0], steel: ['#9a9c9e', 0.42, 0.9], dark: ['#1a1a1b', 0.72, 0], rubber: ['#1c1b1a', 0.93, 0],
  seat: ['#2d2c2b', 0.86, 0], alloy: ['#b9bbbd', 0.34, 0.95], rust: ['#6a4a38', 0.8, 0.5], spring: ['#c9a227', 0.45, 0.2], plate: ['#f3f1ea', 0.5, 0], glass: ['#0d1012', 0.12, 0], cast: ['#6f7072', 0.62, 0.7],
} as const;
type Swatch = keyof typeof PALETTE;
const SWATCHES = Object.keys(PALETTE) as Swatch[], SQUARES = SWATCHES.length + LAMPS.length;
const C = (s: Swatch) => SWATCHES.indexOf(s), L = (l: (typeof LAMPS)[number]) => SWATCHES.length + LAMPS.indexOf(l);
/** A lamp unlit, and lit: its lens colour, and how brightly it glows. */
const LENS: Record<(typeof LAMPS)[number], [off: string, on: string, power: number]> = {
  headLeft: ['#c9ccd0', '#fff2dc', 9], headRight: ['#c9ccd0', '#fff2dc', 9], tailLeft: ['#4a0b09', '#ff0a02', 0.45], tailRight: ['#4a0b09', '#ff0a02', 0.45], brakeLeft: ['#4f0c0a', '#ff0a02', 1.5], brakeRight: ['#4f0c0a', '#ff0a02', 1.5],
  turnLeft: ['#6a3a08', '#ff7a08', 2.4], turnRight: ['#6a3a08', '#ff7a08', 2.4], reverse: ['#b9bcc0', '#ffffff', 5], dash: ['#101214', '#ffd9a0', 0.12],
};
const GLOW = 10;

function strip(scene: Scene, put: (i: number) => [number, number, number]): RawTexture {
  const d = new Uint8Array(SQUARES * 4);
  for (let i = 0; i < SQUARES; i++) { const [r, g, b] = put(i); d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
  return new RawTexture(d, SQUARES, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
}
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

/** The material every palette mesh of one vehicle shares, and its lamp strip. */
function paint(scene: Scene, colour: string): { material: PBRMaterial; light(s: LampState): void; dispose(): void } {
  const m = new PBRMaterial('test chassis', scene), glow = new Uint8Array(SQUARES * 4);
  const albedo = strip(scene, (i) => rgb(i === 0 ? colour : i < SWATCHES.length ? PALETTE[SWATCHES[i]!][0] : LENS[LAMPS[i - SWATCHES.length]!][0]));
  albedo.gammaSpace = true;
  const orm = strip(scene, (i) => (i < SWATCHES.length ? [255, PALETTE[SWATCHES[i]!][1] * 255, PALETTE[SWATCHES[i]!][2] * 255] : [255, 46, 0])), lit = strip(scene, () => [0, 0, 0]);
  lit.gammaSpace = true; orm.gammaSpace = false;
  Object.assign(m, { albedoTexture: albedo, metallicTexture: orm, emissiveTexture: lit, metallic: 1, roughness: 1, useRoughnessFromMetallicTextureAlpha: false, useRoughnessFromMetallicTextureGreen: true, useMetallnessFromMetallicTextureBlue: true, sideOrientation: Material.CounterClockWiseSideOrientation });
  m.emissiveColor = Color3.White(); m.emissiveIntensity = GLOW;
  let last = '';
  return {
    material: m,
    light(s) {
      const key = LAMPS.map((l) => s[l].toFixed(2)).join(); if (key === last) return; last = key;
      LAMPS.forEach((l, i) => { const [r, g, b] = rgb(LENS[l][1]), k = s[l] * (LENS[l][2] / GLOW) ** (1 / 2.2), at = (SWATCHES.length + i) * 4; glow[at] = r * k; glow[at + 1] = g * k; glow[at + 2] = b * k; glow[at + 3] = 255; });
      lit.update(glow);
    },
    dispose() { albedo.dispose(); orm.dispose(); lit.dispose(); m.dispose(); },
  };
}

/** A wheel, axle along x, its outer face at +x. */
function wheel(w: WheelSpec, scene: Scene): Mesh {
  const s = new Shapes(SQUARES), r = w.tyre.radius, wide = w.tyre.width, out = new Vector3(1, 0, 0), low = r < 0.36 && !w.tyre.crown, rim = w.tyre.crown ? r - wide * 0.85 : low ? r - wide * 0.43 : r * 0.6, sides = 40;
  const tyre = (x: number) => {
    const at = new Vector3(x - wide / 2, 0, 0);
    if (w.tyre.crown) s.lathe(C('rubber'), at, out, [[wide * 0.22, rim], [wide * 0.04, rim + wide * 0.25], [0, r - wide * 0.42], [wide * 0.1, r - wide * 0.17], [wide * 0.28, r - wide * 0.045], [wide * 0.5, r], [wide * 0.72, r - wide * 0.045], [wide * 0.9, r - wide * 0.17], [wide, r - wide * 0.42], [wide * 0.96, rim + wide * 0.25], [wide * 0.78, rim]], sides, false, false);
    else {
      const e = wide * 0.09, lug = r - 0.012;
      s.lathe(C('rubber'), at, out, [[wide * 0.1, rim], [wide * 0.02, rim + (r - rim) * 0.25], [0, rim + (r - rim) * 0.55], [e * 0.3, r - e * 1.6], [e, r - e * 0.4], [e * 1.9, lug], [wide - e * 1.9, lug], [wide - e, r - e * 0.4], [wide - e * 0.3, r - e * 1.6], [wide, rim + (r - rim) * 0.55], [wide * 0.98, rim + (r - rim) * 0.25], [wide * 0.9, rim]], sides, false, false);
      const n = low ? 44 : 30, rows = low ? 4 : 5, each = (wide * 0.84) / rows; // tread blocks, so you can see it turn
      for (let k = 0; k < n; k++) for (let j = 0; j < rows; j++) {
        const a = ((k + (j % 2) * 0.5) / n) * Math.PI * 2, rr = r - 0.008;
        s.box(C('rubber'), [x - wide * 0.42 + each * (j + 0.5), Math.sin(a) * rr, Math.cos(a) * rr], [each * 0.8, 0.016, ((Math.PI * 2 * r) / n) * 0.68], 0.003, [-a + Math.PI / 2, 0, 0]);
      }
    }
    // the rim: barrel, lip and a dished face
    const f = wide * (low ? 0.9 : 0.86);
    s.lathe(C(low ? 'alloy' : 'steel'), at, out, [[wide * 0.1, rim], [wide * 0.12, rim - 0.018], [f - 0.02, rim - 0.022], [f, rim - 0.004], [f + 0.006, rim]], sides, false, false);
  };
  if (w.count === 2) { tyre(-wide * 0.56); tyre(wide * 0.56); } else tyre(0);
  const face = w.count === 2 ? wide * 0.56 : wide * 0.24, hub = rim * 0.34;
  if (w.tyre.crown) { // wire or cast spokes, a hub and a disc
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, t = a + 0.35 * (k % 2 ? 1 : -1); s.bar(C('alloy'), r > 0.325 ? 0.003 : 0.011, [[(k % 2 ? 1 : -1) * 0.028, Math.sin(a) * 0.04, Math.cos(a) * 0.04], [0, Math.sin(t) * rim, Math.cos(t) * rim]], 6); }
    s.lathe(C('cast'), new Vector3(-0.05, 0, 0), out, [[0, 0.045], [0.1, 0.045]], 18); s.lathe(C('steel'), new Vector3(wide * 0.5, 0, 0), out, [[0, rim * 0.62], [0.005, rim * 0.62]], 32);
  } else if (low) {
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, m = (rim + hub) / 2; s.box(C('alloy'), [face, Math.sin(a) * m, Math.cos(a) * m], [0.03, rim * 0.095, rim - hub * 0.6], 0.008, [-a, 0, 0]); }
    s.lathe(C('alloy'), new Vector3(face - 0.03, 0, 0), out, [[0, hub], [0.035, hub], [0.05, hub * 0.7], [0.052, 0]], 28);
    s.lathe(C('steel'), new Vector3(-wide * 0.1, 0, 0), out, [[0, rim * 0.82], [0.024, rim * 0.82]], 36);
  } else { // a pressed steel wheel with a ring of holes
    s.lathe(C('steel'), new Vector3(face - 0.06, 0, 0), out, [[0.03, rim - 0.02], [0.012, rim * 0.86], [0.045, rim * 0.72], [0.052, rim * 0.5], [0.03, hub * 1.15], [0.03, hub * 0.55], [0.07, hub * 0.5], [0.075, 0]], 36);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; s.lathe(C('dark'), new Vector3(face - 0.012, Math.sin(a) * rim * 0.66, Math.cos(a) * rim * 0.66), out, [[0, rim * 0.085], [0.006, rim * 0.085]], 14); }
    s.lathe(C('cast'), new Vector3(-wide * 0.3, 0, 0), out, [[0, rim * 0.84], [wide * 0.3, rim * 0.84]], 32);
  }
  if (!w.tyre.crown) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.2; s.lathe(C('steel'), new Vector3(face + 0.012, Math.sin(a) * hub * 0.72, Math.cos(a) * hub * 0.72), out, [[0, 0.011], [0.022, 0.011]], 6); }
  return s.mesh('wheel', scene);
}

/** Everything bolted to the frame of a car, ute, wagon or truck. */
function frame(spec: Spec, scene: Scene): { body: Mesh; cabin: Mesh; column: { at: Vector3; tilt: number } } {
  const s = new Shapes(SQUARES, 0.18), d = spec.data, h = d.hull, up = spec.lift, hw = h.halfWidth, heavy = d.category === 'truck', H = d.dims.height, tube = heavy ? 0.034 : 0.024;
  const [ny, nz] = h.nose, [ty, tz] = h.tail, [ry, rb, rf] = h.roof, seat = d.seats[0]!, rail = Math.max(h.belly + 0.05, heavy ? 0.78 : h.belly + 0.05), railX = heavy ? 0.43 : Math.min(0.46, hw * 0.52);
  const waist = Math.min(seat[1] + 0.28, h.belly + (H - h.belly) * 0.56), cabBack = heavy ? Math.max(rb, d.seats[0]![2] - 0.75) : rb, roofBack = Math.min(cabBack, seat[2] - 0.35), scuttle = Math.min(nz - 0.16, Math.max(rf + (ry - waist) * 0.55, seat[2] + 0.62)), inX = hw * 0.8;
  const y = (v: number) => v + up, both = (f: (side: number) => void) => { f(1); f(-1); };
  both((k) => { // rails, arched over a live axle
    s.box(C('frame'), [k * railX, y(rail), (nz + tz) / 2], [0.075, heavy ? 0.22 : 0.12, nz - tz - 0.12], 0.01);
    s.bar(C('paint'), tube, [[k * inX, y(rail + 0.02), scuttle], [k * inX, y(waist), scuttle], [k * inX * 0.88, y(ry - 0.05), rf], [k * inX * 0.88, y(ry - 0.05), roofBack], [k * inX, y(waist), roofBack - 0.12], [k * inX, y(rail + 0.02), roofBack - 0.12]]);
    s.bar(C('paint'), tube * 0.85, [[k * inX, y(waist), scuttle], [k * inX, y(waist * 0.98), roofBack - 0.12]]);
    s.bar(C('paint'), tube * 0.85, [[k * inX, y(rail + 0.02), scuttle], [k * inX, y(rail + 0.02), roofBack - 0.12]]);
    s.bar(C('paint'), tube * 0.75, [[k * inX, y(rail + 0.05), scuttle - 0.05], [k * inX, y(waist * 0.98), seat[2] - 0.05]]);
    // front: down over the engine to the bumper
    if (nz - scuttle > 0.5) { s.bar(C('paint'), tube, [[k * inX, y(waist), scuttle], [k * inX * 0.93, y(waist * 0.93), nz - 0.42], [k * inX * 0.86, y(Math.max(ny + 0.16, waist * 0.72)), nz - 0.1], [k * inX * 0.86, y(ny + 0.02), nz - 0.1]]); }
    s.bar(C('paint'), tube * 0.85, [[k * railX, y(rail), nz - 0.12], [k * inX * 0.86, y(ny + 0.02), nz - 0.1]]);
    // back: a tray or boot frame at the height of the tail
    const deck = heavy ? 1.02 : Math.max(ty + 0.22, waist * 0.8), back = Math.min(roofBack - 0.2, tz + 0.4);
    s.bar(C('paint'), tube, [[k * inX, y(waist), roofBack - 0.12], [k * inX, y(deck), back], [k * inX, y(deck), tz + 0.07], [k * inX, y(ty), tz + 0.07], [k * railX, y(rail), tz + 0.1]]);
    s.bar(C('frame'), 0.014, [[k * inX * 0.95, y(waist - 0.02), scuttle - 0.08], [k * (hw + 0.1), y(waist + 0.08), scuttle - 0.05]]);
    s.box(C('dark'), [k * (hw + 0.13), y(waist + 0.13), scuttle - 0.05], [0.17, heavy ? 0.36 : 0.12, 0.05], 0.018);
    s.box(C('glass'), [k * (hw + 0.13), y(waist + 0.13), scuttle - 0.077], [0.145, heavy ? 0.32 : 0.095, 0.004], 0.001);
  });
  const deck = heavy ? 1.02 : Math.max(ty + 0.22, waist * 0.8);
  for (const [yy, z, x, r] of [[ry - 0.05, rf, inX * 0.88, tube], [ry - 0.05, roofBack, inX * 0.88, tube], [waist, scuttle, inX, tube], [waist, roofBack - 0.12, inX, tube], [ny + 0.02, nz - 0.1, inX * 0.86, tube], [deck, tz + 0.07, inX, tube], [Math.max(ny + 0.16, waist * 0.72), nz - 0.1, inX * 0.86, tube]] as const) s.bar(C('paint'), r, [[-x, y(yy), z], [x, y(yy), z]]);
  for (let i = 0; i < (heavy ? 7 : 5); i++) { const z = nz - 0.3 - (i * (nz - tz - 0.55)) / (heavy ? 6 : 4); s.box(C('frame'), [0, y(rail), z], [railX * 2, 0.07, 0.07], 0.008); }
  // bumpers, floor, firewall, guards
  s.box(C('dark'), [0, y(ny + 0.05), nz - 0.03], [hw * 1.86, heavy ? 0.26 : 0.14, 0.09], 0.03); s.box(C('dark'), [0, y(ty), tz + 0.05], [hw * 1.8, 0.13, 0.08], 0.025);
  s.box(C('steel'), [0, y(rail + 0.075), (scuttle + roofBack) / 2], [inX * 1.94, 0.012, scuttle - roofBack], 0.003); s.box(C('steel'), [0, y((rail + waist) / 2 + 0.03), scuttle + 0.02], [inX * 1.9, waist - rail - 0.02, 0.012], 0.003);
  const trayEnd = roofBack - 0.2; if (trayEnd - tz > 0.75) s.box(C('steel'), [0, y(deck + 0.02), (trayEnd + tz) / 2 + 0.04], [inX * 1.96, 0.02, trayEnd - tz - 0.12], 0.004);
  if (heavy && d.load) s.box(C('plate'), [0, y(deck + 0.62), (trayEnd + tz) / 2], [inX * 1.8, 1.15, Math.max(0.9, (trayEnd - tz) * 0.62)], 0.04);
  for (const w of spec.wheels) { const r = w.tyre.radius + 0.05, wide = w.tyre.width * w.count * 1.05 + 0.03; s.guard(C('paint'), [w.x + w.side * 0.01, w.y + up + Math.min(0.09, spec.axles[w.axle]!.data.bump * 0.8), w.z], r, wide, 0.32, Math.PI - 0.32); }
  // engine, sized from the engine's own data, with its box behind it and a radiator in the airflow
  const e = spec.engine.dims, [ey, ez] = d.bay.at, long = Math.min(e.length, nz - scuttle > 0.5 ? nz - scuttle - 0.3 : 0.75), east = /fwd/.test(d.drive.layout);
  const [bx, bz] = east ? [e.length * 0.85, e.width * 0.75] : [e.width * 0.52, long * 0.86];
  s.box(C('cast'), [0, y(ey - 0.05), ez], [bx, e.height * 0.62, bz], 0.03); s.box(C('dark'), [0, y(ey + e.height * 0.32), ez], [bx * 0.72, 0.09, bz * 0.92], 0.025); s.box(C('dark'), [0, y(ey - e.height * 0.4), ez], [bx * 0.7, 0.13, bz * 0.7], 0.03);
  if (!east) { both((k) => s.bar(C('rust'), 0.028, [[k * bx * 0.55, y(ey + 0.02), ez + bz * 0.35], [k * bx * 0.72, y(ey - 0.16), ez], [k * bx * 0.6, y(rail - 0.04), ez - bz * 0.7]])); s.box(C('cast'), [0, y(ey - 0.16), ez - bz / 2 - 0.3], [0.3, 0.32, 0.6], 0.05); }
  s.lathe(C('dark'), new Vector3(0, y(ey - 0.02), ez + bz / 2), new Vector3(0, 0, 1), [[0, 0.09], [0.05, 0.09]], 24);
  if (nz - ez > 0.35) { const rh = Math.min(0.5, waist * 0.5), rz = Math.min(nz - 0.2, ez + bz / 2 + 0.32); s.box(C('dark'), [0, y(ny + rh / 2 + 0.02), rz], [hw * 1.02, rh, 0.05], 0.01); s.box(C('alloy'), [0, y(ny + rh + 0.03), rz], [hw * 1.06, 0.045, 0.06], 0.012); s.box(C('alloy'), [0, y(ny + 0.01), rz], [hw * 1.06, 0.045, 0.06], 0.012); }
  // exhaust, tank, battery box
  s.bar(C('rust'), Math.max(0.022, spec.exhaustMm / 2000), [[railX * 0.55, y(rail - 0.05), Math.min(ez, scuttle) - 0.4], [railX * 0.55, y(rail - 0.07), roofBack - 0.2], [railX * 0.75, y(rail - 0.02), tz + 0.5], [railX * 1.3, y(rail - 0.04), tz + 0.02]]);
  s.box(C('rust'), [railX * 0.55, y(rail - 0.07), (seat[2] + roofBack) / 2 - 0.2], [0.2, 0.13, 0.5], 0.05); s.box(C('steel'), [-railX * 0.1, y(rail + (heavy ? -0.05 : 0.01)), (roofBack + tz) / 2 - 0.05], [railX * 1.2, 0.19, 0.42], 0.04);
  // lights
  const ly = y(Math.max(ny + 0.22, heavy ? ny + 0.3 : waist * 0.72)), lx = inX * 0.86 - 0.13, round = !/super|sports/.test(d.category), z1 = nz - 0.07, z0 = tz + 0.03, by = y(Math.max(ty + 0.16, deck - 0.1));
  both((k) => {
    const left = k > 0;
    if (round) { s.lathe(C('dark'), new Vector3(k * lx, ly, z1 - 0.07), new Vector3(0, 0, 1), [[0, 0.062], [0.03, 0.098], [0.075, 0.1], [0.08, 0.09]], 28, true, false); s.lathe(L(left ? 'headLeft' : 'headRight'), new Vector3(k * lx, ly, z1), new Vector3(0, 0, 1), [[0, 0.09], [0.008, 0.07], [0.014, 0]], 28); }
    else { s.box(C('dark'), [k * lx, ly, z1 - 0.03], [0.3, 0.1, 0.07], 0.02); s.box(L(left ? 'headLeft' : 'headRight'), [k * lx, ly, z1 + 0.006], [0.26, 0.062, 0.02], 0.008); }
    s.box(L(left ? 'turnLeft' : 'turnRight'), [k * (lx + (round ? 0.135 : 0.19)), ly, z1 - 0.02], [0.05, 0.09, 0.05], 0.01); s.box(L(left ? 'turnLeft' : 'turnRight'), [k * (inX + 0.025), y(waist - 0.12), scuttle + 0.06], [0.02, 0.035, 0.07], 0.005);
    const tx = inX - 0.14; s.box(C('dark'), [k * tx, by, z0 + 0.025], [0.32, 0.13, 0.05], 0.012);
    s.box(L(left ? 'turnLeft' : 'turnRight'), [k * (tx + 0.11), by, z0 - 0.003], [0.075, 0.1, 0.015], 0.005); s.box(L(left ? 'brakeLeft' : 'brakeRight'), [k * (tx + 0.025), by, z0 - 0.003], [0.08, 0.1, 0.015], 0.005); s.box(L(left ? 'tailLeft' : 'tailRight'), [k * (tx - 0.05), by, z0 - 0.003], [0.055, 0.1, 0.015], 0.005); s.box(L('reverse'), [k * (tx - 0.115), by, z0 - 0.003], [0.055, 0.1, 0.015], 0.005);
  });
  for (const [z, yy, k] of [[nz + 0.017, ny + 0.05, 1], [tz + 0.008, ty, -1]] as const) { s.box(C('plate'), [0, y(yy), z], [0.372, 0.134, 0.004], 0.001); s.box(C('dark'), [0, y(yy), z + k * 0.002], [0.25, 0.06, 0.003], 0.001); }
  // inside: seats, dash and column on the right-hand side
  for (const [x, sy, z] of d.seats) { const b = y(sy) - 0.12; s.box(C('seat'), [x, b, z + 0.06], [0.47, 0.13, 0.5], 0.05); s.box(C('seat'), [x, b + 0.33, z - 0.2], [0.45, 0.58, 0.12], 0.05, [-0.22, 0, 0]); s.box(C('seat'), [x, b + 0.7, z - 0.3], [0.25, 0.16, 0.09], 0.04, [-0.16, 0, 0]); s.box(C('frame'), [x, (b + y(rail)) / 2, z + 0.02], [0.36, Math.max(0.04, b - y(rail) - 0.1), 0.36], 0.01); }
  const cabin = new Shapes(SQUARES), dash = Math.min(scuttle - 0.1, seat[2] + 0.74), dy = y(Math.min(waist - 0.03, seat[1] + 0.27));
  cabin.box(C('dark'), [0, dy, dash], [inX * 1.84, 0.19, 0.26], 0.05); cabin.box(C('dark'), [seat[0], dy + 0.12, dash - 0.02], [0.36, 0.1, 0.16], 0.04); cabin.box(L('dash'), [seat[0], dy + 0.115, dash - 0.103], [0.27, 0.062, 0.006], 0.002, [0.25, 0, 0]); cabin.box(C('glass'), [0, dy + 0.02, dash - 0.133], [0.2, 0.12, 0.006], 0.002);
  const column = { at: new Vector3(seat[0], y(seat[1]) + 0.26, seat[2] + 0.42), tilt: heavy ? 0.9 : 0.42 };
  cabin.bar(C('dark'), 0.024, [[seat[0], column.at.y, column.at.z + 0.03], [seat[0], column.at.y - 0.09, dash]]);
  return { body: s.mesh('test chassis', scene, true), cabin: cabin.mesh('dash', scene), column };
}

/** The parts of a motorcycle that do not steer, and the parts that do (drawn about the steering head). */
function cycle(spec: Spec, scene: Scene): { body: Mesh; front: Mesh; head: Vector3; rake: number } {
  const s = new Shapes(SQUARES), f = new Shapes(SQUARES), d = spec.data, [sx, sy, sz] = d.seats[0]!, w = spec.wheels[0]!, b = spec.wheels[1]!, dirt = d.category === 'dirt-bike', rake = dirt ? 0.47 : 0.42, bars = d.hull.roof[0] - (dirt ? 0.05 : 0.12);
  void sx; const top = bars - 0.14, head = new Vector3(0, top, w.z - (top - w.y) * Math.tan(rake) + 0.02), [ey, ez] = d.bay.at, lx = 0.12;
  for (const k of [1, -1]) {
    s.bar(C('paint'), 0.018, [[0, top - 0.03, head.z - 0.02], [k * lx, ey + 0.2, ez - 0.12], [k * lx, b.y + 0.12, ez - 0.27], [k * lx * 0.6, ey - 0.2, ez - 0.1], [k * 0.05, ey - 0.16, ez + 0.2], [0, top - 0.14, head.z + 0.02]]);
    s.bar(C('paint'), 0.013, [[k * lx, ey + 0.18, ez - 0.12], [k * 0.1, sy - 0.06, sz - 0.3], [k * lx, b.y + 0.15, ez - 0.26]]);
    f.bar(C(dirt ? 'steel' : 'alloy'), 0.024, [[k * 0.1, 0.06, -0.02], [k * 0.1, -(top - w.y) * 0.5, (top - w.y) * 0.5 * Math.tan(rake)]], 14);
    f.bar(C('dark'), 0.03, [[k * 0.1, -(top - w.y) * 0.42, (top - w.y) * 0.42 * Math.tan(rake)], [k * 0.1, w.y - top - 0.01, w.z - head.z]], 14);
    f.bar(C('alloy'), 0.011, [[0, 0.09, 0], [k * 0.16, 0.13 + (dirt ? 0.06 : 0), -0.02], [k * (dirt ? 0.38 : 0.33), 0.12 + (dirt ? 0.05 : -0.02), -0.13]]); f.bar(C('rubber'), 0.017, [[k * (dirt ? 0.28 : 0.24), 0.125 + (dirt ? 0.055 : 0), -0.075], [k * (dirt ? 0.4 : 0.35), 0.12 + (dirt ? 0.05 : -0.02), -0.14]]);
    if (!dirt) { f.bar(C('dark'), 0.006, [[k * 0.22, 0.13, -0.05], [k * 0.3, 0.27, -0.03]]); f.box(C('dark'), [k * 0.31, 0.29, -0.03], [0.13, 0.08, 0.02], 0.02); f.box(C('glass'), [k * 0.31, 0.29, -0.042], [0.11, 0.065, 0.003], 0.001); }
    s.bar(C('steel'), 0.012, [[k * 0.1, ey - 0.12, ez - 0.2], [k * 0.27, ey - 0.13, ez - 0.2]]);
    s.box(L(k > 0 ? 'turnLeft' : 'turnRight'), [k * 0.13, d.hull.tail[0] - 0.02, d.hull.tail[1] + 0.12], [0.05, 0.03, 0.05], 0.01); f.box(L(k > 0 ? 'turnLeft' : 'turnRight'), [k * 0.17, -0.02, 0.06], [0.05, 0.03, 0.05], 0.01);
  }
  const e = spec.engine.dims; s.box(C('cast'), [0, ey - 0.06, ez], [Math.min(0.42, e.width * 0.8), 0.26, 0.36], 0.06); s.box(C('alloy'), [0, ey + 0.13, ez + 0.06], [Math.min(0.34, e.width * 0.62), 0.26, 0.2], 0.03, [0.3, 0, 0]);
  s.bar(C('steel'), 0.021, [[0.05, ey + 0.12, ez + 0.17], [0.08, ey - 0.1, ez + 0.28], [0.1, ey - 0.21, ez + 0.08], [0.13, ey - 0.16, ez - 0.32], [0.16, ey + (dirt ? 0.25 : 0), b.z + 0.1]]); s.bar(C('alloy'), 0.052, [[0.16, ey + (dirt ? 0.22 : -0.02), b.z + 0.25], [0.18, ey + (dirt ? 0.32 : 0.1), b.z - 0.18]], 18);
  s.box(C('paint'), [0, sy + 0.04, (head.z + sz) / 2 + 0.09], [0.25, 0.2, 0.42], 0.09, [0.12, 0, 0]); s.box(C('seat'), [0, sy - 0.04, sz - 0.06], [0.22, 0.085, dirt ? 0.62 : 0.46], 0.035, [dirt ? 0 : -0.04, 0, 0]);
  s.box(C('paint'), [0, d.hull.tail[0] + 0.06, d.hull.tail[1] + 0.22], [0.16, 0.05, 0.4], 0.02, [dirt ? 0.12 : 0.2, 0, 0]);
  s.box(L('brakeLeft'), [0, d.hull.tail[0] + 0.035, d.hull.tail[1] + 0.025], [0.12, 0.035, 0.03], 0.008); s.box(L('tailLeft'), [0, d.hull.tail[0], d.hull.tail[1] + 0.03], [0.12, 0.025, 0.03], 0.008);
  s.guard(C('paint'), [0, b.y + 0.1, b.z], b.tyre.radius + 0.05, b.tyre.width * 1.2, 1.3, 2.5, 0.008);
  f.guard(C('paint'), [0, w.y - top + (dirt ? 0.12 : 0), w.z - head.z], w.tyre.radius + 0.04, w.tyre.width * 1.3, 0.6, 2.2, 0.008);
  if (dirt) f.box(C('plate'), [0, 0.02, 0.09], [0.2, 0.22, 0.03], 0.012); else f.box(C('dark'), [0, -0.01, 0.1], [0.22, 0.16, 0.12], 0.05);
  f.lathe(L('headLeft'), new Vector3(0, dirt ? -0.05 : -0.01, 0.155 - (dirt ? 0.045 : 0)), new Vector3(0, 0, 1), [[0, 0.055], [0.01, 0.045], [0.014, 0]], 22); f.box(L('dash'), [0, 0.13, 0.03], [0.1, 0.004, 0.06], 0.001, [-0.5, 0, 0]);
  return { body: s.mesh('test chassis', scene, true), front: f.mesh('fork', scene), head, rake };
}

const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);

/** Build a test chassis for a vehicle. */
export function testRig(spec: Spec, scene: Scene): Look {
  const root = new TransformNode(`${spec.id} test chassis`, scene), skin = paint(scene, spec.build.colour ?? spec.data.colours[0]!), casts: Mesh[] = []; root.rotationQuaternion = Quaternion.Identity();
  const own = <T extends Mesh>(m: T, parent: TransformNode = root): T => { m.material = skin.material; m.parent = parent; casts.push(m); return m; };
  // wheels: one mesh for each size, copied
  const kinds = new Map<string, Mesh>(), hubs = spec.wheels.map((w) => {
    const key = `${w.tyre.radius}/${w.tyre.width}/${w.count}`, hub = new TransformNode('hub', scene), roll = new TransformNode('roll', scene); hub.parent = root; roll.parent = hub; hub.rotationQuaternion = new Quaternion(); roll.rotationQuaternion = new Quaternion();
    let master = kinds.get(key); if (!master) { master = wheel(w, scene); master.material = skin.material; master.isVisible = false; kinds.set(key, master); }
    const i = master.createInstance('wheel'); i.parent = roll; if (w.side < 0) i.rotation.y = Math.PI; i.receiveShadows = true; casts.push(i as unknown as Mesh);
    return { hub, roll };
  });
  let panels: Panels;
  const parts: ((lift: (i: number) => number, steer: (i: number) => number) => void)[] = [];
  const between = (n: TransformNode, a: Vector3, b: Vector3, stretch: number) => { const d = b.subtract(a), l = d.length(); n.position.copyFrom(a); n.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, d.scale(1 / l), n.rotationQuaternion ?? new Quaternion()); n.scaling.y = l / stretch; };
  /** A coil over a damper, one unit tall, squashed to fit. */
  const coil = (r: number, wire: number) => { const c = new Shapes(SQUARES), turns = 7, pts: P[] = []; for (let i = 0; i <= turns * 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push([Math.cos(a) * r, i / (turns * 12), Math.sin(a) * r]); } c.bar(C('spring'), wire, pts, 6); c.bar(C('dark'), r * 0.52, [[0, 0, 0], [0, 0.55, 0]], 12); c.bar(C('steel'), r * 0.24, [[0, 0.5, 0], [0, 1, 0]], 10); return c.mesh('spring', scene); };
  if (spec.bike) {
    const b = cycle(spec, scene), pivot = new TransformNode('steering head', scene); own(b.body); panels = new Panels([b.body]); own(b.front, pivot); pivot.parent = root; pivot.position.copyFrom(b.head);
    const axis = new Vector3(0, Math.cos(b.rake), -Math.sin(b.rake)).normalize(), arm = new Shapes(SQUARES), w = spec.wheels[1]!, long = Math.max(0.3, Math.abs(w.z - (spec.data.bay.at[1] - 0.24)));
    for (const k of [1, -1]) arm.bar(C('alloy'), 0.02, [[k * 0.09, 0, 0], [k * 0.09, 0, -long]]); arm.bar(C('steel'), 0.012, [[-0.11, 0, -long], [0.11, 0, -long]]); arm.box(C('dark'), [-0.075, 0.03, -long / 2], [0.02, 0.09, long], 0.008);
    const swing = own(arm.mesh('swingarm', scene)); swing.position.set(0, w.y + 0.06, spec.data.bay.at[1] - 0.24);
    parts.push((lift, steer) => {
      const s = steer(0); pivot.rotationQuaternion = Quaternion.RotationAxis(axis, s); swing.rotation.x = Math.asin(Math.max(-0.9, Math.min(0.9, (w.y + lift(1) - swing.position.y) / long)));
      const at = new Vector3(0, spec.wheels[0]!.y + lift(0) - b.head.y, spec.wheels[0]!.z - b.head.z).applyRotationQuaternionInPlace(pivot.rotationQuaternion); hubs[0]!.hub.position.copyFrom(b.head).addInPlace(at); Quaternion.RotationAxisToRef(axis, s, hubs[0]!.hub.rotationQuaternion!);
    });
  } else {
    const f = frame(spec, scene); own(f.body); panels = new Panels([f.body]); own(f.cabin);
    const ring = new Shapes(SQUARES), pts: P[] = [], heavy = spec.data.category === 'truck', rr = heavy ? 0.225 : 0.185; for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2; pts.push([Math.cos(a) * rr, Math.sin(a) * rr, 0]); }
    ring.bar(C('dark'), 0.0155, pts, 10); for (const a of [0, Math.PI, -Math.PI / 2]) ring.box(C('dark'), [Math.cos(a) * rr * 0.55, Math.sin(a) * rr * 0.55, 0.012], [Math.abs(Math.cos(a)) * rr + 0.035, Math.abs(Math.sin(a)) * rr + 0.035, 0.012], 0.005); ring.box(C('dark'), [0, 0, 0.014], [0.14, 0.12, 0.05], 0.03); ring.box(C('paint'), [0, rr, -0.001], [0.03, 0.036, 0.034], 0.01);
    const tilt = new TransformNode('column', scene), hoop = own(ring.mesh('steering wheel', scene), tilt); tilt.parent = root; tilt.position.copyFrom(f.column.at); tilt.rotation.x = f.column.tilt;
    parts.push((_, steer) => { hoop.rotation.z = -((steer(0) + steer(1)) / 2) * spec.data.steering.ratio * 0.5; });
    spec.axles.forEach((a) => {
      const [l, r] = a.wheels as [number, number], wl = spec.wheels[l]!, wr = spec.wheels[r]!, driven = spec.driven4.includes(wl.axle), high = wl.y + spec.lift + (heavy ? 0.36 : Math.min(0.42, wl.tyre.radius + 0.06));
      const springs = [l, r].map((i) => { const m = own(coil(heavy ? 0.075 : 0.055, heavy ? 0.012 : 0.0075)); return { m, i, x: spec.wheels[i]!.x }; });
      if (a.data.suspension === 'solid') {
        const bar = new Shapes(SQUARES), wide = wl.x - wr.x; bar.bar(C('cast'), heavy ? 0.065 : 0.042, [[-wide / 2 + 0.08, 0, 0], [wide / 2 - 0.08, 0, 0]], 14); if (driven) bar.ball(C('cast'), heavy ? 0.2 : 0.135, [a.data.steer ? -0.22 : 0, 0, 0], 18); if (a.data.steer) bar.bar(C('steel'), 0.017, [[-wide / 2 + 0.14, -0.02, 0.17], [wide / 2 - 0.14, -0.02, 0.17]]);
        const beam = own(bar.mesh('axle', scene)); beam.rotationQuaternion = new Quaternion();
        parts.push((lift) => { const yl = wl.y + lift(l), yr = wr.y + lift(r); beam.position.set(0, (yl + yr) / 2, wl.z); Quaternion.RotationAxisToRef(Z, Math.atan2(yl - yr, wide), beam.rotationQuaternion!); for (const q of springs) between(q.m, new Vector3(q.x * 0.62, (q.x > 0 ? yl : yr) + 0.03, wl.z - 0.02), new Vector3(q.x * 0.6, high + 0.13, wl.z - 0.02), 1); });
      } else {
        const arms = [l, r].flatMap((i) => [0, 1].map((top) => { const b = new Shapes(SQUARES); b.bar(C('frame'), top ? 0.015 : 0.02, [[-0.13, 0, 0], [0, 1, 0], [0.13, 0, 0]]); return { m: own(b.mesh('arm', scene)), i, top }; })), shafts = driven ? [l, r].map((i) => { const b = new Shapes(SQUARES); b.bar(C('steel'), 0.016, [[0, 0, 0], [0, 1, 0]]); return { m: own(b.mesh('shaft', scene)), i }; }) : [];
        parts.push((lift) => {
          for (const q of arms) { const w = spec.wheels[q.i]!, y = w.y + (q.top ? 0.13 : -0.11), out = new Vector3(w.x - w.side * 0.11, y + lift(q.i), w.z), from = new Vector3(w.side * Math.min(0.36, Math.abs(w.x) * 0.45), y + 0.02, w.z), d = out.subtract(from), len = d.length(); q.m.position.copyFrom(from); q.m.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(Z, d.scale(1 / len), Vector3.Cross(Z, d.scale(1 / len))); q.m.scaling.y = len; }
          for (const q of shafts) { const w = spec.wheels[q.i]!; between(q.m, new Vector3(w.side * 0.14, w.y + 0.01, w.z), new Vector3(w.x - w.side * 0.06, w.y + lift(q.i), w.z), 1); }
          for (const q of springs) { const w = spec.wheels[q.i]!; between(q.m, new Vector3(w.x - w.side * 0.22, w.y + lift(q.i) - 0.07, w.z), new Vector3(w.x - w.side * 0.32, high + 0.12, w.z - 0.02), 1); }
        });
      }
    });
  }
  const tip = new Quaternion();
  return {
    root, casts,
    pose(_, travel, angle, steer) {
      const lift = (i: number) => travel(i) - spec.axles[spec.wheels[i]!.axle]!.droop;
      spec.wheels.forEach((w, i) => {
        const h = hubs[i]!, a = spec.axles[w.axle]!, pair = a.wheels; if (!(spec.bike && i === 0)) h.hub.position.set(w.x, w.y + lift(i), w.z);
        if (!spec.bike) { const camber = a.data.suspension === 'solid' && pair.length === 2 ? Math.atan2(lift(pair[0]!) - lift(pair[1]!), a.data.track) : 0; Quaternion.RotationAxisToRef(Vector3.UpReadOnly, steer(i), h.hub.rotationQuaternion!); Quaternion.RotationAxisToRef(Z, camber, tip); tip.multiplyToRef(h.hub.rotationQuaternion!, h.hub.rotationQuaternion!); }
        Quaternion.RotationAxisToRef(X, angle(i) % (Math.PI * 2), h.roll.rotationQuaternion!);
      });
      for (const p of parts) p(lift, steer);
    },
    light: (s) => skin.light(s),
    bend: (dents) => panels.bend(dents),
    inside() {},
    dispose() { root.dispose(); for (const m of kinds.values()) m.dispose(); skin.dispose(); },
  };
}
