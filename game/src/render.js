// Solaris Ridge GP — the renderer: everything the player sees. A
// camera that chases the player's car, the ribbon of road with kerbs
// and a chequered start line, trees and grandstands, the cars, the
// smoke and sparks and skid marks, and the menus before and after.

import { VIEW_W, VIEW_H, ROAD_HALF, LAPS_TO_WIN, COUNT_LIGHTS } from "./config.js";

export function formatTime(s) {
  if (s === null || s === undefined || s < 0) return "--:--.--";
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, "0")}`;
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const renderer = {};

  function drawCar(car, isPlayer, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow under the car.
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(3, 5, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels: four dark blocks that turn with the car.
    ctx.fillStyle = "#14141a";
    ctx.fillRect(-19, -17, 12, 7);
    ctx.fillRect(-19, 10, 12, 7);
    ctx.fillRect(8, -17, 12, 7);
    ctx.fillRect(8, 10, 12, 7);
    // Body: a rounded slab in the car's paint, with a darker nose.
    ctx.fillStyle = car.paint;
    roundRect(-24, -13, 48, 26, 8);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(14, -11, 9, 22);
    // Roof and windshield, so each car reads by silhouette.
    ctx.fillStyle = "rgba(20,24,40,0.85)";
    roundRect(-6, -9, 16, 18, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(180,220,255,0.75)";
    ctx.fillRect(10, -8, 4, 16);
    // A white stripe down the middle for the player's car.
    if (isPlayer) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(-24, -2, 48, 4);
    }
    ctx.restore();
    // Player marker: a small chevron above the car, always visible.
    if (isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y - 34 + Math.sin(time * 5) * 2);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTrack(circuit) {
    const { centre, count, heading, bend } = circuit;
    // Grass, two tones in a checker so the ground has texture.
    ctx.fillStyle = circuit.def.ground;
    ctx.fillRect(-2000, -2000, 7000, 7000);
    ctx.fillStyle = circuit.def.groundAlt;
    const cell = 260;
    for (let gx = -2000; gx < 5000; gx += cell) {
      for (let gy = -2000; gy < 5000; gy += cell) {
        if (((gx + gy) / cell) % 2 === 0) continue;
        ctx.fillRect(gx, gy, cell, cell);
      }
    }
    // The ribbon: dark asphalt, then a lighter inner band.
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#33333d";
    ctx.lineWidth = ROAD_HALF * 2 + 24;
    traceCentre(centre);
    ctx.stroke();
    ctx.strokeStyle = "#3d3d48";
    ctx.lineWidth = ROAD_HALF * 2;
    traceCentre(centre);
    ctx.stroke();
    // Edge lines, white, hugging the ribbon.
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 4;
    traceOffset(centre, heading, -(ROAD_HALF - 4));
    ctx.stroke();
    traceOffset(centre, heading, ROAD_HALF - 4);
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    traceCentre(centre);
    ctx.stroke();
    ctx.setLineDash([]);
    // Kerbs on the sharp corners: red and white blocks on the outside.
    for (let i = 0; i < count; i += 4) {
      if (Math.abs(bend[i]) < 0.055) continue;
      const side = bend[i] > 0 ? 1 : -1;
      const c = centre[i];
      const h = heading[i];
      const nx = -Math.sin(h) * side;
      const ny = Math.cos(h) * side;
      const px = c[0] + nx * (ROAD_HALF + 8);
      const py = c[1] + ny * (ROAD_HALF + 8);
      ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? "#e63946" : "#f5f0e6";
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(h);
      ctx.fillRect(-9, -7, 18, 14);
      ctx.restore();
    }
    // Chequered start/finish line across the ribbon at sample zero.
    const c0 = centre[0];
    const h0 = heading[0];
    ctx.save();
    ctx.translate(c0[0], c0[1]);
    ctx.rotate(h0);
    for (let r = -5; r < 5; r++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? "#111111" : "#f5f0e6";
        ctx.fillRect(r * 15, -ROAD_HALF + col * ROAD_HALF, 15, ROAD_HALF);
      }
    }
    ctx.restore();
    // Boost pads: glowing chevrons on the road.
    for (const pad of circuit.pads) {
      const c = centre[pad.index];
      const h = heading[pad.index];
      const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 180);
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.rotate(h);
      ctx.fillStyle = `rgba(0,229,255,${0.55 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(-26, -34);
      ctx.lineTo(0, -12);
      ctx.lineTo(-26, 10);
      ctx.lineTo(-26, -34);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -34);
      ctx.lineTo(22, -12);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-4, -34);
      ctx.fill();
      ctx.restore();
    }
  }

  function traceCentre(centre) {
    ctx.beginPath();
    ctx.moveTo(centre[0][0], centre[0][1]);
    for (let i = 1; i < centre.length; i++) ctx.lineTo(centre[i][0], centre[i][1]);
    ctx.closePath();
  }

  function traceOffset(centre, heading, off) {
    ctx.beginPath();
    for (let i = 0; i < centre.length; i++) {
      const x = centre[i][0] + -Math.sin(heading[i]) * off;
      const y = centre[i][1] + Math.cos(heading[i]) * off;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawScenery(circuit, cam) {
    for (const s of circuit.scenery) {
      if (s.x < cam.x - 80 || s.x > cam.x + VIEW_W + 80) continue;
      if (s.y < cam.y - 80 || s.y > cam.y + VIEW_H + 80) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.kind === "tree") {
        ctx.fillStyle = "#2e6b34";
        ctx.beginPath();
        ctx.arc(0, 0, 26 * s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#3f8a45";
        ctx.beginPath();
        ctx.arc(-8 * s.size, -6 * s.size, 16 * s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#5d4023";
        ctx.beginPath();
        ctx.arc(0, 0, 6 * s.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === "rock") {
        ctx.fillStyle = "#8d8d94";
        ctx.beginPath();
        ctx.arc(0, 0, 14 * s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a9a9b0";
        ctx.beginPath();
        ctx.arc(-4 * s.size, -4 * s.size, 7 * s.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === "bush") {
        ctx.fillStyle = "#4c7a3f";
        ctx.beginPath();
        ctx.arc(0, 0, 15 * s.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === "crowd") {
        ctx.fillStyle = "#22222c";
        ctx.fillRect(-22, -8, 44, 16);
        for (let k = -2; k <= 2; k++) {
          ctx.fillStyle = ["#e63946", "#f5a623", "#3fa7ff", "#8ac926", "#ff7ab8"][((k + 2) % 5)];
          ctx.beginPath();
          ctx.arc(k * 9, -2, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (s.kind === "tyres") {
        ctx.fillStyle = "#1c1c22";
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(k * 12 - 12, 0, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#33333d";
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(k * 12 - 12, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const a = Math.max(0, p.life);
      if (p.kind === "dust") {
        ctx.fillStyle = `rgba(214,186,140,${0.5 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.fillStyle = `rgba(255,214,64,${a})`;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else if (p.kind === "flame") {
        ctx.fillStyle = `rgba(255,${Math.floor(120 + 100 * a)},30,${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Skid marks: dark arcs that fade slowly.
    ctx.strokeStyle = "rgba(20,20,24,0.5)";
    ctx.lineWidth = 5;
    for (const s of world.skids) {
      ctx.globalAlpha = Math.max(0, s.life) * 0.55;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines(world) {
    const p = world.player;
    if (!p) return;
    const spd = Math.abs(p.speed);
    if (spd < 420 && !p.boosting && p.padBoost <= 0) return;
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    const cx = p.x;
    const cy = p.y;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + world.time * 0.7;
      const r1 = 300 + (i % 3) * 40;
      const r2 = r1 + 70 + Math.random() * 40;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  function drawCountdown(world) {
    const step = world.countStep;
    const cx = VIEW_W / 2;
    const cy = 150;
    ctx.save();
    ctx.fillStyle = "rgba(10,10,18,0.72)";
    roundRect(cx - 170, cy - 46, 340, 92, 14);
    ctx.fill();
    for (let i = 0; i < COUNT_LIGHTS; i++) {
      const lit = i < step;
      ctx.fillStyle = lit ? "#ff2d2d" : "#4a2028";
      ctx.beginPath();
      ctx.arc(cx - 90 + i * 90, cy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(step >= COUNT_LIGHTS ? "GO!" : "GET READY", cx, cy + 78);
    ctx.restore();
  }

  function drawBanner(world) {
    if (!world.banner) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.bannerT);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 64px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 18;
    ctx.fillText(world.banner, VIEW_W / 2, 300);
    ctx.restore();
  }

  function drawWrongWay(world) {
    if (!world.player || world.player.wrongWay < 12) return;
    ctx.save();
    ctx.fillStyle = "#ff2d2d";
    ctx.font = "bold 34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WRONG WAY — TURN AROUND", VIEW_W / 2, 110);
    ctx.restore();
  }

  function drawTitle(world) {
    ctx.fillStyle = "#171226";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // A sunset band across the top, like the sky over the ridge.
    const grad = ctx.createLinearGradient(0, 0, 0, 260);
    grad.addColorStop(0, "#ff7a3d");
    grad.addColorStop(0.55, "#e63946");
    grad.addColorStop(1, "#171226");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, 260);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(1050, 120, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 84px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SOLARIS RIDGE GP", VIEW_W / 2, 130);
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText("Eight cars. Two circuits. Three laps. One winner.", VIEW_W / 2, 168);
    world.uiButtons = [];
    // Circuit cards.
    for (let i = 0; i < world.circuits.length; i++) {
      const c = world.circuits[i];
      const x = 180 + i * 470;
      const y = 240;
      const sel = world.trackIdx === i;
      ctx.fillStyle = sel ? "#2b2140" : "#221a33";
      roundRect(x, y, 440, 110, 14);
      ctx.fill();
      ctx.strokeStyle = sel ? "#ffd166" : "rgba(255,255,255,0.25)";
      ctx.lineWidth = sel ? 4 : 2;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 30px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(c.name, x + 24, y + 46);
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText(c.blurb, x + 24, y + 80);
      world.uiButtons.push({ x, y, w: 440, h: 110, label: `track:${i}` });
    }
    // Car cards.
    for (let i = 0; i < world.cars_roster.length; i++) {
      const car = world.cars_roster[i];
      const x = 180 + i * 310;
      const y = 380;
      const sel = world.carIdx === i;
      ctx.fillStyle = sel ? "#2b2140" : "#221a33";
      roundRect(x, y, 290, 120, 14);
      ctx.fill();
      ctx.strokeStyle = sel ? car.paint : "rgba(255,255,255,0.25)";
      ctx.lineWidth = sel ? 4 : 2;
      ctx.stroke();
      ctx.fillStyle = car.paint;
      roundRect(x + 24, y + 22, 64, 30, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(car.name, x + 24, y + 84);
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText(car.blurb, x + 24, y + 108);
      world.uiButtons.push({ x, y, w: 290, h: 120, label: `car:${i}` });
    }
    // Start button.
    const bx = VIEW_W / 2 - 170;
    const by = 540;
    ctx.fillStyle = "#e63946";
    roundRect(bx, by, 340, 72, 14);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("START RACE", VIEW_W / 2, by + 47);
    world.uiButtons.push({ x: bx, y: by, w: 340, h: 72, label: "START RACE" });
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText("Arrows / WASD to drive · Space for nitro · M mute · P pause · R restart", VIEW_W / 2, 660);
    ctx.fillText("Keys 1-3 pick a car, T switches circuit, Enter starts", VIEW_W / 2, 686);
  }

  function drawFinished(world) {
    ctx.fillStyle = "rgba(12,9,22,0.82)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px system-ui, sans-serif";
    ctx.textAlign = "center";
    const win = world.position === 1;
    ctx.fillText(win ? "YOU WIN!" : `FINISHED P${world.position} OF ${world.cars.length}`, VIEW_W / 2, 110);
    ctx.font = "20px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText(`${world.circuit.def.name} · ${formatTime(world.raceTime)} total · best lap ${formatTime(world.bestLap)}`, VIEW_W / 2, 148);
    world.uiButtons = [];
    const rows = world.standings.slice(0, 8);
    const x0 = VIEW_W / 2 - 320;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const y = 190 + i * 44;
      const isYou = row.car.isPlayer;
      ctx.fillStyle = isYou ? "rgba(255,209,102,0.22)" : "rgba(255,255,255,0.06)";
      roundRect(x0, y, 640, 38, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${i + 1}`, x0 + 18, y + 26);
      ctx.fillStyle = row.car.paint;
      ctx.fillRect(x0 + 60, y + 10, 22, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(row.car.name + (isYou ? "  (YOU)" : ""), x0 + 100, y + 26);
      ctx.textAlign = "right";
      ctx.fillText(row.timeText, x0 + 622, y + 26);
    }
    const bx = VIEW_W / 2 - 170;
    const by = 580;
    ctx.fillStyle = "#e63946";
    roundRect(bx, by, 340, 64, 14);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RACE AGAIN", VIEW_W / 2, by + 42);
    world.uiButtons.push({ x: bx, y: by, w: 340, h: 64, label: "RACE AGAIN" });
  }

  function drawPaused(world) {
    ctx.fillStyle = "rgba(12,9,22,0.7)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 52px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", VIEW_W / 2, 330);
    ctx.font = "20px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("Press P or Esc to keep racing · R to restart", VIEW_W / 2, 372);
  }

  renderer.draw = function (world) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (world.mode === "title") {
      drawTitle(world);
      return;
    }
    const p = world.player;
    const camX = p ? p.x - VIEW_W / 2 : 0;
    const camY = p ? p.y - VIEW_H / 2 : 0;
    const shake = p && p.scraping ? (Math.random() - 0.5) * 7 : 0;
    ctx.save();
    ctx.translate(-camX + shake, -camY + shake);
    drawTrack(world.circuit);
    drawScenery(world.circuit, { x: camX, y: camY });
    drawParticles(world);
    // Cars furthest back first, so the leaders draw on top.
    const sorted = [...world.cars].sort((a, b) => a.dist - b.dist);
    for (const car of sorted) drawCar(car, car.isPlayer, world.time);
    drawSpeedLines(world);
    ctx.restore();
    if (world.mode === "countdown") drawCountdown(world);
    if (world.mode === "racing" || world.mode === "countdown") {
      drawBanner(world);
      drawWrongWay(world);
    }
    if (world.mode === "finished") drawFinished(world);
    if (world.mode === "paused") drawPaused(world);
  };

  return renderer;
}
