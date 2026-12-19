import { STORAGE_KEY, STORAGE_VERSION, createDefaultState, emptyPlayoffScore } from "./data.js";

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function mergePlayoff(saved) {
  return {
    ...emptyPlayoffScore(),
    ...(isObject(saved) ? saved : {}),
  };
}

export function loadState() {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (!isObject(saved) || saved.version !== STORAGE_VERSION) return defaults;

    const players = Array.isArray(saved.players) && saved.players.length
      ? saved.players
      : defaults.players;
    const attendees = Array.isArray(saved.attendees) && saved.attendees.length
      ? saved.attendees
      : defaults.attendees;

    return {
      ...defaults,
      ...saved,
      players,
      attendees,
      scores: { ...defaults.scores, ...(isObject(saved.scores) ? saved.scores : {}) },
      playoffs: {
        frozenSeeds: saved.playoffs?.frozenSeeds || null,
        sf1: mergePlayoff(saved.playoffs?.sf1),
        sf2: mergePlayoff(saved.playoffs?.sf2),
        final: mergePlayoff(saved.playoffs?.final),
      },
      timer: { ...defaults.timer, ...(isObject(saved.timer) ? saved.timer : {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveState(state) {
  const payload = {
    version: STORAGE_VERSION,
    activeTab: state.activeTab,
    players: state.players,
    attendees: state.attendees,
    scores: state.scores,
    playoffs: state.playoffs,
    timer: state.timer,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}
