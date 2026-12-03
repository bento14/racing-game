// Duskline GP — keyboard and mouse. The game reads this one object every
// frame; menus and driving both go through it, so a key never sticks.

// Which physical keys drive, as a table so the mapping is one place.
const DRIVE_KEYS = {
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  boost: ["Space", "ShiftLeft", "ShiftRight"],
};

function anyDown(keys, wanted) {
  return wanted.some((code) => keys.has(code));
}

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    pressedKey: "",
  };

  function refresh() {
    state.up = anyDown(keys, DRIVE_KEYS.up);
    state.down = anyDown(keys, DRIVE_KEYS.down);
    state.left = anyDown(keys, DRIVE_KEYS.left);
    state.right = anyDown(keys, DRIVE_KEYS.right);
    state.boost = anyDown(keys, DRIVE_KEYS.boost);
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) state.pressedKey = e.code;
    keys.add(e.code);
    refresh();
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    refresh();
  });
  window.addEventListener("blur", () => {
    keys.clear();
    refresh();
  });

  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener("mousedown", (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    state.clicked = true;
  });

  // One-shot helpers: the game takes the press, then it is gone.
  state.takeKey = function () {
    const k = state.pressedKey;
    state.pressedKey = "";
    return k;
  };
  state.takeClick = function () {
    const c = state.clicked;
    state.clicked = false;
    return c;
  };
  return state;
}
