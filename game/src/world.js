export const WORLD = { width: 1680, height: 1040 };

const PLANET_SEEDS = [
  ["Mirelle", 250, 760, "ocean", "#55c7ff", 1],
  ["Cinder Vale", 360, 470, "ember", "#ff9f43", 1],
  ["Tessin", 470, 690, "garden", "#7ee081", 1],
  ["Hollow Anvil", 585, 350, "forge", "#d6b48c", 1],
  ["Veyra Ice", 690, 610, "ice", "#b9f2ff", 2],
  ["Sable Choir", 760, 250, "ruin", "#c9a7ff", 2],
  ["Kestrel Shoal", 880, 520, "shoal", "#ffd166", 2],
  ["Nacre Deep", 990, 780, "abyss", "#6ea8ff", 2],
  ["Orison", 1080, 330, "ruin", "#f4e3b2", 2],
  ["Glassmere", 1190, 620, "crystal", "#a7fff5", 3],
  ["Threnody", 1290, 260, "storm", "#9fb7ff", 3],
  ["Auric Maw", 1400, 540, "forge", "#ffb703", 3],
  ["Silent Crown", 1490, 800, "ruin", "#ffe8a3", 3],
  ["Far Lantern", 1540, 170, "beacon", "#fff3b0", 3],
];

const TYPE_FACTS = {
  ocean: ["salt seas", "tidal algae", "storm shelves"],
  ember: ["ash plains", "magma seams", "heat vents"],
  garden: ["green basins", "spore forests", "river deltas"],
  forge: ["iron mesas", "magnetite fields", "old smelters"],
  ice: ["blue ice", "cryovolcanoes", "frozen lakes"],
  ruin: ["broken arches", "signal stones", "sealed vaults"],
  shoal: ["bright reefs", "gas pockets", "drifting isles"],
  abyss: ["black trenches", "pressure vents", "luminous silt"],
  crystal: ["glass dunes", "singing shards", "prism caves"],
  storm: ["cyclone bands", "charged dust", "lightning plains"],
  beacon: ["ancient lens", "relay spires", "quiet docks"],
};

export function makeRng(seed = 1) {
  let value = seed >>> 0 || 1;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4294967296;
  };
}

export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const planets = PLANET_SEEDS.map(([name, x, y, type, color, sector], index) => {
    const facts = TYPE_FACTS[type];
    return {
      id: `p${index + 1}`,
      name,
      x: x + Math.round((rng() - 0.5) * 36),
      y: y + Math.round((rng() - 0.5) * 36),
      type,
      color,
      sector,
      radius: 24 + Math.round(rng() * 18),
      scanned: false,
      charted: false,
      landed: false,
      fact: facts[Math.floor(rng() * facts.length)],
      hazard: Math.round(8 + rng() * 30 + sector * 7),
      value: Math.round(90 + rng() * 140 + sector * 55),
      sites: makeSites(type, sector, rng),
    };
  });
  const stations = [
    { id: "home", name: "Home Port Vesper", x: 130, y: 520, home: true },
    { id: "outpost-a", name: "Kestrel Outpost", x: 910, y: 430, home: false },
    { id: "outpost-b", name: "Lantern Dock", x: 1390, y: 360, home: false },
  ];
  const asteroids = Array.from({ length: 34 }, (_, i) => ({
    x: 180 + rng() * 1420,
    y: 90 + rng() * 860,
    r: 5 + rng() * 13,
    spin: rng() * Math.PI * 2,
    drift: 0.08 + rng() * 0.24,
    id: i,
  }));
  const stars = Array.from({ length: 260 }, () => ({
    x: rng() * WORLD.width,
    y: rng() * WORLD.height,
    r: 0.7 + rng() * 1.9,
    a: 0.25 + rng() * 0.75,
  }));
  return { planets, stations, asteroids, stars, routes: makeRoutes(planets, stations) };
}

function makeSites(type, sector, rng) {
  const pool = ["sample", "cache", "beacon", "magnetite", "storm"];
  if (type === "ice") pool.push("coolant", "sample");
  if (type === "ruin" || type === "beacon") pool.push("relic", "key");
  if (type === "forge") pool.push("magnetite", "cache");
  if (type === "garden" || type === "ocean") pool.push("sample", "sample");
  const count = 3 + Math.floor(rng() * 3) + (sector === 3 ? 1 : 0);
  return Array.from({ length: count }, (_, i) => ({
    id: `${type}-${i}`,
    kind: pool[Math.floor(rng() * pool.length)],
    x: 90 + rng() * 740,
    y: 370 + rng() * 250,
    found: false,
    taken: false,
  }));
}

function makeRoutes(planets, stations) {
  const nodes = [...stations, ...planets];
  const routes = [];
  for (const node of nodes) {
    const nearest = nodes
      .filter((other) => other !== node)
      .map((other) => ({ other, d: distance(node, other) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    for (const { other, d } of nearest) {
      const key = [node.id, other.id].sort().join(":");
      if (!routes.some((route) => route.key === key)) routes.push({ key, a: node, b: other, d });
    }
  }
  return routes;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestPlanet(world, ship) {
  return world.planets
    .map((planet) => ({ planet, d: distance(ship, planet) }))
    .sort((a, b) => a.d - b.d)[0];
}

export function nearestStation(world, ship) {
  return world.stations
    .map((station) => ({ station, d: distance(ship, station) }))
    .sort((a, b) => a.d - b.d)[0];
}
