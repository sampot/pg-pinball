const W = 480;
const H = 640;

export const COLORS = {
  bg: "#1e293b",
  wall: "#334155",
  flipper: "#22d3ee",
  bumperA: "#ef4444",
  bumperB: "#f59e0b",
  bumperC: "#a78bfa",
  ball: "#ffffff",
  text: "#f8fafc",
  rail: "#64748b",
};

export class PinballGame {
  constructor() {
    this.ball = null;
    this.flippers = [
      { x: 130, y: 520, angle: -Math.PI / 5, active: false },
      { x: 350, y: 520, angle: Math.PI / 5, active: false },
    ];
    this.bumpers = [
      { x: 240, y: 380, r: 22, score: 100, colorKey: "bumperA" },
      { x: 170, y: 460, r: 18, score: 50, colorKey: "bumperB" },
      { x: 310, y: 460, r: 18, score: 50, colorKey: "bumperB" },
      { x: 240, y: 280, r: 16, score: 30, colorKey: "bumperC" },
    ];
    this.walls = [
      { x: 50, y: 120, w: 380, h: 14 },   // top rail
      { x: 50, y: 120, w: 16, h: 480 },    // left wall
      { x: 414, y: 120, w: 16, h: 480 },   // right wall
      { x: 50, y: 590, w: 380, h: 16 },    // bottom (with gap for drain)
    ];
    this.slingshots = [
      { x: 70, y: 200, w: 40, h: 2, score: 20 },
      { x: 410, y: 200, w: 40, h: 2, score: 20 },
    ];
    this.pegs = [];
    for (let i = 0; i < 8; i++) {
      const rowY = 340 + i * 28;
      const count = Math.max(2, 7 - Math.floor(i / 2));
      const spacing = 560 / (count + 1);
      for (let j = 0; j < count; j++) {
        this.pegs.push({ x: spacing * (j + 1), y: rowY, r: 6, score: 10 });
      }
    }

    this.score = 0;
    this.ballNum = 1;
    this.status = "ready"; // ready | playing | gameover
    this.lastTime = 0;
  }

  startGame() {
    if (this.status === "gameover") return false;
    this.score = 0;
    this.ballNum = 1;
    this.status = "ready";
    // Don't auto-spawn ball — let the user click 'launch' to start play.
    // Ball will be created when launch() is called from the button handler.
    return true;
  }

  reset() {
    this.score = 0;
    this.ballNum = 1;
    this.status = "ready";
    this.ball = null;
    this.flippers[0].active = false;
    this.flippers[1].active = false;
  }

