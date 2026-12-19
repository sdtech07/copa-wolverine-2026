import {
  EVENT,
  GROUP_MATCHES,
  POSITIONS,
  ROUNDS,
  TEAMS,
  TIMER_PRESETS,
  createDefaultState,
  normalizeYear,
  teamById,
  teamLabel,
} from "./data.js";
import {
  buildStandings,
  formatGd,
  formatPpg,
  groupStageProgress,
  isMatchComplete,
} from "./standings.js";
import {
  championId,
  currentSeeds,
  finalists,
  isDraw,
  playoffHasScores,
  playoffWinner,
  resolveSeeds,
  seedsMatch,
} from "./bracket.js";
import { clearState, loadState, saveState } from "./storage.js";

const TABS = [
  { id: "checkin", label: "Check-In" },
  { id: "schedule", label: "Schedule" },
  { id: "standings", label: "Standings" },
  { id: "playoffs", label: "Playoffs" },
];

const app = document.getElementById("app");
let state = loadState();
let resetOpen = false;
let timerHandle = null;
let wakeLock = null;
let lastFocus = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function persist() {
  saveState(state);
}

function setState(updater) {
  state = updater(state);
  persist();
  render();
}

function playersOnTeam(teamId) {
  return state.players.filter((player) => player.teamId === Number(teamId));
}

function checkedCount(players) {
  return players.filter((player) => player.checkedIn).length;
}

function standings() {
  return buildStandings(GROUP_MATCHES, state.scores);
}

function maybeFreezeSeeds(next) {
  if (next.playoffs.frozenSeeds) return next;
  if (!playoffHasScores(next.playoffs)) return next;
  return {
    ...next,
    playoffs: {
      ...next.playoffs,
      frozenSeeds: currentSeeds(buildStandings(GROUP_MATCHES, next.scores)),
    },
  };
}

function parseScore(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 30) return null;
  return number;
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function remainingMs(timer = state.timer) {
  if (timer.running && timer.endsAt) {
    return Math.max(0, timer.endsAt - Date.now());
  }
  return Math.max(0, timer.remainingMs);
}

function miamiMinutesNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const isEventDay = map.month === "Dec" && map.day === "19" && map.year === "2026";
  if (!isEventDay) return null;
  return Number(map.hour) * 60 + Number(map.minute);
}

function blockMinutes(hhmm) {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

function currentBlockId() {
  const now = miamiMinutesNow();
  if (now === null) return null;
  const blocks = [
    ...ROUNDS,
    { id: "done", start: "13:00", end: "23:59" },
  ];
  for (const block of blocks) {
    if (now >= blockMinutes(block.start) && now < blockMinutes(block.end)) {
      return block.id;
    }
  }
  if (now < blockMinutes("09:30")) return "checkin";
  return null;
}

async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
    }
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  wakeLock?.release?.();
  wakeLock = null;
}

function beep() {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    gain.gain.value = 0.08;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.35);
  } catch {
    // Audio is optional on the field.
  }
  navigator.vibrate?.([180, 80, 180]);
}

function syncTimerExpiry() {
  if (!state.timer.running) return;
  if (remainingMs() > 0) return;
  state = {
    ...state,
    timer: {
      ...state.timer,
      running: false,
      remainingMs: 0,
      endsAt: null,
      expired: true,
    },
  };
  persist();
  beep();
  releaseWakeLock();
  render();
}

function startTimerLoop() {
  if (timerHandle) return;
  timerHandle = window.setInterval(() => {
    if (!state.timer.running) return;
    syncTimerExpiry();
    const clock = document.querySelector("[data-timer-clock]");
    if (clock) clock.textContent = formatClock(remainingMs());
  }, 250);
}

function teamOptions(selectedId) {
  return TEAMS.map(
    (team) =>
      `<option value="${team.id}" ${Number(selectedId) === team.id ? "selected" : ""}>${escapeHtml(team.name)} (${escapeHtml(team.years)})</option>`,
  ).join("");
}

function positionOptions(selected) {
  return POSITIONS.map(
    (position) =>
      `<option value="${position}" ${selected === position ? "selected" : ""}>${position}</option>`,
  ).join("");
}

