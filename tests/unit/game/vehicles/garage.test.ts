/** What the player fits to a vehicle stays fitted, and a saved list that has gone bad never breaks the game. */
import { describe, expect, it } from 'vitest';
import { offers } from '../../../../apps/game/src/ui/workshop';
import { CATALOGUE as C } from '../../../../apps/game/src/vehicles/catalogue';
import { Garage, type Store } from '../../../../apps/game/src/vehicles/garage';
import { specOf } from '../../../../apps/game/src/vehicles/spec';

const store = (text: string | null = null): Store & { text: string | null } => ({ text, getItem() { return this.text; }, setItem(_, t) { this.text = t; } });
const saved = (builds: unknown) => store(JSON.stringify(builds));

describe('the garage', () => {
  it('gives a vehicle as it left the factory until something is done to it', () => {
    expect(new Garage(C, null).get('gidgee')).toEqual({ vehicle: 'gidgee', parts: C.vehicles['gidgee']!.parts });
  });

  it('remembers a build on the next visit, and hands out copies', () => {
    const s = store(), g = new Garage(C, s), build = { vehicle: 'gibber', parts: ['roofrack', 'rooftop-tent'], colour: '#b39a73/#b39a73' };
    g.put(build); g.get('gibber').parts.push('snorkel'); build.parts.push('uhf');
    expect(new Garage(C, s).get('gibber')).toEqual({ vehicle: 'gibber', parts: ['roofrack', 'rooftop-tent'], colour: '#b39a73/#b39a73' });
  });

  it('drops parts it does not know, two in one place, and what no longer goes together', () => {
    const g = new Garage(C, saved({ gibber: { vehicle: 'gibber', parts: ['bullbar', 'bullbar-ally', 'flux-capacitor', 7, 'rooftop-tent', 'constructor'], colour: 'url(x)' } }));
    expect(g.get('gibber')).toEqual({ vehicle: 'gibber', parts: ['bullbar'] });
  });

  it.each(['', '{', 'null', '7', '[]', '{"gibber":null}', '{"gibber":{"parts":"all"}}', '{"toString":{"parts":[]}}', '{"no-such-car":{"parts":[]}}'])('starts afresh from %j', (text) => {
    const g = new Garage(C, store(text)); expect(g.get('gibber').parts).toEqual(C.vehicles['gibber']!.parts); expect(() => specOf(g.get('gibber'), C)).not.toThrow();
  });

  it('carries on when nothing can be written', () => {
    const g = new Garage(C, { getItem: () => null, setItem() { throw new Error('full'); } }); g.put({ vehicle: 'gibber', parts: ['uhf'] }); expect(g.get('gibber').parts).toEqual(['uhf']);
  });
});

describe('the workshop list', () => {
  const all = () => true, find = (parts: string[], id: string, shown = all as (v: string, m: string) => boolean) => offers([C.parts[id]!.slot], { vehicle: 'gibber', parts }, C, shown).find((o) => o.id === id);

  it('says what has to go on first, then lets it on, then shows it fitted', () => {
    expect(find([], 'rooftop-tent')).toMatchObject({ on: false, ok: false, why: 'Fit Flat roof rack first' });
    expect(find(['roofrack'], 'rooftop-tent')).toMatchObject({ on: false, ok: true });
    expect(find(['roofrack', 'rooftop-tent'], 'rooftop-tent')).toMatchObject({ on: true, ok: true });
  });

  it('leaves out what could never go on, and what could not be seen on this vehicle', () => {
    expect(find([], 'tyres-mx')).toBeUndefined(); expect(find([], 'nudgebar')).toBeUndefined();
    expect(find([], 'snorkel', (_, model) => model !== 'snorkel')).toBeUndefined(); expect(find([], 'tyres-at33', () => false), 'tyres have no shape of their own to wait for').toBeDefined();
  });
});
