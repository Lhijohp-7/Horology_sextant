
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const TILE = 60;
const COLS = 15;
const ROWS = 9;

const $ = id => document.getElementById(id);

const ui = {
  level: $("levelLabel"),
  mirrors: $("mirrorLabel"),
  gears: $("gearLabel"),
  timer: $("timerLabel"),
  chapter: $("chapterName"),
  objective: $("objective"),
  screen: $("screen"),
  symbol: $("screenSymbol"),
  kicker: $("screenKicker"),
  title: $("screenTitle"),
  text: $("screenText"),
  button: $("screenButton"),
  pause: $("pauseBtn")
};

const stages = [
  {
    name: "FIRST ALIGNMENT",
    description: "Learn to align the ancient horizon mirrors.",
    start: [1, 4], exit: [13, 4],
    mirrors: [[4, 2, 0, 0], [9, 6, 1, 1]],
    walls: [[3,3],[3,4],[3,5],[6,1],[6,2],[6,3],[7,3],[11,5]],
    shoals: [[5,5],[10,2]],
    conveyors: [[5,2],[8,6]],
    spring: [11,2]
  },
  {
    name: "MOVING SHOALS",
    description: "Watch the shoals and find a safe passage.",
    start: [1, 1], exit: [13, 7],
    mirrors: [[4,1,1,1],[7,6,0,0],[11,3,1,1]],
    walls: [[3,2],[3,3],[3,4],[5,4],[6,4],[7,4],[9,1],[9,2],[9,3],[11,5]],
    shoals: [[5,2],[8,7],[12,2]],
    conveyors: [[5,6],[10,6]],
    spring: [7,2]
  },
  {
    name: "REVERSING GEARS",
    description: "Activate the conveyor mechanism and master its changing direction.",
    start: [1, 7], exit: [13, 1],
    mirrors: [[3,5,0,0],[7,2,1,1],[11,5,0,0]],
    walls: [[2,3],[3,3],[4,3],[6,4],[7,4],[8,4],[10,2],[10,3],[10,4]],
    shoals: [[5,6],[8,6],[12,3]],
    conveyors: [[4,6],[9,6],[12,6]],
    spring: [6,1]
  },
  {
    name: "SLIPPING MAINSPRING",
    description: "The mainspring is unstable. Time your movements carefully.",
    start: [1, 4], exit: [13, 4],
    mirrors: [[3,1,1,1],[7,7,0,0],[12,2,1,1]],
    walls: [[3,2],[3,3],[3,4],[3,5],[5,5],[6,5],[7,5],[9,2],[9,3],[9,4],[9,5],[11,5]],
    shoals: [[5,1],[8,7],[12,7]],
    conveyors: [[4,7],[8,1],[11,1]],
    spring: [7,2]
  },
  {
    name: "THE HOROLOGY FINALE",
    description: "Restore the final mechanism and save the lost horizon.",
    start: [1, 7], exit: [13, 1],
    mirrors: [[4,1,0,0],[7,4,1,1],[12,7,0,0]],
    walls: [[2,5],[3,5],[4,5],[5,5],[5,2],[6,2],[7,2],[8,2],[9,2],[10,5],[11,5],[12,5],[7,6]],
    shoals: [[3,3],[7,7],[11,3],[12,6]],
    conveyors: [[2,6],[6,7],[10,7],[12,3]],
    spring: [8,4]
  }
];

let level = 0;
let player = { x: 1, y: 4 };
let mirrors = [];
let walls = [];
let shoals = [];
let conveyors = [];
let spring = { x: 0, y: 0 };
let exit = { x: 13, y: 4 };

let gearActivations = 0;
let gearDirection = 1;
let moves = 0;
let lives = 3;
let elapsed = 0;
let running = false;
let animation = 0;
let timerInterval = null;
let soundEnabled = true;
let audio = null;

function playSound(freq = 440, duration = 0.1) {
  if (!soundEnabled) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();

    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.value = 0.055;
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    osc.stop(audio.currentTime + duration);
  } catch (_) {}
}

function loadLevel() {
  const data = stages[level];

  player = { x: data.start[0], y: data.start[1] };
  exit = { x: data.exit[0], y: data.exit[1] };
  mirrors = data.mirrors.map(m => ({
    x: m[0], y: m[1], angle: m[2], target: m[3]
  }));
  walls = data.walls.map(p => ({ x: p[0], y: p[1] }));
  shoals = data.shoals.map((p, i) => ({
    x: p[0], y: p[1], direction: i % 2 ? -1 : 1
  }));
  conveyors = data.conveyors.map(p => ({ x: p[0], y: p[1] }));
  spring = { x: data.spring[0], y: data.spring[1] };

  gearActivations = 0;
  gearDirection = 1;
  moves = 0;
  lives = 3;

  ui.chapter.textContent = data.name;
  ui.objective.textContent = data.description;
  updateHUD();
  draw();
}