  spawnBall() {
    if (this.ballNum > 3) {
    if (this.ballNum > 3) {
      this.status = "gameover";
      return;
    }
    const launchX = W / 2 + (Math.random() - 0.5) * 40;
    this.ball = { x: launchX, y: 160, vx: 0, vy: 0 };
    this.status = "playing";
  }

  launch(power = 720) {
    if (this.status !== "playing" && this.status !== "ready") return;

    // Create a ball if one doesn't exist yet (e.g., at game start or after respawn)
    if (!this.ball) {
      const launchX = W / 2 + (Math.random() - 0.5) * 40;
      this.ball = { x: launchX, y: 160, vx: 0, vy: 0 };
    }

    const angle = (-35 + Math.random() * 70) * (Math.PI / 180);
    this.ball.vx = power * Math.sin(angle);
    this.ball.vy = -power * Math.cos(angle);
    if (this.status === "ready") {
      this.status = "playing";
    }
  }

  update(dt, keys) {
    if (!this.ball || this.status !== "playing") return;

    const g = 1800; // gravity
    this.ball.vy += g * dt;
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    // Flipper control influence
    const flipperPower = -520;
    if (keys.has("a") || keys.has("ArrowLeft")) {
      this.flippers[0].active = true;
      if (this._hitFlipper(0)) {
        this.ball.vy = flipperPower * 0.7 - Math.abs(this.ball.vx) * 0.3;
        const dirX = this.ball.x < W / 2 ? -1 : 1;
        this.ball.vx += dirX * Math.abs(flipperPower) * 0.4 * dt * 60;
      }
    } else {
      this.flippers[0].active = false;
    }
    if (keys.has("d") || keys.has("ArrowRight")) {
      this.flippers[1].active = true;
      if (this._hitFlipper(1)) {
        this.ball.vy = flipperPower * 0.7 - Math.abs(this.ball.vx) * 0.3;
        const dirX = this.ball.x >= W / 2 ? 1 : -1;
        this.ball.vx += dirX * Math.abs(flipperPower) * 0.4 * dt * 60;
      }
    } else {
      this.flippers[1].active = false;
    }

    // Wall collisions (circle vs AABB, simplified to line reflection for side walls)
    if (this.ball.x < 58) {
      this.ball.x = 58;
      this.ball.vx = Math.abs(this.ball.vx) * 0.75;
    } else if (this.ball.x > W - 58) {
      this.ball.x = W - 58;
      this.ball.vx = -Math.abs(this.ball.vx) * 0.75;
    }

    // Top rail
    if (this.ball.y < 126 && this.ball.x > 40 && this.ball.x < W - 40) {
      this.ball.y = 126;
      this.ball.vy = Math.abs(this.ball.vy) * 0.75;
    }

    // Bumpers
    for (const b of this.bumpers) {
      const dx = this.ball.x - b.x;
      const dy = this.ball.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < b.r + 8 && dist > 0.1) {
        const nx = dx / dist, ny = dy / dist;
        // reflect velocity about normal
        const vdotn = this.ball.vx * nx + this.ball.vy * ny;
        if (vdotn < 0) {
          this.ball.vx -= 2 * vdotn * nx;
          this.ball.vy -= 2 * vdotn * ny;
        } else {
          // ensure bounce away even for low speed
          this.ball.vx = nx * 180 - Math.abs(this.ball.vx) * 0.1;
          this.ball.vy = ny * 180 - Math.abs(this.ball.vy) * 0.1;
        }
        // push out
        const overlap = b.r + 8 - dist;
        this.ball.x += nx * overlap;
        this.ball.y += ny * overlap;
        this.score += b.score;
      }
    }

    // Pegs
    for (const p of this.pegs) {
      const dx = this.ball.x - p.x;
      const dy = this.ball.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < p.r + 8 && dist > 0.1) {
        const nx = dx / dist, ny = dy / dist;
        const vdotn = this.ball.vx * nx + this.ball.vy * ny;
        if (vdotn < 0) {
          this.ball.vx -= 2 * vdotn * nx * 0.85;
          this.ball.vy -= 2 * vdotn * ny * 0.85;
        } else {
          this.ball.vx = nx * 160;
          this.ball.vy = ny * 160;
        }
        const overlap = p.r + 8 - dist;
        this.ball.x += nx * overlap;
        this.ball.y += ny * overlap;
        this.score += p.score;
      }
    }

    // Slingshots (simplified: reflect with bonus)
    for (const s of this.slingshots) {
      const inX = this.ball.x > s.x && this.ball.x < s.x + s.w;
      const closeY = Math.abs(this.ball.y - s.y) < 16;
      if (inX && closeY && this.ball.vy > 0) {
        this.ball.vy = -Math.abs(this.ball.vy) * 0.75 - 280;
        this.ball.vx += (Math.random() - 0.5) * 160;
        this.score += s.score;
      }
    }

    // Drain check: bottom gap between ~190 and W-190 below y=575
    if (this.ball && this.ball.y > H - 20 && (this.ball.x < 90 || this.ball.x > W - 90)) {
      this._ballLost();
      return; // ball lost — exit update early, don't access null ball properties below
    }

    // Keep ball above the bottom wall except in drain gap
    if (this.ball && this.ball.y > H - 16) {
      const nearDrain = this.ball.x < 70 || this.ball.x > W - 70;
      if (!nearDrain) {
        this.ball.y = H - 16;
        this.ball.vy = -Math.abs(this.ball.vy) * 0.65;
      } else if (this.ball.y > H + 40) {
        this._ballLost();
      }
    }

