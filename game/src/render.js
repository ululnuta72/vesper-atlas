import { WORLD, distance } from "./world.js";
import { currentPlanet } from "./surface.js";

export function render(state, ctx, canvas) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (state.mode === "surface") drawSurface(state, ctx, canvas);
  else drawChart(state, ctx, canvas);
  if (state.scanPulse > 0) drawScanPulse(state, ctx, canvas);
}

function cameraFor(state, canvas) {
  return {
    x: clamp(state.ship.x - canvas.width / 2, 0, Math.max(0, WORLD.width - canvas.width)),
    y: clamp(state.ship.y - canvas.height / 2, 0, Math.max(0, WORLD.height - canvas.height)),
  };
}

function drawChart(state, ctx, canvas) {
  const cam = cameraFor(state, canvas);
  drawSpaceBackdrop(state, ctx, canvas, cam);
  drawSectors(ctx, cam);
  drawRoutes(state, ctx, cam);
  drawAsteroids(state, ctx, cam);
  for (const station of state.world.stations) drawStation(state, ctx, station, cam);
  for (const planet of state.world.planets) drawPlanet(state, ctx, planet, cam);
  drawCourse(state, ctx, cam);
  drawShip(state, ctx, cam);
  drawChartLabels(state, ctx, canvas);
}

function drawSpaceBackdrop(state, ctx, canvas, cam) {
  const gradient = ctx.createRadialGradient(canvas.width * 0.35, canvas.height * 0.25, 40, canvas.width * 0.5, canvas.height * 0.5, canvas.width);
  gradient.addColorStop(0, "#12264d");
  gradient.addColorStop(0.45, "#071225");
  gradient.addColorStop(1, "#02040c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const star of state.world.stars) {
    const x = star.x - cam.x * 0.55;
    const y = star.y - cam.y * 0.55;
    if (x < -4 || y < -4 || x > canvas.width + 4 || y > canvas.height + 4) continue;
    ctx.globalAlpha = star.a;
    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(125,249,255,0.055)";
  ctx.beginPath();
  ctx.ellipse(690 - cam.x * 0.4, 250 - cam.y * 0.4, 360, 120, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,209,102,0.045)";
  ctx.beginPath();
  ctx.ellipse(1260 - cam.x * 0.4, 700 - cam.y * 0.4, 420, 150, 0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawSectors(ctx, cam) {
  const sectors = [
    [0, 560, "SECTOR 1 · HOME LANES", "rgba(125,249,255,0.05)"],
    [560, 1120, "SECTOR 2 · THE QUIET BELT", "rgba(201,167,255,0.05)"],
    [1120, 1680, "SECTOR 3 · FAR LANTERN", "rgba(255,209,102,0.055)"],
  ];
  ctx.save();
  ctx.font = "800 13px system-ui";
  for (const [x1, x2, label, fill] of sectors) {
    ctx.fillStyle = fill;
    ctx.fillRect(x1 - cam.x, 0, x2 - x1, WORLD.height);
    ctx.fillStyle = "rgba(220,238,255,0.55)";
    ctx.fillText(label, x1 - cam.x + 18, 152 - cam.y);
  }
  ctx.restore();
}

function drawRoutes(state, ctx, cam) {
  ctx.save();
  ctx.lineWidth = 1.4;
  for (const route of state.world.routes) {
    const revealed = route.a.scanned || route.b.scanned || route.a.home || route.b.home || state.upgrades.includes("Star key");
    ctx.strokeStyle = revealed ? "rgba(125,249,255,0.24)" : "rgba(160,190,230,0.10)";
    ctx.setLineDash(revealed ? [] : [5, 8]);
    ctx.beginPath();
    ctx.moveTo(route.a.x - cam.x, route.a.y - cam.y);
    ctx.lineTo(route.b.x - cam.x, route.b.y - cam.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAsteroids(state, ctx, cam) {
  ctx.save();
  for (const rock of state.world.asteroids) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -30 || y < -30 || x > 980 || y > 780) continue;
    ctx.fillStyle = "#8d99ae";
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = rock.spin + (i / 7) * Math.PI * 2;
      const r = rock.r * (0.72 + ((i * 37) % 5) / 12);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStation(state, ctx, station, cam) {
  const x = station.x - cam.x;
  const y = station.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = station.home ? "#ffd166" : "#7df9ff";
  ctx.fillStyle = "rgba(5,12,26,0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.home ? 24 : 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.moveTo(0, -30); ctx.lineTo(0, 30);
  ctx.stroke();
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, station.name, x, y - 38, station.home ? "#ffd166" : "#bffcff");
  if (state.selectedId === station.id) ring(ctx, x, y, 36, "#ffd166");
}

function drawPlanet(state, ctx, planet, cam) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  if (x < -90 || y < -90 || x > 1010 || y > 810) return;
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, planet.radius * 0.2, x, y, planet.radius * 2.4);
  glow.addColorStop(0, hexAlpha(planet.color, 0.34));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, planet.radius * 2.4, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.4, 3, x, y, planet.radius);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.28, planet.color);
  body.addColorStop(1, shade(planet.color, -58));
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, planet.radius, 0, Math.PI * 2); ctx.fill();
  drawPlanetTexture(ctx, planet, x, y);
  if (planet.type === "shoal" || planet.type === "crystal") {
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + 3, planet.radius * 1.55, planet.radius * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (state.selectedId === planet.id) ring(ctx, x, y, planet.radius + 13, "#ffd166");
  if (planet.charted) ring(ctx, x, y, planet.radius + 7, "#8dffb0");
  label(ctx, planet.scanned || planet.charted ? planet.name : "Unknown world", x, y - planet.radius - 14, planet.charted ? "#b8ffca" : "#eaf6ff");
  if (planet.scanned && !planet.charted) label(ctx, `${planet.fact} · risk ${planet.hazard}`, x, y + planet.radius + 20, "#a9bdd6", 11);
}

function drawPlanetTexture(ctx, planet, x, y) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, planet.radius, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 5; i++) {
    const yy = y - planet.radius + ((i * 19 + planet.radius) % (planet.radius * 2));
    ctx.beginPath(); ctx.ellipse(x - planet.radius * 0.2 + i * 5, yy, planet.radius * 0.75, 4 + i, -0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#000000";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(x - 12 + i * 9, y - 8 + (i % 2) * 16, 4 + i, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCourse(state, ctx, cam) {
  if (!state.ship.course) return;
  const target = state.world.planets.find((p) => p.id === state.ship.course.targetId) || state.world.stations.find((s) => s.id === state.ship.course.targetId);
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255,209,102,0.85)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
  ctx.lineTo(target.x - cam.x, target.y - cam.y);
  ctx.stroke();
  ctx.restore();
}

