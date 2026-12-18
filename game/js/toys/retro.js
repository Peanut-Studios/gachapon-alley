// PLACEHOLDER art for this series: replace every toy with a real drawing (see toys/sushi.js and docs/TOYS.md).
import { cel, face, ground, gloss } from '../toykit.js';

const EYES = ['sparkle', 'happy', 'sleepy', 'wink', 'wide', 'angry', 'star', 'cross'];
const blob = (i) => ground() + cel(`<ellipse cx="50" cy="${62 - (i % 8)}" rx="${22 + (i % 8)}" ry="27"/>`, '#3d7bff') + gloss(38, 44) + face(50, 62, { eye: EYES[i % 8] });

export default {
  retro_cart: () => blob(0), // N: Cartridge
  retro_stick: () => blob(1), // N: Joystick
  retro_token: () => blob(2), // N: Lucky Token
  retro_floppy: () => blob(3), // N: Floppy Disk
  retro_cassette: () => blob(4), // N: Mixtape
  retro_handheld: () => blob(5), // R: Pocket Player
  retro_crt: () => blob(6), // R: Tiny CRT
  retro_gamepad: () => blob(7), // R: Gamepad
  retro_vhs: () => blob(8), // R: VHS Tape
  retro_cabinet: () => blob(9), // SR: Mini Cabinet
  retro_boombox: () => blob(10), // SR: Boombox
  retro_crane: () => blob(11), // SR: Crane Game
  retro_pachinko: () => blob(12), // SSR: Pachinko Pal
  retro_visor: () => blob(13), // SSR: Virtual Visor
  retro_gold: () => blob(14), // UR: Golden Cabinet
  retro_phantom: () => blob(15), // SECRET: Phantom Cabinet
};
