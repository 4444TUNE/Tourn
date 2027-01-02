import { MAPS, startGame, type Game, type MapName } from './game';

declare global {
  interface Window {
    /** The running game, for the automated tests. Only there while developing or with ?bench in the address. */
    tourn?: Game;
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const note = document.querySelector<HTMLElement>('#note')!;

try {
  const asked = new URLSearchParams(location.search), map = asked.get('map') as MapName | null;
  const game = await startGame(canvas, new URL('content', document.baseURI).href, map && MAPS.includes(map) ? map : 'test-ground', asked.has('traffic') ? Number(asked.get('traffic')) || 0 : undefined);
  if (import.meta.env.DEV || asked.has('bench')) window.tourn = game;
  const thumbs = matchMedia('(pointer: coarse)').matches;
  if (game.driving) note.textContent = thumbs ? 'Left thumb steers. Pedals are on the right' : 'W A S D to drive, F to get out, V for another vehicle, B for the workshop';
  else note.textContent = thumbs ? 'Left thumb walks, right thumb looks' : 'Click to look around. W A S D to walk, Shift to run';
  setTimeout(() => note.classList.add('gone'), 6000);
} catch (e) {
  console.error(e);
  note.textContent = "Tour'n Aus could not start. Try reloading the page, or a newer browser.";
}
