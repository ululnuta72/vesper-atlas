import { WORLD, distance } from "./world.js";

export function createShip(home) {
  return {
    x: home.x + 44,
    y: home.y,
    vx: 0,
    vy: 0,
    angle: 0,
    course: null,
    thrusting: false,
    trail: [],
  };
}

export function fuelCostFor(distancePx, state) {
  const efficiency = state.upgrades.includes("Coolant loop") ? 0.8 : 1;
  return Math.max(2, Math.round(distancePx / 42 * efficiency));
}

export function setCourse(state, target) {
  const d = distance(state.ship, target);
  state.ship.course = { targetId: target.id, x: target.x, y: target.y, name: target.name };
  state.selectedId = target.id;
  return { distance: Math.round(d), fuel: fuelCostFor(d, state) };
}

export function updateShip(state, keys, dt) {
  const ship = state.ship;
  const thrust = 155;
  let ax = 0;
  let ay = 0;
  ship.thrusting = false;
  if (keys.has("arrowleft") || keys.has("a")) ax -= thrust;
  if (keys.has("arrowright") || keys.has("d")) ax += thrust;
  if (keys.has("arrowup") || keys.has("w")) ay -= thrust;
  if (keys.has("arrowdown") || keys.has("s")) ay += thrust;
  if (ax || ay) {
    const len = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / len) * thrust * dt;
    ship.vy += (ay / len) * thrust * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrusting = true;
    ship.course = null;
    spendFuel(state, dt * (state.upgrades.includes("Coolant loop") ? 1.15 : 1.45));
  }
  if (keys.has("shift")) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
    if (Math.hypot(ship.vx, ship.vy) > 8) spendFuel(state, dt * 0.55);
  }
  if (ship.course) steerCourse(state, dt);
  applyGravity(state, dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.vx *= Math.pow(0.72, dt);
  ship.vy *= Math.pow(0.72, dt);
  ship.x = clamp(ship.x, 28, WORLD.width - 28);
  ship.y = clamp(ship.y, 28, WORLD.height - 28);
  if (Math.hypot(ship.vx, ship.vy) > 3) {
    ship.trail.push({ x: ship.x, y: ship.y, life: 0.8 });
    if (ship.trail.length > 42) ship.trail.shift();
  }
  for (const point of ship.trail) point.life -= dt;
  ship.trail = ship.trail.filter((point) => point.life > 0);
  checkAsteroids(state);
}

function steerCourse(state, dt) {
  const ship = state.ship;
  const target = findTarget(state, ship.course.targetId) || ship.course;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 46) {
    ship.course = null;
    ship.vx *= 0.35;
    ship.vy *= 0.35;
    state.arrival = target.name;
    return;
  }
  const desired = Math.min(150, 42 + d * 0.22);
  const tx = (dx / d) * desired;
  const ty = (dy / d) * desired;
  ship.vx += (tx - ship.vx) * Math.min(1, dt * 1.7);
  ship.vy += (ty - ship.vy) * Math.min(1, dt * 1.7);
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  spendFuel(state, dt * (state.upgrades.includes("Coolant loop") ? 1.7 : 2.15));
  state.solClock += dt * 0.16;
}

function applyGravity(state, dt) {
  const ship = state.ship;
  for (const planet of state.world.planets) {
    const dx = planet.x - ship.x;
    const dy = planet.y - ship.y;
    const d = Math.hypot(dx, dy);
    const reach = planet.radius * 4.2;
    if (d < reach && d > planet.radius * 0.8) {
      const pull = (1 - d / reach) * 38;
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
    if (d < planet.radius + 13 && Math.hypot(ship.vx, ship.vy) > 92) {
      state.hull = Math.max(0, state.hull - 7);
      ship.vx *= -0.35;
      ship.vy *= -0.35;
      state.warning = `Hard scrape near ${planet.name}: hull -7. Brake before close passes.`;
    }
  }
}

function checkAsteroids(state) {
  const ship = state.ship;
  for (const rock of state.world.asteroids) {
    rock.x += Math.cos(rock.spin) * rock.drift;
    rock.y += Math.sin(rock.spin) * rock.drift;
    if (rock.x < 20 || rock.x > WORLD.width - 20) rock.spin = Math.PI - rock.spin;
    if (rock.y < 20 || rock.y > WORLD.height - 20) rock.spin = -rock.spin;
    if (distance(ship, rock) < rock.r + 12 && Math.hypot(ship.vx, ship.vy) > 55) {
      state.hull = Math.max(0, state.hull - 5);
      ship.vx *= -0.45;
      ship.vy *= -0.45;
      rock.x += ship.vx * 0.2;
      rock.y += ship.vy * 0.2;
      state.warning = "Asteroid strike: hull -5. Slow down in dense fields.";
    }
  }
}

export function findTarget(state, id) {
  return state.world.planets.find((planet) => planet.id === id) || state.world.stations.find((station) => station.id === id) || null;
}

export function spendFuel(state, amount) {
  state.fuel = Math.max(0, state.fuel - amount);
}

export function spendSol(state, amount = 1) {
  state.sols = Math.max(0, state.sols - amount);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
