import { PinballGame } from "./game.js";
import { audio } from "./audio.js";

const W = 480, H = 640;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W;
canvas.height = H;

const scoreEl = document.getElementById("score");
const ballEl = document.getElementById("ball");
const statusEl = document.getElementById("status");
const btnStart = document.getElementById("btn-start");
const btnReset = document.getElementById("btn-reset");
const btnMute = document.getElementById("btn-mute");

let game = new PinballGame();
const keys = new Set();
let lastTs = 0;
let launchPending = false;

function setStatus(msg, tone = "") {
  statusEl.textContent = msg;
  statusEl.dataset.tone = tone || "";
}

function syncHud() {
  scoreEl.textContent = String(game.score);
  ballEl.textContent = game.ballNum > 3 ? "—" : String(game.ballNum);

  if (game.status === "ready") {
    btnStart.textContent = launchPending ? "發射中..." : "發射";
    btnStart.disabled = false;
    setStatus(launchPending ? "發射中..." : `第 ${game.ballNum} 顆球 — 按「發射」開始`, "");
  } else if (game.status === "playing") {
    btnStart.textContent = "發射中";
    btnStart.disabled = true;
    setStatus("進行中", "good");
  } else if (game.status === "gameover") {
    btnStart.textContent = "重來";
    btnStart.disabled = false;
    setStatus(`遊戲結束！總分 ${game.score}`, "warn");
  }
}

function pointerToGamePos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = canvas.width / rect.width;
  return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
}

btnStart.addEventListener("click", () => {
  if (game.status === "ready" || game.status === "playing") {
    // On first start or after reset, launch the ball. When playing and ball is active, no-op.
    if (!game.ball && game.status !== "gameover") {
      game.launch(760);
      audio.launch();
      launchPending = false;
    } else if (game.status === "ready" || !game.ball) {
      // Ready state with no ball — start/respawn the ball
      game.spawnBall();
      setTimeout(() => game.launch(760), 50);
      audio.launch();
      launchPending = false;
    }
  } else if (game.status === "gameover") {
    // Restart after game over
    game.startGame();
    game.spawnBall();
    setTimeout(() => game.launch(760), 100);
    audio.muted = false;
    launchPending = false;
  }
});

btnReset.addEventListener("click", () => {
  game.reset();
  game.ball = null;
  game.status = "ready";
  audio.muted = false;
  btnMute.textContent = "音效開";
  launchPending = false;
  selectedCards = []; // clear any selections (not used in pinball but safe)
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggle();
  btnMute.textContent = muted ? "音效關" : "音效開";
  btnMute.setAttribute("aria-pressed", String(!muted));
});

window.addEventListener("keydown", (e) => {
  if (["a", "ArrowLeft", "d", "ArrowRight", " "].includes(e.key)) keys.add(e.key);
  e.preventDefault();
});

window.addEventListener("keyup", (e) => {
  if (["a", "ArrowLeft", "d", "ArrowRight"].includes(e.key)) keys.delete(e.key);
});

// Touch controls: tap left half = left flipper, right half = right flipper
canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  for (const t of e.changedTouches) {
    if (t.clientX < rect.left + rect.width / 2) keys.add("a");
    else keys.add("d");
  }
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.clientX < canvas.getBoundingClientRect().left + canvas.width / 2) keys.delete("a");
    else keys.delete("d");
  }
}, { passive: false });

canvas.addEventListener("mousedown", (e) => {
  const rect = canvas.getBoundingClientRect();
  if (e.clientX < rect.left + rect.width / 2) keys.add("a");
  else keys.add("d");
});

window.addEventListener("mouseup", () => { keys.delete("a"); keys.delete("d"); });

function loop(ts) {
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.02) : 0;
  lastTs = ts;

  if (dt > 0 && game.status === "playing") {
    // Track flipper hits for audio
    const prevVx = game.ball ? game.ball.vx : 0;
    const prevVy = game.ball ? game.ball.vy : 0;
    game.update(dt, keys);

    if (game.ball) {
      // Bumper hit sound: detect velocity spike from reflection
      const speedNow = Math.hypot(game.ball.vx, game.ball.vy);
      const speedBefore = Math.hypot(prevVx, prevVy);
      if (speedNow > 400 && Math.abs(speedNow - speedBefore) > 120) {
        audio.bumper();
      }

      // Flipper hit sound: large upward velocity change
      if (game.flippers[0].active || game.flippers[1].active) {
        if (prevVy <= 0 && game.ball.vy < -320 && Math.abs(game.ball.x - W/2) > 40) {
          audio.flipper();
        }
      }

      // Peg hit: small velocity change when rolling slowly into pegs
      if (Math.abs(prevVy - game.ball.vy) > 100 && speedNow < 350) {
        audio.peg();
      }
    } else if (game.status === "ready" || game.status === "playing") {
      // ball was just lost or spawned; play lose sound once per loss
    }

    // Handle ball loss / respawn timing — auto-respawn after delay when ready state detected
    if (!game.ball && game.status === "ready" && game.ballNum <= 3) {
      setTimeout(() => {
        if (game.status === "ready") {
          game.spawnBall();
          // Auto-launch the respawned ball after a brief moment
          setTimeout(() => {
            if (game.ball && game.status === "playing") {
              game.launch(720);
              audio.launch();
            }
          }, 300);
        }
      }, 1000);
    }

    // Play lose sound when transitioning to a new ball number due to drain — play once per loss event
    if (!game.ball && game.ballNum > 1 && game.ballNum <= 4) {
      audio.loseBall();
    }
  }

  game.draw(ctx);
  syncHud();
  requestAnimationFrame(loop);
}

syncHud();
requestAnimationFrame(loop);
