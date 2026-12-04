import { distance, nearestPlanet, nearestStation } from "./world.js";
import { currentPlanet, nearestSite } from "./surface.js";
import { fuelCostFor } from "./ship.js";

export function bindUi(state, actions) {
  const ids = ["courseBtn", "scanBtn", "landBtn", "serviceBtn", "brakeBtn", "homeBtn", "restartBtn"];
  const buttons = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
  buttons.courseBtn.addEventListener("click", actions.course);
  buttons.scanBtn.addEventListener("click", actions.scan);
  buttons.landBtn.addEventListener("click", actions.landOrCollect);
  buttons.serviceBtn.addEventListener("click", actions.service);
  buttons.brakeBtn.addEventListener("click", actions.brake);
  buttons.homeBtn.addEventListener("click", actions.home);
  buttons.restartBtn.addEventListener("click", actions.restart);
  return buttons;
}

export function updateUi(state, buttons) {
  setText("fuelVal", Math.round(state.fuel));
  setText("hullVal", Math.round(state.hull));
  setText("solsVal", Math.ceil(state.sols));
  setText("samplesVal", state.samples);
  setText("chartVal", `${state.charted}/${state.world.planets.length}`);
  setText("relicVal", `${state.relics}/3`);
  setText("scoreVal", state.score);
  setBar("fuelBar", state.fuel);
  setBar("hullBar", state.hull);
  setBar("solsBar", state.sols / 30 * 100);
  setBar("samplesBar", Math.min(100, state.samples * 10));
  document.getElementById("upgrades").innerHTML = state.upgrades.map((name) => `<span class="chip">${name}</span>`).join("") || `<span class="chip">No upgrades yet</span>`;
  renderLog(state);
  renderTarget(state, buttons);
}

function renderTarget(state, buttons) {
  const title = document.getElementById("targetTitle");
  const text = document.getElementById("targetText");
  const meta = document.getElementById("targetMeta");
  if (state.mode === "surface") {
    const planet = currentPlanet(state);
    const found = nearestSite(state);
    title.textContent = planet ? `${planet.name} surface` : "Surface";
    text.textContent = found && found.d <= 62
      ? `A ${found.site.kind} site is in reach. Press E or Collect to work it; every site costs 1 sol and can change the route home.`
      : "Drive the rover to a glowing site. Unmarked signals appear when you get close; storms pay samples but hurt the hull.";
    meta.innerHTML = planet ? metaItems([
      ["World", planet.name],
      ["Terrain", planet.fact],
      ["Sites left", planet.sites.filter((site) => !site.taken).length],
      ["Charted", planet.charted ? "Yes" : "Not yet"],
    ]) : "";
    buttons.courseBtn.disabled = true;
    buttons.scanBtn.disabled = true;
    buttons.landBtn.textContent = "Collect site";
    buttons.landBtn.disabled = !(found && found.d <= 62);
    buttons.serviceBtn.disabled = true;
    buttons.homeBtn.textContent = "Lift off";
    return;
  }
  buttons.landBtn.textContent = "Land rover";
  buttons.homeBtn.textContent = "Return home";
  const target = selectedTarget(state);
  const nearPlanet = nearestPlanet(state.world, state.ship);
  const nearStation = nearestStation(state.world, state.ship);
  if (!target) {
    title.textContent = "No course selected";
    text.textContent = "Click a world or station. Far worlds pay more, but every burn spends fuel and sols; scan before you land.";
    meta.innerHTML = metaItems([
      ["Nearest world", `${Math.round(nearPlanet.d)} km`],
      ["Nearest dock", `${Math.round(nearStation.d)} km`],
      ["Speed", `${Math.round(Math.hypot(state.ship.vx, state.ship.vy))} km/s`],
      ["Course", state.ship.course ? state.ship.course.name : "Manual"],
    ]);
  } else if (target.home !== undefined) {
    const d = distance(state.ship, target);
    title.textContent = target.name;
    text.textContent = target.home ? "Home Port ends the expedition. Return with 10 charted worlds and 3 relics for the full atlas." : "An outpost trades samples for fuel and hull repairs. Service only works while docked nearby.";
    meta.innerHTML = metaItems([
      ["Distance", `${Math.round(d)} km`],
      ["Course fuel", fuelCostFor(d, state)],
      ["Dock range", d < 80 ? "In range" : "Too far"],
      ["Trade", "2 samples → +35 fuel / +30 hull"],
    ]);
  } else {
    const d = distance(state.ship, target);
    title.textContent = target.scanned ? target.name : "Unknown world";
    text.textContent = target.scanned
      ? `${target.name} shows ${target.fact}. ${target.charted ? "It is charted; its remaining sites can still pay." : "Land after scanning to chart it and work its sites."}`
      : "An unscanned signal. Get within 150 km and scan to reveal terrain, risk, value and landing sites.";
    meta.innerHTML = metaItems([
      ["Distance", `${Math.round(d)} km`],
      ["Course fuel", fuelCostFor(d, state)],
      ["Risk", target.scanned ? target.hazard : "?"],
      ["Value", target.scanned ? target.value : "?"],
    ]);
  }
  buttons.courseBtn.disabled = !target || state.mode !== "chart";
  buttons.scanBtn.disabled = state.mode !== "chart" || nearPlanet.d > 190;
  buttons.landBtn.disabled = state.mode !== "chart" || nearPlanet.d > 82 || !nearPlanet.planet.scanned;
  buttons.serviceBtn.disabled = state.mode !== "chart" || nearStation.d > 84 || state.samples < 2;
  buttons.brakeBtn.disabled = state.mode !== "chart";
  buttons.homeBtn.disabled = state.mode === "end" || state.mode === "title";
}

export function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

export function showOverlay(html) {
  const overlay = document.getElementById("overlay");
  overlay.innerHTML = html;
  overlay.classList.add("show");
}

export function hideOverlay() {
  const overlay = document.getElementById("overlay");
  overlay.classList.remove("show");
  overlay.innerHTML = "";
}

export function addLog(state, text) {
  state.log.unshift({ sol: Math.ceil(state.sols), text });
  state.log = state.log.slice(0, 9);
}

function renderLog(state) {
  document.getElementById("log").innerHTML = state.log.map((entry) => `<li><b>Sol ${entry.sol}</b> — ${entry.text}</li>`).join("");
}

function selectedTarget(state) {
  return state.world.planets.find((planet) => planet.id === state.selectedId) || state.world.stations.find((station) => station.id === state.selectedId) || null;
}

function metaItems(items) {
  return items.map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join("");
}

function setText(id, value) {
  document.getElementById(id).textContent = String(value);
}

function setBar(id, value) {
  document.getElementById(id).style.width = `${Math.max(0, Math.min(100, value))}%`;
}
