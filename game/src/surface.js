export function createRover() {
  return { x: 460, y: 520, vx: 0, vy: 0, angle: -Math.PI / 2, moving: false };
}

export function updateRover(state, keys, dt) {
  const rover = state.rover;
  const speed = 150;
  let ax = 0;
  let ay = 0;
  if (keys.has("arrowleft") || keys.has("a")) ax -= 1;
  if (keys.has("arrowright") || keys.has("d")) ax += 1;
  if (keys.has("arrowup") || keys.has("w")) ay -= 1;
  if (keys.has("arrowdown") || keys.has("s")) ay += 1;
  rover.moving = Boolean(ax || ay);
  if (rover.moving) {
    const len = Math.hypot(ax, ay) || 1;
    rover.x += (ax / len) * speed * dt;
    rover.y += (ay / len) * speed * dt;
    rover.angle = Math.atan2(ay, ax);
    state.solClock += dt * 0.08;
  }
  rover.x = clamp(rover.x, 36, 884);
  rover.y = clamp(rover.y, 330, 650);
  const planet = currentPlanet(state);
  if (!planet) return;
  for (const site of planet.sites) {
    if (!site.taken && Math.hypot(rover.x - site.x, rover.y - site.y) < 58) site.found = true;
  }
}

export function currentPlanet(state) {
  return state.world.planets.find((planet) => planet.id === state.surfacePlanetId) || null;
}

export function nearestSite(state) {
  const planet = currentPlanet(state);
  if (!planet) return null;
  return planet.sites
    .filter((site) => !site.taken)
    .map((site) => ({ site, d: Math.hypot(state.rover.x - site.x, state.rover.y - site.y) }))
    .sort((a, b) => a.d - b.d)[0] || null;
}

export function collectSite(state) {
  const found = nearestSite(state);
  const planet = currentPlanet(state);
  if (!found || !planet || found.d > 62) return null;
  const site = found.site;
  site.taken = true;
  site.found = true;
  state.sols = Math.max(0, state.sols - 1);
  const result = applySite(state, planet, site);
  if (!planet.charted && planet.sites.some((item) => item.taken)) {
    planet.charted = true;
    state.charted += 1;
    state.score += planet.value;
  }
  return result;
}

function applySite(state, planet, site) {
  switch (site.kind) {
    case "coolant":
      addUpgrade(state, "Coolant loop");
      state.samples += 2;
      state.score += 90;
      return { title: "Coolant loop fitted", text: `${planet.name}'s blue ice now cools Vesper's drive. Fuel burn drops for the rest of the expedition.`, log: `Fitted a coolant loop from ${planet.name}; fuel burn reduced.` };
    case "relic":
      state.relics += 1;
      state.score += 180;
      return { title: "Relic recovered", text: `A silent bronze astrolabe rises from ${planet.name}'s ruins. It points beyond the charted lanes.`, log: `Recovered relic ${state.relics}/3 at ${planet.name}.` };
    case "key":
      addUpgrade(state, "Star key");
      state.score += 130;
      return { title: "Star key found", text: "The key opens the Far Lantern gate. Sector 3 worlds are now worth the fuel.", log: `Found a star key at ${planet.name}; far sector opened.` };
    case "cache":
      state.fuel = Math.min(100, state.fuel + 28);
      state.score += 45;
      return { title: "Fuel cache tapped", text: "A buried depot still holds clean propellant. The tanks rise by 28.", log: `Tapped a fuel cache on ${planet.name} (+28 fuel).` };
    case "beacon":
      state.score += 80;
      for (const other of state.world.planets.filter((item) => item.sector === planet.sector)) other.scanned = true;
      return { title: "Beacon awakened", text: `The beacon charts every known lane in sector ${planet.sector}. New routes glow on the atlas.`, log: `Awakened a beacon on ${planet.name}; sector ${planet.sector} routes revealed.` };
    case "magnetite":
      state.hull = Math.min(100, state.hull + 18);
      state.samples += 1;
      state.score += 55;
      return { title: "Magnetite harvested", text: "Dense ore patches the hull and fills one sample canister.", log: `Harvested magnetite on ${planet.name} (+18 hull, +1 sample).` };
    case "storm":
      state.hull = Math.max(0, state.hull - 10);
      state.samples += 2;
      state.score += 35;
      return { title: "Storm samples taken", text: "The rover rides the edge of a charged storm and returns with rare dust, but the hull is scored.", log: `Took storm samples on ${planet.name} (+2 samples, -10 hull).` };
    default:
      state.samples += 3;
      state.score += 50;
      return { title: "Samples secured", text: `${planet.name} yields three sealed samples for the atlas archive.`, log: `Secured 3 samples on ${planet.name}.` };
  }
}

function addUpgrade(state, name) {
  if (!state.upgrades.includes(name)) state.upgrades.push(name);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
