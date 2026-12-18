// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#27c4a8') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  konbini_onigiri: () => blob(0), // N: Onigiri-kun
  konbini_melonpan: () => blob(1), // N: Melon Pan
  konbini_pudding: () => blob(2), // N: Purin
  konbini_sando: () => blob(3), // N: Egg Sando
  konbini_nikuman: () => blob(4), // N: Nikuman
  konbini_taiyaki: () => blob(5), // R: Taiyaki
  konbini_dango: () => blob(6), // R: Dango Trio
  konbini_mochiice: () => blob(7), // R: Mochi Ice
  konbini_milk: () => blob(8), // R: Ichigo Milk
  konbini_ramune: () => blob(9), // SR: Ramune Pop
  konbini_ramen: () => blob(10), // SR: Cup Ramen
  konbini_softcream: () => blob(11), // SR: Matcha Swirl
  konbini_bento: () => blob(12), // SSR: Deluxe Bento
  konbini_oden: () => blob(13), // SSR: Oden Pot
  konbini_parfait: () => blob(14), // UR: Midnight Parfait
  konbini_yakisoba: () => blob(15), // SECRET: Legendary Yakisoba Pan
};