    // Damping
    this.ball.vx *= 0.997;
  }

  _hitFlipper(idx) {
    const f = this.flippers[idx];
    if (!this.ball) return false;
    // Flipper is a line segment from pivot to end, approximate hitbox as small circle near tip
    const len = 48;
    const cx = f.x + Math.cos(f.angle) * len / 2;
    const cy = f.y + Math.sin(f.angle) * len / 2 - 6;
    if (idx === 0) {
      // left flipper: angled up-right, ball should be to the right of pivot
      if (this.ball.vy > -80 && this.ball.x < f.x + 40 && Math.abs(this.ball.y - cy) < 32) {
        return true;
      }
    } else {
      // right flipper: angled up-left, ball should be to the left of pivot
      if (this.ball.vy > -80 && this.ball.x > f.x - 40 && Math.abs(this.ball.y - cy) < 32) {
        return true;
      }
    }
    return false;
  }

  _ballLost() {
    this.ballNum++;
    if (this.ballNum <= 3) {
      // respawn after short delay handled by app via status check
      this.status = "ready";
      this.ball = null;
    } else {
      this.status = "gameover";
      this.ball = null;
    }
  }

  draw(ctx) {
    const c = COLORS;

    // Clear to background
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    // Draw walls (playfield boundaries)
    ctx.fillStyle = c.wall;
    for (const w of this.walls) {
      if (w.x === 50 && w.y === 120 && w.w === 380 && w.h === 14) {
        // top rail with center gap — draw two segments leaving a gap for the plunger lane entry visual
        ctx.fillRect(50, 120, 160, 14);
        ctx.fillRect(W - 210, 120, 160, 14);
      } else {
        ctx.fillRect(w.x, w.y, w.w, w.h);
      }
    }

    // Playfield edge rails (side lanes)
    ctx.fillStyle = "#334155";
    ctx.fillRect(70, 120, 8, H - 120 - 16);
    ctx.fillRect(W - 78, 120, 8, H - 120 - 16);

    // Drain lane visual (gap at bottom)
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(90, H - 40, W - 180, 24);

    // Bumpers
    for (const b of this.bumpers) {
      const color = c[b.colorKey];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 4;
      ctx.stroke();
      // inner ring
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 2, 0, Math.PI * 2);
      ctx.fill("evenodd");
    }

    // Pegs (circle peg solitaire style)
    ctx.fillStyle = c.rail;
    for (const p of this.pegs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slingshots
    ctx.strokeStyle = "#ef4444";
  	ctx.lineWidth = 3;
    for (const s of this.slingshots) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.w, s.y - 18);
      ctx.lineTo(s.x + s.w, s.y + 18);
      ctx.closePath();
      ctx.stroke();
    }

    // Flippers (lines with colored caps)
    const flipperLen = 48;
    for (let i = 0; i < 2; i++) {
      const f = this.flippers[i];
      const endX = f.x + Math.cos(f.angle) * flipperLen;
      const endY = f.y + Math.sin(f.angle) * flipperLen - 6;
      ctx.strokeStyle = c.flipper;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // pivot cap
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(f.x, f.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ball
    if (this.ball) {
      ctx.fillStyle = c.ball;
      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Score overlay (ball number)
    if (this.status === "ready" && !this.ball) {
      ctx.fillStyle = c.text;
      ctx.font = "bold 16px -apple-system, sans-serif";
      ctx.textAlign = "center";
      const label = this.ballNum > 3 ? "遊戲結束！" : `第 ${this.ballNum} 顆球`;
      ctx.fillText(label, W / 2, H - 80);
    }

    // Game over overlay
    if (this.status === "gameover") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(60, 220, W - 120, 200);
      ctx.fillStyle = c.text;
      ctx.font = "bold 28px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("遊戲結束", W / 2, 290);
      ctx.font = "16px -apple-system, sans-serif";
      ctx.fillStyle = c.muted;
      ctx.fillText(`總分：${this.score}`, W / 2, 330);
    }
  }

  launchReady() {
    return this.status === "ready" || (this.ball && this.ball.vy >= -50);
  }
}
