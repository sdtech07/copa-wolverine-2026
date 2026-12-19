import { isMatchComplete, isScoreEntered } from "./standings.js";

export function currentSeeds(standings) {
  return {
    sf1: [standings[0]?.id ?? null, standings[3]?.id ?? null],
    sf2: [standings[1]?.id ?? null, standings[2]?.id ?? null],
  };
}

export function seedsMatch(a, b) {
  if (!a || !b) return false;
  return a.sf1[0] === b.sf1[0] && a.sf1[1] === b.sf1[1] && a.sf2[0] === b.sf2[0] && a.sf2[1] === b.sf2[1];
}

export function playoffHasScores(playoffs) {
  return ["sf1", "sf2", "final"].some((key) => {
    const entry = playoffs[key];
    return isScoreEntered(entry?.home) || isScoreEntered(entry?.away) || entry?.pkWinner;
  });
}

export function resolveSeeds(playoffs, standings) {
  if (playoffs.frozenSeeds) return playoffs.frozenSeeds;
  return currentSeeds(standings);
}

export function regulationWinner(homeId, awayId, entry) {
  if (!isMatchComplete(entry) || !homeId || !awayId) return null;
  if (entry.home > entry.away) return homeId;
  if (entry.away > entry.home) return awayId;
  return null;
}

export function isDraw(entry) {
  return isMatchComplete(entry) && entry.home === entry.away;
}

export function playoffWinner(homeId, awayId, entry) {
  const regulation = regulationWinner(homeId, awayId, entry);
  if (regulation) return regulation;
  if (!isDraw(entry)) return null;
  if (entry.pkWinner === homeId || entry.pkWinner === awayId) return entry.pkWinner;
  return null;
}

export function finalists(seeds, playoffs) {
  return {
    homeId: playoffWinner(seeds.sf1[0], seeds.sf1[1], playoffs.sf1),
    awayId: playoffWinner(seeds.sf2[0], seeds.sf2[1], playoffs.sf2),
  };
}

export function championId(seeds, playoffs) {
  const { homeId, awayId } = finalists(seeds, playoffs);
  return playoffWinner(homeId, awayId, playoffs.final);
}
