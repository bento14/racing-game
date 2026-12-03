// Duskline GP — everything the eye sees: the circuit ribbon, the cars,
// the dust and sparks, the dashboard, the minimap, and the menus.
// The camera follows the player; the world scrolls past underneath.

import { VIEW_W, VIEW_H, ROAD_HALF, LAPS_TO_WIN } from "./config.js";

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

// Offset polylines for the road edges, cached per circuit.
const edgeCache = new Map();

function edgesFor(circuit) {
  const key = circuit.def.id;
  if (edgeCache.has(key)) return edgeCache.get(key);
  const left = [];
  const right = [];
  for (let i = 0; i < circuit.count; i++) {
    const h = circuit.heading[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const c = circuit.centre[i];
    left.push([c[0] + nx * ROAD_HALF, c[1] + ny * ROAD_HALF]);
    right.push([c[0] - nx * ROAD_HALF, c[1] - ny * ROAD_HALF]);
  }
  const out = { left, right };
  edgeCache.set(key, out);
  return out;
}

function tracePath(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

function strokePoly(ctx, pts, width, colour, dash) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (dash) ctx.setLineDash(dash);
  tracePath(ctx, pts, true);
  ctx.stroke();
  ctx.setLineDash([]);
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

export function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");

  function paintGround(state) {
    const c = state.circuit;
    ctx.fillStyle = c.def.ground;
    ctx.fillRect(state.camX - 40, state.camY - 40, VIEW_W + 80, VIEW_H + 80);
    // Soft patches so the ground is not one flat colour.
    ctx.fillStyle = c.def.groundAlt;
    for (const item of c.scenery) {
      if (item.kind !== "bush") continue;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 46 * item.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A band of sea along the coast circuit's western edge.
    if (c.def.id === "coast") {
      ctx.fillStyle = c.def.sea;
      ctx.beginPath();
      ctx.moveTo(state.camX - 40, state.camY - 40);
      ctx.lineTo(430, state.camY - 40);
      ctx.lineTo(430, state.camY + VIEW_H + 40);
      ctx.lineTo(state.camX - 40, state.camY + VIEW_H + 40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      for (let i = 0; i < 5; i++) {
        const yy = state.camY + ((i * 173 + 60) % (VIEW_H + 80));
        ctx.fillRect(348, yy, 46, 4);
      }
    }
  }

  function paintScenery(state) {
    const c = state.circuit;
    for (const item of c.scenery) {
      if (item.x < state.camX - 60 || item.x > state.camX + VIEW_W + 60) continue;
      if (item.y < state.camY - 60 || item.y > state.camY + VIEW_H + 60) continue;
      if (item.kind === "palm") {
        ctx.strokeStyle = "#7a5230";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y);
        ctx.lineTo(item.x + 8 * item.size, item.y - 26 * item.size);
        ctx.stroke();
        ctx.fillStyle = "#2f8f4e";
        for (let k = 0; k < 5; k++) {
          const a = item.spin + (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(
            item.x + 8 * item.size + Math.cos(a) * 16 * item.size,
            item.y - 26 * item.size + Math.sin(a) * 8 * item.size,
            15 * item.size, 5 * item.size, a, 0, Math.PI * 2
          );
          ctx.fill();
        }
      } else if (item.kind === "rock") {
        ctx.fillStyle = "#8d8578";
        ctx.beginPath();
        ctx.arc(item.x, item.y, 13 * item.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a39a8a";
        ctx.beginPath();
        ctx.arc(item.x - 4, item.y - 4, 6 * item.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === "crowd") {
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = ["#e63946", "#ffd166", "#3fa7ff", "#ffffff"][k % 4];
          ctx.beginPath();
          ctx.arc(item.x + (k % 3) * 10 - 10, item.y + Math.floor(k / 3) * 10 - 5, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function paintTrack(state) {
    const c = state.circuit;
    const edges = edgesFor(c);
    // Verge, asphalt, edge lines, centre dashes.
    strokePoly(ctx, c.centre, ROAD_HALF * 2 + 34, "#2c2f36", null);
    strokePoly(ctx, c.centre, ROAD_HALF * 2 + 6, "#e8e4d8", null);
    strokePoly(ctx, c.centre, ROAD_HALF * 2, "#3d414c", null);
    strokePoly(ctx, edges.left, 5, "#f5f2e8", null);
    strokePoly(ctx, edges.right, 5, "#f5f2e8", null);
    strokePoly(ctx, c.centre, 4, "rgba(245,242,232,0.55)", [26, 34]);
    // Kerbs on the sharp bends: red and white ticks on the outside edge.
    for (let i = 0; i < c.count; i += 2) {
      if (Math.abs(c.bend[i]) < 0.016) continue;
      const h = c.heading[i];
      const nx = -Math.sin(h);
      const ny = Math.cos(h);
      const side = c.bend[i] > 0 ? 1 : -1;
      const cx = c.centre[i][0] + nx * side * (ROAD_HALF + 4);
      const cy = c.centre[i][1] + ny * side * (ROAD_HALF + 4);
      ctx.fillStyle = Math.floor(i / 2) % 2 === 0 ? "#e63946" : "#f5f2e8";
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
    paintStartLine(state);
  }

  function paintStartLine(state) {
    const c = state.circuit;
    const p = c.centre[0];
    const h = c.heading[0];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    for (let r = -5; r < 5; r++) {
      for (let s = 0; s < 2; s++) {
        ctx.fillStyle = (r + s) % 2 === 0 ? "#111111" : "#f5f2e8";
        ctx.fillRect(-14 + s * 14, r * 16, 14, 16);
      }
    }
    // Gantry posts and banner over the start line.
    ctx.fillStyle = "#22242c";
    ctx.fillRect(-16, -ROAD_HALF - 26, 8, 26);
    ctx.fillRect(8, -ROAD_HALF - 26, 8, 26);
    ctx.fillStyle = "#ffd166";
    roundRect(ctx, -ROAD_HALF - 26, -ROAD_HALF - 52, ROAD_HALF * 2 + 52, 26, 6);
    ctx.fill();
    ctx.fillStyle = "#22242c";
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DUSKLINE GP  •  START", 0, -ROAD_HALF - 39);
    ctx.restore();
  }

  function paintSkids(state) {
    ctx.lineCap = "round";
    for (const s of state.skids) {
      ctx.strokeStyle = `rgba(20,20,24,${0.5 * s.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  function paintParticles(state) {
    for (const p of state.particles) {
      if (p.kind === "dust") {
        ctx.fillStyle = `rgba(214,188,150,${0.55 * p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.strokeStyle = `rgba(255,205,80,${p.life})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.kind === "flame") {
        ctx.fillStyle = `rgba(255,${120 + Math.floor(p.life * 110)},40,${0.9 * p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life + 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function paintCar(car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Headlight wash ahead of the car, stronger at dusk.
    const grad = ctx.createRadialGradient(26, 0, 4, 60, 0, 110);
    grad.addColorStop(0, "rgba(255,240,180,0.20)");
    grad.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(60, 0, 110, -0.5, 0.5);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(car.angle);
    // Wheels.
    ctx.fillStyle = "#14161a";
    ctx.fillRect(-16, -14, 12, 6);
    ctx.fillRect(8, -14, 12, 6);
    ctx.fillRect(-16, 8, 12, 6);
    ctx.fillRect(8, 8, 12, 6);
    // Body: a wedge with a nose, a cabin and a spoiler.
    ctx.fillStyle = car.paint;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(14, -11);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-23, -7);
    ctx.lineTo(-23, 7);
    ctx.lineTo(-18, 11);
    ctx.lineTo(14, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.trim;
    roundRect(ctx, -8, -8, 14, 16, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-4, -8, 4, 16);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-24, -13, 5, 26);
    // Headlights and tail lights.
    ctx.fillStyle = "#fff6c8";
    ctx.fillRect(21, -8, 3, 4);
    ctx.fillRect(21, 4, 3, 4);
    ctx.fillStyle = "#ff3b30";
    ctx.fillRect(-24, -8, 2, 4);
    ctx.fillRect(-24, 4, 2, 4);
    if (car.boosting) {
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.moveTo(-24, -5);
      ctx.lineTo(-34 - Math.random() * 10, 0);
      ctx.lineTo(-24, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Player marker: a white ring and a floating name tag.
    if (isPlayer) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(car.x, car.y, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillText(car.name, car.x, car.y - 26);
  }

  function drawMinimap(state) {
    const c = state.circuit;
    const boxX = VIEW_W - 218;
    const boxY = 16;
    const boxW = 202;
    const boxH = 128;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of c.centre) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    const sx = boxW / (maxX - minX);
    const sy = boxH / (maxY - minY);
    const sc = Math.min(sx, sy) * 0.92;
    const ox = boxX + (boxW - (maxX - minX) * sc) / 2;
    const oy = boxY + (boxH - (maxY - minY) * sc) / 2;
    const map = (x, y) => [ox + (x - minX) * sc, oy + (y - minY) * sc];
    ctx.fillStyle = "rgba(16,18,26,0.72)";
    roundRect(ctx, boxX - 6, boxY - 6, boxW + 12, boxH + 12, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= c.count; i += 4) {
      const [mx, my] = map(c.centre[i % c.count][0], c.centre[i % c.count][1]);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      const [mx, my] = map(car.x, car.y);
      ctx.fillStyle = car.paint;
      ctx.beginPath();
      ctx.arc(mx, my, car.isPlayer ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawHud(state) {
    const p = state.player;
    // Top-left: position and lap.
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(16,18,26,0.72)";
    roundRect(ctx, 16, 16, 218, 86, 12);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(`${state.position}${ordinal(state.position)}`, 30, 24);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`/ ${state.cars.length}  •  LAP ${Math.min(p.lap, LAPS_TO_WIN)}/${LAPS_TO_WIN}`, 108, 36);
    ctx.fillStyle = "#c9d1e0";
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`TIME ${formatTime(state.raceTime)}`, 30, 66);
    ctx.fillText(`BEST ${state.bestLap ? formatTime(state.bestLap) : "--:--.--"}`, 130, 66);
    // Speed and nitro, bottom-right.
    ctx.fillStyle = "rgba(16,18,26,0.72)";
    roundRect(ctx, VIEW_W - 236, VIEW_H - 108, 220, 92, 12);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(`${state.speedKmh}`, VIEW_W - 96, VIEW_H - 100);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = "#c9d1e0";
    ctx.fillText("km/h", VIEW_W - 30, VIEW_H - 84);
    ctx.fillStyle = "#2c2f36";
    roundRect(ctx, VIEW_W - 220, VIEW_H - 40, 188, 12, 6);
    ctx.fill();
    ctx.fillStyle = p.boost > 25 ? "#ff9f1c" : "#e63946";
    roundRect(ctx, VIEW_W - 220, VIEW_H - 40, 188 * (p.boost / 100), 12, 6);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("NITRO [SPACE]", VIEW_W - 220, VIEW_H - 58);
    drawMinimap(state);
    // Centre banners.
    if (state.banner) {
      ctx.textAlign = "center";
      ctx.font = `800 40px ${FONT}`;
      ctx.fillStyle = "rgba(16,18,26,0.55)";
      const w = ctx.measureText(state.banner).width + 48;
      roundRect(ctx, VIEW_W / 2 - w / 2, 116, w, 58, 12);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillText(state.banner, VIEW_W / 2, 128);
    }
    if (state.player.wrongWay > 24) {
      ctx.textAlign = "center";
      ctx.font = `800 30px ${FONT}`;
      ctx.fillStyle = "#ff5a5a";
      ctx.fillText("⚠ WRONG WAY — TURN AROUND", VIEW_W / 2, 190);
    }
  }

  function drawCountdown(state) {
    const n = state.countStep;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Three lights, then GO.
    for (let i = 0; i < 3; i++) {
      const lit = n > i;
      ctx.fillStyle = lit ? "#ff3b30" : "rgba(255,255,255,0.25)";
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 70 + i * 70, 150, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 84px ${FONT}`;
    // Kept high so the number never sits on top of the player's car.
    ctx.fillText(n >= 3 ? "GO!" : `${3 - n}`, VIEW_W / 2, 238);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = "#e8ecf4";
    ctx.fillText("Hold UP / W to launch — SPACE for nitro", VIEW_W / 2, 322);
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = "rgba(14,16,24,0.82)";
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawButton(state, x, y, w, h, label, active, hover) {
    ctx.fillStyle = active ? "#ffd166" : hover ? "#3d6fb4" : "#2c4a7c";
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.fillStyle = active ? "#22242c" : "#ffffff";
    ctx.font = `800 ${h > 52 ? 22 : 16}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    state.uiButtons.push({ x, y, w, h, label });
  }

  function hovered(state, x, y, w, h) {
    return (
      state.mouseX >= x && state.mouseX <= x + w &&
      state.mouseY >= y && state.mouseY <= y + h
    );
  }

  function drawTitle(state) {
    // Dusk gradient over the track behind the menu.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, "rgba(24,16,44,0.88)");
    g.addColorStop(0.6, "rgba(24,16,44,0.55)");
    g.addColorStop(1, "rgba(24,16,44,0.85)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd166";
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText("DUSKLINE GP", VIEW_W / 2, 66);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText("Three laps. Five rivals. One finish line that means something.", VIEW_W / 2, 122);
    // Car cards.
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText("PICK YOUR CAR  (keys 1–3)", 90, 168);
    state.cars_roster.forEach((car, i) => {
      const x = 90 + i * 380;
      const y = 190;
      const sel = state.carIdx === i;
      panel(ctx, x, y, 360, 128);
      if (sel) {
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 3;
        roundRect(ctx, x, y, 360, 128, 16);
        ctx.stroke();
      }
      // Little car swatch.
      ctx.fillStyle = car.paint;
      ctx.save();
      ctx.translate(x + 46, y + 52);
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(18, -13);
      ctx.lineTo(-22, -13);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-22, 13);
      ctx.lineTo(18, 13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText(car.name, x + 96, y + 30);
      ctx.fillStyle = "#c9d1e0";
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(car.blurb, x + 96, y + 60);
      ctx.fillText(`Top ${Math.round(car.topSpeed * 0.42)} km/h  •  Grip ${car.grip.toFixed(2)}`, x + 96, y + 86);
      state.uiButtons.push({ x, y, w: 360, h: 128, label: `car:${i}` });
    });
    // Track cards.
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText("PICK YOUR CIRCUIT", 90, 352);
    state.circuits.forEach((c, i) => {
      const x = 90 + i * 380;
      const y = 374;
      const sel = state.trackIdx === i;
      panel(ctx, x, y, 360, 96);
      if (sel) {
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 3;
        roundRect(ctx, x, y, 360, 96, 16);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffd166";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText(c.name, x + 24, y + 26);
      ctx.fillStyle = "#c9d1e0";
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(c.blurb, x + 24, y + 56);
      state.uiButtons.push({ x, y, w: 360, h: 96, label: `track:${i}` });
    });
    drawButton(state, VIEW_W / 2 - 150, 500, 300, 60, "START RACE  ▶", false,
      hovered(state, VIEW_W / 2 - 150, 500, 300, 60));
    ctx.fillStyle = "#e8ecf4";
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("Drive: ↑ / W accelerate   ↓ / S brake   ← → steer   SPACE nitro   P pause   M mute", VIEW_W / 2, 596);
    ctx.fillText("Brake early for corners, ride the kerbs, and keep it off the grass.", VIEW_W / 2, 622);
  }

  function drawResults(state) {
    ctx.fillStyle = "rgba(10,12,20,0.8)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, VIEW_W / 2 - 330, 84, 660, 540);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd166";
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(state.playerFinished ? "RACE COMPLETE" : "RACE OVER", VIEW_W / 2, 116);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(
      state.playerFinished
        ? `You finished ${state.position}${ordinal(state.position)} of ${state.cars.length} — ${state.circuit.def.name}`
        : "The field finished ahead of you",
      VIEW_W / 2, 162
    );
    ctx.textAlign = "left";
    const rows = state.standings;
    rows.forEach((row, i) => {
      const y = 208 + i * 46;
      if (row.car.isPlayer) {
        ctx.fillStyle = "rgba(255,209,102,0.22)";
        roundRect(ctx, VIEW_W / 2 - 300, y - 8, 600, 38, 8);
        ctx.fill();
      }
      ctx.fillStyle = row.car.isPlayer ? "#ffd166" : "#ffffff";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText(`${i + 1}${ordinal(i + 1)}`, VIEW_W / 2 - 290, y + 18);
      ctx.fillStyle = row.car.paint;
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 232, y + 10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 19px ${FONT}`;
      ctx.fillText(row.car.name + (row.car.isPlayer ? "  (YOU)" : ""), VIEW_W / 2 - 210, y + 18);
      ctx.textAlign = "right";
      ctx.fillStyle = "#c9d1e0";
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(row.timeText, VIEW_W / 2 + 290, y + 18);
      ctx.textAlign = "left";
    });
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8ecf4";
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Best lap ${state.bestLap ? formatTime(state.bestLap) : "--:--.--"}   •   Total ${formatTime(state.raceTime)}`, VIEW_W / 2, 540);
    drawButton(state, VIEW_W / 2 - 150, 560, 300, 48, "RACE AGAIN  (R)", false,
      hovered(state, VIEW_W / 2 - 150, 560, 300, 48));
  }

  function drawPaused(state) {
    ctx.fillStyle = "rgba(10,12,20,0.6)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText("PAUSED", VIEW_W / 2, 320);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = "#e8ecf4";
    ctx.fillText("Press P to keep racing, or R to restart", VIEW_W / 2, 372);
  }

  return {
    draw(state) {
      state.uiButtons.length = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      if (state.mode === "title") {
        // Title shows the circuit behind the menu.
        const cx = state.circuit.centre[0][0] - VIEW_W / 2;
        const cy = state.circuit.centre[0][1] - VIEW_H / 2;
        ctx.save();
        ctx.translate(-cx, -cy);
        paintGround({ ...state, camX: cx, camY: cy });
        paintTrack(state);
        ctx.restore();
        drawTitle(state);
        return;
      }
      // Race camera: follow the player, with a shake on scrapes.
      let shakeX = 0;
      let shakeY = 0;
      if (state.player && state.player.scraping) {
        shakeX = (Math.random() - 0.5) * 7;
        shakeY = (Math.random() - 0.5) * 7;
      }
      const camX = state.player.x - VIEW_W / 2 + shakeX;
      const camY = state.player.y - VIEW_H / 2 + shakeY;
      ctx.save();
      ctx.translate(-camX, -camY);
      paintGround({ ...state, camX, camY });
      paintScenery({ ...state, camX, camY });
      paintTrack(state);
      paintSkids(state);
      for (const car of state.cars) paintCar(car, car.isPlayer, state.time);
      paintParticles(state);
      ctx.restore();
      if (state.mode === "countdown" || state.mode === "racing" || state.mode === "finished") {
        drawHud(state);
      }
      if (state.mode === "countdown") drawCountdown(state);
      if (state.mode === "finished") drawResults(state);
      if (state.mode === "paused") drawPaused(state);
    },
  };
}

export function ordinal(n) {
  if (n === 1) return "st";
  if (n === 2) return "nd";
  if (n === 3) return "rd";
  return "th";
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec <= 0) return "--:--.--";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(2)}`;
}