function renderHero() {
  const checked = checkedCount(state.players);
  const progress = groupStageProgress(GROUP_MATCHES, state.scores);
  const champ = championId(resolveSeeds(state.playoffs, standings()), state.playoffs);
  return `
    <header class="hero">
      <div class="hero-banner">
        <img class="hero-photo" src="./assets/copa-wolverine-2026-banner.jpg" alt="Night soccer at the Copa Wolverine field, with the Belen B logo" />
        <div class="hero-shade"></div>
      </div>
      <div class="hero-inner">
        <div class="brand-row">
          <div class="brand-mark" aria-hidden="true">B</div>
          <div>
            <p class="eyebrow">Belen Jesuit · Miami</p>
            <h1>${escapeHtml(EVENT.title)}</h1>
            <p class="subtitle">${escapeHtml(EVENT.subtitle)}</p>
          </div>
        </div>
        <p class="event-details">${escapeHtml(EVENT.details)}</p>
        <div class="hero-stats">
          <span class="stat-pill">${checked} / ${state.players.length} checked in</span>
          <span class="stat-pill">${progress.complete} / ${progress.total} group scores</span>
          ${champ ? `<span class="stat-pill">Champion: ${escapeHtml(teamLabel(champ))}</span>` : ""}
        </div>
      </div>
    </header>
  `;
}

function renderTabs() {
  return `
    <nav class="tabs" aria-label="Tournament sections">
      <div class="tab-row" role="tablist">
        ${TABS.map(
          (tab) => `
            <button class="tab" role="tab" data-action="tab" data-tab="${tab.id}" aria-selected="${state.activeTab === tab.id}">
              ${tab.label}
            </button>
          `,
        ).join("")}
      </div>
    </nav>
  `;
}