function updateHUD() {
  const aligned = mirrors.filter(m => m.angle === m.target).length;
  ui.level.textContent = String(level + 1).padStart(2, "0") + " / 05";
  ui.mirrors.textContent = aligned + " / " + mirrors.length;
  ui.gears.textContent = (gearActivations % 3) + " / 3";
  ui.gears.style.color = gearActivations > 0 && gearActivations % 3 === 0
    ? "#e9bd76" : "";
}

function showScreen(symbol, kicker, title, text, button, action) {
  running = false;
  clearInterval(timerInterval);
  ui.symbol.textContent = symbol;
  ui.kicker.textContent = kicker;
  ui.title.textContent = title;
  ui.text.textContent = text;
  ui.button.textContent = button;
  ui.screen.classList.remove("hidden");
  ui.button.onclick = action;
}

function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!running) return;
    elapsed++;
    const min = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const sec = String(elapsed % 60).padStart(2, "0");
    ui.timer.textContent = min + ":" + sec;
  }, 1000);
}

function startGame() {
  level = 0;
  elapsed = 0;
  ui.timer.textContent = "00:00";
  loadLevel();
  beginPlay();
}

function beginPlay() {
  running = true;
  ui.screen.classList.add("hidden");
  startTimer();
  draw();
}

function pauseGame() {
  if (running) {
    showScreen("Ⅱ", "VOYAGE PAUSED", "TAKE A BREATHER",
      "Your journey is waiting. Return when you're ready.",
      "RESUME VOYAGE", beginPlay);
  } else if (ui.screen.classList.contains("hidden") === false) {
    beginPlay();
  }
}

ui.pause.addEventListener("click", pauseGame);

function blocked(x, y, includeShoals = true) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (walls.some(w => w.x === x && w.y === y)) return true;
  if (same(spring, { x, y })) return true;
  if (includeShoals && shoals.some(s => s.x === x && s.y === y)) return true;
  return false;
}

function same(a, b) {
  return a.x === b.x && a.y === b.y;
}

function movePlayer(dx, dy) {
  if (!running) return;

  const nx = player.x + dx;
  const ny = player.y + dy;

  if (blocked(nx, ny)) {
    playSound(130, 0.07);
    return;
  }

  player.x = nx;
  player.y = ny;
  moves++;

  playSound(330, 0.045);
  moveShoals();

  if (shoals.some(s => same(s, player))) {
    loseLife("A moving shoal caught your route!");
    return;
  }

  // Conveyor tiles push the navigator in the current gear direction.
  const belt = conveyors.find(c => same(c, player));
  if (belt) {
    const pushedX = player.x + gearDirection;
    if (!blocked(pushedX, player.y)) {
      player.x = pushedX;
      playSound(500, 0.07);
    }
  }

  // The spring slips to a new nearby position every few movements.
  if (moves % 5 === 0) moveSpring();

  if (same(spring, player)) {
    loseLife("The slipping mainspring blocked your path!");
    return;
  }

  checkExit();
  updateHUD();
  draw();
}

function moveShoals() {
  shoals.forEach(s => {
    if (Math.random() > 0.65) return;

    const nextX = s.x + s.direction;
    const blockedByWall = walls.some(w => w.x === nextX && w.y === s.y);
    const blockedByShoal = shoals.some(o => o !== s && o.x === nextX && o.y === s.y);

    if (nextX < 1 || nextX > COLS - 2 || blockedByWall || blockedByShoal) {
      s.direction *= -1;
    } else {
      s.x = nextX;
    }
  });
}

function moveSpring() {
  const choices = [
    [1,0],[-1,0],[0,1],[0,-1]
  ].sort(() => Math.random() - 0.5);

  for (const [dx, dy] of choices) {
    const nx = spring.x + dx;
    const ny = spring.y + dy;
    if (!blocked(nx, ny, false) && !same(player, {x:nx,y:ny})) {
      spring.x = nx;
      spring.y = ny;
      break;
    }
  }
}

function loseLife(reason) {
  lives--;
  playSound(115, 0.25);

  if (lives <= 0) {
    showScreen("✺", "VOYAGE INTERRUPTED", "THE CLOCK HAS STOPPED",
      reason + " Your three chances are over. Restart this chapter and try a different route.",
      "RETRY CHAPTER", () => {
        loadLevel();
        beginPlay();
      });
  } else {
    player = {
      x: stages[level].start[0],
      y: stages[level].start[1]
    };
    ui.objective.textContent = reason + " Chances remaining: " + lives;
    draw();
  }
}

