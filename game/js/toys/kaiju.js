// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#4dbb3c') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  kaiju_leaf: () => blob(0), // N: Leafzilla
  kaiju_sea: () => blob(1), // N: Splashra
  kaiju_rock: () => blob(2), // N: Gorock
  kaiju_sand: () => blob(3), // N: Sandon
  kaiju_puff: () => blob(4), // N: Puffgon
  kaiju_fire: () => blob(5), // R: Blazedon
  kaiju_thunder: () => blob(6), // R: Voltara
  kaiju_toxic: () => blob(7), // R: Toxira
  kaiju_moth: () => blob(8), // R: Mothling
  kaiju_ice: () => blob(9), // SR: Frostgon
  kaiju_mecha: () => blob(10), // SR: Mecha Leafzilla
  kaiju_twin: () => blob(11), // SR: Twinhead
  kaiju_lava: () => blob(12), // SSR: Lavagon
  kaiju_crystal: () => blob(13), // SSR: Crystalon
  kaiju_king: () => blob(14), // UR: King Kaiju
  kaiju_zero: () => blob(15), // SECRET: Kaiju Zero
};
