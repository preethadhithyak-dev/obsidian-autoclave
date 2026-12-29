(() => {
  "use strict";

  // =========================================================================
  // TRACK DEFINITIONS
  // =========================================================================
  const TRACKS = [
    {
      name: "IGNITION",
      bpm: 92,
      bars: 12,
      density: 0.3,
      scrollSpeed: 280,
      rootFreq: 110, // A2
      valveCueDuration: 3.2,
      valveCueInterval: 7.5,
      windowScale: 1.0,
      pressureDrift: 0,
    },
    {
      name: "PRESSURIZE",
      bpm: 128,
      bars: 20,
      density: 0.65,
      scrollSpeed: 400,
      rootFreq: 130.81, // C3
      valveCueDuration: 1.45,
      valveCueInterval: 4.2,
      windowScale: 0.78,
      pressureDrift: 1.8,
    },
    {
      name: "OBSIDIAN CORE",
      bpm: 150,
      bars: 24,
      density: 0.85,
      scrollSpeed: 470,
      rootFreq: 146.83, // D3
      valveCueDuration: 1.25,
      valveCueInterval: 3.6,
      windowScale: 0.68,
      pressureDrift: 2.6,
    },
  ];

  // =========================================================================
  // AUDIO ENGINE (Procedural Web Audio API Synthesizer)
  // =========================================================================
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        // Bass-boosted master chain: Low-shelf boost + Compressor -> Master Gain
        this.bassBoost = this.ctx.createBiquadFilter();
        this.bassBoost.type = "lowshelf";
        this.bassBoost.frequency.value = 115;
        this.bassBoost.gain.value = 10.5;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 12;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.15;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.65;

        this.bassBoost.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.masterGain) {
        this.masterGain.gain.setValueAtTime(muted ? 0 : 0.6, this.ctx.currentTime);
      }
    }

    now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }

    playKick(time) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(165, time);
      osc.frequency.exponentialRampToValueAtTime(34, time + 0.18);

      gain.gain.setValueAtTime(1.0, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

      osc.connect(gain);
      gain.connect(this.bassBoost);
      osc.start(time);
      osc.stop(time + 0.25);
    }

    playSnare(time) {
      if (!this.ctx) return;
      // Noise burst
      const bufferSize = this.ctx.sampleRate * 0.12;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 900;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.45, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.12);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(time);
    }

    playHat(time) {
      if (!this.ctx) return;
      const bufferSize = this.ctx.sampleRate * 0.04;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 5500;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + 0.04);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(time);
    }

    playSynth(time, freq, duration = 0.18) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, time);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1800, time);
      filter.frequency.exponentialRampToValueAtTime(320, time + duration);

      gain.gain.setValueAtTime(0.22, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    }

    playHitSfx(quality) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = quality === "MISS" ? "sawtooth" : "triangle";
      const freq =
        quality === "PERFECT" ? 880 : quality === "GREAT" ? 660 : quality === "GOOD" ? 520 : 110;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(quality === "MISS" ? 48 : freq * 1.25, t + 0.08);

      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.bassBoost);
      osc.start(t);
      osc.stop(t + 0.1);

      // Sub-bass punch on hit
      if (quality === "PERFECT" || quality === "GREAT") {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(95, t);
        sub.frequency.exponentialRampToValueAtTime(38, t + 0.09);
        subGain.gain.setValueAtTime(0.35, t);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        sub.connect(subGain);
        subGain.connect(this.bassBoost);
        sub.start(t);
        sub.stop(t + 0.11);
      }
    }

    playSteamSfx() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.22;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2200, t);
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.22);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
    }

    playWinSfx() {
      if (!this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach((freq, i) => {
        const t = this.ctx.currentTime + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(this.bassBoost);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }

    playGameOverSfx() {
      if (!this.ctx) return;
      const notes = [220, 185, 146.83, 98]; // Descending power-down
      notes.forEach((freq, i) => {
        const t = this.ctx.currentTime + i * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.75, t + 0.22);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(this.bassBoost);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }

    playBridgeSfx() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      [440, 660].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.18);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.21);
      });
    }

    playShatterSfx() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.18;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(3400, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.18);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
    }

    playTraySterilizedSfx() {
      if (!this.ctx) return;
      [587.33, 880].forEach((freq, i) => {
        const t = this.ctx.currentTime + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.23);
      });
    }
  }

  // =========================================================================
  // CHART GENERATOR
  // =========================================================================
  function generateChart(track) {
    const stepSec = 60 / track.bpm / 2; // eighth-note grid
    const totalSteps = track.bars * 8;
    const leadIn = 2.0; // seconds before first note
    const notes = [];
    const scale = [1, 1.189, 1.335, 1.498, 1.782, 2]; // minor pentatonic ratios

    for (let s = 0; s < totalSteps; s++) {
      const time = leadIn + s * stepSec;
      const beatInBar = s % 8;

      // Deterministic musical pattern
      const isDownbeat = beatInBar === 0 || beatInBar === 4;
      const isBackbeat = beatInBar === 2 || beatInBar === 6;

      let spawn = false;
      let lane = 0;

      if (isDownbeat) {
        spawn = true;
        lane = s % 16 < 8 ? 0 : 3;
        // Split-lane chord on strong downbeats for Level 2+
        if (track.density >= 0.6 && s % 16 === 0) {
          notes.push({
            time,
            lane: 3,
            hit: false,
            missed: false,
            freq: track.rootFreq * scale[(s + 3) % scale.length],
          });
        }
      } else if (track.density > 0.35 && isBackbeat && track.density >= 0.45) {
        spawn = true;
        lane = (s % 4 === 2) ? 1 : 2;
        // Split inner-lane chord for Level 2+
        if (track.density >= 0.6 && s % 16 === 10) {
          notes.push({
            time,
            lane: 2,
            hit: false,
            missed: false,
            freq: track.rootFreq * scale[(s + 2) % scale.length],
          });
        }
      } else if (track.density >= 0.65 && (beatInBar === 3 || beatInBar === 7)) {
        if ((s * 7) % 10 < track.density * 10) {
          spawn = true;
          lane = (s * 3) % 4;
        }
      } else if (track.density >= 0.85 && beatInBar % 2 === 1) {
        if ((s * 5) % 10 < 6) {
          spawn = true;
          lane = (s + 1) % 4;
        }
      }

      if (spawn) {
        const isCleavage = track.density >= 0.6 && s % 16 === 14;
        notes.push({
          time,
          lane,
          hit: false,
          missed: false,
          isCleavage,
          freq: track.rootFreq * scale[(s + lane) % scale.length],
        });
      }
    }

    return {
      notes,
      stepSec,
      totalSteps,
      leadIn,
      endTime: leadIn + totalSteps * stepSec + 1.8,
    };
  }

  // =========================================================================
  // GAME ENGINE
  // =========================================================================
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const LANE_KEYS = ["KeyD", "KeyF", "KeyJ", "KeyK"];
  const VALVE_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4"];
  const LANE_LABELS = ["D", "F", "J", "K"];
  const LANE_COLORS = ["#ff6a00", "#00e5ff", "#00e5ff", "#ff6a00"];

  const HIT_WINDOWS = {
    PERFECT: 0.048,
    GREAT: 0.095,
    GOOD: 0.145,
  };

  class Game {
    constructor() {
      this.audio = new AudioEngine();
      this.state = "MENU"; // MENU, PLAYING, PAUSED, RESULTS
      this.selectedTrackIdx = 0;
      this.unlockedLevel = Number(localStorage.getItem("obsidian_autoclave_unlocked") || 0);

      this.lanePressed = [false, false, false, false];
      this.laneFlash = [0, 0, 0, 0];
      this.valveActive = [0, 0, 0, 0];
      this.valveSeq = new Set();
      this.cycleCue = null; // { valveIdx, timer, duration }
      this.nextCycleIn = 4.5;
      this.polarityBlocks = [
        { x: 26, y: 518, w: 72, h: 52, sign: "+", label: "POS (+)", color: "#00e5ff", dragging: false, ox: 0, oy: 0 },
        { x: canvas.width - 98, y: 518, w: 72, h: 52, sign: "-", label: "NEG (-)", color: "#ff6a00", dragging: false, ox: 0, oy: 0 },
      ];
      this.bridgeActive = false;
      this.particles = [];
      this.steamPuffs = [];
      this.ambientSteam = [];
      this.floatingTexts = [];
      this.shake = 0;
      this.envTime = 0;

      this.resetStats();
      this.bindUI();
      this.refreshTrackLocks();
      this.bindInput();
      requestAnimationFrame((t) => this.loop(t));
    }

    resetStats() {
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.pressure = 75; // 0..100 chamber integrity
      this.prevPressure = 75;
      this.pressureTrend = 0; // >0 increasing, <0 decreasing
      this.vitricCharge = 0; // 0..100 vitric overdrive charge
      this.overdriveTimer = 0; // seconds remaining of 2x vitric overdrive
      this.shockwave = 0; // 0..1 expanding vitric shockwave
      this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
      this.trays = [
        { id: "TRAY-01", progress: 0, done: false },
        { id: "TRAY-02", progress: 0, done: false },
        { id: "TRAY-03", progress: 0, done: false },
      ];
      this.activeTrayIdx = 0;
      this.bridgesFormed = 0;
      this.chart = null;
      this.startAudioTime = 0;
      this.pauseAudioTime = 0;
      this.nextBeatStep = 0;
    }

    bindUI() {
      document.querySelectorAll(".track-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.track);
          if (idx > this.unlockedLevel) return;
          document.querySelectorAll(".track-btn").forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
          this.selectedTrackIdx = idx;
        });
      });

      document.getElementById("btn-start").addEventListener("click", () => this.startGame());
      document.getElementById("btn-resume").addEventListener("click", () => this.togglePause());
      document.getElementById("btn-restart").addEventListener("click", () => this.startGame());
      document.getElementById("btn-quit").addEventListener("click", () => this.showMenu());
      document.getElementById("btn-retry").addEventListener("click", () => this.startGame());
      document.getElementById("btn-next-level").addEventListener("click", () => {
        if (this.selectedTrackIdx < TRACKS.length - 1) {
          this.selectedTrackIdx++;
          this.refreshTrackLocks();
          this.startGame();
        }
      });
      document.getElementById("btn-menu").addEventListener("click", () => this.showMenu());

      document.getElementById("btn-pause").addEventListener("click", () => {
        if (this.state === "PLAYING" || this.state === "PAUSED") {
          this.togglePause();
        }
      });

      document.getElementById("btn-vent").addEventListener("click", () => {
        if (this.state === "PLAYING") this.triggerVitricVent();
      });

      document.querySelectorAll(".valve-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.state === "PLAYING") {
            this.activateSteamValve(Number(btn.dataset.valve));
          }
        });
      });

      const muteBtn = document.getElementById("btn-mute");
      muteBtn.addEventListener("click", () => {
        this.audio.setMuted(!this.audio.muted);
        muteBtn.textContent = this.audio.muted ? "🔇" : "🔊";
      });
    }

    bindInput() {
      window.addEventListener("keydown", (e) => {
        if (e.repeat) return;
        if (e.code === "Escape") {
          if (this.state === "PLAYING" || this.state === "PAUSED") {
            this.togglePause();
          }
          return;
        }
        if (e.code === "Space" && this.state === "PLAYING") {
          e.preventDefault();
          this.triggerVitricVent();
          return;
        }
        const valveIdx = VALVE_KEYS.indexOf(e.code);
        if (valveIdx !== -1 && this.state === "PLAYING") {
          this.activateSteamValve(valveIdx);
          return;
        }
        const lane = LANE_KEYS.indexOf(e.code);
        if (lane !== -1 && this.state === "PLAYING") {
          this.lanePressed[lane] = true;
          this.handleLaneHit(lane);
        }
      });

      window.addEventListener("keyup", (e) => {
        const lane = LANE_KEYS.indexOf(e.code);
        if (lane !== -1) {
          this.lanePressed[lane] = false;
        }
      });

      canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== "PLAYING") return;
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

        // Check draggable Positive (+) / Negative (-) Polarity Blocks
        for (const b of this.polarityBlocks) {
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            b.dragging = true;
            b.ox = x - b.x;
            b.oy = y - b.y;
            this.audio.playHitSfx("GREAT");
            return;
          }
        }

        const laneWidth = 110;
        const startX = (canvas.width - laneWidth * 4) / 2;
        const lane = Math.floor((x - startX) / laneWidth);
        if (lane >= 0 && lane < 4) {
          this.lanePressed[lane] = true;
          this.handleLaneHit(lane);
          setTimeout(() => (this.lanePressed[lane] = false), 90);
        }
      });

      canvas.addEventListener("pointermove", (e) => {
        const active = this.polarityBlocks.find((b) => b.dragging);
        if (!active) return;
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
        active.x = Math.max(8, Math.min(canvas.width - active.w - 8, x - active.ox));
        active.y = Math.max(8, Math.min(canvas.height - active.h - 8, y - active.oy));
      });

      window.addEventListener("pointerup", () => {
        for (const b of this.polarityBlocks) {
          b.dragging = false;
        }
      });
    }

    setOverlay(id) {
      document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("active"));
      if (id) document.getElementById(id).classList.add("active");
    }

    refreshTrackLocks() {
      document.querySelectorAll(".track-btn").forEach((btn) => {
        const idx = Number(btn.dataset.track);
        const locked = idx > this.unlockedLevel;
        btn.classList.toggle("locked", locked);
        btn.disabled = locked;
        btn.classList.toggle("selected", idx === this.selectedTrackIdx);
      });
    }

    showMenu() {
      this.state = "MENU";
      document.getElementById("btn-pause").disabled = true;
      this.refreshTrackLocks();
      this.setOverlay("overlay-menu");
    }

    startGame() {
      this.audio.init();
      this.resetStats();
      this.track = TRACKS[this.selectedTrackIdx];
      const trayCount = this.selectedTrackIdx === 0 ? 3 : this.selectedTrackIdx === 1 ? 4 : 5;
      this.trays = Array.from({ length: trayCount }, (_, i) => ({
        id: `TRAY-0${i + 1}`,
        progress: 0,
        done: false,
      }));
      this.chart = generateChart(this.track);
      this.startAudioTime = this.audio.now();
      this.state = "PLAYING";
      document.getElementById("btn-pause").disabled = false;
      this.setOverlay(null);
      this.updateHUD();
    }

    togglePause() {
      if (this.state === "PLAYING") {
        this.state = "PAUSED";
        this.pauseAudioTime = this.audio.now();
        this.setOverlay("overlay-pause");
      } else if (this.state === "PAUSED") {
        const pausedDuration = this.audio.now() - this.pauseAudioTime;
        this.startAudioTime += pausedDuration;
        this.state = "PLAYING";
        this.setOverlay(null);
      }
    }

    songTime() {
      return this.audio.now() - this.startAudioTime;
    }

    handleLaneHit(lane) {
      const t = this.songTime();
      const ws = this.track ? this.track.windowScale : 1.0;
      const winPerfect = HIT_WINDOWS.PERFECT * ws;
      const winGreat = HIT_WINDOWS.GREAT * ws;
      const winGood = HIT_WINDOWS.GOOD * ws;

      let bestNote = null;
      let bestDiff = Infinity;

      for (const n of this.chart.notes) {
        if (n.lane === lane && !n.hit && !n.missed) {
          const diff = Math.abs(n.time - t);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestNote = n;
          }
        }
      }

      if (!bestNote || bestDiff > winGood) {
        this.laneFlash[lane] = 0.25;
        return;
      }

      bestNote.hit = true;
      if (bestNote.isCleavage) {
        this.combo = 0;
        this.pressure = Math.max(0, this.pressure - 18);
        this.shake = 12;
        this.audio.playShatterSfx();
        this.spawnFloatingText(lane, "CLEAVAGE SHATTER!", "#ff2a6d");
        this.updateHUD();
        if (this.pressure <= 0) this.finishGame(true);
        return;
      }

      let quality = "GOOD";
      let pts = 100;
      let pressureGain = 1.5;

      if (bestDiff <= winPerfect) {
        quality = "PERFECT";
        pts = 300;
        pressureGain = 4;
      } else if (bestDiff <= winGreat) {
        quality = "GREAT";
        pts = 200;
        pressureGain = 2.5;
      }

      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const mult = (1 + Math.floor(this.combo / 10) * 0.25) * (this.overdriveTimer > 0 ? 2 : 1);
      this.score += Math.round(pts * mult);
      this.counts[quality]++;
      this.pressure = Math.min(100, this.pressure + pressureGain);
      const chargeGain = quality === "PERFECT" ? 10 : quality === "GREAT" ? 6 : 3;
      this.vitricCharge = Math.min(100, this.vitricCharge + chargeGain);
      this.laneFlash[lane] = 1;

      this.audio.playHitSfx(quality);
      this.spawnHitEffects(lane, quality);
      this.updateHUD();
    }

    registerMiss(lane) {
      this.combo = 0;
      this.counts.MISS++;
      this.pressure = Math.max(0, this.pressure - 12);
      this.shake = 7;
      this.audio.playHitSfx("MISS");
      this.spawnFloatingText(lane, "MISS", "#ff3b5c");
      this.updateHUD();

      if (this.pressure <= 0) {
        this.finishGame(true);
      }
    }

    spawnHitEffects(lane, quality) {
      const laneWidth = 110;
      const startX = (canvas.width - laneWidth * 4) / 2;
      const x = startX + lane * laneWidth + laneWidth / 2;
      const y = 540;
      const color = LANE_COLORS[lane];

      for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 190;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          life: 0.45,
          maxLife: 0.45,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }

      // Steam puff from autoclave vents
      for (let i = 0; i < 4; i++) {
        this.steamPuffs.push({
          x: x + (Math.random() - 0.5) * 30,
          y: y + 8,
          vy: -40 - Math.random() * 50,
          r: 8 + Math.random() * 10,
          life: 0.5,
          maxLife: 0.5,
        });
      }

      const textColor =
        quality === "PERFECT" ? "#00e5ff" : quality === "GREAT" ? "#2ee59d" : "#ffd166";
      this.spawnFloatingText(lane, quality, textColor);
    }

    spawnFloatingText(lane, text, color) {
      const laneWidth = 110;
      const startX = (canvas.width - laneWidth * 4) / 2;
      const x = startX + lane * laneWidth + laneWidth / 2;
      this.floatingTexts.push({
        x,
        y: 500,
        text,
        color,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    getAccuracy() {
      const total =
        this.counts.PERFECT + this.counts.GREAT + this.counts.GOOD + this.counts.MISS;
      if (total === 0) return 100;
      const weighted =
        this.counts.PERFECT * 1 + this.counts.GREAT * 0.75 + this.counts.GOOD * 0.5;
      return (weighted / total) * 100;
    }

    togglePolarity(idx) {
      this.polarity[idx] = this.polarity[idx] === "EMBER" ? "VITRIC" : "EMBER";
      this.score += 25;
      this.audio.playHitSfx("GREAT");
      this.updateHUD();

      const bx = idx === 0 ? 61 : canvas.width - 61;
      const color = this.polarity[idx] === "EMBER" ? "#ff6a00" : "#00e5ff";
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 110;
        this.particles.push({
          x: bx,
          y: 545,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35,
          maxLife: 0.35,
          color,
          size: 2.5,
        });
      }
    }

    activateSteamValve(idx) {
      this.valveActive[idx] = 0.65;
      this.valveSeq.add(idx);
      this.audio.playSteamSfx();

      const btn = document.querySelector(`.valve-btn[data-valve="${idx}"]`);
      if (btn) {
        btn.classList.add("active");
        setTimeout(() => btn.classList.remove("active"), 220);
      }

      // Emit directed steam plume from the corresponding lane vent
      const laneWidth = 110;
      const startX = (canvas.width - laneWidth * 4) / 2;
      const x = startX + idx * laneWidth + laneWidth / 2;
      for (let i = 0; i < 8; i++) {
        this.steamPuffs.push({
          x: x + (Math.random() - 0.5) * 24,
          y: 540,
          vy: -90 - Math.random() * 80,
          r: 10 + Math.random() * 14,
          life: 0.65,
          maxLife: 0.65,
        });
      }

      // Coordinated 4-valve purge bonus
      if (this.valveSeq.size === 4) {
        this.valveSeq.clear();
        this.score += 150;
        this.pressure = Math.min(100, this.pressure + 5);
        this.spawnFloatingText(1, "STEAM PURGE", "#00e5ff");
        this.spawnFloatingText(2, "+150", "#80ffea");
        this.updateHUD();
      }

      // Cycle-driven rhythm check (supports single & dual target challenges)
      if (this.cycleCue && this.cycleCue.targets.has(idx)) {
        this.cycleCue.targets.delete(idx);
        const btn = document.querySelector(`.valve-btn[data-valve="${idx}"]`);
        if (btn) btn.classList.remove("cue");

        if (this.cycleCue.targets.size === 0) {
          const isDual = this.cycleCue.isDual;
          this.clearCycleCue();
          const bonus = isDual ? 350 : 200;
          this.score += bonus;
          this.pressure = Math.min(100, this.pressure + (isDual ? 12 : 8));
          this.vitricCharge = Math.min(100, this.vitricCharge + (isDual ? 20 : 15));
          this.audio.playHitSfx("PERFECT");
          this.spawnFloatingText(idx, isDual ? `DUAL SYNC +${bonus}` : `VALVE SYNC +${bonus}`, "#2ee59d");
          this.updateHUD();
        }
      }
    }

    clearCycleCue() {
      this.cycleCue = null;
      document.querySelectorAll(".valve-btn").forEach((b) => b.classList.remove("cue"));
    }

    triggerVitricVent() {
      if (this.vitricCharge < 50 || this.overdriveTimer > 0) return;
      this.vitricCharge = 0;
      this.overdriveTimer = 6.0;
      this.shockwave = 1.0;
      this.pressure = Math.min(100, this.pressure + 20);
      this.shake = 9;
      this.audio.playHitSfx("PERFECT");

      for (let i = 0; i < 4; i++) {
        this.spawnHitEffects(i, "PERFECT");
      }
      this.spawnFloatingText(1, "VITRIC", "#00e5ff");
      this.spawnFloatingText(2, "OVERDRIVE 2X", "#80ffea");
      this.updateHUD();
    }

    updateHUD() {
      document.getElementById("hud-score").textContent = String(this.score).padStart(6, "0");
      document.getElementById("hud-combo").textContent = `${this.combo}x`;
      document.getElementById("hud-acc").textContent = `${this.getAccuracy().toFixed(1)}%`;

      const lvlEl = document.getElementById("hud-level");
      if (lvlEl) {
        lvlEl.textContent = `LVL ${this.selectedTrackIdx + 1}`;
      }

      const pressEl = document.getElementById("hud-pressure");
      if (pressEl) {
        const p = Math.round(this.pressure);
        pressEl.textContent = `${p}%`;
        pressEl.style.color = p >= 55 && p <= 85 ? "#2ee59d" : p < 30 ? "#ff3b5c" : "#ff6a00";
      }

      const valveEl = document.getElementById("hud-valve-timer");
      if (valveEl) {
        if (this.cycleCue) {
          valveEl.textContent = `${this.cycleCue.timer.toFixed(1)}s`;
          valveEl.style.color = this.cycleCue.timer < 0.6 ? "#ff3b5c" : "#ff6a00";
        } else {
          valveEl.textContent = "STANDBY";
          valveEl.style.color = "#00e5ff";
        }
      }

      const traysEl = document.getElementById("hud-trays");
      if (traysEl && this.trays) {
        const doneCount = this.trays.filter((t) => t.done).length;
        const active = this.trays[this.activeTrayIdx];
        const pct = active ? ` (${Math.round(active.progress)}%)` : " (DONE)";
        traysEl.textContent = `${doneCount}/${this.trays.length}${pct}`;
      }

      const fill = document.getElementById("hud-vitric-fill");
      const ventBtn = document.getElementById("btn-vent");
      if (fill && ventBtn) {
        fill.style.width = `${this.vitricCharge}%`;
        const ready = this.vitricCharge >= 50 && this.overdriveTimer <= 0 && this.state === "PLAYING";
        ventBtn.disabled = !ready;
        ventBtn.classList.toggle("ready", ready);
      }
    }

    finishGame(failed = false) {
      this.state = "RESULTS";
      document.getElementById("btn-pause").disabled = true;
      this.clearCycleCue();

      const resPanel = document.querySelector("#overlay-results .panel");
      if (resPanel) {
        resPanel.classList.toggle("win-panel", !failed);
        resPanel.classList.toggle("gameover-panel", failed);
      }
      if (failed) {
        this.audio.playGameOverSfx();
      } else {
        this.audio.playWinSfx();
        if (this.selectedTrackIdx + 1 > this.unlockedLevel && this.selectedTrackIdx + 1 < TRACKS.length) {
          this.unlockedLevel = this.selectedTrackIdx + 1;
          localStorage.setItem("obsidian_autoclave_unlocked", String(this.unlockedLevel));
          this.refreshTrackLocks();
        }
      }

      const nextBtn = document.getElementById("btn-next-level");
      if (nextBtn) {
        nextBtn.style.display = !failed && this.selectedTrackIdx < TRACKS.length - 1 ? "block" : "none";
      }

      const acc = this.getAccuracy();
      let rank = "D";
      if (!failed) {
        if (acc >= 95) rank = "S";
        else if (acc >= 88) rank = "A";
        else if (acc >= 75) rank = "B";
        else if (acc >= 60) rank = "C";
      }

      document.getElementById("res-eyebrow").textContent = failed
        ? "PRESSURE COLLAPSE"
        : "CYCLE COMPLETE";
      document.getElementById("res-title").textContent = failed
        ? "CHAMBER OVERLOAD"
        : "CHAMBER STABILIZED";
      document.getElementById("res-rank").textContent = rank;
      document.getElementById("res-score").textContent = this.score.toLocaleString();
      document.getElementById("res-combo").textContent = `${this.maxCombo}x`;
      document.getElementById("res-acc").textContent = `${acc.toFixed(1)}%`;
      document.getElementById("res-perfect").textContent = this.counts.PERFECT;
      document.getElementById("res-great").textContent = this.counts.GREAT;
      document.getElementById("res-good").textContent = this.counts.GOOD;
      document.getElementById("res-miss").textContent = this.counts.MISS;

      this.setOverlay("overlay-results");
    }

    scheduleAudio(t) {
      const lookahead = 0.12;
      while (this.nextBeatStep < this.chart.totalSteps) {
        const stepTime = this.chart.leadIn + this.nextBeatStep * this.chart.stepSec;
        if (stepTime > t + lookahead) break;

        const audioAt = this.startAudioTime + stepTime;
        const beatInBar = this.nextBeatStep % 8;

        if (beatInBar === 0 || beatInBar === 4) {
          this.audio.playKick(audioAt);
        }
        if (beatInBar === 2 || beatInBar === 6) {
          this.audio.playSnare(audioAt);
        }
        this.audio.playHat(audioAt);

        // Play synth note if chart has a note on this step
        const note = this.chart.notes.find((n) => Math.abs(n.time - stepTime) < 0.005);
        if (note) {
          this.audio.playSynth(audioAt, note.freq, this.chart.stepSec * 0.9);
        }

        this.nextBeatStep++;
      }
    }

    update(dt) {
      this.envTime += dt;

      // Ambient quarry steam
      if (Math.random() < dt * 7) {
        const side = Math.random() < 0.5 ? 0 : 1;
        const x = side === 0 ? 25 + Math.random() * 115 : canvas.width - 140 + Math.random() * 115;
        this.ambientSteam.push({
          x,
          y: canvas.height - 24 - Math.random() * 40,
          vx: (Math.random() - 0.5) * 14,
          vy: -28 - Math.random() * 32,
          r: 10 + Math.random() * 16,
          life: 1.6 + Math.random() * 0.9,
          maxLife: 2.5,
        });
      }
      for (let i = this.ambientSteam.length - 1; i >= 0; i--) {
        const s = this.ambientSteam[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += 10 * dt;
        s.life -= dt;
        if (s.life <= 0) this.ambientSteam.splice(i, 1);
      }

      if (this.state !== "PLAYING") return;

      const t = this.songTime();
      this.scheduleAudio(t);

      // Check missed notes (ignore cleavage planes—they are hazards to avoid)
      for (const n of this.chart.notes) {
        if (!n.hit && !n.missed && t - n.time > HIT_WINDOWS.GOOD) {
          n.missed = true;
          if (!n.isCleavage) {
            this.registerMiss(n.lane);
            if (this.state !== "PLAYING") return;
          }
        }
      }

      // Decay flashes, overdrive & shake
      for (let i = 0; i < 4; i++) {
        this.laneFlash[i] = Math.max(0, this.laneFlash[i] - dt * 4);
      }
      this.shake = Math.max(0, this.shake - dt * 28);
      if (this.overdriveTimer > 0) {
        this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      }
      if (this.shockwave > 0) {
        this.shockwave = Math.max(0, this.shockwave - dt * 2.2);
      }

      // Track pressure trend (increasing vs decreasing)
      const delta = this.pressure - this.prevPressure;
      if (Math.abs(delta) > 0.01) {
        this.pressureTrend = delta > 0 ? 1 : -1;
      } else {
        this.pressureTrend *= 0.92;
      }
      this.prevPressure = this.pressure;

      // Cycle-driven Steam Valve Rhythm Cue (Single or Dual Target Challenge)
      if (!this.cycleCue) {
        this.nextCycleIn -= dt;
        if (this.nextCycleIn <= 0) {
          const isDual = this.selectedTrackIdx >= 1;
          const v1 = Math.floor(Math.random() * 4);
          const targets = new Set([v1]);
          if (isDual) {
            const v2 = (v1 + 1 + Math.floor(Math.random() * 3)) % 4;
            targets.add(v2);
          }
          const dur = this.track ? this.track.valveCueDuration : 2.0;
          const interval = this.track ? this.track.valveCueInterval : 5.5;
          this.cycleCue = { targets, isDual, timer: dur, duration: dur };
          this.nextCycleIn = interval;
          for (const vIdx of targets) {
            const btn = document.querySelector(`.valve-btn[data-valve="${vIdx}"]`);
            if (btn) btn.classList.add("cue");
          }
        }
      } else {
        this.cycleCue.timer -= dt;
        if (this.cycleCue.timer <= 0) {
          const missedIdx = [...this.cycleCue.targets][0] ?? 0;
          this.clearCycleCue();
          this.pressure = Math.max(0, this.pressure - 8);
          this.shake = 5;
          this.spawnFloatingText(missedIdx, "CYCLE MISSED", "#ff3b5c");
          this.updateHUD();
          if (this.pressure <= 0) {
            this.finishGame(true);
            return;
          }
        }
      }
      // Opposite Polarity Bridge check (POS + NEG within 220px)
      const [posB, negB] = this.polarityBlocks;
      const dx = (posB.x + posB.w / 2) - (negB.x + negB.w / 2);
      const dy = (posB.y + posB.h / 2) - (negB.y + negB.h / 2);
      const dist = Math.hypot(dx, dy);
      const isConnected = dist <= 220 && posB.sign !== negB.sign;

      if (isConnected && !this.bridgeActive) {
        this.bridgeActive = true;
        this.bridgesFormed++;
        this.score += 100;
        this.audio.playBridgeSfx();
        this.spawnFloatingText(1, "BRIDGE FORMED +100", "#80ffea");
        this.updateHUD();
      } else if (!isConnected) {
        this.bridgeActive = false;
      }

      if (this.bridgeActive) {
        this.pressure = Math.min(100, this.pressure + 1.5 * dt);
      }

      // Ambient pressure drift on Level 2+
      if (this.track && this.track.pressureDrift > 0) {
        this.pressure = Math.max(0, this.pressure - this.track.pressureDrift * dt);
        if (this.pressure <= 0) {
          this.finishGame(true);
          return;
        }
      }

      const inSafeBand = this.pressure >= 55 && this.pressure <= 85;
      if (inSafeBand && this.activeTrayIdx < this.trays.length) {
        const tray = this.trays[this.activeTrayIdx];
        const rate = this.bridgeActive ? 21 : 14;
        tray.progress = Math.min(100, tray.progress + rate * dt);
        if (tray.progress >= 100 && !tray.done) {
          tray.done = true;
          this.score += 250;
          this.audio.playTraySterilizedSfx();
          this.spawnFloatingText(1, `${tray.id}`, "#2ee59d");
          this.spawnFloatingText(2, "STERILIZED +250", "#00e5ff");
          this.activeTrayIdx++;
          this.updateHUD();
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // Update steam puffs
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const s = this.steamPuffs[i];
        s.y += s.vy * dt;
        s.r += 22 * dt;
        s.life -= dt;
        if (s.life <= 0) this.steamPuffs.splice(i, 1);
      }

      // Update floating texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const f = this.floatingTexts[i];
        f.y -= 42 * dt;
        f.life -= dt;
        if (f.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (this.state === "PLAYING") {
        this.updateHUD();
      }
      if (t >= this.chart.endTime) {
        this.finishGame(false);
      }
    }

    draw() {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      }

      // Volcanic Glass Quarry Environment
      this.drawQuarryEnvironment();

      const laneWidth = 110;
      const totalWidth = laneWidth * 4;
      const startX = (canvas.width - totalWidth) / 2;
      const hitY = 540;

      // Autoclave chamber frame
      ctx.fillStyle = "#0e1018";
      ctx.fillRect(startX - 18, 0, totalWidth + 36, canvas.height);
      ctx.strokeStyle = "#262b3d";
      ctx.lineWidth = 2;
      ctx.strokeRect(startX - 18, -2, totalWidth + 36, canvas.height + 4);

      // Lanes
      for (let i = 0; i < 4; i++) {
        const lx = startX + i * laneWidth;
        ctx.fillStyle = i % 2 === 0 ? "#10121b" : "#131622";
        ctx.fillRect(lx, 0, laneWidth, canvas.height);

        if (this.lanePressed[i] || this.laneFlash[i] > 0) {
          const alpha = Math.max(this.lanePressed[i] ? 0.18 : 0, this.laneFlash[i] * 0.28);
          ctx.fillStyle = i === 0 || i === 3 ? `rgba(255,106,0,${alpha})` : `rgba(0,229,255,${alpha})`;
          ctx.fillRect(lx, 0, laneWidth, canvas.height);
        }

        ctx.strokeStyle = "#202436";
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, canvas.height);
        ctx.stroke();
      }

      // Hit line & Vitric-Edge Autoclave Assembly
      this.drawVitricAssembly(startX, totalWidth, hitY);

      // Receptor pads & key labels
      for (let i = 0; i < 4; i++) {
        const cx = startX + i * laneWidth + laneWidth / 2;
        ctx.strokeStyle = this.lanePressed[i] ? "#ffffff" : LANE_COLORS[i];
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - 38, hitY - 14, 76, 28, 6);
        ctx.stroke();

        ctx.fillStyle = "#8b93ab";
        ctx.font = "bold 14px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(LANE_LABELS[i], cx, hitY + 42);
      }

      // Notes
      if (this.state === "PLAYING" || this.state === "PAUSED") {
        const t = this.state === "PAUSED" ? this.pauseAudioTime - this.startAudioTime : this.songTime();
        const speed = this.track.scrollSpeed;

        for (const n of this.chart.notes) {
          if (n.hit || n.missed) continue;
          const y = hitY - (n.time - t) * speed;
          if (y < -30 || y > canvas.height + 30) continue;

          const cx = startX + n.lane * laneWidth + laneWidth / 2;
          if (n.isCleavage) {
            // Shattering Cleavage Plane hazard
            ctx.save();
            ctx.shadowColor = "#ff2a6d";
            ctx.shadowBlur = 14;
            ctx.strokeStyle = "#ff2a6d";
            ctx.fillStyle = "rgba(255, 42, 109, 0.25)";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx - 42, y + 6);
            ctx.lineTo(cx - 14, y - 10);
            ctx.lineTo(cx + 8, y + 8);
            ctx.lineTo(cx + 42, y - 8);
            ctx.lineTo(cx + 36, y + 10);
            ctx.lineTo(cx - 38, y + 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            continue;
          }

          const color = LANE_COLORS[n.lane];

          ctx.save();
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(cx - 36, y - 11, 72, 22, 6);
          ctx.fill();

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(cx - 24, y - 3, 48, 6);
          ctx.restore();
        }
      }

      // Steam puffs
      for (const s of this.steamPuffs) {
        const a = (s.life / s.maxLife) * 0.28;
        ctx.fillStyle = `rgba(210, 225, 245, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Particles
      for (const p of this.particles) {
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Floating judgement text
      for (const f of this.floatingTexts) {
        ctx.globalAlpha = f.life / f.maxLife;
        ctx.fillStyle = f.color;
        ctx.font = "bold 16px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      // Left-side Pressure / Integrity Gauge, Right-side Sealed Trays & Polarity Blocks
      this.drawPressureGauge(46, 120, 28, 380);
      this.drawSealedTrays();
      this.drawPolarityBlocks();
      this.drawCycleCue();
      if (this.selectedTrackIdx === 0) {
        this.drawObjectives();
      }

      ctx.restore();
    }

    drawPolarityBlocks() {
      // Draw Stable Bridge if opposite polarity blocks are connected
      if (this.bridgeActive) {
        const [posB, negB] = this.polarityBlocks;
        const x1 = posB.x + posB.w / 2;
        const y1 = posB.y + posB.h / 2;
        const x2 = negB.x + negB.w / 2;
        const y2 = negB.y + negB.h / 2;

        ctx.save();
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, "#00e5ff");
        grad.addColorStop(0.5, "#ffffff");
        grad.addColorStop(1, "#ff6a00");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4;
        ctx.shadowColor = "#80ffea";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#80ffea";
        ctx.font = "bold 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("STABLE BRIDGE", (x1 + x2) / 2, (y1 + y2) / 2 - 8);
        ctx.restore();
      }

      for (const b of this.polarityBlocks) {
        ctx.save();
        ctx.fillStyle = b.dragging ? "#1c2236" : "#121521";
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.dragging ? 3 : 2;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = b.dragging ? 18 : 10;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = b.color;
        ctx.font = "bold 12px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(b.label, b.x + b.w / 2, b.y + 23);
        ctx.fillStyle = "#8b93ab";
        ctx.font = "10px Segoe UI, sans-serif";
        ctx.fillText(b.dragging ? "MOVING" : "DRAG", b.x + b.w / 2, b.y + 40);
        ctx.restore();
      }
    }

    drawVitricAssembly(startX, totalWidth, hitY) {
      const activeGlow = this.overdriveTimer > 0 ? "#00e5ff" : "#ff6a00";

      // Crystalline vitric-edge side rails
      ctx.save();
      ctx.strokeStyle = this.overdriveTimer > 0 ? "rgba(0, 229, 255, 0.75)" : "rgba(255, 106, 0, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(startX - 10, 0);
      ctx.lineTo(startX - 10, canvas.height);
      ctx.moveTo(startX + totalWidth + 10, 0);
      ctx.lineTo(startX + totalWidth + 10, canvas.height);
      ctx.stroke();

      // Mechanical autoclave clamps at the hit zone
      const clampOffset = this.lanePressed.some(Boolean) ? 4 : 0;
      ctx.fillStyle = "#1a1f30";
      ctx.strokeStyle = activeGlow;
      ctx.lineWidth = 2;

      // Left clamp
      ctx.beginPath();
      ctx.roundRect(startX - 28 + clampOffset, hitY - 22, 18, 44, 4);
      ctx.fill();
      ctx.stroke();

      // Right clamp
      ctx.beginPath();
      ctx.roundRect(startX + totalWidth + 10 - clampOffset, hitY - 22, 18, 44, 4);
      ctx.fill();
      ctx.stroke();

      // Vitric-edge energy conduit across hit line
      ctx.shadowColor = activeGlow;
      ctx.shadowBlur = this.overdriveTimer > 0 ? 18 : 8;
      ctx.strokeStyle = activeGlow;
      ctx.lineWidth = this.overdriveTimer > 0 ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(startX, hitY);
      ctx.lineTo(startX + totalWidth, hitY);
      ctx.stroke();

      // Expanding Vitric Shockwave
      if (this.shockwave > 0) {
        const radius = (1 - this.shockwave) * 320;
        ctx.strokeStyle = `rgba(0, 229, 255, ${this.shockwave * 0.85})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(startX + totalWidth / 2, hitY, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawQuarryEnvironment() {
      const w = canvas.width;
      const h = canvas.height;
      const pulse = 0.65 + 0.35 * Math.sin(this.envTime * 2.2);

      // Deep volcanic cavern gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, "#07070c");
      bgGrad.addColorStop(0.65, "#110d14");
      bgGrad.addColorStop(1, "#240d08");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Glowing lava pool at the base of the quarry
      const lavaGrad = ctx.createLinearGradient(0, h - 70, 0, h);
      lavaGrad.addColorStop(0, "rgba(255, 80, 0, 0)");
      lavaGrad.addColorStop(0.55, `rgba(255, 72, 0, ${0.28 * pulse})`);
      lavaGrad.addColorStop(1, `rgba(255, 140, 20, ${0.75 * pulse})`);
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(0, h - 70, w, 70);

      // Jagged obsidian quarry cliffs (left & right)
      ctx.fillStyle = "#0b0c12";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(145, 0);
      ctx.lineTo(120, 140);
      ctx.lineTo(155, 290);
      ctx.lineTo(115, 450);
      ctx.lineTo(150, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w - 145, 0);
      ctx.lineTo(w - 115, 160);
      ctx.lineTo(w - 155, 320);
      ctx.lineTo(w - 120, 470);
      ctx.lineTo(w - 150, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Glowing lava fissures in quarry walls
      ctx.strokeStyle = `rgba(255, 94, 0, ${0.45 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 520);
      ctx.lineTo(72, 460);
      ctx.lineTo(115, 450);
      ctx.moveTo(w - 18, 500);
      ctx.lineTo(w - 78, 440);
      ctx.lineTo(w - 120, 470);
      ctx.stroke();

      // Dark obsidian platforms with glassy specular edges
      const platforms = [
        { x: 10, y: 210, pw: 122, ph: 18 },
        { x: 22, y: 370, pw: 112, ph: 16 },
        { x: w - 132, y: 180, pw: 122, ph: 18 },
        { x: w - 134, y: 345, pw: 112, ph: 16 },
        { x: w - 142, y: 505, pw: 126, ph: 18 },
      ];
      for (const p of platforms) {
        ctx.fillStyle = "#141622";
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.pw, p.ph, 4);
        ctx.fill();

        // Glassy obsidian rim highlight
        ctx.strokeStyle = "rgba(130, 175, 220, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + 4, p.y + 1);
        ctx.lineTo(p.x + p.pw - 4, p.y + 1);
        ctx.stroke();
      }

      // Ambient rising steam
      for (const s of this.ambientSteam) {
        const a = Math.max(0, (s.life / s.maxLife) * 0.16);
        ctx.fillStyle = `rgba(205, 220, 240, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing volcanic embers rising from the lava pool
      for (let i = 0; i < 10; i++) {
        const ex = ((i * 83 + this.envTime * 18) % w);
        const ey = h - ((this.envTime * (28 + (i % 4) * 10) + i * 67) % 260);
        const alpha = Math.max(0, 1 - (h - ey) / 260) * 0.65;
        ctx.fillStyle = `rgba(255, 130, 30, ${alpha})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawPressureGauge(x, y, w, h) {
      ctx.fillStyle = "#12141f";
      ctx.strokeStyle = "#2b3044";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      const fillH = (this.pressure / 100) * (h - 8);
      const grad = ctx.createLinearGradient(0, y + h, 0, y);
      grad.addColorStop(0, "#ff3b5c");
      grad.addColorStop(0.5, "#ff6a00");
      grad.addColorStop(1, "#00e5ff");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 4, y + h - 4 - fillH, w - 8, fillH, 5);
      ctx.fill();

      // Safe Pressure Band markers (55% - 85%)
      const bandTop = y + h - (0.85 * (h - 8)) - 4;
      const bandBot = y + h - (0.55 * (h - 8)) - 4;
      ctx.strokeStyle = "#2ee59d";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 3, bandTop, w + 6, bandBot - bandTop);

      ctx.fillStyle = "#8b93ab";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("PRESSURE", x + w / 2, y - 12);
      ctx.fillStyle = "#eef1f8";
      ctx.fillText(`${Math.round(this.pressure)}%`, x + w / 2, y + h + 20);

      // Increasing / Decreasing Pressure Indicator
      if (this.pressureTrend > 0.15) {
        ctx.fillStyle = "#2ee59d";
        ctx.font = "bold 12px Consolas, monospace";
        ctx.fillText("▲ +PSI", x + w / 2, y + h + 38);
      } else if (this.pressureTrend < -0.15) {
        ctx.fillStyle = "#ff3b5c";
        ctx.font = "bold 12px Consolas, monospace";
        ctx.fillText("▼ -PSI", x + w / 2, y + h + 38);
      } else {
        ctx.fillStyle = "#8b93ab";
        ctx.font = "bold 11px Consolas, monospace";
        ctx.fillText("● STEADY", x + w / 2, y + h + 38);
      }
    }

    drawSealedTrays() {
      const rx = canvas.width - 118;
      const ry = 120;
      const rw = 96;
      const inSafeBand = this.pressure >= 55 && this.pressure <= 85;

      ctx.save();
      ctx.fillStyle = "#8b93ab";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("SEALED TRAYS", rx + rw / 2, ry - 12);

      this.trays.forEach((tray, i) => {
        const ty = ry + i * 62;
        const isActive = i === this.activeTrayIdx;
        ctx.fillStyle = "#12141f";
        ctx.strokeStyle = tray.done
          ? "#2ee59d"
          : isActive && inSafeBand
          ? "#00e5ff"
          : "#2b3044";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(rx, ty, rw, 52, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = tray.done ? "#2ee59d" : "#eef1f8";
        ctx.font = "bold 11px Consolas, monospace";
        ctx.fillText(tray.id, rx + rw / 2, ty + 18);

        // Progress bar
        ctx.fillStyle = "#0a0c14";
        ctx.fillRect(rx + 10, ty + 25, rw - 20, 7);
        ctx.fillStyle = tray.done ? "#2ee59d" : inSafeBand ? "#00e5ff" : "#ff6a00";
        ctx.fillRect(rx + 10, ty + 25, ((rw - 20) * tray.progress) / 100, 7);

        ctx.fillStyle = tray.done ? "#2ee59d" : isActive ? (inSafeBand ? "#00e5ff" : "#ff6a00") : "#8b93ab";
        ctx.font = "9px Consolas, monospace";
        const status = tray.done ? "STERILIZED" : isActive ? (inSafeBand ? "STERILIZING" : "OUT OF BAND") : "QUEUED";
        ctx.fillText(status, rx + rw / 2, ty + 45);
      });
      ctx.restore();
    }

    drawCycleCue() {
      if (!this.cycleCue) return;
      const { targets, isDual, timer, duration } = this.cycleCue;
      const pct = Math.max(0, timer / duration);
      const cx = canvas.width / 2;
      const cy = 62;
      const labelList = [...targets].map((v) => `[${v + 1}]`).join(" + ");

      ctx.save();
      ctx.fillStyle = "rgba(15, 17, 28, 0.92)";
      ctx.strokeStyle = isDual ? "#00e5ff" : "#ff6a00";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 125, cy - 22, 250, 44, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isDual ? "#80ffea" : "#ffb37a";
      ctx.font = "bold 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(isDual ? `DUAL CUE: PRESS ${labelList}` : `CYCLE CUE: PRESS ${labelList}`, cx, cy - 2);

      // Countdown bar
      ctx.fillStyle = "#1d2030";
      ctx.fillRect(cx - 100, cy + 8, 200, 6);
      ctx.fillStyle = pct < 0.35 ? "#ff3b5c" : "#ff6a00";
      ctx.fillRect(cx - 100, cy + 8, 200 * pct, 6);
      ctx.restore();
    }

    drawObjectives() {
      const sterilizedCount = this.trays.filter((t) => t.done).length;
      const trayDone = sterilizedCount >= 3;
      const bridgeDone = this.bridgesFormed >= 1;

      ctx.save();
      ctx.fillStyle = "rgba(15, 17, 28, 0.88)";
      ctx.strokeStyle = "#2b3044";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(14, 16, 146, 68, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ff6a00";
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText("LVL 1 OBJECTIVES", 22, 32);

      ctx.fillStyle = trayDone ? "#2ee59d" : "#eef1f8";
      ctx.font = "10px Consolas, monospace";
      ctx.fillText(`${trayDone ? "[✓]" : "[ ]"} Trays: ${sterilizedCount}/3`, 22, 50);

      ctx.fillStyle = bridgeDone ? "#2ee59d" : "#eef1f8";
      ctx.fillText(`${bridgeDone ? "[✓]" : "[ ]"} Bridge: ${Math.min(1, this.bridgesFormed)}/1`, 22, 68);
      ctx.restore();
    }

    loop(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
      this.lastTime = timestamp;

      this.update(dt);
      this.draw();
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  new Game();
})();