function drawShip(state, ctx, cam) {
  const ship = state.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  for (const point of ship.trail) {
    ctx.globalAlpha = Math.max(0, point.life) * 0.35;
    ctx.fillStyle = "#7df9ff";
    ctx.beginPath(); ctx.arc(point.x - cam.x, point.y - cam.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(1.22, 1.22);
  if (ship.thrusting) {
    const flame = ctx.createLinearGradient(-18, 0, -42, 0);
    flame.addColorStop(0, "#fff3b0");
    flame.addColorStop(0.45, "#ff9f43");
    flame.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-44 - Math.random() * 7, 0); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#eef6ff";
  ctx.strokeStyle = "#7df9ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-8, -13); ctx.lineTo(-18, -5); ctx.lineTo(-13, 0); ctx.lineTo(-18, 5); ctx.lineTo(-8, 13); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(5, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, "VESPER", x, y - 28, "#dffcff", 11);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 18) {
    ctx.save();
    ctx.strokeStyle = "rgba(125,249,255,0.7)";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ship.vx * 0.35, y + ship.vy * 0.35); ctx.stroke();
    ctx.restore();
  }
}

function drawChartLabels(state, ctx, canvas) {
  ctx.save();
  ctx.fillStyle = "rgba(3,8,20,0.58)";
  roundRect(ctx, 18, canvas.height - 58, 560, 38, 12); ctx.fill();
  ctx.fillStyle = "#dceeff";
  ctx.font = "700 13px system-ui";
  const near = nearestLabel(state);
  ctx.fillText(near, 32, canvas.height - 34);
  ctx.restore();
}

function nearestLabel(state) {
  const planet = state.world.planets.map((p) => ({ p, d: distance(state.ship, p) })).sort((a, b) => a.d - b.d)[0];
  const station = state.world.stations.map((s) => ({ s, d: distance(state.ship, s) })).sort((a, b) => a.d - b.d)[0];
  if (station.d < planet.d) return `Nearest dock: ${station.s.name} · ${Math.round(station.d)} km · service with samples`;
  return `Nearest world: ${planet.p.scanned ? planet.p.name : "unknown signal"} · ${Math.round(planet.d)} km · scan range 150 km`;
}

