// STUB of the sound: the real one is being built against docs/ARCHITECTURE.md ("audio").
const settings = { sfx: true, music: true, volume: 0.7 };
export const audio = {
  init() {},
  handle() {},
  ui() {},
  set(next) { Object.assign(settings, next); },
  get() { return { ...settings }; },
};
