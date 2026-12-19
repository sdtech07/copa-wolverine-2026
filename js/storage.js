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

function mergeSeedPlayers(savedPlayers, seedPlayers) {
  if (!Array.isArray(savedPlayers) || !savedPlayers.length) return seedPlayers;
  const ids = new Set(savedPlayers.map((player) => player?.id));
  const names = new Set(
    savedPlayers.map((player) => String(player?.name || "").trim().toLowerCase()).filter(Boolean),
  );
  const missing = seedPlayers
    .filter((seed) => !ids.has(seed.id) && !names.has(seed.name.trim().toLowerCase()))
    .map((seed) => ({ ...seed, note: seed.note || "", checkedIn: false, walkUp: false }));
  return missing.length ? [...savedPlayers, ...missing] : savedPlayers;
}

const SWAP_MIGRATION_KEY = "cw_mig_swap_maguina_dorian";

// One-time: swap Dorian Acosta (was Team 3) and Jose Maguina (was Team 4).
// Only moves a player if they are still on their original team, so manual moves are respected.
// Touches only teamId; checkedIn and every other field stay as saved.
function applyTeamSwapMigration(players) {
  try {
    if (localStorage.getItem(SWAP_MIGRATION_KEY)) return players;
    localStorage.setItem(SWAP_MIGRATION_KEY, "1");
  } catch {
    return players;
  }
  if (!Array.isArray(players)) return players;
  const isPlayer = (player, id, name) =>
    player?.id === id || String(player?.name || "").trim().toLowerCase() === name;
  const next = players.map((player) => {
    if (isPlayer(player, "t3-dorian-acosta", "dorian acosta") && Number(player.teamId) === 3) {
      return { ...player, teamId: 4 };
    }
    if (isPlayer(player, "t4-jose-maguina", "jose maguina") && Number(player.teamId) === 4) {
      return { ...player, teamId: 3 };
    }
    return player;
  });
  // Persist immediately so the one-time marker and the saved teams never disagree.
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (isObject(saved)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, players: next }));
    }
  } catch {
    // Keep the in-memory swap even if saving fails.
  }
  return next;
}

export function loadState() {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    if (!isObject(saved) || saved.version !== STORAGE_VERSION) return defaults;

    const players = applyTeamSwapMigration(mergeSeedPlayers(saved.players, defaults.players));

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
