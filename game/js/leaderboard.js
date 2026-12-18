// STUB: the leaderboard client. Off while LEADERBOARD_URL is empty. See docs/ARCHITECTURE.md ("Leaderboard").
import { LEADERBOARD_URL } from './data.js';

export const leaderboard = {
  enabled: !!LEADERBOARD_URL,
  async top() { return { entries: [], total: 0 }; },
  async submit() { return null; },
};
