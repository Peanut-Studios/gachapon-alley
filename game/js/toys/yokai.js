// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#7a4bd6') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  yokai_lantern: () => blob(0), // N: Lantern Ghost
  yokai_umbrella: () => blob(1), // N: Kasa Hopper
  yokai_kappa: () => blob(2), // N: Kappa
  yokai_hitotsume: () => blob(3), // N: One-Eye Kozo
  yokai_nurikabe: () => blob(4), // N: Nurikabe
  yokai_tanuki: () => blob(5), // R: Tanuki
  yokai_kitsune: () => blob(6), // R: Kitsune
  yokai_yuki: () => blob(7), // R: Yuki-Onna
  yokai_nekomata: () => blob(8), // R: Nekomata
  yokai_oni: () => blob(9), // SR: Little Oni
  yokai_tengu: () => blob(10), // SR: Tengu
  yokai_baku: () => blob(11), // SR: Baku
  yokai_raijin: () => blob(12), // SSR: Raijin
  yokai_fujin: () => blob(13), // SSR: Fujin
  yokai_ninetail: () => blob(14), // UR: Nine-Tail
  yokai_lord: () => blob(15), // SECRET: Night Parade Lord
};
