export const STORAGE_KEY = "copa-wolverine-2026";
export const STORAGE_VERSION = 1;

export const EVENT = {
  title: "COPA WOLVERINE",
  subtitle: "Belen Jesuit Soccer Alumni",
  details: "Sat, Dec 19, 2026 • 9:30 AM – 1:00 PM ET • OTP Killian (9950 SW 104th St, Miami, FL 33176)",
};

export const TEAMS = [
  { id: 1, name: "Team 1", years: "1995–2009", short: "T1" },
  { id: 2, name: "Team 2", years: "2009–2012", short: "T2" },
  { id: 3, name: "Team 3", years: "2012–2016", short: "T3" },
  { id: 4, name: "Team 4", years: "2015–2023", short: "T4" },
  { id: 5, name: "Team 5", years: "2023–2025", short: "T5" },
  { id: 6, name: "Team 6", years: "Walk-ups", short: "T6" },
];

export const POSITIONS = ["GK", "D", "M", "A"];

export const SEED_PLAYERS = [
  { id: "t1-inigo-abaroa", name: "Inigo Abaroa", year: "08", position: "GK", teamId: 1 },
  { id: "t1-alberto-flamini", name: "Alberto Flamini", year: "05", position: "D", teamId: 1, note: "Plays until 12:00 PM" },
  { id: "t1-robert-grimal", name: "Robert Grimal", year: "09", position: "D", teamId: 1 },
  { id: "t1-gabriel-moran", name: "Gabriel Moran", year: "95", position: "M", teamId: 1 },
  { id: "t1-andres-de-la-ossa", name: "Andres De La Ossa", year: "03", position: "M", teamId: 1 },
  { id: "t1-andres-marmol", name: "Andres Marmol", year: "08", position: "M", teamId: 1 },
  { id: "t1-victor-leon", name: "Victor Leon", year: "02", position: "A", teamId: 1 },
  { id: "t1-emilio-saiz", name: "Emilio Saiz", year: "02", position: "D", teamId: 1 },

  { id: "t2-daniel-mion", name: "Daniel Mion", year: "11", position: "GK", teamId: 2 },
  { id: "t2-gabriel-mion", name: "Gabriel Mion", year: "11", position: "D", teamId: 2 },
  { id: "t2-alexander-durant", name: "Alexander Durant", year: "12", position: "D", teamId: 2 },
  { id: "t2-tomislav-belfranin", name: "Tomislav Belfranin", year: "09", position: "M", teamId: 2 },
  { id: "t2-jose-manuel-perrone", name: "Jose Manuel Perrone", year: "11", position: "M", teamId: 2 },
  { id: "t2-david-garcia", name: "David Garcia", year: "09", position: "A", teamId: 2 },
  { id: "t2-salvador-sanchis", name: "Salvador Sanchis", year: "11", position: "A", teamId: 2 },

  { id: "t3-otto-boudet", name: "Otto Boudet", year: "15", position: "D", teamId: 3 },
  { id: "t3-dorian-acosta", name: "Dorian Acosta", year: "16", position: "D", teamId: 4 },
  { id: "t3-niko-arenas", name: "Niko Arenas", year: "12", position: "M", teamId: 3 },
  { id: "t3-juan-pablo-cobian", name: "Juan Pablo Cobian", year: "12", position: "M", teamId: 3 },
  { id: "t3-augusto-naccarato", name: "Augusto Naccarato", year: "12", position: "M", teamId: 3 },
  { id: "t3-jorge-orta", name: "Jorge Orta", year: "13", position: "A", teamId: 3 },
  { id: "t3-jose-sanchis", name: "Jose Sanchis", year: "14", position: "A", teamId: 3 },

  { id: "t4-alejandro-echeverria", name: "Alejandro Echeverria", year: "20", position: "D", teamId: 4 },
  { id: "t4-manuel-rincon", name: "Manuel Rincon", year: "21", position: "D", teamId: 4 },
  { id: "t4-alejandro-llorente", name: "Alejandro Llorente", year: "21", position: "D", teamId: 4 },
  { id: "t4-jose-maguina", name: "Jose Maguina", year: "15", position: "M", teamId: 3 },
  { id: "t4-maximiliano-llorente", name: "Maximiliano Llorente", year: "18", position: "M", teamId: 4 },
  { id: "t4-mauricio-mejia", name: "Mauricio Mejia", year: "23", position: "A", teamId: 4 },
  { id: "t4-alejandro-vigil", name: "Alejandro Vigil", year: "23", position: "A", teamId: 4 },

  { id: "t5-cristian-moreira", name: "Cristian Moreira", year: "23", position: "D", teamId: 5 },
  { id: "t5-gonzalo-mendoza", name: "Gonzalo Mendoza", year: "25", position: "D", teamId: 5 },
  { id: "t5-alfonso-osorio", name: "Alfonso Osorio", year: "23", position: "M", teamId: 5 },
  { id: "t5-andres-bertorelli", name: "Andres Bertorelli", year: "24", position: "M", teamId: 5 },
  { id: "t5-nicolas-lopez", name: "Nicolas Lopez", year: "25", position: "M", teamId: 5 },
  { id: "t5-martin-garriga", name: "Martin Garriga", year: "24", position: "A", teamId: 5 },

  // Team 6 walk-ups: no class year or position on file.
  { id: "t6-eduardo-poleo", name: "Eduardo Poleo", year: "", position: "", teamId: 6 },
  { id: "t6-andre-toussaint", name: "Andre Toussaint", year: "", position: "", teamId: 6 },
  { id: "t6-teo-waterhouse", name: "Teo Waterhouse", year: "", position: "", teamId: 6 },
  { id: "t6-mateo-pereira", name: "Mateo Pereira", year: "", position: "", teamId: 6 },
  { id: "t6-gaspar-fernandez", name: "Gaspar Fernandez", year: "", position: "", teamId: 6 },
  { id: "t6-miguel-carillo", name: "Miguel Carillo", year: "", position: "", teamId: 6 },
];

