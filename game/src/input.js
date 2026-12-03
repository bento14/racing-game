// Solaris Ridge GP — keyboard and mouse: arrows or WASD to drive,
// Space for nitro, M to mute, P to pause, R to restart, Enter to start.

export function makeInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    mouseX: 0,
    mouseY: 0,
    keyQueue: [],
    clickQueue: [],
  };

  function press(code, down) {
    switch (code) {
      case "ArrowUp":
      case "KeyW":
        input.up = down;
        break;
      case "ArrowDown":
      case "KeyS":
        input.down = down;
        break;
      case "ArrowLeft":
      case "KeyA":
        input.left = down;
        break;
      case "ArrowRight":
      case "KeyD":
        input.right = down;
        break;
      case "Space":
        input.boost = down;
        break;
    }
    if (down) input.keyQueue.push(code);
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) press(e.code, true);
  });
  window.addEventListener("keyup", (e) => press(e.code, false));

  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener("mousedown", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    input.clickQueue.push(true);
  });

  input.takeKey = function () {
    return input.keyQueue.shift() || null;
  };
  input.takeClick = function () {
    return input.clickQueue.shift() || false;
  };
  return input;
}