function renderPlayerRow(player) {
  const note = player.note
    ? `<span class="badge warn">${escapeHtml(player.note)}</span>`
    : "";
  const walkUp = player.walkUp ? `<span class="badge gold">Walk-up</span>` : "";
  return `
    <div class="player-row ${player.checkedIn ? "checked" : ""}">
      <button class="check-btn" data-action="toggle-player" data-id="${escapeHtml(player.id)}" aria-pressed="${player.checkedIn}">
        <span class="check-box" aria-hidden="true">${player.checkedIn ? "✓" : ""}</span>
        <span>
          <span class="player-name">${escapeHtml(player.name)}</span>
          <span class="player-meta">
            ${player.year ? `<span class="badge">'${escapeHtml(player.year)}</span>` : ""}
            ${player.position ? `<span class="badge">${escapeHtml(player.position)}</span>` : ""}
            ${note}
            ${walkUp}
          </span>
        </span>
      </button>
      <select class="team-select" data-action="move-player" data-id="${escapeHtml(player.id)}" aria-label="Move ${escapeHtml(player.name)} to another team">
        ${teamOptions(player.teamId)}
      </select>
    </div>
  `;
}

function renderCheckIn() {
  const query = state.search.trim().toLowerCase();
  const visible = (player) =>
    !query ||
    player.name.toLowerCase().includes(query) ||
    String(player.year || "").includes(query) ||
    String(player.position || "").toLowerCase().includes(query);

  return `
    <section class="panel" role="tabpanel">
      <article class="card">
        <div class="section-head">
          <div>
            <h2>Check-In</h2>
            <p>Tap a player to mark them in. Move teams with the dropdown.</p>
          </div>
          <span class="count-chip">${checkedCount(state.players)} / ${state.players.length}</span>
        </div>
        <input class="search" data-action="search" type="search" placeholder="Search players" value="${escapeHtml(state.search)}" />
      </article>

      <article class="card note-card">
        <div class="section-head">
          <div>
            <h2>Non-Playing Attendees / Special Notes</h2>
            <p>Keep these visible at the field.</p>
          </div>
        </div>
        ${state.attendees
          .map(
            (attendee) => `
              <div class="player-row attendee-row ${attendee.checkedIn ? "checked" : ""}">
                <button class="check-btn" data-action="toggle-attendee" data-id="${escapeHtml(attendee.id)}" aria-pressed="${attendee.checkedIn}">
                  <span class="check-box" aria-hidden="true">${attendee.checkedIn ? "✓" : ""}</span>
                  <span>
                    <span class="player-name">${escapeHtml(attendee.name)} ('${escapeHtml(attendee.year)})</span>
                    <span class="player-meta"><span class="badge warn">${escapeHtml(attendee.note)}</span></span>
                  </span>
                </button>
              </div>
            `,
          )
          .join("")}
        <p class="muted" style="margin-top:10px">Alberto Flamini ('05, D) plays until 12:00 PM. His player row carries the same badge.</p>
      </article>

      ${TEAMS.map((team) => {
        const roster = playersOnTeam(team.id);
        const shown = roster.filter(visible);
        const over = roster.length > 7;
        return `
          <article class="card team-card t${team.id}">
            <div class="section-head">
              <div>
                <h2>${escapeHtml(team.name)} <span class="muted">(${escapeHtml(team.years)})</span></h2>
                <p>${roster.length} players${over ? " · over the 7-player max" : " · max 7"}</p>
              </div>
              <span class="count-chip">${checkedCount(roster)} / ${roster.length} checked in</span>
            </div>
            <div class="player-list">
              ${shown.length ? shown.map(renderPlayerRow).join("") : `<p class="muted">No players match this search.</p>`}
            </div>
          </article>
        `;
      }).join("")}

      <article class="card">
        <div class="section-head">
          <div>
            <h2>+ Add Walk-Up Player</h2>
            <p>Adds the player to the live roster and saves on this device.</p>
          </div>
        </div>
        <form class="form-grid two" data-action="add-walkup">
          <label class="field-label">Name
            <input class="field" name="name" required maxlength="60" autocomplete="name" />
          </label>
          <label class="field-label">Class year
            <input class="field" name="year" required maxlength="4" inputmode="numeric" placeholder="12" />
          </label>
          <label class="field-label">Position
            <select class="field" name="position">${positionOptions("M")}</select>
          </label>
          <label class="field-label">Team
            <select class="field" name="teamId">${teamOptions(5)}</select>
          </label>
          <button class="btn btn-gold" type="submit">Add Walk-Up</button>
        </form>
      </article>
    </section>
  `;
}

function renderStepper(matchId, side, value, locked, scope) {
  const shown = value === null || value === undefined ? "" : String(value);
  return `
    <div class="stepper">
      <button type="button" data-action="score-step" data-scope="${scope}" data-id="${matchId}" data-side="${side}" data-delta="-1" ${locked ? "disabled" : ""} aria-label="Decrease ${side} score">−</button>
      <input data-action="score-input" data-scope="${scope}" data-id="${matchId}" data-side="${side}" inputmode="numeric" pattern="[0-9]*" value="${shown}" ${locked ? "disabled" : ""} aria-label="${side} score" />
      <button type="button" data-action="score-step" data-scope="${scope}" data-id="${matchId}" data-side="${side}" data-delta="1" ${locked ? "disabled" : ""} aria-label="Increase ${side} score">+</button>
    </div>
  `;
}

function matchStatus(entry) {
  if (entry.locked && isMatchComplete(entry)) return `<span class="lock-badge">Final</span>`;
  if (isMatchComplete(entry)) return `<span class="live-badge">Live</span>`;
  return `<span class="badge">Open</span>`;
}

function renderGroupMatch(match) {
  const entry = state.scores[match.id];
  return `
    <article class="match-card ${entry.locked ? "locked" : ""}">
      <div class="field-label-row">
        <span>Field ${match.field}</span>
        ${matchStatus(entry)}
      </div>
      <div class="score-line">
        <div>
          <div class="team-side">${escapeHtml(teamLabel(match.homeId))}</div>
          ${renderStepper(match.id, "home", entry.home, entry.locked, "group")}
        </div>
        <strong>vs</strong>
        <div>
          <div class="team-side away">${escapeHtml(teamLabel(match.awayId))}</div>
          ${renderStepper(match.id, "away", entry.away, entry.locked, "group")}
        </div>
      </div>
      <div class="score-actions">
        <span class="muted">${isMatchComplete(entry) ? "Standings update automatically" : "Enter both scores"}</span>
        <button class="btn ${entry.locked ? "btn-ghost" : "btn-primary"}" data-action="toggle-lock" data-scope="group" data-id="${match.id}" ${isMatchComplete(entry) ? "" : "disabled"}>
          ${entry.locked ? "Unlock" : "Final / Lock"}
        </button>
      </div>
    </article>
  `;
}

function renderTimer() {
  const clock = formatClock(remainingMs());
  return `
    <aside class="timer-dock ${state.timer.expired ? "expired" : ""}" aria-label="Game timer">
      <div class="timer-inner">
        <div class="timer-top">
          <div>
            <div class="eyebrow">Match timer · ${state.timer.running ? "Running" : state.timer.expired ? "Time" : "Ready"}</div>
            <div class="timer-clock" data-timer-clock>${clock}</div>
          </div>
          <div class="timer-controls">
            <button type="button" data-action="timer-start">Start</button>
            <button type="button" data-action="timer-pause">Pause</button>
            <button type="button" data-action="timer-reset">Reset</button>
          </div>
        </div>
        <div class="timer-presets">
          ${TIMER_PRESETS.map(
            (preset) => `
              <button type="button" data-action="timer-preset" data-id="${preset.id}" class="${state.timer.presetId === preset.id ? "active" : ""}">${preset.label}</button>
            `,
          ).join("")}
        </div>
      </div>
    </aside>
  `;
}

function renderSchedule() {
  const nowId = currentBlockId();
  return `
    <section class="panel" role="tabpanel">
      ${ROUNDS.map((round) => {
        if (round.id === "checkin") {
          return `
            <article class="card round-card ${nowId === round.id ? "now" : ""}">
              <div class="round-kicker">
                <strong>${escapeHtml(round.time)}</strong>
                <span class="badge">${escapeHtml(round.label)}</span>
              </div>
              <p class="muted">${escapeHtml(round.title)}</p>
            </article>
          `;
        }
        if (round.matches) {
          const matches = round.matches.map((id) => GROUP_MATCHES.find((match) => match.id === id));
          return `
            <article class="card round-card ${nowId === round.id ? "now" : ""}">
              <div class="round-kicker">
                <strong>${escapeHtml(round.label)}</strong>
                <span class="badge">${escapeHtml(round.time)}</span>
              </div>
              <div class="fields">
                ${matches.map(renderGroupMatch).join("")}
              </div>
              ${round.resting ? `<p class="resting">Resting: ${escapeHtml(teamLabel(round.resting))}</p>` : ""}
            </article>
          `;
        }
        return `
          <article class="card round-card ${nowId === round.id ? "now" : ""}">
            <div class="round-kicker">
              <strong>${escapeHtml(round.label)}</strong>
              <span class="badge">${escapeHtml(round.time)}</span>
            </div>
            <p class="muted">${round.id === "sf" ? "Field 1: #1 vs #4 · Field 2: #2 vs #3. Score these on the Playoffs tab." : "Field 1: Winner SF1 vs Winner SF2. Score the Final on the Playoffs tab."}</p>
          </article>
        `;
      }).join("")}
      ${renderTimer()}
    </section>
  `;
}

function renderStandings() {
  const rows = standings();
  const progress = groupStageProgress(GROUP_MATCHES, state.scores);
  const showPlayoffs = progress.complete > 0;
  return `
    <section class="panel" role="tabpanel">
      <article class="card">
        <div class="section-head">
          <div>
            <h2>Live Standings</h2>
            <p>${progress.complete} / ${progress.total} group matches entered. Ranked by points per game.</p>
          </div>
        </div>
        <div class="standing-cards">
          ${rows
            .map(
              (row) => `
                <article class="standing-card ${showPlayoffs && row.playoffs ? "qualify" : ""}">
                  <div class="standing-card-top">
                    <strong>${row.rank}. ${escapeHtml(row.name)} <span class="muted">(${escapeHtml(row.years)})</span></strong>
                    ${showPlayoffs && row.playoffs ? `<span class="playoff-badge">Playoffs</span>` : ""}
                    <span class="standing-ppg">${formatPpg(row)} PPG</span>
                  </div>
                  <div class="standing-stats">
                    <span>GP ${row.gp}</span>
                    <span>W ${row.w}</span>
                    <span>D ${row.d}</span>
                    <span>L ${row.l}</span>
                    <span>GF ${row.gf}</span>
                    <span>GA ${row.ga}</span>
                    <span>GD ${formatGd(row.gd)}</span>
                    <span>Pts ${row.pts}</span>
                  </div>
                </article>
              `,
            )
            .join("")}
        </div>
        <div class="table-wrap">
          <table class="standings">
            <thead>
              <tr>
                <th>Rank</th>
                <th class="team">Team</th>
                <th>GP</th>
                <th>W</th>
                <th>D</th>
                <th>L</th>
                <th>GF</th>
                <th>GA</th>
                <th>GD</th>
                <th>Pts</th>
                <th>PPG</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (row) => `
                    <tr class="${showPlayoffs && row.playoffs ? "qualify" : ""}">
                      <td>${row.rank}</td>
                      <td class="team">
                        ${escapeHtml(row.name)} <span class="muted">(${escapeHtml(row.years)})</span>
                        ${showPlayoffs && row.playoffs ? `<span class="playoff-badge">Playoffs</span>` : ""}
                      </td>
                      <td>${row.gp}</td>
                      <td>${row.w}</td>
                      <td>${row.d}</td>
                      <td>${row.l}</td>
                      <td>${row.gf}</td>
                      <td>${row.ga}</td>
                      <td title="${row.rawGd !== row.gd ? `Raw GD ${formatGd(row.rawGd)}, capped at ±4 per game` : "Capped GD, ±4 per game"}">${formatGd(row.gd)}</td>
                      <td>${row.pts}</td>
                      <td class="ppg">${formatPpg(row)}</td>
                    </tr>
                  `,
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <p class="footnote">GD is capped at +4 and −4 per game. A 7–1 win counts as +4 for the winner and −4 for the loser. Tiebreakers: PPG, capped GD, GF, then head-to-head. Top 4 advance to the semifinals. Every team plays 3 group games against 3 distinct opponents, with no byes.</p>
      </article>
    </section>
  `;
}

function renderPkBox(scope, matchId, homeId, awayId, entry) {
  if (!isDraw(entry) || !homeId || !awayId) return "";
  return `
    <div class="pk-box">
      <p>Regulation draw — pick the penalty shootout winner</p>
      <div class="pk-actions">
        <button class="btn ${entry.pkWinner === homeId ? "btn-gold" : "btn-ghost"}" data-action="pk-winner" data-scope="${scope}" data-id="${matchId}" data-winner="${homeId}">
          ${escapeHtml(teamLabel(homeId))} win PKs
        </button>
        <button class="btn ${entry.pkWinner === awayId ? "btn-gold" : "btn-ghost"}" data-action="pk-winner" data-scope="${scope}" data-id="${matchId}" data-winner="${awayId}">
          ${escapeHtml(teamLabel(awayId))} win PKs
        </button>
      </div>
    </div>
  `;
}

function renderPlayoffMatch({ title, time, field, matchId, homeId, awayId, entry, scope }) {
  const winner = playoffWinner(homeId, awayId, entry);
  const homeName = homeId ? teamLabel(homeId) : "TBD";
  const awayName = awayId ? teamLabel(awayId) : "TBD";
  const ready = Boolean(homeId && awayId);
  return `
    <article class="match-card ${entry.locked ? "locked" : ""}">
      <div class="field-label-row">
        <span>${escapeHtml(title)} · Field ${field}</span>
        ${matchStatus(entry)}
      </div>
      <p class="muted">${escapeHtml(time)}</p>
      <div class="score-line">
        <div>
          <div class="team-side">${escapeHtml(homeName)}</div>
          ${renderStepper(matchId, "home", entry.home, entry.locked || !ready, scope)}
        </div>
        <strong>vs</strong>
        <div>
          <div class="team-side away">${escapeHtml(awayName)}</div>
          ${renderStepper(matchId, "away", entry.away, entry.locked || !ready, scope)}
        </div>
      </div>
      ${renderPkBox(scope, matchId, homeId, awayId, entry)}
      <div class="score-actions">
        <span class="muted">${winner ? `Winner: ${escapeHtml(teamLabel(winner))}` : "Winner advances automatically"}</span>
        <button class="btn ${entry.locked ? "btn-ghost" : "btn-primary"}" data-action="toggle-lock" data-scope="${scope}" data-id="${matchId}" ${playoffWinner(homeId, awayId, entry) ? "" : "disabled"}>
          ${entry.locked ? "Unlock" : "Final / Lock"}
        </button>
      </div>
    </article>
  `;
}

function renderPlayoffs() {
  const table = standings();
  const liveSeeds = currentSeeds(table);
  const seeds = resolveSeeds(state.playoffs, table);
  const progress = groupStageProgress(GROUP_MATCHES, state.scores);
  const finals = finalists(seeds, state.playoffs);
  const champ = championId(seeds, state.playoffs);
  const stale = state.playoffs.frozenSeeds && !seedsMatch(state.playoffs.frozenSeeds, liveSeeds);

  return `
    <section class="panel" role="tabpanel">
      ${
        champ
          ? `<article class="champion">
              <p class="eyebrow">Copa Wolverine 2026 Champion</p>
              <h2>${escapeHtml(teamLabel(champ))}</h2>
              <p>${escapeHtml(teamById(champ)?.years || "")}</p>
            </article>`
          : ""
      }
      <article class="card">
        <div class="section-head">
          <div>
            <h2>Top 4 Knockout</h2>
            <p>Seeds come straight from the live standings table.</p>
          </div>
        </div>
        <p class="seed-note">
          ${progress.done ? "Group stage complete." : `Projected seeds · ${progress.complete}/${progress.total} group scores entered.`}
          SF1: #1 ${escapeHtml(teamLabel(seeds.sf1[0]))} vs #4 ${escapeHtml(teamLabel(seeds.sf1[1]))}.
          SF2: #2 ${escapeHtml(teamLabel(seeds.sf2[0]))} vs #3 ${escapeHtml(teamLabel(seeds.sf2[1]))}.
        </p>
        ${
          stale
            ? `<p class="warning">Standings changed after playoff scores were entered. The bracket is holding the original seeds.
                <button class="btn btn-ghost" data-action="reseed" style="margin-top:8px">Re-seed from current standings</button>
              </p>`
            : ""
        }
      </article>
      <div class="bracket">
        ${renderPlayoffMatch({
          title: "Semifinal 1 · #1 vs #4",
          time: "11:21–11:41 AM",
          field: 1,
          matchId: "sf1",
          homeId: seeds.sf1[0],
          awayId: seeds.sf1[1],
          entry: state.playoffs.sf1,
          scope: "playoff",
        })}
        ${renderPlayoffMatch({
          title: "Semifinal 2 · #2 vs #3",
          time: "11:21–11:41 AM",
          field: 2,
          matchId: "sf2",
          homeId: seeds.sf2[0],
          awayId: seeds.sf2[1],
          entry: state.playoffs.sf2,
          scope: "playoff",
        })}
        ${renderPlayoffMatch({
          title: "Final · Winner SF1 vs Winner SF2",
          time: "11:51 AM–12:11 PM",
          field: 1,
          matchId: "final",
          homeId: finals.homeId,
          awayId: finals.awayId,
          entry: state.playoffs.final,
          scope: "playoff",
        })}
      </div>
      ${renderTimer()}
    </section>
  `;
}

function renderFooter() {
  return `
    <footer class="footer">
      <p>Saved on this phone or laptop. Refreshing the browser keeps check-ins, scores, and the timer.</p>
      <button class="btn btn-danger" data-action="open-reset">Reset Tournament Data</button>
    </footer>
  `;
}

function renderModal() {
  if (!resetOpen) return "";
  return `
    <div class="modal-backdrop" data-action="close-reset">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset tournament data?</h2>
        <p>This clears check-ins, walk-ups, team moves, scores, penalty winners, and the timer on this device.</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" data-action="close-reset">Cancel</button>
          <button class="btn btn-danger" data-action="confirm-reset">Reset</button>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const focus = document.activeElement;
  const scrollY = window.scrollY;
  lastFocus = focus && app.contains(focus)
    ? {
        action: focus.getAttribute("data-action"),
        id: focus.getAttribute("data-id"),
        side: focus.getAttribute("data-side"),
        name: focus.getAttribute("name"),
        start: focus.selectionStart,
        end: focus.selectionEnd,
        scrollY,
      }
    : { scrollY };

  const panel =
    state.activeTab === "schedule"
      ? renderSchedule()
      : state.activeTab === "standings"
        ? renderStandings()
        : state.activeTab === "playoffs"
          ? renderPlayoffs()
          : renderCheckIn();

  app.innerHTML = `
    <div class="app-shell ${state.activeTab === "schedule" || state.activeTab === "playoffs" ? "has-timer" : ""}">
      ${renderHero()}
      ${renderTabs()}
      <main class="main">${panel}</main>
      ${renderFooter()}
      ${renderModal()}
    </div>
  `;

  restoreFocus();
  window.scrollTo(0, lastFocus?.scrollY || 0);
}

function restoreFocus() {
  if (!lastFocus?.action && !lastFocus?.name) return;
  let selector = null;
  if (lastFocus.action === "search") selector = "[data-action='search']";
  if (lastFocus.action === "score-input") {
    selector = `[data-action='score-input'][data-id='${lastFocus.id}'][data-side='${lastFocus.side}']`;
  }
  if (lastFocus.name) selector = `[name='${lastFocus.name}']`;
  if (!selector) return;
  const node = app.querySelector(selector);
  if (!node) return;
  node.focus();
  if (typeof lastFocus.start === "number" && node.setSelectionRange) {
    try {
      node.setSelectionRange(lastFocus.start, lastFocus.end);
    } catch {
      // Some input types do not support selection.
    }
  }
}

function updateGroupScore(matchId, side, value) {
  const current = state.scores[matchId];
  if (!current || current.locked) return;
  state = {
    ...state,
    scores: {
      ...state.scores,
      [matchId]: { ...current, [side]: value },
    },
  };
  persist();
}

function updatePlayoffScore(matchId, side, value) {
  const current = state.playoffs[matchId];
  if (!current || current.locked) return;
  const nextEntry = { ...current, [side]: value };
  if (!(nextEntry.home === nextEntry.away && Number.isInteger(nextEntry.home))) {
    nextEntry.pkWinner = null;
  }
  state = maybeFreezeSeeds({
    ...state,
    playoffs: {
      ...state.playoffs,
      [matchId]: nextEntry,
    },
  });
  persist();
}

function stepScore(scope, matchId, side, delta) {
  const entry = scope === "group" ? state.scores[matchId] : state.playoffs[matchId];
  if (!entry || entry.locked) return;
  const current = entry[side];
  let next;
  if (current === null || current === undefined) {
    next = delta > 0 ? 1 : 0;
  } else {
    next = Math.min(30, Math.max(0, current + delta));
  }
  if (scope === "group") updateGroupScore(matchId, side, next);
  else updatePlayoffScore(matchId, side, next);
  render();
}

function onClick(event) {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.getAttribute("data-action");

  if (action === "tab") {
    setState((current) => ({ ...current, activeTab: target.getAttribute("data-tab") }));
    return;
  }

  if (action === "toggle-player") {
    const id = target.getAttribute("data-id");
    setState((current) => ({
      ...current,
      players: current.players.map((player) =>
        player.id === id ? { ...player, checkedIn: !player.checkedIn } : player,
      ),
    }));
    return;
  }

  if (action === "toggle-attendee") {
    const id = target.getAttribute("data-id");
    setState((current) => ({
      ...current,
      attendees: current.attendees.map((attendee) =>
        attendee.id === id ? { ...attendee, checkedIn: !attendee.checkedIn } : attendee,
      ),
    }));
    return;
  }

  if (action === "score-step") {
    stepScore(
      target.getAttribute("data-scope"),
      target.getAttribute("data-id"),
      target.getAttribute("data-side"),
      Number(target.getAttribute("data-delta")),
    );
    return;
  }

  if (action === "toggle-lock") {
    const scope = target.getAttribute("data-scope");
    const id = target.getAttribute("data-id");
    if (scope === "group") {
      const entry = state.scores[id];
      if (!isMatchComplete(entry)) return;
      setState((current) => ({
        ...current,
        scores: {
          ...current.scores,
          [id]: { ...entry, locked: !entry.locked },
        },
      }));
    } else {
      const entry = state.playoffs[id];
      setState((current) =>
        maybeFreezeSeeds({
          ...current,
          playoffs: {
            ...current.playoffs,
            [id]: { ...entry, locked: !entry.locked },
          },
        }),
      );
    }
    return;
  }

  if (action === "pk-winner") {
    const id = target.getAttribute("data-id");
    const winner = Number(target.getAttribute("data-winner"));
    setState((current) =>
      maybeFreezeSeeds({
        ...current,
        playoffs: {
          ...current.playoffs,
          [id]: { ...current.playoffs[id], pkWinner: winner },
        },
      }),
    );
    return;
  }

  if (action === "timer-preset") {
    const preset = TIMER_PRESETS.find((item) => item.id === target.getAttribute("data-id"));
    if (!preset) return;
    releaseWakeLock();
    setState((current) => ({
      ...current,
      timer: {
        presetId: preset.id,
        durationSec: preset.seconds,
        remainingMs: preset.seconds * 1000,
        running: false,
        endsAt: null,
        expired: false,
      },
    }));
    return;
  }

  if (action === "timer-start") {
    const left = remainingMs() || state.timer.durationSec * 1000;
    requestWakeLock();
    setState((current) => ({
      ...current,
      timer: {
        ...current.timer,
        remainingMs: left,
        running: true,
        endsAt: Date.now() + left,
        expired: false,
      },
    }));
    return;
  }

  if (action === "timer-pause") {
    releaseWakeLock();
    setState((current) => ({
      ...current,
      timer: {
        ...current.timer,
        running: false,
        remainingMs: remainingMs(),
        endsAt: null,
      },
    }));
    return;
  }

  if (action === "timer-reset") {
    releaseWakeLock();
    setState((current) => ({
      ...current,
      timer: {
        ...current.timer,
        running: false,
        remainingMs: current.timer.durationSec * 1000,
        endsAt: null,
        expired: false,
      },
    }));
    return;
  }

  if (action === "open-reset") {
    resetOpen = true;
    render();
    return;
  }

  if (action === "close-reset") {
    if (event.target.closest(".modal") && target.classList.contains("modal-backdrop")) return;
    resetOpen = false;
    render();
    return;
  }

  if (action === "confirm-reset") {
    clearState();
    state = createDefaultState();
    resetOpen = false;
    persist();
    render();
    return;
  }

  if (action === "reseed") {
    setState((current) => ({
      ...current,
      playoffs: {
        frozenSeeds: null,
        sf1: { home: null, away: null, pkWinner: null, locked: false },
        sf2: { home: null, away: null, pkWinner: null, locked: false },
        final: { home: null, away: null, pkWinner: null, locked: false },
      },
    }));
  }
}

function onChange(event) {
  const target = event.target;
  if (target.matches("[data-action='move-player']")) {
    const id = target.getAttribute("data-id");
    const teamId = Number(target.value);
    setState((current) => ({
      ...current,
      players: current.players.map((player) => (player.id === id ? { ...player, teamId } : player)),
    }));
    return;
  }
  if (target.matches("[data-action='score-input']")) {
    render();
  }
}

function onInput(event) {
  const target = event.target;
  if (target.matches("[data-action='search']")) {
    state = { ...state, search: target.value };
    render();
    return;
  }
  if (target.matches("[data-action='score-input']")) {
    const scope = target.getAttribute("data-scope");
    const id = target.getAttribute("data-id");
    const side = target.getAttribute("data-side");
    const value = parseScore(target.value);
    if (target.value !== "" && value === null) return;
    if (scope === "group") updateGroupScore(id, side, value);
    else updatePlayoffScore(id, side, value);
  }
}

function onSubmit(event) {
  const form = event.target.closest("[data-action='add-walkup']");
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const year = normalizeYear(data.get("year"));
  const position = String(data.get("position") || "M");
  const teamId = Number(data.get("teamId"));
  if (!name || !year || !TEAMS.some((team) => team.id === teamId)) return;
  const id = `walkup-${Date.now()}`;
  setState((current) => ({
    ...current,
    players: [
      ...current.players,
      { id, name, year, position, teamId, note: "", checkedIn: true, walkUp: true },
    ],
    search: "",
  }));
}

app.addEventListener("mousedown", (event) => {
  if (event.target.closest("button")) event.preventDefault();
});
app.addEventListener("click", onClick);
app.addEventListener("change", onChange);
app.addEventListener("input", onInput);
app.addEventListener("submit", onSubmit);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.timer.running) {
    requestWakeLock();
    syncTimerExpiry();
  }
});

if (state.timer.running && remainingMs() <= 0) {
  syncTimerExpiry();
} else {
  render();
}
startTimerLoop();
