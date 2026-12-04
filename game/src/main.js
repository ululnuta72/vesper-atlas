import { createWorld, distance, nearestPlanet, nearestStation } from "./world.js";
import { createShip, findTarget, setCourse, spendSol, updateShip } from "./ship.js";
import { collectSite, createRover, currentPlanet, updateRover } from "./surface.js";
import { render } from "./render.js";
import { addLog, bindUi, hideOverlay, showOverlay, showToast, updateUi } from "./ui.js";
import { playTone } from "./audio.js";
import { applyShotState } from "./shots.js";

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");

let state = createState(seed);
const keys = new Set();
const buttons = bindUi(state, {
  course: () => engageCourse(),
  scan: () => scanNearest(),
  landOrCollect: () => state.mode === "surface" ? collectCurrentSite() : landRover(),
  service: () => serviceShip(),
  brake: () => brakeShip(),
  home: () => state.mode === "surface" ? liftOff() : returnHome(),
  restart: () => restart(),
});

if (!applyShotState(state, shot)) showTitle();
bindInput();
updateUi(state, buttons);
if (state.discovery) showDiscovery(state.discovery);
if (state.end) showEnd(state.end);
requestAnimationFrame(loop);

function createState(worldSeed) {
  const world = createWorld(worldSeed);
  const fresh = {
    world,
    ship: createShip(world.stations[0]),
    rover: createRover(),
    mode: "title",
    started: false,
    selectedId: "home",
    surfacePlanetId: null,
    fuel: 100,
    hull: 100,
    sols: 30,
    solClock: 0,
    samples: 0,
    relics: 0,
    charted: 0,
    score: 0,
    upgrades: [],
    log: [],
    time: 0,
    scanPulse: 0,
    warning: "",
    arrival: "",
    discovery: null,
    end: null,
    flareWarned: false,
  };
  addLog(fresh, "Vesper leaves Home Port with an empty atlas and 30 sols of air.");
  addLog(fresh, "First lesson: scan a world before landing; far worlds pay more but burn more fuel.");
  return fresh;
}

function loop(now) {
  const dt = Math.min(0.05, (now - (loop.last || now)) / 1000 || 0.016);
  loop.last = now;
  state.time += dt;
  if (state.started && !state.frozen && state.mode === "chart") {
    updateShip(state, keys, dt);
    tickSols(dt);
    handleArrival();
  }
  if (state.started && !state.frozen && state.mode === "surface") {
    updateRover(state, keys, dt);
    tickSols(dt);
  }
  if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt * 0.9);
  if (state.warning) {
    showToast(state.warning);
    playTone("warning");
    state.warning = "";
  }
  checkEnd();
  render(state, ctx, canvas);
  updateUi(state, buttons);
  requestAnimationFrame(loop);
}

