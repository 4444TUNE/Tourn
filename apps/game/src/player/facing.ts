/** Which way a heading looks, as [east, south]: 0 is south, and it grows clockwise seen from above, the same as an asset's heading. */
export function facing(headingDeg: number): [number, number] {
  const a = (headingDeg * Math.PI) / 180;
  return [-Math.sin(a), Math.cos(a)];
}