function nearestMirror() {
  return mirrors
    .filter(m => Math.abs(m.x - player.x) + Math.abs(m.y - player.y) <= 1)
    .sort((a, b) =>
      (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) -
      (Math.abs(b.x - player.x) + Math.abs(b.y - player.y))
    )[0];
}

function rotateMirror() {
  if (!running) return;

  const mirror = nearestMirror();

  if (!mirror) {
    ui.objective.textContent = "Move next to a horizon mirror to rotate it.";
    return;
  }

  mirror.angle = mirror.angle === 0 ? 1 : 0;
  playSound(650, 0.14);
  updateHUD();
  draw();

  if (mirrors.every(m => m.angle === m.target)) {
    playSound(900, 0.25);
    ui.objective.textContent = "All horizon mirrors aligned! The exit beacon is unlocked.";
    checkExit();
  } else {
    ui.objective.textContent = "Mirror adjusted. Align every mirror to unlock the beacon.";
  }
}

function activateGear() {
  if (!running) return;

  gearActivations++;
  playSound(460, 0.1);

  if (gearActivations % 3 === 0) {
    gearDirection *= -1;
    playSound(720, 0.2);
    ui.objective.textContent = "GEAR REVERSAL! Conveyors now move in the opposite direction.";
  } else {
    ui.objective.textContent = "Gear activated. " + (3 - gearActivations % 3) +
      " more activation(s) until the direction reverses.";
  }

  updateHUD();
  draw();
}

function checkExit() {
  if (!same(player, exit)) return;

  if (!mirrors.every(m => m.angle === m.target)) {
    ui.objective.textContent = "The beacon is sealed. Align all horizon mirrors first.";
    return;
  }

  if (level === stages.length - 1) {
    showScreen("✦", "THE HORIZON IS RESTORED", "MASTER OF HOROLOGY",
      "You restored the ancient sextant and completed all five chapters. Mira and Tick have brought the lost horizon home!",
      "PLAY AGAIN", startGame);
  } else {
    showScreen("✧", "CHAPTER COMPLETE", "A NEW HORIZON",
      "The mirrors are aligned and the sea lane is safe. Prepare for the next mechanical trial.",
      "NEXT CHAPTER", () => {
        level++;
        loadLevel();
        beginPlay();
      });
  }

  playSound(880, 0.3);
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 900, 540);
  gradient.addColorStop(0, "#29192b");
  gradient.addColorStop(1, "#130f1c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 900, 540);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * TILE;
      const py = y * TILE;

      ctx.fillStyle = (x + y) % 2 ? "#352337" : "#2b1e30";
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = "#765044";
      ctx.globalAlpha = 0.35;
      ctx.strokeRect(px, py, TILE, TILE);
      ctx.globalAlpha = 1;

      // Tiny antique star details.
      ctx.fillStyle = "#e9bd76";
      ctx.globalAlpha = 0.12;
      ctx.fillRect(px + 13, py + 12, 2, 2);
      ctx.fillRect(px + 43, py + 41, 2, 2);
      ctx.globalAlpha = 1;
    }
  }
}

function drawWalls() {
  walls.forEach(w => {
    const x = w.x * TILE;
    const y = w.y * TILE;
    ctx.fillStyle = "#59404a";
    ctx.fillRect(x + 4, y + 4, 52, 52);
    ctx.strokeStyle = "#b17a57";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 7, y + 7, 46, 46);
    ctx.fillStyle = "#372633";
    ctx.fillRect(x + 13, y + 15, 34, 30);
    ctx.fillStyle = "#c18a5d";
    ctx.fillRect(x + 17, y + 11, 26, 4);
  });
}

function drawConveyors() {
  conveyors.forEach(c => {
    const x = c.x * TILE + 30;
    const y = c.y * TILE + 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#6a3c54";
    ctx.fillRect(-23, -19, 46, 38);
    ctx.strokeStyle = "#d9a46b";
    ctx.lineWidth = 2;
    ctx.strokeRect(-23, -19, 46, 38);
    ctx.fillStyle = "#ffe0a0";
    ctx.font = "bold 25px Arial";
    ctx.textAlign = "center";
    ctx.fillText(gearDirection === 1 ? "➜" : "⬅", 0, 9);
    ctx.restore();
  });
}

