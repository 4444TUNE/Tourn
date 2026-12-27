import { startGame, type Game } from './game';

declare global {
  interface Window {
    /** The running game, for the automated tests. Only there while developing or with ?bench in the address. */
    tourn?: Game;
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const note = document.querySelector<HTMLElement>('#note')!;

try {
  const game = await startGame(canvas, new URL('content', document.baseURI).href);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('bench')) window.tourn = game;
  note.textContent = matchMedia('(pointer: coarse)').matches ? 'Left thumb walks, right thumb looks' : 'Click to look around. W A S D to walk, Shift to run';
  setTimeout(() => note.classList.add('gone'), 6000);
} catch (e) {
  console.error(e);
  note.textContent = "Tour'n Aus could not start. Try reloading the page, or a newer browser.";
}
