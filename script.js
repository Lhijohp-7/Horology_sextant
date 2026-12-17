
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const CELL = 60;
const COLS = 15;
const ROWS = 9;

const ui = {
  level: document.getElementById("level"),
  shards: document.getElementById("shards"),
  escapement: document.getElementById("escapement"),
  current: document.getElementById("current"),
  message: document.getElementById("message"),
  overlay: document.getElementById("overlay"),
  title: document.getElementById("overlayTitle"),
  text: document.getElementById("overlayText"),
  button: document.getElementById("mainButton")
};

const levels = [
  {
    name: "THE FIRST TIDE",
    start: [1, 4], exit: [13, 4],
    shards: [[4, 2], [8, 6], [11, 2]],
    walls: [[3,3],[3,4],[3,5],[6,1],[6,2],[6,3],[9,5],[9,6],[9,7]],
    shoals: [[5,4],[10,3]],
    spring: [7,7]
  },
  {
    name: "BROKEN HORIZON",
    start: [1, 1], exit: [13, 7],
    shards: [[4,1],[7,4],[11,7]],
    walls: [[3,2],[3,3],[3,4],[5,5],[6,5],[7,5],[9,1],[9,2],[9,3],[11,4]],
    shoals: [[5,2],[8,7],[12,2]],
    spring: [7,2]
  },
  {
    name: "THE REVERSING SEA",
    start: [1,7], exit: [13,1],
    shards: [[3,5],[7,2],[11,5]],
    walls: [[2,3],[3,3],[4,3],[6,4],[7,4],[8,4],[10,2],[10,3],[10,4]],
    shoals: [[5,6],[8,6],[12,3]],
    spring: [6,1]
  },
  {
    name: "MAINSpring MAZE",
    start: [1,4], exit: [13,4],
    shards: [[3,1],[7,7],[12,2]],
    walls: [[3,2],[3,3],[3,4],[3,5],[5,5],[6,5],[7,5],[9,2],[9,3],[9,4],[9,5],[11,5]],
    shoals: [[5,1],[8,7],[12,7]],
    spring: [7,2]
  },
  {
    name: "THE FINAL MECHANISM",
    start: [1,7], exit: [13,1],
    shards: [[4,1],[7,4],[12,7]],
    walls: [[2,5],[3,5],[4,5],[5,5],[5,2],[6,2],[7,2],[8,2],[9,2],[10,5],[11,5],[12,5],[7,6]],
    shoals: [[3,3],[7,7],[11,3],[12,6]],
    spring: [8,4]
  }
];

let levelIndex = 0;
let player = { x: 1, y: 4 };
let shards = [];
let walls = [];
let shoals = [];
let spring = { x: 7, y: 7 };
let exit = { x: 13, y: 4 };
let moves = 0;
let activations = 0;
let currentDirection = 1;
let running = false;
let gameWon = false;
let animation = 0;
let audio;

function sound(frequency = 440, duration = 0.09) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.value = 0.06;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.stop(audio.currentTime + duration);
  } catch (e) {}
}

function loadLevel() {
  const data = levels[levelIndex];
  player = { x: data.start[0], y: data.start[1] };
  exit = { x: data.exit[0], y: data.exit[1] };
  shards = data.shards.map(p => ({ x: p[0], y: p[1], collected: false }));
  walls = data.walls.map(p => ({ x: p[0], y: p[1] }));
  shoals = data.shoals.map((p, i) => ({
    x: p[0], y: p[1], direction: i % 2 === 0 ? 1 : -1
  }));
  spring = { x: data.spring[0], y: data.spring[1], phase: 0 };
  moves = 0;
  activations = 0;
  currentDirection = 1;
  gameWon = false;
  updateHUD();
  ui.message.textContent = data.name + " — Find the three mirror shards.";
  draw();
}

function updateHUD() {
  ui.level.textContent = levelIndex + 1;
  ui.shards.textContent = shards.filter(s => s.collected).length + " / 3";
  ui.escapement.textContent = activations + " ACTIVATIONS";
  ui.current.textContent = currentDirection === 1 ? "EAST →" : "← WEST";
}

function same(a, b) {
  return a.x === b.x && a.y === b.y;
}