export const SEED_ATTENDEES = [
  {
    id: "franco-abaroa-alarcon",
    name: "Franco Abaroa Alarcon",
    year: "11",
    note: "Paid $20 (Non-playing attendee)",
    checkedIn: false,
  },
];

export const GROUP_MATCHES = [
  { id: "r1-f1", round: 1, field: 1, homeId: 1, awayId: 2, time: "10:00–10:20 AM" },
  { id: "r1-f2", round: 1, field: 2, homeId: 3, awayId: 4, time: "10:00–10:20 AM" },
  { id: "r1-f3", round: 1, field: 3, homeId: 5, awayId: 6, time: "10:00–10:20 AM" },
  { id: "r2-f1", round: 2, field: 1, homeId: 1, awayId: 3, time: "10:27–10:47 AM" },
  { id: "r2-f2", round: 2, field: 2, homeId: 2, awayId: 5, time: "10:27–10:47 AM" },
  { id: "r2-f3", round: 2, field: 3, homeId: 4, awayId: 6, time: "10:27–10:47 AM" },
  { id: "r3-f1", round: 3, field: 1, homeId: 1, awayId: 5, time: "10:54–11:14 AM" },
  { id: "r3-f2", round: 3, field: 2, homeId: 2, awayId: 4, time: "10:54–11:14 AM" },
  { id: "r3-f3", round: 3, field: 3, homeId: 3, awayId: 6, time: "10:54–11:14 AM" },
];

export const ROUNDS = [
  {
    id: "checkin",
    label: "Check-in",
    time: "9:30–10:00 AM",
    title: "Check-in, pinnies, warm-up",
    start: "09:30",
    end: "10:00",
  },
  { id: "r1", label: "Round 1", time: "10:00–10:20 AM", start: "10:00", end: "10:20", matches: ["r1-f1", "r1-f2", "r1-f3"] },
  { id: "r2", label: "Round 2", time: "10:27–10:47 AM", start: "10:27", end: "10:47", matches: ["r2-f1", "r2-f2", "r2-f3"] },
  { id: "r3", label: "Round 3", time: "10:54–11:14 AM", start: "10:54", end: "11:14", matches: ["r3-f1", "r3-f2", "r3-f3"] },
  { id: "sf", label: "Semifinals", time: "11:21–11:41 AM", start: "11:21", end: "11:41" },
  { id: "final", label: "Final", time: "11:51 AM–12:11 PM", start: "11:51", end: "12:11" },
];

export const TIMER_PRESETS = [
  { id: "game", label: "20:00 Game", seconds: 20 * 60 },
  { id: "rest", label: "7:00 Rest", seconds: 7 * 60 },
  { id: "final-rest", label: "10:00 Final rest", seconds: 10 * 60 },
];

export function teamById(id) {
  return TEAMS.find((team) => team.id === Number(id)) || null;
}

export function teamLabel(id) {
  const team = teamById(id);
  return team ? `${team.name} (${team.years})` : "TBD";
}

export function normalizeYear(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.slice(-2).padStart(2, "0");
}

export function createDefaultState() {
  return {
    version: STORAGE_VERSION,
    activeTab: "checkin",
    search: "",
    players: SEED_PLAYERS.map((player) => ({
      ...player,
      note: player.note || "",
      checkedIn: false,
      walkUp: false,
    })),
    attendees: SEED_ATTENDEES.map((attendee) => ({ ...attendee })),
    scores: Object.fromEntries(
      GROUP_MATCHES.map((match) => [match.id, { home: null, away: null, locked: false }]),
    ),
    playoffs: {
      frozenSeeds: null,
      sf1: emptyPlayoffScore(),
      sf2: emptyPlayoffScore(),
      final: emptyPlayoffScore(),
    },
    timer: {
      presetId: "game",
      durationSec: 20 * 60,
      remainingMs: 20 * 60 * 1000,
      running: false,
      endsAt: null,
      expired: false,
    },
  };
}

export function emptyPlayoffScore() {
  return { home: null, away: null, pkWinner: null, locked: false };
}
