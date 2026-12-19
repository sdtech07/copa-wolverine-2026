import { TEAMS } from "./data.js";

export const GD_CAP = 4;

export function isScoreEntered(score) {
  return Number.isInteger(score);
}

export function isMatchComplete(entry) {
  return Boolean(entry) && isScoreEntered(entry.home) && isScoreEntered(entry.away);
}

export function capDiff(goalsFor, goalsAgainst) {
  const raw = goalsFor - goalsAgainst;
  if (raw > GD_CAP) return GD_CAP;
  if (raw < -GD_CAP) return -GD_CAP;
  return raw;
}

export function emptyTeamStats(team) {
  return {
    id: team.id,
    name: team.name,
    years: team.years,
    gp: 0,
    w: 0,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    rawGd: 0,
    pts: 0,
    ppg: 0,
  };
}

export function completedGroupMatches(matches, scores) {
  return matches
    .filter((match) => isMatchComplete(scores[match.id]))
    .map((match) => ({
      ...match,
      homeScore: scores[match.id].home,
      awayScore: scores[match.id].away,
    }));
}

export function computeTeamStats(teams, playedMatches) {
  const table = new Map(teams.map((team) => [team.id, emptyTeamStats(team)]));

  for (const match of playedMatches) {
    const home = table.get(match.homeId);
    const away = table.get(match.awayId);
    if (!home || !away) continue;

    const homeScore = match.homeScore;
    const awayScore = match.awayScore;
    const homeCap = capDiff(homeScore, awayScore);
    const awayCap = capDiff(awayScore, homeScore);

    home.gp += 1;
    away.gp += 1;
    home.gf += homeScore;
    home.ga += awayScore;
    away.gf += awayScore;
    away.ga += homeScore;
    home.gd += homeCap;
    away.gd += awayCap;
    home.rawGd += homeScore - awayScore;
    away.rawGd += awayScore - homeScore;

    if (homeScore > awayScore) {
      home.w += 1;
      home.pts += 3;
      away.l += 1;
    } else if (awayScore > homeScore) {
      away.w += 1;
      away.pts += 3;
      home.l += 1;
    } else {
      home.d += 1;
      away.d += 1;
      home.pts += 1;
      away.pts += 1;
    }
  }

  for (const row of table.values()) {
    row.ppg = row.gp === 0 ? 0 : row.pts / row.gp;
  }

  return [...table.values()];
}

function comparePpg(a, b) {
  const aGp = a.gp === 0 ? 1 : a.gp;
  const bGp = b.gp === 0 ? 1 : b.gp;
  const aPts = a.gp === 0 ? 0 : a.pts;
  const bPts = b.gp === 0 ? 0 : b.pts;
  const left = aPts * bGp;
  const right = bPts * aGp;
  if (left === right) return 0;
  return right - left;
}

export function comparePrimary(a, b) {
  const ppg = comparePpg(a, b);
  if (ppg !== 0) return ppg;
  if (a.gd !== b.gd) return b.gd - a.gd;
  if (a.gf !== b.gf) return b.gf - a.gf;
  return 0;
}

function samePrimary(a, b) {
  return comparePrimary(a, b) === 0;
}

function miniTableOrder(group, playedMatches) {
  const ids = new Set(group.map((row) => row.id));
  const miniMatches = playedMatches.filter(
    (match) => ids.has(match.homeId) && ids.has(match.awayId),
  );
  const miniStats = computeTeamStats(
    group.map((row) => ({ id: row.id, name: row.name, years: row.years })),
    miniMatches,
  );
  const miniById = new Map(miniStats.map((row) => [row.id, row]));

  return [...group].sort((a, b) => {
    const miniA = miniById.get(a.id);
    const miniB = miniById.get(b.id);
    const primary = comparePrimary(miniA, miniB);
    if (primary !== 0) return primary;
    return a.id - b.id;
  });
}

export function rankStandings(stats, playedMatches) {
  const ordered = [...stats].sort((a, b) => {
    const primary = comparePrimary(a, b);
    if (primary !== 0) return primary;
    return a.id - b.id;
  });

  const ranked = [];
  let index = 0;
  while (index < ordered.length) {
    let end = index + 1;
    while (end < ordered.length && samePrimary(ordered[index], ordered[end])) {
      end += 1;
    }
    const group = ordered.slice(index, end);
    const resolved = group.length > 1 ? miniTableOrder(group, playedMatches) : group;
    ranked.push(...resolved);
    index = end;
  }

  return ranked.map((row, rankIndex) => ({
    ...row,
    rank: rankIndex + 1,
    playoffs: rankIndex < 4,
  }));
}

export function buildStandings(matches, scores, teams = TEAMS) {
  const played = completedGroupMatches(matches, scores);
  const stats = computeTeamStats(teams, played);
  return rankStandings(stats, played);
}

export function formatPpg(row) {
  if (!row.gp) return "—";
  return row.ppg.toFixed(2);
}

export function formatGd(value) {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function groupStageProgress(matches, scores) {
  const complete = matches.filter((match) => isMatchComplete(scores[match.id])).length;
  return { complete, total: matches.length, done: complete === matches.length };
}