function blocked(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (walls.some(w => w.x === x && w.y === y)) return true;
  if (shoals.some(s => s.x === x && s.y === y)) return true;
  if (same(spring, { x, y })) return true;
  return false;
}

function movePlayer(dx, dy) {
  if (!running || gameWon) return;

  const nx = player.x + dx;
  const ny = player.y + dy;

  if (blocked(nx, ny)) {
    sound(110, 0.07);
    ui.message.textContent = "A hazard blocks your route!";
    return;
  }

  player.x = nx;
  player.y = ny;
  moves++;
  sound(320, 0.045);

  collectShard();
  moveShoals();

  if (moves % 3 === 0) {
    currentDirection *= -1;
    ui.message.textContent = "CURRENT REVERSED!";
    sound(650, 0.15);
  }

  checkExit();
  updateHUD();
  draw();
}

function collectShard() {
  const shard = shards.find(s => !s.collected && same(s, player));
  if (shard) {
    shard.collected = true;
    sound(880, 0.2);
    ui.message.textContent = "Mirror shard collected!";
  }
}

function moveShoals() {
  shoals.forEach(s => {
    const nextX = s.x + s.direction * currentDirection;
    const obstacle = walls.some(w => w.x === nextX && w.y === s.y);
    const other = shoals.some(o => o !== s && o.x === nextX && o.y === s.y);
    const playerThere = player.x === nextX && player.y === s.y;

    if (nextX <= 0 || nextX >= COLS - 1 || obstacle || other || playerThere) {
      s.direction *= -1;
    } else {
      s.x = nextX;
    }
  });

  if (shoals.some(s => same(s, player))) {
    hitHazard();
  }
}

function activateEscapement() {
  if (!running || gameWon) return;

  activations++;
  sound(540, 0.12);

  if (activations % 3 === 0) {
    currentDirection *= -1;
    ui.message.textContent = "ESCAPEMENT ACTIVATED — CURRENT REVERSED!";
    sound(760, 0.2);
  } else {
    ui.message.textContent = "Escapement engaged. " + (3 - activations % 3) + " activation(s) until reversal.";
  }

  updateHUD();
  draw();
}

function hitHazard() {
  player.x = levels[levelIndex].start[0];
  player.y = levels[levelIndex].start[1];
  sound(140, 0.3);
  ui.message.textContent = "The sea pushed you back to the starting point!";
  draw();
}

function checkExit() {
  if (!same(player, exit)) return;

  if (shards.every(s => s.collected)) {
    sound(950, 0.3);
    if (levelIndex === levels.length - 1) {
      running = false;
      gameWon = true;
      showOverlay(
        "VOYAGE COMPLETE!",
        "You mastered all five levels of the Horology Sextant. The sea lanes are safe again.",
        "PLAY AGAIN"
      );
    } else {
      running = false;
      showOverlay(
        "LEVEL COMPLETE!",
        "Excellent navigation! You have secured all mirror shards.",
        "NEXT LEVEL"
      );
    }
  } else {
    ui.message.textContent = "Collect all three mirror shards before reaching the lighthouse!";
    sound(180, 0.12);
  }
}

function showOverlay(title, message, button) {
  ui.title.innerHTML = title;
  ui.text.textContent = message;
  ui.button.textContent = button;
  ui.overlay.classList.remove("hidden");
}

function startGame() {
  if (gameWon) {
    levelIndex = 0;
    loadLevel();
  } else if (!running && levelIndex > 0) {
    loadLevel();
  }

  if (!running && !gameWon && ui.button.textContent === "NEXT LEVEL") {
    levelIndex++;
    loadLevel();
  }

  running = true;
  gameWon = false;
  ui.overlay.classList.add("hidden");
  draw();
}

ui.button.addEventListener("click", () => {
  if (ui.button.textContent === "NEXT LEVEL") {
    levelIndex++;
    loadLevel();
  } else if (gameWon) {
    levelIndex = 0;
    loadLevel();
  }
  running = true;
  gameWon = false;
  ui.overlay.classList.add("hidden");
  sound(500, 0.12);
});

