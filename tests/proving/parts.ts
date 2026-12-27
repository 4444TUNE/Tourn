/** The proving report is worked out in parts that run side by side; each leaves its rows here for `setup.ts` to put together. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DIR = join(tmpdir(), 'tourn-proving');
export const save = (part: string, rows: unknown): void => { mkdirSync(DIR, { recursive: true }); writeFileSync(join(DIR, `${part}.json`), JSON.stringify(rows)); };
export const load = <T>(part: string): T => JSON.parse(readFileSync(join(DIR, `${part}.json`), 'utf8')) as T;
