// 원형 파형 시각화
export class Waveform {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = "IDLE";
    this.time = 0;
    this.audioData = null;
    this.analyser = null;
    this.rotation = 0;
    this.wakeAnim = 0;
    this.particles = [];

    this.purple = "#534AB7";
    this.mint = "#1D9E75";

    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.loop();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(window.innerWidth, window.innerHeight) * 0.55;
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.canvas.style.width = size + "px";
    this.canvas.style.height = size + "px";
    this.ctx.scale(dpr, dpr);
    this.size = size;
  }

  setState(state) {
    if (this.state !== state) {
      this.state = state;
      if (state === "WAKE") {
        this.wakeAnim = 1;
        this.spawnParticles();
      }
    }
  }

  setAnalyser(analyser) {
    this.analyser = analyser;
    if (analyser) {
      this.audioData = new Uint8Array(analyser.frequencyBinCount);
    }
  }

  spawnParticles() {
    for (let i = 0; i < 20; i++) {
      const angle = (Math.PI * 2 * i) / 20;
      this.particles.push({
        x: 0,
        y: 0,
        vx: Math.cos(angle) * (2 + Math.random() * 2),
        vy: Math.sin(angle) * (2 + Math.random() * 2),
        life: 1,
        color: Math.random() > 0.5 ? this.purple : this.mint,
      });
    }
  }

  getAudioLevel() {
    if (!this.analyser || !this.audioData) return 0;
    this.analyser.getByteFrequencyData(this.audioData);
    let sum = 0;
    for (let i = 0; i < this.audioData.length; i++) sum += this.audioData[i];
    return sum / this.audioData.length / 255;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.size;
    const h = this.size;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    this.time += 0.016;

    switch (this.state) {
      case "IDLE":
        this.drawBreathing(ctx, cx, cy);
        break;
      case "WAKE":
        this.drawWake(ctx, cx, cy);
        break;
      case "LISTENING":
        this.drawListening(ctx, cx, cy);
        break;
      case "THINKING":
        this.drawThinking(ctx, cx, cy);
        break;
      case "SPEAKING":
        this.drawSpeaking(ctx, cx, cy);
        break;
    }

    this.drawParticles(ctx, cx, cy);
  }

  drawBreathing(ctx, cx, cy) {
    const baseR = this.size * 0.22;
    const breath = Math.sin(this.time * 1.2) * 0.08 + 1;
    const r = baseR * breath;

    // 바깥 glow
    const grad = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.8);
    grad.addColorStop(0, "rgba(83, 74, 183, 0.15)");
    grad.addColorStop(1, "rgba(83, 74, 183, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 메인 원
    const mainGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    mainGrad.addColorStop(0, this.purple);
    mainGrad.addColorStop(1, this.mint);
    ctx.fillStyle = mainGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // 내부 하이라이트
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWake(ctx, cx, cy) {
    this.wakeAnim *= 0.92;
    const baseR = this.size * 0.22;
    const pulse = 1 + this.wakeAnim * 1.2;
    const r = baseR * pulse;

    for (let i = 0; i < 3; i++) {
      const ringR = r + i * 20 + this.wakeAnim * 40;
      ctx.strokeStyle = `rgba(83, 74, 183, ${this.wakeAnim * (1 - i * 0.3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, this.purple);
    grad.addColorStop(1, this.mint);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (this.wakeAnim < 0.05) this.setState("LISTENING");
  }

  drawListening(ctx, cx, cy) {
    const baseR = this.size * 0.22;
    const level = this.getAudioLevel();
    const bars = 48;

    // 내부 원
    const grad = ctx.createLinearGradient(cx - baseR, cy - baseR, cx + baseR, cy + baseR);
    grad.addColorStop(0, this.purple);
    grad.addColorStop(1, this.mint);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.fill();

    // 원형 바
    for (let i = 0; i < bars; i++) {
      const angle = (Math.PI * 2 * i) / bars;
      let amp = 0;
      if (this.audioData) {
        const idx = Math.floor((i / bars) * this.audioData.length * 0.5);
        amp = this.audioData[idx] / 255;
      }
      const len = 8 + amp * this.size * 0.15 + Math.sin(this.time * 3 + i) * 3;
      const x1 = cx + Math.cos(angle) * (baseR + 10);
      const y1 = cy + Math.sin(angle) * (baseR + 10);
      const x2 = cx + Math.cos(angle) * (baseR + 10 + len);
      const y2 = cy + Math.sin(angle) * (baseR + 10 + len);

      const t = i / bars;
      ctx.strokeStyle = t < 0.5 ? this.purple : this.mint;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  drawThinking(ctx, cx, cy) {
    this.rotation += 0.04;
    const baseR = this.size * 0.22;

    // 내부 원
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = this.purple;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 회전하는 점들
    const dots = 3;
    for (let i = 0; i < dots; i++) {
      const angle = this.rotation + (Math.PI * 2 * i) / dots;
      const r = baseR * 0.5;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      const size = 8 + Math.sin(this.time * 4 + i) * 2;

      ctx.fillStyle = i % 2 === 0 ? this.purple : this.mint;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 바깥 회전 링
    for (let i = 0; i < 2; i++) {
      const arcStart = this.rotation * (i === 0 ? 1 : -1.3);
      ctx.strokeStyle = i === 0 ? this.purple : this.mint;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + 20 + i * 12, arcStart, arcStart + Math.PI * 0.7);
      ctx.stroke();
    }
  }

  drawSpeaking(ctx, cx, cy) {
    const baseR = this.size * 0.22;
    const level = this.getAudioLevel();
    const pulse = 1 + level * 0.3 + Math.sin(this.time * 4) * 0.05;
    const r = baseR * pulse;

    // 퍼지는 링들
    for (let i = 0; i < 3; i++) {
      const phase = (this.time * 0.8 + i * 0.33) % 1;
      const ringR = r + phase * this.size * 0.2;
      ctx.strokeStyle = `rgba(29, 158, 117, ${(1 - phase) * 0.6})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 메인 원
    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, this.mint);
    grad.addColorStop(1, this.purple);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // 말하는 웨이브
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const x = cx + side * (r * 0.3 + i * 3);
        const wave = Math.sin(this.time * 6 + i * 0.5) * (r * 0.1) * (1 - i / 20);
        const y = cy + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 내부 하이라이트
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, cx, cy) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.beginPath();
      ctx.arc(cx + p.x, cy + p.y, 4 * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  loop() {
    this.draw();
    requestAnimationFrame(() => this.loop());
  }
}