function drawShoals() {
  shoals.forEach(s => {
    const x = s.x * TILE + 30;
    const y = s.y * TILE + 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#a66b61";
    ctx.strokeStyle = "#edb38a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 13);
    ctx.lineTo(-15, -12);
    ctx.lineTo(2, -23);
    ctx.lineTo(23, -5);
    ctx.lineTo(18, 17);
    ctx.lineTo(-5, 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f4d1a0";
    ctx.fillRect(-5, -4, 5, 5);
    ctx.restore();
  });
}

function drawMirrors() {
  mirrors.forEach(m => {
    const x = m.x * TILE + 30;
    const y = m.y * TILE + 30;

    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "#f6d59a";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#745044";
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e6bb7b";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#b9f1e5";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (m.angle === 0) {
      ctx.moveTo(-13, 13);
      ctx.lineTo(13, -13);
    } else {
      ctx.moveTo(-13, -13);
      ctx.lineTo(13, 13);
    }
    ctx.stroke();

    ctx.fillStyle = "#fff4c7";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawSpring() {
  const x = spring.x * TILE + 30;
  const y = spring.y * TILE + 30;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(animation / 13);
  ctx.shadowColor = "#ff9a5b";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#e5a35e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 1.75);
  ctx.stroke();
  ctx.fillStyle = "#ffd18a";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExit() {
  const x = exit.x * TILE + 30;
  const y = exit.y * TILE + 30;
  const unlocked = mirrors.every(m => m.angle === m.target);

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = unlocked ? "#ffe6a1" : "#9e647f";
  ctx.shadowBlur = 22;
  ctx.strokeStyle = unlocked ? "#ffe6a1" : "#b47a91";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 21 + Math.sin(animation / 8) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = unlocked ? "#ffe6a1" : "#7d536c";
  ctx.font = "25px Arial";
  ctx.textAlign = "center";
  ctx.fillText("☼", 0, 9);
  ctx.restore();
}

function drawCharacter() {
  const x = player.x * TILE + 30;
  const y = player.y * TILE + 30;

  // Mira's little clockwork companion floats above her.
  ctx.save();
  ctx.translate(x + 16, y - 20 + Math.sin(animation / 8) * 3);
  ctx.fillStyle = "#e8bd79";
  ctx.strokeStyle = "#fff0bd";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3b2936";
  ctx.fillRect(-4, -2, 3, 3);
  ctx.fillRect(2, -2, 3, 3);
  ctx.restore();

  // Mira, the navigator.
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "#f3c17b";
  ctx.shadowBlur = 15;

  ctx.fillStyle = "#d8a0a1";
  ctx.beginPath();
  ctx.arc(0, -9, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f0d5ac";
  ctx.beginPath();
  ctx.arc(0, -11, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#5c344d";
  ctx.fillRect(-12, 0, 24, 18);

  ctx.fillStyle = "#e9bd76";
  ctx.fillRect(-4, 3, 8, 10);

  ctx.fillStyle = "#e7c18b";
  ctx.fillRect(-11, 16, 8, 5);
  ctx.fillRect(3, 16, 8, 5);
  ctx.restore();
}

function draw() {
  animation++;
  drawBackground();
  drawWalls();
  drawConveyors();
  drawShoals();
  drawMirrors();
  drawSpring();
  drawExit();
  drawCharacter();
}

function keyHandler(e) {
  const key = e.key.toLowerCase();
  const moves = {
    arrowup: [0,-1], w: [0,-1],
    arrowdown: [0,1], s: [0,1],
    arrowleft: [-1,0], a: [-1,0],
    arrowright: [1,0], d: [1,0]
  };

  if (moves[key]) {
    e.preventDefault();
    movePlayer(...moves[key]);
  } else if (key === "e") {
    rotateMirror();
  } else if (key === " ") {
    e.preventDefault();
    activateGear();
  } else if (key === "escape") {
    pauseGame();
  }
}

document.addEventListener("keydown", keyHandler);

document.querySelectorAll("[data-move]").forEach(button => {
  const directions = {
    up: [0,-1], down: [0,1],
    left: [-1,0], right: [1,0]
  };

  button.addEventListener("click", () => {
    movePlayer(...directions[button.dataset.move]);
  });
});

$("rotateBtn").addEventListener("click", rotateMirror);
$("gearBtn").addEventListener("click", activateGear);

loadLevel();
showScreen(
  "⏱",
  "G1133 · A CLOCKWORK ADVENTURE",
  "THE LOST HORIZON",
  "Guide Mira and her little companion Tick through five ancient sea trials. Rotate the horizon mirrors, navigate moving shoals, reverse the conveyors and avoid the slipping mainspring.",
  "BEGIN VOYAGE →",
  startGame
);
