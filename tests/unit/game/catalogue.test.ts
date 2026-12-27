import { describe, expect, it } from 'vitest';
import { Catalogue, type AssetEntry } from '../../../apps/game/src/assets/catalogue';

const entry = (change: Partial<AssetEntry> = {}): AssetEntry => ({
  id: 'post', category: 'props', class: 'roadside', folder: 'props/post', lods: ['post.lod0.glb', 'post.lod1.glb'], collision: 'post.col.glb', size_m: [0.1, 1, 0.1], origin: 'base', switch_m: [10], hide_m: 50, ...change,
});
const read = (...rows: AssetEntry[]) => new Catalogue({ assets: rows }, 'content/exports');

describe('Catalogue', () => {
  it('finds an asset and says where its files are', () => {
    const list = read(entry());
    expect(list.url(list.get('post'), 'post.lod1.glb')).toBe('content/exports/props/post/post.lod1.glb');
    expect(list.ids()).toEqual(['post']);
  });

  it('names an asset that does not exist', () => {
    expect(() => read(entry()).get('pots')).toThrow('No asset called "pots"');
  });

  it.each([
    ['no detail levels', { lods: [] }, 'has no detail levels'],
    ['a missing switch distance', { switch_m: [] }, 'one switch distance'],
    ['distances that shrink', { hide_m: 9 }, 'do not grow'],
    ['no collision', { collision: '' }, 'has no collision file'],
    ['a flat size', { size_m: [1, 0, 1] as [number, number, number] }, 'has no real size'],
  ])('refuses an asset with %s', (_, change, why) => {
    expect(() => read(entry(change))).toThrow(why);
  });

  it('refuses the same id twice, and a file that is not a catalogue', () => {
    expect(() => read(entry(), entry())).toThrow('twice');
    expect(() => new Catalogue({}, '')).toThrow('no "assets" list');
  });
});
