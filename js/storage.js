import { GROUP_MATCHES, STORAGE_KEY, STORAGE_VERSION, createDefaultState, emptyPlayoffScore } from "./data.js";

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

const SIX_TEAMS_MIGRATION_KEY = "cw_mig_6teams_3fields";

// Old 5-team matchups by match id, used to carry over a saved score only when the
// same two teams still play under that id in the new 6-team, 3-field schedule.
const OLD_MATCHUPS = {
  "r1-f1": [1, 2],
  "r1-f2": [3, 4],
  "r2-f1": [1, 3],
  "r2-f2": [4, 5],
  "r3-f1": [1, 5],
  "r3-f2": [2, 3],
};

// One-time: move saved state to the 6-team, 3-field schedule.
// Players (checkedIn, teamId, walk-ups) and playoffs are untouched.
// Group scores are kept only for match ids whose matchup is unchanged; ids that now
// hold a different matchup (r2-f2, r3-f2) start empty, and removed round-4 ids are dropped.
function applySixTeamsMigration(scores) {
  try {
    if (localStorage.getItem(SIX_TEAMS_MIGRATION_KEY)) return scores;
    localStorage.setItem(SIX_TEAMS_MIGRATION_KEY, "1");
  } catch {
    return scores;
  }
  const fresh = createDefaultState().scores;
  if (!isObject(scores)) return fresh;
  for (const match of GROUP_MATCHES) {
    const old = OLD_MATCHUPS[match.id];
    const saved = scores[match.id];
    if (old && isObject(saved) && old[0] === match.homeId && old[1] === match.awayId) {
      fresh[match.id] = { ...fresh[match.id], ...saved };
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (isObject(saved)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, scores: fresh }));
    }
  } catch {
    // Keep the in-memory migration even if saving fails.
  }
  return fresh;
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
      scores: applySixTeamsMigration({ ...defaults.scores, ...(isObject(saved.scores) ? saved.scores : {}) }),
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
