/** A moving part of an asset, named after the bone it is on. All in the game's axes. */
export interface Joint {
  /** What it turns about, through the bone's own place. */
  axis: [number, number, number];
  /** Degrees it turns to be wide open: doors and lids. */
  open?: number;
  /** Degrees at nothing and at `top`: the needle of a gauge. */
  from?: number;
  to?: number;
  top?: number;
}

/** One finished asset, as written to assets/exports/index.json by tools/art/make.py. */
export interface AssetEntry {
  id: string;
  category: string;
  class: string;
  folder: string;
  lods: string[];
  collision: string;
  /** Width, height and depth in metres. */
  size_m: [number, number, number];
  origin: string;
  /** Distances in metres where the next detail level takes over; one fewer than `lods`. */
  switch_m: number[];
  /** Distance in metres past which it is not drawn. */
  hide_m: number;
  /** What moves, by bone. */
  joints?: Record<string, Joint>;
  /** The colour its paint was baked in, the second one above the waist line if it has two, and the dust baked over both, so the game can paint it another. */
  paint?: { colour: string; upper?: string; dust: string };
}

/** The list of everything the game can put in the world, looked up by id. */
export class Catalogue {
  private readonly entries: ReadonlyMap<string, AssetEntry>;

  constructor(
    data: unknown,
    private readonly root: string,
  ) {
    const list = (data as { assets?: unknown } | null)?.assets;
    if (!Array.isArray(list)) throw new Error('The asset catalogue has no "assets" list.');
    const entries = new Map<string, AssetEntry>();
    for (const row of list as AssetEntry[]) {
      const fault = faultIn(row);
      if (fault) throw new Error(`Asset "${row?.id ?? '?'}" in the catalogue ${fault}.`);
      if (entries.has(row.id)) throw new Error(`Asset "${row.id}" is in the catalogue twice.`);
      entries.set(row.id, row);
    }
    this.entries = entries;
  }

  /** The entry for an id. Throws when there is none, so a typo in a map shows up at once. */
  get(id: string): AssetEntry {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`No asset called "${id}" in the catalogue.`);
    return entry;
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  ids(): string[] {
    return [...this.entries.keys()];
  }

  /** Where to load one of an asset's files from. */
  url(entry: AssetEntry, file: string): string {
    return `${this.root}/${entry.folder}/${file}`;
  }
}

function faultIn(row: AssetEntry): string | null {
  if (!row || typeof row.id !== 'string' || !row.id) return 'has no id';
  if (!Array.isArray(row.lods) || row.lods.length === 0) return 'has no detail levels';
  if (!Array.isArray(row.switch_m) || row.switch_m.length !== row.lods.length - 1) return 'needs one switch distance between each pair of detail levels';
  const distances = [...row.switch_m, row.hide_m];
  if (distances.some((d, i) => !(d > (distances[i - 1] ?? 0)))) return 'has switch distances that do not grow';
  if (!row.collision) return 'has no collision file';
  if (!Array.isArray(row.size_m) || row.size_m.length !== 3 || row.size_m.some((m) => !(m > 0))) return 'has no real size';
  for (const [bone, j] of Object.entries(row.joints ?? {})) {
    if (!Array.isArray(j.axis) || j.axis.length !== 3 || !(Math.hypot(...j.axis) > 0)) return `has a joint "${bone}" that turns about nothing`;
    if (j.top !== undefined && (!(j.top > 0) || j.from === undefined || j.to === undefined)) return `has a gauge "${bone}" with no scale`;
  }
  if (row.paint && !Object.values(row.paint).every((c) => /^#[0-9a-f]{6}$/i.test(c))) return 'has paint that is not a colour';
  return null;
}
