// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#e8342f') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  daruma_red: () => blob(0), // N: Classic Daruma
  daruma_blue: () => blob(1), // N: Study Daruma
  daruma_sleepy: () => blob(2), // N: Sleepy Daruma
  daruma_matcha: () => blob(3), // N: Matcha Daruma
  daruma_lemon: () => blob(4), // N: Lemon Daruma
  daruma_sakura: () => blob(5), // R: Sakura Daruma
  daruma_punk: () => blob(6), // R: Punk Daruma
  daruma_snow: () => blob(7), // R: Snow Daruma
  daruma_sumo: () => blob(8), // R: Sumo Daruma
  daruma_ninja: () => blob(9), // SR: Ninja Daruma
  daruma_gold: () => blob(10), // SR: Fortune Daruma
  daruma_oni: () => blob(11), // SR: Oni Daruma
  daruma_samurai: () => blob(12), // SSR: Shogun Daruma
  daruma_neon: () => blob(13), // SSR: Neon Daruma
  daruma_galaxy: () => blob(14), // UR: Galaxy Daruma
  daruma_seven: () => blob(15), // SECRET: Lucky Seven Daruma
};
