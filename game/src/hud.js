// Solaris Ridge GP — the dashboard: the numbers a driver reads at a
// glance. A DOM overlay on top of the canvas, so the text stays crisp
// when the screenshots are shrunk: lap, position, speed, time, the
// nitro meter, and a live minimap of the whole circuit.

import { LAPS_TO_WIN } from "./config.js";
import { formatTime } from "./render.js";

export function makeHud() {
  const root = document.getElementById("hud");
  const lapEl = document.getElementById("hud-lap");
  const posEl = document.getElementById("hud-pos");
  const speedEl = document.getElementById("hud-speed");
  const timeEl = document.getElementById("hud-time");
  const bestEl = document.getElementById("hud-best");
  const boostEl = document.getElementById("hud-boost-fill");
  const boostLabel = document.getElementById("hud-boost-label");
  const msgEl = document.getElementById("hud-msg");
  const map = document.getElementById("hud-map");
  const mapCtx = map.getContext("2d");

  const hud = {};

  hud.show = function (on) {
    root.style.display = on ? "block" : "none";
  };

  hud.message = function (text, seconds) {
    msgEl.textContent = text || "";
    msgEl.style.opacity = text ? "1" : "0";
    if (hud.msgTimer) clearTimeout(hud.msgTimer);
    if (text && seconds) {
      hud.msgTimer = setTimeout(() => {
        msgEl.style.opacity = "0";
      }, seconds * 1000);
    }
  };

  // The minimap: the whole loop, the rivals as dots, the player as a
  // bright arrow, all fitted into the corner box.
  hud.drawMap = function (world) {
    const w = map.width;
    const h = map.height;
    mapCtx.clearRect(0, 0, w, h);
    const circuit = world.circuit;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of circuit.centre) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    const sx = (w - 16) / (maxX - minX);
    const sy = (h - 16) / (maxY - minY);
    const s = Math.min(sx, sy);
    const ox = (w - (maxX - minX) * s) / 2 - minX * s;
    const oy = (h - (maxY - minY) * s) / 2 - minY * s;
    const X = (x) => x * s + ox;
    const Y = (y) => y * s + oy;
    mapCtx.strokeStyle = "rgba(255,255,255,0.85)";
    mapCtx.lineWidth = 3;
    mapCtx.beginPath();
    mapCtx.moveTo(X(circuit.centre[0][0]), Y(circuit.centre[0][1]));
    for (let i = 1; i < circuit.centre.length; i++) {
      mapCtx.lineTo(X(circuit.centre[i][0]), Y(circuit.centre[i][1]));
    }
    mapCtx.closePath();
    mapCtx.stroke();
    // Start line.
    mapCtx.fillStyle = "#ffd166";
    mapCtx.fillRect(X(circuit.centre[0][0]) - 3, Y(circuit.centre[0][1]) - 3, 6, 6);
    for (const car of world.cars) {
      const x = X(car.x);
      const y = Y(car.y);
      if (car.isPlayer) {
        mapCtx.fillStyle = "#ffffff";
        mapCtx.beginPath();
        mapCtx.arc(x, y, 5, 0, Math.PI * 2);
        mapCtx.fill();
        mapCtx.strokeStyle = "#ffd166";
        mapCtx.lineWidth = 2;
        mapCtx.stroke();
      } else {
        mapCtx.fillStyle = car.paint;
        mapCtx.beginPath();
        mapCtx.arc(x, y, 3.5, 0, Math.PI * 2);
        mapCtx.fill();
      }
    }
  };

  hud.update = function (world) {
    if (!world.player) return;
    const p = world.player;
    const lap = Math.min(p.lap, LAPS_TO_WIN);
    lapEl.textContent = `LAP ${lap}/${LAPS_TO_WIN}`;
    posEl.textContent = `P${world.position}`;
    posEl.className = world.position <= 3 ? "pos-top" : "";
    speedEl.textContent = `${world.speedKmh}`;
    timeEl.textContent = formatTime(world.raceTime);
    bestEl.textContent = world.bestLap ? `BEST ${formatTime(world.bestLap)}` : "BEST --:--.--";
    boostEl.style.width = `${Math.round(p.boost)}%`;
    boostLabel.textContent = p.boosting || p.padBoost > 0 ? "NITRO!" : "NITRO";
    boostEl.className = p.boosting || p.padBoost > 0 ? "boost-on" : "";
    hud.drawMap(world);
  };

  return hud;
}
