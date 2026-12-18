// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#e9eef7') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  mecha_scout: () => blob(0), // N: Scout Unit
  mecha_dozer: () => blob(1), // N: Dozer Unit
  mecha_diver: () => blob(2), // N: Diver Unit
  mecha_cargo: () => blob(3), // N: Cargo Unit
  mecha_medic: () => blob(4), // N: Medic Unit
  mecha_ninja: () => blob(5), // R: Shinobi Unit
  mecha_rocket: () => blob(6), // R: Rocket Unit
  mecha_drill: () => blob(7), // R: Drill Unit
  mecha_radar: () => blob(8), // R: Radar Unit
  mecha_samurai: () => blob(9), // SR: Samurai Frame
  mecha_angel: () => blob(10), // SR: Seraph Frame
  mecha_tank: () => blob(11), // SR: Fortress Frame
  mecha_dragon: () => blob(12), // SSR: Dragon Frame
  mecha_phantom: () => blob(13), // SSR: Phantom Frame
  mecha_combiner: () => blob(14), // UR: Dai-Gattai
  mecha_zero: () => blob(15), // SECRET: Unit Zero
};
