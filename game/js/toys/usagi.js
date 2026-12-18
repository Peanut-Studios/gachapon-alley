// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#2b2a6b') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  usagi_mochi: () => blob(0), // N: Mochi Usagi
  usagi_astro: () => blob(1), // N: Astro Usagi
  usagi_comet: () => blob(2), // N: Comet Usagi
  usagi_carrot: () => blob(3), // N: Carrot Usagi
  usagi_crescent: () => blob(4), // N: Crescent Usagi
  usagi_alien: () => blob(5), // R: Alien Usagi
  usagi_saturn: () => blob(6), // R: Saturn Usagi
  usagi_rocket: () => blob(7), // R: Rocket Usagi
  usagi_nebula: () => blob(8), // R: Nebula Usagi
  usagi_star: () => blob(9), // SR: Star Idol Usagi
  usagi_hole: () => blob(10), // SR: Void Usagi
  usagi_sun: () => blob(11), // SR: Solar Usagi
  usagi_knight: () => blob(12), // SSR: Meteor Knight
  usagi_aurora: () => blob(13), // SSR: Aurora Usagi
  usagi_kaguya: () => blob(14), // UR: Princess Kaguya
  usagi_jade: () => blob(15), // SECRET: Jade Rabbit
};