function bindInput() {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    keys.add(key);
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (!state.started && (key === "enter" || key === " ")) startExpedition();
    if (key === " ") scanNearest();
    if (key === "e" && state.mode === "surface") collectCurrentSite();
    if (key === "enter" && state.mode === "chart") engageCourse();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener("pointerdown", (event) => {
    if (!state.started) {
      startExpedition();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    if (state.mode === "surface") {
      state.rover.x = x;
      state.rover.y = y;
      return;
    }
    const cam = camera();
    const worldPoint = { x: x + cam.x, y: y + cam.y };
    const target = pickTarget(worldPoint);
    if (target) {
      state.selectedId = target.id;
      showToast(`${target.name} selected. Set course when the fuel price looks right.`);
      playTone("course");
    }
  });
}

function camera() {
  return {
    x: Math.max(0, Math.min(1680 - canvas.width, state.ship.x - canvas.width / 2)),
    y: Math.max(0, Math.min(1040 - canvas.height, state.ship.y - canvas.height / 2)),
  };
}

function pickTarget(point) {
  const all = [...state.world.planets, ...state.world.stations];
  return all
    .map((target) => ({ target, d: distance(point, target) }))
    .filter(({ d, target }) => d < (target.radius || 24) + 28)
    .sort((a, b) => a.d - b.d)[0]?.target || null;
}

function showTitle() {
  showOverlay(`<div class="modal">
    <p class="eyebrow">A complete expedition in one sitting</p>
    <h2>Chart the Silent Reach</h2>
    <p>Fly Vesper across three sectors. Thrust and drift matter: brake before close passes, scan worlds before landing, then drive the rover to sites that can refuel you, repair the hull, open the far gate, or reveal safer routes.</p>
    <div class="bigStats"><div><span>Goal</span><strong>10 worlds</strong></div><div><span>Relics</span><strong>3</strong></div><div><span>Fuel</span><strong>100</strong></div><div><span>Sols</span><strong>30</strong></div></div>
    <p><b>WASD / arrows</b> thrust · <b>Shift</b> brake · <b>Click</b> select · <b>Space</b> scan · <b>E</b> collect on the surface.</p>
    <button id="startBtn" type="button">Begin expedition</button>
  </div>`);
  document.getElementById("startBtn").addEventListener("click", startExpedition);
}

function startExpedition() {
  state.started = true;
  state.mode = "chart";
  hideOverlay();
  showToast("Course open. Mirelle and Cinder Vale are cheap first charts.");
  playTone("course");
}

function engageCourse() {
  if (!state.started) startExpedition();
  const target = findTarget(state, state.selectedId);
  if (!target || state.mode !== "chart") return;
  if (target.sector === 3 && !state.upgrades.includes("Star key") && state.charted < 4) {
    showToast("Far Lantern gate is dark. Chart 4 worlds or find a star key first.");
    playTone("warning");
    return;
  }
  const plan = setCourse(state, target);
  addLog(state, `Course set for ${target.name}: ${plan.distance} km, about ${plan.fuel} fuel.`);
  showToast(`Course set: ${target.name} · ${plan.distance} km · ~${plan.fuel} fuel`);
  playTone("course");
}

function scanNearest() {
  if (!state.started || state.mode !== "chart") return;
  const { planet, d } = nearestPlanet(state.world, state.ship);
  if (d > 190) {
    showToast("No world in scan range. Move closer or set a course.");
    return;
  }
  state.scanPulse = 1;
  spendSol(state, 1);
  state.fuel = Math.max(0, state.fuel - 2);
  if (d > 150) {
    showToast(`Long scan: ${planet.name} is ${planet.type}. Close to 150 km for landing data.`);
    planet.scanned = true;
  } else {
    const first = !planet.scanned;
    planet.scanned = true;
    state.selectedId = planet.id;
    if (first) state.score += 20;
    addLog(state, `${planet.name} scan: ${planet.fact}, risk ${planet.hazard}, value ${planet.value}.`);
    showToast(`Scan complete: ${planet.name} · ${planet.fact} · risk ${planet.hazard}`);
  }
  playTone("scan");
}

function landRover() {
  const { planet, d } = nearestPlanet(state.world, state.ship);
  if (d > 82 || !planet.scanned) {
    showToast("Land only beside a scanned world.");
    return;
  }
  state.mode = "surface";
  state.surfacePlanetId = planet.id;
  state.rover = createRover();
  planet.landed = true;
  spendSol(state, 1);
  addLog(state, `Rover down on ${planet.name}. Sites can change the route home.`);
  showToast(`Rover deployed on ${planet.name}. Find a glowing site.`);
  playTone("land");
}

function collectCurrentSite() {
  const result = collectSite(state);
  if (!result) {
    showToast("Move beside a glowing site, then collect.");
    return;
  }
  addLog(state, result.log);
  showDiscovery(result);
  playTone("discovery");
}

function showDiscovery(result) {
  showOverlay(`<div class="modal">
    <p class="eyebrow">Discovery logged</p>
    <h2>${result.title}</h2>
    <p>${result.text}</p>
    <div class="bigStats"><div><span>Charted</span><strong>${state.charted}/14</strong></div><div><span>Relics</span><strong>${state.relics}/3</strong></div><div><span>Fuel</span><strong>${Math.round(state.fuel)}</strong></div><div><span>Score</span><strong>${state.score}</strong></div></div>
    <button id="continueBtn" type="button">Continue expedition</button>
  </div>`);
  document.getElementById("continueBtn").addEventListener("click", () => {
    state.discovery = null;
    hideOverlay();
  });
}

function serviceShip() {
  const { station, d } = nearestStation(state.world, state.ship);
  if (d > 84) {
    showToast("Dock closer to a station before servicing.");
    return;
  }
  if (state.samples < 2) {
    showToast("Service costs 2 samples. Land and collect first.");
    return;
  }
  state.samples -= 2;
  state.fuel = Math.min(100, state.fuel + 35);
  state.hull = Math.min(100, state.hull + 30);
  spendSol(state, 1);
  addLog(state, `Serviced at ${station.name}: +35 fuel, +30 hull for 2 samples.`);
  showToast("Service complete: +35 fuel, +30 hull.");
  playTone("discovery");
}

function brakeShip() {
  state.ship.vx *= 0.18;
  state.ship.vy *= 0.18;
  state.ship.course = null;
  showToast("Braking burn complete. Drift is under control.");
}

function liftOff() {
  const planet = currentPlanet(state);
  state.mode = "chart";
  state.surfacePlanetId = null;
  spendSol(state, 1);
  addLog(state, `Lifted off from ${planet?.name || "the surface"} with the rover secured.`);
  showToast("Back in orbit. Choose the next world.");
  playTone("land");
}

function returnHome() {
  const home = state.world.stations[0];
  state.selectedId = home.id;
  if (distance(state.ship, home) < 90) finishExpedition(true);
  else engageCourse();
}

function handleArrival() {
  if (!state.arrival) return;
  const arrived = state.arrival;
  state.arrival = "";
  showToast(`Arrived at ${arrived}. Scan, land, or service.`);
  addLog(state, `Arrived at ${arrived}.`);
  const home = state.world.stations[0];
  if (arrived === home.name && state.charted >= 1) finishExpedition(true);
}

function tickSols(dt) {
  state.solClock += dt * 0.035;
  if (state.solClock >= 1) {
    state.solClock -= 1;
    spendSol(state, 1);
  }
  if (state.charted >= 4 && !state.flareWarned) {
    state.flareWarned = true;
    addLog(state, "Solar flare warning: stay near a world or dock for the next sol, or take hull damage.");
    showToast("Solar flare warning: shelter near a world or station.");
    state.hull = Math.max(0, state.hull - 6);
  }
}

function checkEnd() {
  if (!state.started || state.mode === "end") return;
  if (state.hull <= 0) finishExpedition(false, "Vesper's hull failed under the strain of the Reach.");
  else if (state.sols <= 0) finishExpedition(false, "The last sol faded before the atlas could come home.");
  else if (state.fuel <= 0) {
    const nearStation = nearestStation(state.world, state.ship).d < 90;
    if (!nearStation) finishExpedition(false, "The tanks ran dry between lanes. The atlas drifts with Vesper.");
  }
}

function finishExpedition(returned, reason = "") {
  state.mode = "end";
  const complete = returned && state.charted >= 10 && state.relics >= 3;
  const partial = returned && state.charted >= 6 && state.relics >= 1;
  if (complete) state.score += 500;
  else if (partial) state.score += 180;
  state.end = {
    title: complete ? "Atlas delivered" : partial ? "Partial atlas recovered" : returned ? "Expedition recalled" : "Expedition lost",
    text: complete
      ? "Vesper returns with a trusted chart of the Silent Reach and three relics for the archive."
      : partial
        ? "The atlas is incomplete, but its routes and relic will guide the next crew farther."
        : reason || "Vesper returns early. The Reach keeps its remaining secrets for another crew.",
    rank: complete ? "Master Cartographer" : partial ? "Route Finder" : state.charted >= 3 ? "Scout" : "Drifter",
  };
  addLog(state, `${state.end.title}: ${state.charted} worlds charted, ${state.relics} relics, score ${state.score}.`);
  showEnd(state.end);
  playTone(complete ? "discovery" : "warning");
}

function showEnd(end) {
  showOverlay(`<div class="modal">
    <p class="eyebrow">${end.rank}</p>
    <h2>${end.title}</h2>
    <p>${end.text}</p>
    <div class="bigStats"><div><span>Charted</span><strong>${state.charted}/14</strong></div><div><span>Relics</span><strong>${state.relics}/3</strong></div><div><span>Samples</span><strong>${state.samples}</strong></div><div><span>Score</span><strong>${state.score}</strong></div></div>
    <p>Fuel ${Math.round(state.fuel)} · Hull ${Math.round(state.hull)} · Sols left ${Math.ceil(state.sols)}. The log at right keeps the story of the route.</p>
    <button id="againBtn" type="button">New expedition</button>
  </div>`);
  document.getElementById("againBtn").addEventListener("click", restart);
}

function restart() {
  state = createState(seed + Math.floor(Math.random() * 1000));
  hideOverlay();
  showTitle();
  updateUi(state, buttons);
}