function drawSurface(state, ctx, canvas) {
  const planet = currentPlanet(state);
  if (!planet) return;
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, shade(planet.color, -85));
  sky.addColorStop(0.45, shade(planet.color, -35));
  sky.addColorStop(1, "#120d18");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawSurfaceStars(ctx, canvas);
  ctx.fillStyle = shade(planet.color, -48);
  ctx.beginPath();
  ctx.moveTo(0, 365);
  for (let x = 0; x <= canvas.width; x += 46) ctx.lineTo(x, 350 + Math.sin(x * 0.018 + planet.radius) * 24 + ((x * 13) % 17));
  ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 26; i++) {
    const x = (i * 83 + planet.radius * 7) % canvas.width;
    const y = 385 + ((i * 37) % 250);
    ctx.beginPath(); ctx.ellipse(x, y, 24 + (i % 4) * 8, 6 + (i % 3) * 3, 0.1, 0, Math.PI * 2); ctx.fill();
  }
  drawSurfaceLandmarks(ctx, planet, canvas);
  drawPlanetInSky(ctx, planet, canvas);
  for (const site of planet.sites) drawSite(state, ctx, site);
  drawRover(state, ctx);
  ctx.save();
  ctx.fillStyle = "rgba(3,8,20,0.62)";
  roundRect(ctx, 18, canvas.height - 58, 620, 38, 12); ctx.fill();
  ctx.fillStyle = "#dceeff";
  ctx.font = "700 13px system-ui";
  ctx.fillText(`${planet.name} surface · drive with WASD · press E near a glowing site · Return home lifts off`, 32, canvas.height - 34);
  ctx.restore();
}

function drawSurfaceLandmarks(ctx, planet, canvas) {
  ctx.save();
  ctx.fillStyle = "rgba(20,14,24,0.42)";
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 3;
  const arches = [[120, 470], [610, 455], [790, 500]];
  for (const [x, y] of arches) {
    ctx.beginPath();
    ctx.moveTo(x, y + 70);
    ctx.lineTo(x, y);
    ctx.quadraticCurveTo(x + 38, y - 42, x + 76, y);
    ctx.lineTo(x + 76, y + 70);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (let i = 0; i < 18; i++) {
    const x = (i * 67 + planet.radius * 11) % canvas.width;
    const y = 455 + ((i * 41) % 210);
    ctx.beginPath();
    ctx.ellipse(x, y, 18 + (i % 4) * 7, 5 + (i % 3) * 2, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  for (let i = 0; i < 9; i++) {
    const x = 80 + i * 96;
    const y = 500 + ((i * 29) % 80);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y - 28 - (i % 3) * 8);
    ctx.lineTo(x + 38, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSurfaceStars(ctx, canvas) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 90; i++) {
    const x = (i * 97) % canvas.width;
    const y = (i * 53) % 300;
    ctx.globalAlpha = 0.25 + ((i * 29) % 70) / 100;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawPlanetInSky(ctx, planet, canvas) {
  ctx.save();
  const x = canvas.width - 150;
  const y = 132;
  const grad = ctx.createRadialGradient(x - 18, y - 18, 4, x, y, 62);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.35, planet.color);
  grad.addColorStop(1, shade(planet.color, -70));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.ellipse(x, y + 4, 88, 22, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawSite(state, ctx, site) {
  if (site.taken) return;
  const colors = { sample: "#8dffb0", cache: "#ffd166", beacon: "#7df9ff", magnetite: "#ffb3b3", storm: "#c9a7ff", coolant: "#b9f2ff", relic: "#ffe8a3", key: "#fff3b0" };
  const labels = { sample: "SAMPLE", cache: "FUEL", beacon: "BEACON", magnetite: "ORE", storm: "STORM", coolant: "ICE", relic: "RELIC", key: "KEY" };
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.globalAlpha = site.found ? 1 : 0.42;
  ctx.fillStyle = colors[site.kind] || "#ffffff";
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, site.found ? 18 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#071225";
  ctx.font = `900 ${labels[site.kind]?.length > 5 ? 8 : 10}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillText(site.found ? labels[site.kind] : "?", 0, 3);
  if (site.found) {
    ctx.strokeStyle = colors[site.kind];
    ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(state.time * 4) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawRover(state, ctx) {
  const rover = state.rover;
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  ctx.fillStyle = "#eef6ff";
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  roundRect(ctx, -18, -11, 36, 22, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#071225";
  ctx.beginPath(); ctx.arc(-11, 13, 6, 0, Math.PI * 2); ctx.arc(11, 13, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7df9ff";
  ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(22, -20); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(23, -21, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, "ROVER", rover.x, rover.y - 28, "#dffcff", 11);
}

function drawScanPulse(state, ctx, canvas) {
  const cam = state.mode === "surface" ? { x: 0, y: 0 } : cameraFor(state, canvas);
  const origin = state.mode === "surface" ? state.rover : state.ship;
  const progress = 1 - state.scanPulse;
  ctx.save();
  ctx.strokeStyle = `rgba(125,249,255,${0.75 * state.scanPulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(origin.x - cam.x, origin.y - cam.y, 30 + progress * 180, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,209,102,${0.45 * state.scanPulse})`;
  ctx.beginPath();
  ctx.arc(origin.x - cam.x, origin.y - cam.y, 18 + progress * 105, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, color, size = 12) {
  ctx.save();
  ctx.font = `800 ${size}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function ring(ctx, x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexAlpha(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
}

function shade(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const r = clamp(((value >> 16) & 255) + amount, 0, 255);
  const g = clamp(((value >> 8) & 255) + amount, 0, 255);
  const b = clamp((value & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
