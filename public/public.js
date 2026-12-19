import {
  EVENT, GROUP_MATCHES, ROUNDS, SEED_PLAYERS, STORAGE_KEY, TEAMS, TIMER_PRESETS,
  createDefaultState, teamLabel,
} from "../js/data.js";
import {
  buildStandings, formatGd, formatPpg, groupStageProgress, isMatchComplete,
} from "../js/standings.js";
import { championId, finalists, isDraw, playoffWinner, resolveSeeds } from "../js/bracket.js";

function localSnapshot() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.scores || saved?.playoffs) return saved;
  } catch {
    // Storage may be disabled or contain invalid JSON.
  }
  return null;
}

async function publishedSnapshot() {
  try {
    const response = await fetch(`scores.json?t=${Date.now()}`, { cache: "no-store" });
    if (response.ok) return await response.json();
  } catch {
    // Publishing a snapshot is optional.
  }
  return null;
}

function tournament(snapshot) {
  const { scores, playoffs } = createDefaultState();
  for (const id of Object.keys(scores)) {
    scores[id] = { ...scores[id], ...snapshot?.scores?.[id] };
  }
  for (const id of ["sf1", "sf2", "final"]) {
    playoffs[id] = { ...playoffs[id], ...snapshot?.playoffs?.[id] };
  }
  const frozen = snapshot?.playoffs?.frozenSeeds;
  if (["sf1", "sf2"].every(id => Array.isArray(frozen?.[id]) && frozen[id].length === 2 &&
    frozen[id].every(seed => TEAMS.some(team => team.id === seed)))) {
    playoffs.frozenSeeds = frozen;
  }

  const standings = buildStandings(GROUP_MATCHES, scores);
  const progress = groupStageProgress(GROUP_MATCHES, scores);
  const seeds = resolveSeeds(playoffs, standings);
  const { homeId, awayId } = finalists(seeds, playoffs);
  const showTeams = progress.complete || playoffs.frozenSeeds;
  const games = [
    { id: "sf1", round: "sf", field: 1, title: "Semifinal 1", slots: ["#1", "#4"], ids: showTeams ? seeds.sf1 : [] },
    { id: "sf2", round: "sf", field: 2, title: "Semifinal 2", slots: ["#2", "#3"], ids: showTeams ? seeds.sf2 : [] },
    { id: "final", round: "final", field: 1, title: "Final", slots: ["Winner SF1", "Winner SF2"], ids: [homeId, awayId] },
  ];
  return { scores, playoffs, standings, progress, games, champion: championId(seeds, playoffs) };
}

// append treats strings as text, including every value from a snapshot.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

const heading = (title, detail) => el("div", "section-heading", el("h2", "", title), el("span", "", detail));
const strip = (title, detail) => el("h3", "strip", title, el("small", "", detail));
const note = text => el("p", "note", text);
const progressText = ({ complete, total }) => `${complete} / ${total} group matches entered`;
const rules = "GD is capped at +4 and −4 per game. A 7–1 win counts as +4 for the winner and −4 for the loser. Tiebreakers: PPG, capped GD, GF, then head-to-head. Top 4 advance to the semifinals. Every team plays 3 group games against 3 distinct opponents, with no byes.";

function teams() {
  const cards = TEAMS.map(team => {
    const players = SEED_PLAYERS.filter(player => player.teamId === team.id);
    return el("article", "panel", strip(teamLabel(team.id), `${players.length} players`),
      ...players.map(player => el("div", "player",
        el("span", "position", player.position || ""), player.name, el("b", "", player.year ? "'" + player.year : ""))));
  });
  const injured = [
    { name: "Sebastian Duque", year: "11" },
    { name: "Franco Abaroa Alarcon", year: "11" },
    { name: "Gabriel Loret de Mola", year: "11" },
  ];
  cards.push(el("article", "panel injured", strip("Injured Viejos 🤕", `${injured.length} not playing`),
    ...injured.map(person => el("div", "player",
      el("span", "position out", "NP"), person.name, el("b", "", person.year ? "'" + person.year : "")))));
  return [heading("Teams", `${TEAMS.length} teams · ${SEED_PLAYERS.length} players`), el("div", "grid", ...cards)];
}

function fixture(field, home, away, score, game, winner) {
  const complete = isMatchComplete(score);
  const pending = game && complete && !winner;
  const status = pending ? "PKs pending" : complete ? "Final" : "Scheduled";
  const card = el("div", "fixture",
    el("div", "metadata", game ? `${game.title} · Field ${field}` : `Field ${field}`,
      el("span", complete && !pending ? "finished" : "", status)),
    el("div", "pair", el("strong", "", home),
      el("b", complete ? "result" : "versus", complete ? `${score.home}–${score.away}` : "vs"),
      el("strong", "", away)));
  if (winner && isDraw(score)) card.append(note(`${teamLabel(winner)} won on PKs`));
  return card;
}