function drawOcean() {
  ctx.fillStyle = "#082b43";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * CELL;
      const py = y * CELL;
      ctx.fillStyle = (x + y) % 2 === 0 ? "#0b3550" : "#0a3049";
      ctx.fillRect(px, py, CELL, CELL);
      ctx.strokeStyle = "#1a5265";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, CELL, CELL);

      ctx.fillStyle = "#ffffff12";
      ctx.beginPath();
      ctx.arc(px + 12 + (animation % 30), py + 15, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Current direction indicators
  for (let x = 1; x < COLS - 1; x += 2) {
    ctx.fillStyle = "#6cf5e51c";
    ctx.font = "22px Arial";
    ctx.fillText(currentDirection === 1 ? "→" : "←", x * CELL + 18, 32);
  }
}

function drawWalls() {
  walls.forEach(w => {
    const x = w.x * CELL;
    const y = w.y * CELL;
    ctx.fillStyle = "#425968";
    ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
    ctx.fillStyle = "#758d98";
    ctx.fillRect(x + 10, y + 9, CELL - 20, 5);
    ctx.fillStyle = "#1a2935";
    ctx.fillRect(x + 12, y + 20, CELL - 24, 25);
  });
}

function drawShoals() {
  shoals.forEach(s => {
    const x = s.x * CELL + CELL / 2;
    const y = s.y * CELL + CELL / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(animation / 12) * 0.1);
    ctx.fillStyle = "#b46d48";
    ctx.beginPath();
    ctx.moveTo(-23, 12);
    ctx.lineTo(-12, -15);
    ctx.lineTo(7, -22);
    ctx.lineTo(24, 5);
    ctx.lineTo(12, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffd19b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  });
}

function drawShards() {
  shards.forEach(s => {
    if (s.collected) return;
    const x = s.x * CELL + CELL / 2;
    const y = s.y * CELL + CELL / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(animation / 25);
    ctx.shadowColor = "#71fff4";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#7afff3";
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 17);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

function drawSpring() {
  const x = spring.x * CELL + CELL / 2;
  const y = spring.y * CELL + CELL / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(animation / 8);
  ctx.shadowColor = "#ffbd57";
  ctx.shadowBlur = 15;

  ctx.strokeStyle = "#ffc45f";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 1.6);
  ctx.stroke();

  ctx.fillStyle = "#ffe5a2";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawExit() {
  const x = exit.x * CELL + CELL / 2;
  const y = exit.y * CELL + CELL / 2;
  ctx.save();
  ctx.shadowColor = "#ffe47a";
  ctx.shadowBlur = 20;
  ctx.fillStyle = "#ffe47a";
  ctx.beginPath();
  ctx.arc(x, y, 19 + Math.sin(animation / 8) * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#15334a";
  ctx.font = "23px Arial";
  ctx.textAlign = "center";
  ctx.fillText("⚑", x, y + 8);
  ctx.restore();
}

function drawPlayer() {
  const x = player.x * CELL + CELL / 2;
  const y = player.y * CELL + CELL / 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "#5effe9";
  ctx.shadowBlur = 20;

  ctx.fillStyle = "#e9ffff";
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(19, 15);
  ctx.lineTo(0, 9);
  ctx.lineTo(-19, 15);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#22b9c3";
  ctx.fillRect(-3, -10, 6, 20);
  ctx.restore();
}

function draw() {
  animation++;
  drawOcean();
  drawWalls();
  drawExit();
  drawShards();
  drawShoals();
  drawSpring();
  drawPlayer();
}

function handleKey(e) {
  const key = e.key.toLowerCase();
  const directions = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0]
  };

  if (directions[key]) {
    e.preventDefault();
    movePlayer(...directions[key]);
  } else if (key === " " || key === "enter") {
    e.preventDefault();
    activateEscapement();
  }
}

document.addEventListener("keydown", handleKey);

document.querySelectorAll(".move").forEach(button => {
  const directions = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };

  button.addEventListener("click", () => {
    movePlayer(...directions[button.dataset.dir]);
  });
});

loadLevel();
showOverlay(
  "HOROLOGY<br>SEXTANT",
  "Navigate the dangerous sea lanes. Collect all three mirror shards and reach the lighthouse. Avoid moving shoals and the slipping mainspring. Press SPACE to activate the escapement.",
  "START VOYAGE"
);

setInterval(() => {
  if (!running) return;
  spring.phase++;
  draw();
}, 100);
