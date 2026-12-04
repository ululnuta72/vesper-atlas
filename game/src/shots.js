import { addLog } from "./ui.js";

export function applyShotState(state, shot) {
  if (!shot) return false;
  state.mode = "chart";
  state.started = true;
  state.frozen = true;
  state.fuel = 68;
  state.hull = 84;
  state.sols = 19;
  state.samples = 7;
  state.relics = 1;
  state.score = 760;
  state.upgrades = ["Coolant loop"];
  state.flareWarned = true;
  const byName = Object.fromEntries(state.world.planets.map((planet) => [planet.name, planet]));
  for (const name of ["Mirelle", "Cinder Vale", "Tessin", "Veyra Ice", "Sable Choir", "Kestrel Shoal"]) {
    const planet = byName[name];
    if (planet) {
      planet.scanned = true;
      planet.charted = true;
      planet.sites[0].taken = true;
      planet.sites[0].found = true;
    }
  }
  state.charted = 6;
  const focus = byName["Orison"] || state.world.planets[8];
  focus.scanned = true;
  state.selectedId = focus.id;
  state.ship.x = focus.x - 130;
  state.ship.y = focus.y + 145;
  state.ship.vx = 72;
  state.ship.vy = -28;
  state.ship.angle = Math.atan2(state.ship.vy, state.ship.vx);
  state.ship.course = { targetId: focus.id, x: focus.x, y: focus.y, name: focus.name };
  state.ship.thrusting = true;
  state.scanPulse = 0.72;
  state.log = [];
  addLog(state, "Fitted a coolant loop from Veyra Ice; fuel burn reduced.");
  addLog(state, "Recovered relic 1/3 at Sable Choir.");
  addLog(state, "Awakened a beacon on Kestrel Shoal; sector 2 routes revealed.");
  addLog(state, `Orison scan: ${focus.fact}, risk ${focus.hazard}, value ${focus.value}.`);
  state.log = [
    { sol: 19, text: `Orison scan: ${focus.fact}, risk ${focus.hazard}, value ${focus.value}.` },
    { sol: 21, text: "Awakened a beacon on Kestrel Shoal; sector 2 routes revealed." },
    { sol: 23, text: "Recovered relic 1/3 at Sable Choir." },
    { sol: 25, text: "Fitted a coolant loop from Veyra Ice; fuel burn reduced." },
  ];
  if (shot === "surface") {
    state.mode = "surface";
    state.surfacePlanetId = focus.id;
    const stagedSites = [
      ["storm", 205, 395],
      ["cache", 455, 455],
      ["relic", 665, 410],
      ["sample", 770, 545],
      ["beacon", 330, 575],
    ];
    focus.sites = stagedSites.map(([kind, x, y], index) => ({
      id: `staged-${index}`,
      kind,
      x,
      y,
      found: true,
      taken: index === 4,
    }));
    state.rover.x = 410;
    state.rover.y = 486;
    state.rover.angle = -0.45;
    state.scanPulse = 0.45;
  }
  if (shot === "discovery") {
    state.mode = "surface";
    state.surfacePlanetId = focus.id;
    focus.sites.forEach((site, index) => {
      site.found = true;
      site.taken = index < 2;
    });
    state.rover.x = 470;
    state.rover.y = 450;
    focus.charted = true;
    state.charted = 7;
    state.relics = 2;
    state.score = 940;
    state.log = [
      { sol: 18, text: "Recovered relic 2/3 at Orison." },
      { sol: 19, text: `Orison scan: ${focus.fact}, risk ${focus.hazard}, value ${focus.value}.` },
      { sol: 21, text: "Awakened a beacon on Kestrel Shoal; sector 2 routes revealed." },
      { sol: 23, text: "Recovered relic 1/3 at Sable Choir." },
    ];
    state.discovery = {
      title: "Relic recovered",
      text: "A silent bronze astrolabe rises from Orison's ruins. It points beyond the charted lanes and adds 180 to the atlas score.",
    };
  }
  if (shot === "return") {
    state.mode = "end";
    state.charted = 11;
    state.relics = 3;
    state.samples = 12;
    state.score = 2140;
    state.fuel = 24;
    state.hull = 71;
    state.sols = 6;
    state.ship.x = 176;
    state.ship.y = 520;
    state.ship.course = null;
    state.selectedId = "home";
    state.log = [
      { sol: 6, text: "Atlas delivered: 11 worlds charted, 3 relics, score 2140." },
      { sol: 9, text: "Recovered relic 3/3 at Far Lantern." },
      { sol: 12, text: "Found a star key at Glassmere; far sector opened." },
      { sol: 18, text: "Recovered relic 2/3 at Orison." },
    ];
    state.end = {
      title: "Atlas delivered",
      text: "Vesper returns with 11 charted worlds, 3 relics and a route map other crews can trust.",
      rank: "Master Cartographer",
    };
  }
  return true;
}