function knockout(game, playoffs) {
  const [home, away] = game.ids;
  const entry = playoffs[game.id];
  return fixture(game.field, home ? teamLabel(home) : game.slots[0],
    away ? teamLabel(away) : game.slots[1], entry, game, playoffWinner(home, away, entry));
}

function schedule({ scores, games, playoffs, progress }) {
  const blocks = ROUNDS.map(round => {
    const block = el("article", "panel", strip(round.label, round.time));
    if (round.title) block.append(note(round.id === "checkin" ? round.title.replace(/warm-up/, "warm-up, morning prayer") : round.title));
    if (round.matches) {
      for (const match of GROUP_MATCHES.filter(m => round.matches.includes(m.id))) {
        block.append(fixture(match.field, teamLabel(match.homeId), teamLabel(match.awayId), scores[match.id]));
      }
      if (round.resting) block.append(note(`Resting · ${teamLabel(round.resting)}`));
    }
    if (round.id === "sf" && !progress.done) block.append(note("Projected seeds"));
    for (const game of games.filter(g => g.round === round.id)) block.append(knockout(game, playoffs));
    return block;
  });
  return [heading("Schedule", "Miami time (ET)"), ...blocks];
}

function rankings({ standings, progress }) {
  const columns = ["Rank", "Team", "GP", "W", "D", "L", "GF", "GA", "GD", "Pts", "PPG"];
  const rows = standings.map(row => {
    const team = el("th", "", teamLabel(row.id));
    if (progress.complete && row.playoffs) team.append(el("small", "qualified", "Playoffs"));
    const stats = [row.gp, row.w, row.d, row.l, row.gf, row.ga, formatGd(row.gd), row.pts, formatPpg(row)];
    return el("tr", "", el("td", "", row.rank), team, ...stats.map((value, i) =>
      el("td", "", el("small", "", columns[i + 2]), value)));
  });
  return [heading("Standings", progressText(progress)),
    el("table", "ranking", el("thead", "", el("tr", "", ...columns.map(c => el("th", "", c)))),
      el("tbody", "", ...rows)), note(rules)];
}

function bracket({ progress, games, playoffs, champion }) {
  const content = [heading("Playoffs", progress.done ? "Group stage complete" : "Projected seeds")];
  if (champion) content.push(el("div", "champion", "Champion", el("strong", "", teamLabel(champion))));
  for (const game of games) {
    const round = ROUNDS.find(r => r.id === game.round);
    content.push(el("article", "panel", strip(game.slots.join(" vs "), round.time), knockout(game, playoffs)));
  }
  return content;
}

function format() {
  const minutes = id => TIMER_PRESETS.find(preset => preset.id === id).seconds / 60;
  return [
    heading("Format", EVENT.subtitle),
    el("article", "panel", strip("Tournament day", "Miami time (ET)"), note(EVENT.details),
      ...ROUNDS.map(round => el("div", "timeline", round.label, el("b", "", round.time)))),
    el("article", "panel", strip("Group stage", `${TEAMS.length} teams · 3 fields`),
      note(`${TEAMS.length} teams on 3 fields play 3 group rounds of 3 games, so every team plays 3 group games against 3 distinct opponents, with no byes. Games last ${minutes("game")} minutes with ${minutes("rest")}-minute breaks. The break before the final lasts ${minutes("final-rest")} minutes.`),
      note("A win earns 3 points, a draw 1 point and a loss 0 points. Teams are ranked by points per game (PPG)."),
      note(rules)),
    el("article", "panel", strip("Playoffs", "Top 4"),
      note("Semifinal 1 pairs #1 vs #4. Semifinal 2 pairs #2 vs #3. The winners meet in the final. For semi-final and final, if the game is tied, then a 7-minute golden goal, then penalties.")),
  ];
}

const views = { teams, schedule, standings: rankings, playoffs: bracket, format };
const links = [...document.querySelectorAll("nav a")];
let published;
function render() {
  const active = links.find(link => link.hash === location.hash) || links[0];
  for (const link of links) {
    if (link === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const view = views[active.hash.slice(1)];
  document.querySelector("main").replaceChildren(...view(tournament(localSnapshot() || published)));
}

window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
window.addEventListener("storage", event => {
  if (!event.key || event.key === STORAGE_KEY) render();
});
window.addEventListener("pageshow", render);
render();
published = await publishedSnapshot();
render();

const mapChooser = document.getElementById("map-chooser");
const venueTrigger = document.getElementById("venue-trigger");
if (mapChooser && venueTrigger) {
  const closeChooser = () => { if (mapChooser.open) mapChooser.close(); };
  venueTrigger.addEventListener("click", () => {
    if (typeof mapChooser.showModal === "function") mapChooser.showModal();
    else mapChooser.setAttribute("open", "");
  });
  document.getElementById("map-cancel").addEventListener("click", closeChooser);
  mapChooser.addEventListener("click", event => { if (event.target === mapChooser) closeChooser(); });
  mapChooser.querySelectorAll(".map-option").forEach(link => link.addEventListener("click", closeChooser));
  mapChooser.addEventListener("keydown", event => { if (event.key === "Escape") closeChooser(); });
}
