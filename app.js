/* ==========================================================================
   EL HILO ROJO DEL DESTINO — EXPERIENCIA INTERACTIVA & MUSICAL (iOS / MÓVIL)
   ==========================================================================
   Personalización rápida: Edita libremente el objeto CONFIG de abajo.
   ========================================================================== */

const CONFIG = {
  // 1. Datos de la persona especial
  personName: "Flor Angelina",
  // En pantallas móviles verticales (< 560px) se apila automáticamente en 2 líneas ("Flor" / "Angelina") para máxima nitidez
  calligraphicPhrase: "Flor Angelina",

  // 2. Configuración de la canción (sincronizada con Amtrak - Los Retros, ~2:57)
  audio: {
    src: "musica.mp3",
    fallbackSrc: "Amtrak - Los Retros [Letra sub español].mp3",
    fadeInSeconds: 2.6,
    targetVolume: 0.92,
    fallbackDurationSeconds: 177.2, // 02:57
  },

  // 3. Configuración del recuerdo en video dentro de la carta
  video: {
    enabled: true,
    src: "video.mp4",
    fallbackSrc: "WhatsApp Video 2026-12-16 at 5.22.59 PM.mp4",
    caption: "Al final del hilo, siempre tu sonrisa",
    playbackRate: 0.78, // Cámara ligeramente suave y soñadora
    // Orientación en grados (-90, 0, 90, 180) para enderezar el clip vertical/horizontal
    rotationDeg: -90,
  },

  // 4. Textos narrativos y carta completa
  texts: {
    topWhisper: "El Hilo Rojo del Destino",
    introForPrefix: "Para",
    introButton: "Toca para comenzar",

    // Escena 1: El Hilo Rojo
    phase1: "Dicen que un hilo rojo une a dos personas.",
    phase1Hint: "Arrástralo con el dedo",
    phase2: "Se puede estirar.",
    phase3: "Nunca se rompe.",

    // Escena 2: Transformación caligráfica
    scene2Above: "El mío siempre llega hasta ti.",
    scene2Hint: "Acaricia las luces",

    // Escena 3: El Pergamino y el Lazo
    scene3PullHint: "Jala el hilo",

    // Escena 4: La Carta
    letterTitle: "Para mi señorita",
    letterSubtitle: "Flor Angelina",
    letterParagraphs: [
      "A veces me quedo pensando en cuántas vueltas tuvo que dar este hilo antes de encontrarnos. Se perdió en sitios equivocados, se tensó con el tiempo y se estiró más allá de lo que imaginé que soportaría. Pero jamás se rompió, y ahora todo tiene sentido: siempre estuvo atado a ti, guiándome en silencio hasta tu vida.",
      "Me da una paz enorme saber que, después de tanto recorrido, por fin coincidimos. Y quiero que guardes esta certeza contigo: si alguna vez la vida nos enreda o los días se vuelven complicados, aquí voy a estar. Sin prisa, sin miedo y sin soltarte, cuidando este hilo que nos une como una de las cosas más valiosas que tengo.",
    ],
    letterSignoff: "Con todo mi amor, siempre contigo",
    replayButton: "Volver a vivirlo",
  },

  // 5. Línea de tiempo sincronizada con los momentos musicales de la canción (segundos)
  //    Todo el recorrido está calibrado para durar exactamente lo que dura la canción (~177s).
  TIMELINE: {
    phase1At: 0.7,              // Guitarra inicial: aparece la frase 1
    phase2At: 18.0,             // Entrada suave hacia el primer verso ("Se puede estirar.")
    phase3At: 31.5,             // Segunda mitad del verso ("For time has proved..." -> "Nunca se rompe.")
    scene2TransformAt: 44.0,    // Clímax del 1er Coro ("Will we ever find..."): el hilo se vuelve partículas -> "Flor Angelina"
    allowEarlyTransformAfter: 37.5, // Si el usuario ya estiró las 3 fases e insiste cerca del coro, permite adelantar suavemente
    scene3ScrollAt: 67.0,       // Interludio instrumental de guitarra (01:07): las partículas convergen y revelan el pergamino
    autoUntieScrollAt: 87.0,    // Inicio del 2do verso (01:27 "One kiss from you..."): si no ha jalado el lazo, se desata solo
    letterFinishBeforeEnd: 25.0,// La última palabra de la carta termina ~25s antes del final (02:32, entrada del Coro Final)
    videoDelayAfterLetter: 1.4, // Segundos tras la última palabra para revelar el video recuerdo en pleno Coro Final
    footerDelayAfterVideo: 11.5,// Segundos tras el video para mostrar el sello del corazón y cierre junto al acorde final (02:47–02:55)
  },
};

/* ==========================================================================
   MOTOR INTERACTIVO, AUDIO REACTIVO Y FÍSICA VERLET
   ========================================================================== */
(() => {
  "use strict";

  // Referencias del DOM
  const canvas = document.getElementById("fate-canvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const audioEl = document.getElementById("bg-audio");
  const audioToggleBtn = document.getElementById("audio-toggle");
  const introOverlay = document.getElementById("intro-overlay");
  const startBtn = document.getElementById("start-btn");
  const narrativeLayer = document.getElementById("narrative-layer");
  const narrativePhrase = document.getElementById("narrative-phrase");
  const hintWrap = document.getElementById("hint-wrap");
  const hintGesture = document.getElementById("hint-gesture");
  const interactionHint = document.getElementById("interaction-hint");
  const scrollStage = document.getElementById("scroll-stage");
  const parchmentWrapper = document.getElementById("parchment-wrapper");
  const scrollContent = document.getElementById("parchment-scroll-content");
  const silkRibbon = document.getElementById("silk-ribbon-assembly");
  const pullTailPath = document.getElementById("pull-tail-path");
  const pullTailSheen = document.getElementById("pull-tail-sheen");
  const letterTitleEl = document.getElementById("letter-title");
  const letterSubEl = document.getElementById("letter-recipient-sub");
  const letterParagraphsEl = document.getElementById("letter-paragraphs");
  const memoryKeepsake = document.getElementById("memory-keepsake");
  const memoryViewport = document.getElementById("memory-viewport");
  const memoryVideo = document.getElementById("memory-video");
  const memoryCaption = document.getElementById("memory-caption");
  const letterFooter = document.getElementById("letter-footer");
  const replayBtn = document.getElementById("replay-btn");
  const filamentFill = document.getElementById("song-filament-fill");

  // Inicialización de textos desde CONFIG
  document.getElementById("top-dedication").textContent = CONFIG.texts.topWhisper;
  document.getElementById("intro-recipient").textContent = `${CONFIG.texts.introForPrefix} ${CONFIG.personName}`;
  document.getElementById("start-btn-label").textContent = CONFIG.texts.introButton;
  document.getElementById("scroll-pull-text").textContent = CONFIG.texts.scene3PullHint;
  letterTitleEl.textContent = CONFIG.texts.letterTitle;
  letterSubEl.textContent = CONFIG.texts.letterSubtitle;
  memoryCaption.textContent = CONFIG.video.caption;
  document.getElementById("letter-signoff").textContent = CONFIG.texts.letterSignoff;
  document.getElementById("replay-btn-label").textContent = CONFIG.texts.replayButton;

  // Configuración de rotación del video
  if (CONFIG.video.rotationDeg === 0) {
    memoryViewport.classList.add("is-native-portrait");
  } else {
    document.documentElement.style.setProperty("--video-rot", `${CONFIG.video.rotationDeg}deg`);
  }

  // Carga resiliente de audio y video con ruta principal + respaldo
  function setupMediaWithFallback(el, primarySrc, fallbackSrc) {
    let triedFallback = false;
    el.src = primarySrc;
    el.addEventListener("error", () => {
      if (!triedFallback && fallbackSrc && fallbackSrc !== primarySrc) {
        triedFallback = true;
        el.src = fallbackSrc;
        el.load();
      }
    });
  }

  setupMediaWithFallback(audioEl, CONFIG.audio.src, CONFIG.audio.fallbackSrc);
  if (CONFIG.video.enabled) {
    setupMediaWithFallback(memoryVideo, CONFIG.video.src, CONFIG.video.fallbackSrc);
  }

  // --------------------------------------------------------------------------
  // DIMENSIONES RETINA & SPRITES PRE-RENDERIZADOS (60 FPS EN iOS SAFARI)
  // --------------------------------------------------------------------------
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2.75);
  let isMobile = vw < 600;

  function createGlowSprite(size, stops) {
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const r = size / 2;
    const g = octx.createRadialGradient(r, r, 0, r, r, r);
    for (const [pos, col] of stops) {
      g.addColorStop(pos, col);
    }
    octx.fillStyle = g;
    octx.fillRect(0, 0, size, size);
    return off;
  }

  const sprites = {
    rubyBokeh: createGlowSprite(96, [
      [0, "rgba(255, 64, 100, 0.55)"],
      [0.42, "rgba(210, 18, 56, 0.24)"],
      [1, "rgba(120, 6, 28, 0)"],
    ]),
    goldBokeh: createGlowSprite(96, [
      [0, "rgba(255, 224, 165, 0.52)"],
      [0.4, "rgba(234, 179, 88, 0.2)"],
      [1, "rgba(140, 90, 20, 0)"],
    ]),
    sparkRuby: createGlowSprite(48, [
      [0, "rgba(255, 245, 248, 0.98)"],
      [0.25, "rgba(255, 70, 108, 0.85)"],
      [0.62, "rgba(215, 16, 54, 0.32)"],
      [1, "rgba(130, 5, 28, 0)"],
    ]),
    sparkGold: createGlowSprite(48, [
      [0, "rgba(255, 252, 240, 0.98)"],
      [0.28, "rgba(250, 212, 138, 0.85)"],
      [0.65, "rgba(217, 130, 43, 0.28)"],
      [1, "rgba(120, 60, 10, 0)"],
    ]),
  };

  // --------------------------------------------------------------------------
  // ESTADO GLOBAL DE LA EXPERIENCIA
  // --------------------------------------------------------------------------
  const STATE = {
    started: false,
    scene: 0, // 0: Intro, 1: Hilo Rojo, 2: Nombre en Partículas, 3: Pergamino Cerrado, 4: Carta Abierta
    threadPhase: 0, // 1, 2, 3
    phaseChangedAt: 0,
    stretchAccum: 0,
    maxStretchRatio: 0,
    dragCount: 0,
    elapsedFallback: 0,
    startPerfTime: 0,
    isMuted: false,
    audioEnergy: 0,
    audioBass: 0,
    pointer: {
      active: false,
      id: null,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      grabbedIdx: -1,
    },
    scene2StartTime: 0,
    scene3StartTime: 0,
    scene4StartTime: 0,
    letterWordSpans: [],
    letterSchedule: [],
    videoRevealed: false,
    footerRevealed: false,
    lastManualScrollAt: 0,
  };

  // --------------------------------------------------------------------------
  // WEB AUDIO API (ANALYSER NODE + DESBLOQUEO SAFARI iOS + FADE IN)
  // --------------------------------------------------------------------------
  let audioCtx = null;
  let analyser = null;
  let gainNode = null;
  let freqData = null;
  let webAudioConnected = false;
  let fadeInterval = null;

  function unlockAndPlayAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass && !audioCtx) {
      try {
        audioCtx = new AudioContextClass();
      } catch (_) {
        audioCtx = null;
      }
    }

    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    // Conectar AnalyserNode cuando se sirve por HTTP/HTTPS (evita bloqueo CORS en file://)
    if (audioCtx && !webAudioConnected && window.location.protocol !== "file:") {
      try {
        const source = audioCtx.createMediaElementSource(audioEl);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.82;
        gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);

        source.connect(analyser);
        analyser.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        freqData = new Uint8Array(analyser.frequencyBinCount);
        webAudioConnected = true;
      } catch (_) {
        webAudioConnected = false;
      }
    }

    // Preparar también el elemento de video dentro del mismo gesto táctil de iOS
    if (CONFIG.video.enabled && memoryVideo) {
      memoryVideo.muted = true;
      memoryVideo.playbackRate = CONFIG.video.playbackRate || 0.8;
      memoryVideo.load();
    }

    // Reproducir audio con fade-in suave
    audioEl.currentTime = 0;
    audioEl.muted = false;
    audioEl.volume = webAudioConnected ? CONFIG.audio.targetVolume : 0.01;

    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.catch(() => {
        // Si fallara por cualquier restricción, mantenemos reloj interno fluido
      });
    }

    if (webAudioConnected && gainNode && audioCtx) {
      gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(
        CONFIG.audio.targetVolume,
        audioCtx.currentTime + CONFIG.audio.fadeInSeconds
      );
    } else {
      clearInterval(fadeInterval);
      const steps = 32;
      const stepMs = (CONFIG.audio.fadeInSeconds * 1000) / steps;
      let cur = 0;
      fadeInterval = setInterval(() => {
        cur++;
        const ratio = Math.min(1, cur / steps);
        if (!STATE.isMuted) {
          audioEl.volume = ratio * CONFIG.audio.targetVolume;
        }
        if (ratio >= 1) clearInterval(fadeInterval);
      }, stepMs);
    }
  }

  function getExperienceTime(nowPerf) {
    if (!STATE.started) return 0;
    if (!audioEl.paused && !isNaN(audioEl.currentTime) && audioEl.currentTime > 0.05) {
      STATE.elapsedFallback = audioEl.currentTime;
      return audioEl.currentTime;
    }
    return (nowPerf - STATE.startPerfTime) / 1000;
  }

  function getSongDuration() {
    if (audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 30) {
      return audioEl.duration;
    }
    return CONFIG.audio.fallbackDurationSeconds;
  }

  function updateAudioReactivity(t) {
    if (webAudioConnected && analyser && freqData && !audioEl.paused && !STATE.isMuted) {
      analyser.getByteFrequencyData(freqData);
      let bassSum = 0;
      let midSum = 0;
      const bassBins = 10;
      const midBins = 36;
      for (let i = 0; i < bassBins; i++) bassSum += freqData[i];
      for (let i = bassBins; i < bassBins + midBins; i++) midSum += freqData[i];

      const rawBass = bassSum / (bassBins * 255);
      const rawMid = midSum / (midBins * 255);
      const combined = rawBass * 0.65 + rawMid * 0.35;

      STATE.audioBass += (rawBass - STATE.audioBass) * 0.22;
      STATE.audioEnergy += (combined - STATE.audioEnergy) * 0.18;
    } else if (STATE.started && !STATE.isMuted) {
      // Envolvente armónica de respaldo calibrada al pulso (~76 BPM) y coros de Amtrak
      const beat = 0.5 + 0.5 * Math.sin(t * ((76 / 60) * Math.PI * 2));
      const inChorus =
        (t >= 44 && t <= 63) || (t >= 109 && t <= 172) ? 0.28 : t >= 11 ? 0.14 : 0.06;
      const target = 0.16 + inChorus + beat * 0.22;
      STATE.audioBass += (target - STATE.audioBass) * 0.12;
      STATE.audioEnergy += (target * 0.9 - STATE.audioEnergy) * 0.12;
    } else {
      STATE.audioBass *= 0.92;
      STATE.audioEnergy *= 0.92;
    }

    document.documentElement.style.setProperty(
      "--audio-pulse",
      STATE.audioEnergy.toFixed(3)
    );
  }

  // Botón minimalista Mute / Play
  audioToggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    STATE.isMuted = !STATE.isMuted;
    audioToggleBtn.classList.toggle("is-muted", STATE.isMuted);
    if (STATE.isMuted) {
      audioEl.muted = true;
      if (webAudioConnected && gainNode && audioCtx) {
        gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
      }
    } else {
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      audioEl.muted = false;
      if (audioEl.paused && STATE.started) audioEl.play().catch(() => {});
      if (webAudioConnected && gainNode && audioCtx) {
        gainNode.gain.setTargetAtTime(CONFIG.audio.targetVolume, audioCtx.currentTime, 0.12);
      } else {
        audioEl.volume = CONFIG.audio.targetVolume;
      }
    }
  });

  // --------------------------------------------------------------------------
  // PARTÍCULAS BOKEH DE FONDO (POLVO DE LUZ RUBÍ Y DORADO)
  // --------------------------------------------------------------------------
  let bokehList = [];

  function initBokeh() {
    const count = isMobile ? 32 : 52;
    bokehList = [];
    for (let i = 0; i < count; i++) {
      const isGold = Math.random() < 0.34;
      bokehList.push({
        x: Math.random() * vw,
        y: Math.random() * vh,
        r: (isMobile ? 16 : 22) + Math.random() * (isMobile ? 38 : 54),
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.12 - Math.random() * 0.28,
        alpha: 0.12 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.016,
        sprite: isGold ? sprites.goldBokeh : sprites.rubyBokeh,
      });
    }
  }

  function drawBokeh(t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const pulseBoost = 1 + STATE.audioBass * 0.42;

    for (let i = 0; i < bokehList.length; i++) {
      const b = bokehList[i];
      b.x += b.vx + Math.sin(t * 0.4 + b.phase) * 0.12;
      b.y += b.vy * pulseBoost;
      b.phase += b.speed;

      if (b.y < -b.r) {
        b.y = vh + b.r;
        b.x = Math.random() * vw;
      }
      if (b.x < -b.r) b.x = vw + b.r;
      if (b.x > vw + b.r) b.x = -b.r;

      const breath = 0.68 + 0.32 * Math.sin(b.phase);
      ctx.globalAlpha = Math.min(0.85, b.alpha * breath * pulseBoost);
      const size = b.r * 2 * (0.94 + STATE.audioEnergy * 0.18);
      ctx.drawImage(b.sprite, b.x - size / 2, b.y - size / 2, size, size);
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // ESCENA 1: FÍSICA DE CUERDA VERLET (EL HILO ROJO DEL DESTINO)
  // --------------------------------------------------------------------------
  const ROPE_NODES = 42;
  let rope = [];
  let ropeRestSegment = 20;
  let sparks = [];

  function initRope() {
    rope = [];
    const margin = 26;
    const totalW = vw + margin * 2;
    ropeRestSegment = (totalW / (ROPE_NODES - 1)) * 1.015;
    const centerY = vh * 0.53;

    for (let i = 0; i < ROPE_NODES; i++) {
      const u = i / (ROPE_NODES - 1);
      const x = -margin + u * totalW;
      const sag = Math.sin(u * Math.PI) * (isMobile ? 22 : 30);
      const y = centerY + sag;
      rope.push({
        x,
        y,
        oldX: x,
        oldY: y,
        pinned: i === 0 || i === ROPE_NODES - 1,
      });
    }
  }

  function spawnSpark(x, y, vx = 0, vy = 0, goldChance = 0.32, scale = 1) {
    const maxSparks = isMobile ? 110 : 180;
    if (sparks.length >= maxSparks) return;
    const isGold = Math.random() < goldChance;
    sparks.push({
      x,
      y,
      vx: vx * 0.18 + (Math.random() - 0.5) * 1.7,
      vy: vy * 0.18 + (Math.random() - 0.62) * 1.8,
      size: (5 + Math.random() * 10) * scale,
      life: 1,
      decay: 0.013 + Math.random() * 0.018,
      sprite: isGold ? sprites.sparkGold : sprites.sparkRuby,
    });
  }

  function updateRopePhysics(t) {
    const margin = 26;
    const baseLeftY = vh * 0.53 + Math.sin(t * 1.1) * 8;
    const baseRightY = vh * 0.53 + Math.cos(t * 0.95) * 8;

    rope[0].x = -margin;
    rope[0].y = baseLeftY;
    rope[ROPE_NODES - 1].x = vw + margin;
    rope[ROPE_NODES - 1].y = baseRightY;

    const damping = 0.972;
    const gravity = 0.085;
    const musicWave = (0.08 + STATE.audioBass * 0.35);

    for (let i = 1; i < ROPE_NODES - 1; i++) {
      const p = rope[i];
      const vx = (p.x - p.oldX) * damping;
      const vy = (p.y - p.oldY) * damping;
      p.oldX = p.x;
      p.oldY = p.y;

      const u = i / (ROPE_NODES - 1);
      const breeze = Math.sin(t * 2.1 + u * Math.PI * 3) * musicWave;
      p.x += vx;
      p.y += vy + gravity + breeze;
    }

    // Interacción elástica sedosa con el dedo / cursor
    if (STATE.pointer.active && STATE.scene === 1) {
      if (STATE.pointer.grabbedIdx === -1) {
        let bestDist = Infinity;
        let bestIdx = Math.floor(ROPE_NODES / 2);
        for (let i = 3; i < ROPE_NODES - 3; i++) {
          const dx = rope[i].x - STATE.pointer.x;
          const dy = rope[i].y - STATE.pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        // Radio generoso en móvil para que atrapar el hilo se sienta natural e inmediato
        if (bestDist < Math.max(130, vh * 0.22)) {
          STATE.pointer.grabbedIdx = bestIdx;
          STATE.dragCount++;
          hintWrap.classList.add("is-faded");
        }
      }

      if (STATE.pointer.grabbedIdx !== -1) {
        const gIdx = STATE.pointer.grabbedIdx;
        const gp = rope[gIdx];
        gp.x += (STATE.pointer.x - gp.x) * 0.46;
        gp.y += (STATE.pointer.y - gp.y) * 0.46;

        // Micro-partículas desprendiéndose al arrastrar el hilo
        if (Math.random() < 0.78) {
          spawnSpark(
            gp.x + (Math.random() - 0.5) * 10,
            gp.y + (Math.random() - 0.5) * 10,
            STATE.pointer.vx,
            STATE.pointer.vy,
            0.38,
            1.15
          );
        }
      }
    }

    // Relajación de restricciones (11 iteraciones para tacto de seda elástica)
    const iterations = 11;
    for (let k = 0; k < iterations; k++) {
      for (let i = 0; i < ROPE_NODES - 1; i++) {
        const p1 = rope[i];
        const p2 = rope[i + 1];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - ropeRestSegment) / dist;

        if (!p1.pinned && !p2.pinned) {
          p1.x += dx * 0.5 * diff;
          p1.y += dy * 0.5 * diff;
          p2.x -= dx * 0.5 * diff;
          p2.y -= dy * 0.5 * diff;
        } else if (p1.pinned) {
          p2.x -= dx * diff;
          p2.y -= dy * diff;
        } else if (p2.pinned) {
          p1.x += dx * diff;
          p1.y += dy * diff;
        }
      }

      // Re-anclar suavemente el nodo tomado por el dedo
      if (STATE.pointer.active && STATE.pointer.grabbedIdx !== -1) {
        const gp = rope[STATE.pointer.grabbedIdx];
        gp.x += (STATE.pointer.x - gp.x) * 0.35;
        gp.y += (STATE.pointer.y - gp.y) * 0.35;
      }
    }

    // Medir longitud total actual del hilo para calcular estiramiento real
    let currentLen = 0;
    for (let i = 0; i < ROPE_NODES - 1; i++) {
      currentLen += Math.hypot(rope[i + 1].x - rope[i].x, rope[i + 1].y - rope[i].y);
    }
    const baseLen = ropeRestSegment * (ROPE_NODES - 1);
    const stretchRatio = Math.max(0, (currentLen - baseLen) / baseLen);
    STATE.maxStretchRatio = Math.max(STATE.maxStretchRatio, stretchRatio);

    if (STATE.pointer.active && STATE.pointer.grabbedIdx !== -1 && stretchRatio > 0.03) {
      STATE.stretchAccum += stretchRatio * 0.045;
    }

    // Micro-partículas sutiles respirando a lo largo del hilo con la música
    if (Math.random() < 0.24 + STATE.audioBass * 0.5) {
      const rIdx = 3 + Math.floor(Math.random() * (ROPE_NODES - 6));
      spawnSpark(rope[rIdx].x, rope[rIdx].y, 0, -0.4, 0.25, 0.85);
    }

    return stretchRatio;
  }

  function strokeSmoothRopePath() {
    ctx.beginPath();
    ctx.moveTo(rope[0].x, rope[0].y);
    for (let i = 1; i < ROPE_NODES - 2; i++) {
      const xc = (rope[i].x + rope[i + 1].x) * 0.5;
      const yc = (rope[i].y + rope[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(rope[i].x, rope[i].y, xc, yc);
    }
    const n = ROPE_NODES;
    ctx.quadraticCurveTo(rope[n - 2].x, rope[n - 2].y, rope[n - 1].x, rope[n - 1].y);
  }

  function drawRope(stretchRatio) {
    const pulse = STATE.audioBass;
    const tensionGlow = Math.min(1, stretchRatio * 2.4);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "lighter";

    // Capa 1: Halo exterior rubí cinematográfico
    strokeSmoothRopePath();
    ctx.strokeStyle = `rgba(220, 18, 58, ${0.18 + pulse * 0.18 + tensionGlow * 0.16})`;
    ctx.lineWidth = 20 + pulse * 10 + tensionGlow * 8;
    ctx.stroke();

    // Capa 2: Brillo neón carmesí medio
    strokeSmoothRopePath();
    ctx.strokeStyle = `rgba(255, 35, 74, ${0.46 + pulse * 0.22 + tensionGlow * 0.2})`;
    ctx.lineWidth = 8.2 + pulse * 3.5 + tensionGlow * 2.5;
    ctx.stroke();

    // Capa 3: Hebra de seda roja intensa
    ctx.globalCompositeOperation = "source-over";
    strokeSmoothRopePath();
    ctx.strokeStyle = "#ff2048";
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Capa 4: Filamento incandescente central (blanco-rosado / dorado al tensarse)
    ctx.globalCompositeOperation = "lighter";
    strokeSmoothRopePath();
    ctx.strokeStyle =
      tensionGlow > 0.35
        ? `rgba(255, 232, 195, ${0.72 + tensionGlow * 0.25})`
        : `rgba(255, 214, 224, ${0.65 + pulse * 0.25})`;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Halo sutil bajo el dedo cuando se sostiene el hilo
    if (STATE.pointer.active && STATE.pointer.grabbedIdx !== -1) {
      const gp = rope[STATE.pointer.grabbedIdx];
      const haloSize = 58 + tensionGlow * 28;
      ctx.globalAlpha = 0.65;
      ctx.drawImage(sprites.sparkGold, gp.x - haloSize / 2, gp.y - haloSize / 2, haloSize, haloSize);
    }

    ctx.restore();
  }

  function updateAndDrawSparks() {
    if (!sparks.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy -= 0.012; // Flotación etérea hacia arriba
      s.vx *= 0.985;
      s.life -= s.decay;

      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      const sz = s.size * (0.6 + s.life * 0.5);
      ctx.drawImage(s.sprite, s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // TRANSICIÓN SUAVE DE FRASES NARRATIVAS
  // --------------------------------------------------------------------------
  let currentPhraseText = "";
  let phraseSwapTimer = null;

  function setNarrativePhrase(newText, hintText = null, showGesture = false) {
    if (newText === currentPhraseText) return;
    currentPhraseText = newText;

    clearTimeout(phraseSwapTimer);
    narrativePhrase.classList.remove("is-visible");

    phraseSwapTimer = setTimeout(() => {
      narrativePhrase.textContent = newText;
      narrativePhrase.classList.add("is-visible");

      if (hintText !== null) {
        interactionHint.textContent = hintText;
        hintGesture.style.display = showGesture ? "block" : "none";
        if (hintText) {
          hintWrap.classList.remove("is-faded");
        } else {
          hintWrap.classList.add("is-faded");
        }
      }
    }, currentPhraseText ? 480 : 60);
  }

  // --------------------------------------------------------------------------
  // ESCENA 2: PARTÍCULAS LUMINOSAS FORMANDO "Flor Angelina"
  // --------------------------------------------------------------------------
  let nameParticles = [];
  let nameGlowCanvas = null;
  let convergingToScroll = false;

  function buildNameParticleTargets() {
    const off = document.createElement("canvas");
    const offW = Math.max(320, Math.floor(vw));
    const offH = Math.max(320, Math.floor(vh));
    off.width = offW;
    off.height = offH;
    const octx = off.getContext("2d");

    octx.clearRect(0, 0, offW, offH);
    octx.fillStyle = "#ffffff";
    octx.textAlign = "center";
    octx.textBaseline = "middle";

    const phrase = CONFIG.calligraphicPhrase.trim();
    const words = phrase.split(/\s+/);
    const useTwoLines = offW < 580 && words.length >= 2;

    if (useTwoLines) {
      const line1 = words[0];
      const line2 = words.slice(1).join(" ");
      const fontSize = Math.min(Math.floor(offW * 0.23), 94);
      octx.font = `400 ${fontSize}px "Great Vibes", "Alex Brush", cursive`;
      const cy = offH * 0.51;
      octx.fillText(line1, offW / 2, cy - fontSize * 0.52);
      octx.fillText(line2, offW / 2, cy + fontSize * 0.52);
    } else {
      const fontSize = Math.min(Math.floor(offW * 0.14), 108);
      octx.font = `400 ${fontSize}px "Great Vibes", "Alex Brush", cursive`;
      octx.fillText(phrase, offW / 2, offH * 0.52);
    }

    // Guardar una versión luminosa suave del trazo caligráfico para máxima nitidez Retina
    nameGlowCanvas = document.createElement("canvas");
    nameGlowCanvas.width = offW * dpr;
    nameGlowCanvas.height = offH * dpr;
    const gctx = nameGlowCanvas.getContext("2d");
    gctx.scale(dpr, dpr);
    gctx.textAlign = "center";
    gctx.textBaseline = "middle";
    gctx.shadowColor = "rgba(255, 42, 82, 0.85)";
    gctx.shadowBlur = 22;
    gctx.fillStyle = "rgba(255, 226, 196, 0.92)";

    if (useTwoLines) {
      const line1 = words[0];
      const line2 = words.slice(1).join(" ");
      const fontSize = Math.min(Math.floor(offW * 0.23), 94);
      gctx.font = `400 ${fontSize}px "Great Vibes", "Alex Brush", cursive`;
      const cy = offH * 0.51;
      gctx.fillText(line1, offW / 2, cy - fontSize * 0.52);
      gctx.fillText(line2, offW / 2, cy + fontSize * 0.52);
    } else {
      const fontSize = Math.min(Math.floor(offW * 0.14), 108);
      gctx.font = `400 ${fontSize}px "Great Vibes", "Alex Brush", cursive`;
      gctx.fillText(phrase, offW / 2, offH * 0.52);
    }

    const img = octx.getImageData(0, 0, offW, offH).data;
    const candidates = [];
    const step = isMobile ? 3 : 3;

    for (let y = 0; y < offH; y += step) {
      for (let x = 0; x < offW; x += step) {
        const alpha = img[(y * offW + x) * 4 + 3];
        if (alpha > 115) {
          candidates.push({ x, y });
        }
      }
    }

    // Seleccionar cantidad óptima de partículas para 60 FPS constantes
    const maxParticles = isMobile ? 540 : 860;
    const targets = [];
    if (candidates.length <= maxParticles) {
      targets.push(...candidates);
    } else {
      const stride = candidates.length / maxParticles;
      for (let i = 0; i < maxParticles; i++) {
        targets.push(candidates[Math.floor(i * stride)]);
      }
    }
    return targets;
  }

  function enterScene2(t) {
    if (STATE.scene >= 2) return;
    STATE.scene = 2;
    STATE.scene2StartTime = t;
    STATE.pointer.grabbedIdx = -1;
    convergingToScroll = false;

    setNarrativePhrase(CONFIG.texts.scene2Above, "", false);

    const targets = buildNameParticleTargets();
    nameParticles = [];

    for (let i = 0; i < targets.length; i++) {
      // Nacer directamente a lo largo del hilo rojo actual para que el hilo se disuelva orgánicamente
      const u = i / Math.max(1, targets.length - 1);
      const rFloat = u * (ROPE_NODES - 1);
      const r0 = Math.floor(rFloat);
      const r1 = Math.min(ROPE_NODES - 1, r0 + 1);
      const frac = rFloat - r0;
      const startX = rope[r0].x + (rope[r1].x - rope[r0].x) * frac + (Math.random() - 0.5) * 14;
      const startY = rope[r0].y + (rope[r1].y - rope[r0].y) * frac + (Math.random() - 0.5) * 14;

      const angle = Math.random() * Math.PI * 2;
      const burst = 1.6 + Math.random() * 4.5;
      const isGold = Math.random() < 0.48;

      nameParticles.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * burst,
        vy: Math.sin(angle) * burst - 1.2,
        tx: targets[i].x,
        ty: targets[i].y,
        size: (isMobile ? 5.2 : 6.0) + Math.random() * 5.2,
        sprite: isGold ? sprites.sparkGold : sprites.sparkRuby,
        delay: Math.random() * 0.55,
        shimmer: Math.random() * Math.PI * 2,
      });
    }
  }

  function updateAndDrawScene2Particles(t) {
    const elapsed = Math.max(0, t - STATE.scene2StartTime);
    const pulse = STATE.audioBass;

    // Resplandor caligráfico cálido debajo de las partículas cuando ya se formó el nombre
    if (!convergingToScroll && nameGlowCanvas && elapsed > 1.35) {
      const glowAlpha = Math.min(0.76, (elapsed - 1.35) * 0.42) * (0.88 + pulse * 0.24);
      ctx.save();
      ctx.globalAlpha = glowAlpha;
      ctx.drawImage(nameGlowCanvas, 0, 0, vw, vh);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const cx = vw * 0.5;
    const cy = vh * 0.5;

    for (let i = 0; i < nameParticles.length; i++) {
      const p = nameParticles[i];
      p.shimmer += 0.06;

      if (convergingToScroll) {
        // Convergencia en espiral hacia el centro para revelar el pergamino (Escena 3)
        const dx = cx - p.x;
        const dy = cy - p.y;
        p.vx = p.vx * 0.86 + dx * 0.065 - dy * 0.025;
        p.vy = p.vy * 0.86 + dy * 0.065 + dx * 0.025;
        p.x += p.vx;
        p.y += p.vy;
      } else if (elapsed < p.delay) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
      } else {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        p.vx = p.vx * 0.82 + dx * 0.075;
        p.vy = p.vy * 0.82 + dy * 0.075;

        // Interacción táctil: al acariciar el nombre, las partículas ondulan como luciérnagas
        if (STATE.pointer.active) {
          const pdx = p.x - STATE.pointer.x;
          const pdy = p.y - STATE.pointer.y;
          const dist = Math.hypot(pdx, pdy);
          const radius = isMobile ? 68 : 88;
          if (dist < radius && dist > 0.1) {
            const force = ((radius - dist) / radius) * 2.6;
            p.vx += (pdx / dist) * force;
            p.vy += (pdy / dist) * force;
          }
        }

        p.x += p.vx;
        p.y += p.vy;
      }

      const twinkle = 0.65 + 0.35 * Math.sin(p.shimmer);
      ctx.globalAlpha = Math.min(1, twinkle * (0.82 + pulse * 0.35));
      const sz = p.size * (0.88 + pulse * 0.32);
      ctx.drawImage(p.sprite, p.x - sz / 2, p.y - sz / 2, sz, sz);
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // ESCENA 3: EL PERGAMINO Y EL LAZO DE SEDA ROJO ("Jala el hilo")
  // --------------------------------------------------------------------------
  let ribbonDrag = {
    active: false,
    startX: 0,
    startY: 0,
    pullDist: 0,
  };

  function enterScene3(t) {
    if (STATE.scene >= 3) return;
    STATE.scene = 3;
    STATE.scene3StartTime = t;
    convergingToScroll = true;

    // Ocultar frase de Escena 2 suavemente
    narrativeLayer.classList.add("is-hidden");

    setTimeout(() => {
      scrollStage.classList.remove("is-hidden");
      requestAnimationFrame(() => {
        scrollStage.classList.add("is-active");
      });
      // Estallido suave de chispas doradas y rubí detrás del pergamino al materializarse
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        spawnSpark(
          vw * 0.5 + Math.cos(ang) * 40,
          vh * 0.5 + Math.sin(ang) * 18,
          Math.cos(ang) * 8,
          Math.sin(ang) * 6,
          0.5,
          1.3
        );
      }
      // Disolver partículas convergidas
      setTimeout(() => {
        nameParticles = [];
      }, 650);
    }, 680);
  }

  function updateRibbonTailCurve(dx, dy) {
    const clampedY = Math.max(-10, Math.min(95, dy));
    const clampedX = Math.max(-60, Math.min(60, dx));
    const endX = 146 + clampedX * 0.7;
    const endY = 212 + clampedY * 0.85;
    const ctrlX = 152 + clampedX * 0.35;
    const ctrlY = 162 + clampedY * 0.4;
    const d = `M134 90 C 145 124, ${ctrlX} ${ctrlY}, ${endX} ${endY}`;
    pullTailPath.setAttribute("d", d);
    pullTailSheen.setAttribute("d", d);
  }

  // Interacción con el lazo rojo (arrastrar / deslizar / tocar)
  silkRibbon.addEventListener("pointerdown", (e) => {
    if (STATE.scene !== 3) return;
    e.stopPropagation();
    ribbonDrag.active = true;
    ribbonDrag.startX = e.clientX;
    ribbonDrag.startY = e.clientY;
    ribbonDrag.pullDist = 0;
    try {
      silkRibbon.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  silkRibbon.addEventListener("pointermove", (e) => {
    if (!ribbonDrag.active || STATE.scene !== 3) return;
    e.stopPropagation();
    const dx = e.clientX - ribbonDrag.startX;
    const dy = e.clientY - ribbonDrag.startY;
    ribbonDrag.pullDist = Math.hypot(dx, Math.max(0, dy));
    updateRibbonTailCurve(dx, dy);

    if (Math.random() < 0.65) {
      spawnSpark(e.clientX, e.clientY, dx * 0.05, dy * 0.05, 0.45, 1.1);
    }

    if (ribbonDrag.pullDist > 42 || dy > 36) {
      ribbonDrag.active = false;
      untieAndOpenLetter();
    }
  });

  function finishRibbonGesture(e) {
    if (!ribbonDrag.active || STATE.scene !== 3) return;
    e.stopPropagation();
    ribbonDrag.active = false;
    // Incluso un toque o deslizamiento corto desata el lazo con elegancia
    untieAndOpenLetter();
  }

  silkRibbon.addEventListener("pointerup", finishRibbonGesture);
  silkRibbon.addEventListener("pointercancel", () => {
    ribbonDrag.active = false;
    updateRibbonTailCurve(0, 0);
  });

  // --------------------------------------------------------------------------
  // ESCENA 4: LA CARTA CON TINTA SINCRONIZADA + VIDEO RECUERDO
  // --------------------------------------------------------------------------
  function prepareLetterDOM() {
    letterParagraphsEl.innerHTML = "";
    STATE.letterWordSpans = [];

    CONFIG.texts.letterParagraphs.forEach((paraText, pIdx) => {
      const p = document.createElement("p");
      const tokens = paraText.trim().split(/\s+/);
      tokens.forEach((word, wIdx) => {
        const span = document.createElement("span");
        span.className = "ink-word";
        span.textContent = word;
        p.appendChild(span);
        if (wIdx < tokens.length - 1) {
          p.appendChild(document.createTextNode(" "));
        }
        STATE.letterWordSpans.push({
          el: span,
          isParagraphEnd: wIdx === tokens.length - 1 && pIdx < CONFIG.texts.letterParagraphs.length - 1,
          hasPunctuation: /[.,;:!?]$/.test(word),
        });
      });
      letterParagraphsEl.appendChild(p);
    });
  }

  function untieAndOpenLetter() {
    if (STATE.scene >= 4) return;
    const nowT = getExperienceTime(performance.now());
    STATE.scene = 4;
    STATE.scene4StartTime = nowT;

    // Animar desatado del lazo de seda y chispas celebratorias
    silkRibbon.classList.add("is-untying");
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      spawnSpark(
        vw * 0.5 + Math.cos(a) * 24,
        vh * 0.5 + Math.sin(a) * 24,
        Math.cos(a) * 9,
        Math.sin(a) * 7,
        0.5,
        1.25
      );
    }

    // Desenrollar verticalmente el pergamino
    setTimeout(() => {
      parchmentWrapper.classList.add("is-unrolled");
    }, 340);

    // Revelar título "Para mi señorita"
    setTimeout(() => {
      letterTitleEl.classList.add("is-revealed");
      letterSubEl.classList.add("is-revealed");
    }, 1050);

    // Construir el cronograma palabra por palabra sincronizado con la duración restante de la canción
    prepareLetterDOM();

    const songDur = getSongDuration();
    const firstWordAt = nowT + 2.1;
    const targetEndAt = Math.max(
      firstWordAt + 28.0,
      songDur - CONFIG.TIMELINE.letterFinishBeforeEnd
    );
    const availableSpan = targetEndAt - firstWordAt;

    // Pesos naturales de lectura (pausas suaves tras comas, puntos y cambio de párrafo)
    let totalWeight = 0;
    const weights = STATE.letterWordSpans.map((item) => {
      let w = 1.0;
      if (item.isParagraphEnd) w = 4.2;
      else if (item.hasPunctuation) w = 2.1;
      totalWeight += w;
      return w;
    });

    let acc = 0;
    STATE.letterSchedule = STATE.letterWordSpans.map((item, idx) => {
      const revealTime = firstWordAt + (acc / totalWeight) * availableSpan;
      acc += weights[idx];
      return {
        el: item.el,
        time: revealTime,
        revealed: false,
      };
    });

    STATE.letterFinishTime = targetEndAt;
    STATE.videoRevealed = false;
    STATE.footerRevealed = false;
  }

  // Detectar scroll manual dentro del pergamino para respetar la lectura del usuario
  scrollContent.addEventListener(
    "touchstart",
    () => {
      STATE.lastManualScrollAt = performance.now();
    },
    { passive: true }
  );
  scrollContent.addEventListener(
    "wheel",
    () => {
      STATE.lastManualScrollAt = performance.now();
    },
    { passive: true }
  );

  function autoGlideScroll(targetBottomEl) {
    if (performance.now() - STATE.lastManualScrollAt < 3200) return;
    if (!targetBottomEl) return;
    const containerRect = scrollContent.getBoundingClientRect();
    const elRect = targetBottomEl.getBoundingClientRect();
    const offsetBelow = elRect.bottom - (containerRect.bottom - 36);
    if (offsetBelow > 12) {
      scrollContent.scrollBy({ top: Math.min(offsetBelow + 18, 95), behavior: "smooth" });
    }
  }

  function updateScene4Progress(t) {
    let lastNewlyInked = null;
    for (let i = 0; i < STATE.letterSchedule.length; i++) {
      const item = STATE.letterSchedule[i];
      if (!item.revealed && t >= item.time) {
        item.revealed = true;
        item.el.classList.add("is-inked");
        lastNewlyInked = item.el;
      }
    }

    if (lastNewlyInked) {
      autoGlideScroll(lastNewlyInked);
    }

    // Momento oportuno: justo al terminar la última frase de la carta (entrada del Coro Final),
    // se cose y despliega el recuerdo en video de Flor Angelina
    if (
      CONFIG.video.enabled &&
      !STATE.videoRevealed &&
      t >= STATE.letterFinishTime + CONFIG.TIMELINE.videoDelayAfterLetter
    ) {
      STATE.videoRevealed = true;
      memoryKeepsake.classList.add("is-revealed");
      memoryVideo.muted = true;
      memoryVideo.playbackRate = CONFIG.video.playbackRate || 0.78;
      memoryVideo.play().catch(() => {});
      setTimeout(() => autoGlideScroll(memoryKeepsake), 420);
    }

    // Sello final del corazón y botón de repetición junto al acorde final de la canción
    const footerTrigger =
      STATE.letterFinishTime +
      (CONFIG.video.enabled
        ? CONFIG.TIMELINE.videoDelayAfterLetter + CONFIG.TIMELINE.footerDelayAfterVideo
        : 2.2);

    if (!STATE.footerRevealed && t >= footerTrigger) {
      STATE.footerRevealed = true;
      letterFooter.classList.add("is-revealed");
      setTimeout(() => autoGlideScroll(letterFooter), 420);
    }
  }

  // --------------------------------------------------------------------------
  // CONTROL DE EVENTOS TÁCTILES / PUNTERO EN EL CANVAS (iOS & ESCRITORIO)
  // --------------------------------------------------------------------------
  function onPointerDown(e) {
    if (!STATE.started || STATE.scene >= 3) return;
    STATE.pointer.active = true;
    STATE.pointer.id = e.pointerId;
    STATE.pointer.x = e.clientX;
    STATE.pointer.y = e.clientY;
    STATE.pointer.vx = 0;
    STATE.pointer.vy = 0;
    STATE.pointer.grabbedIdx = -1;
  }

  function onPointerMove(e) {
    if (!STATE.pointer.active) return;
    if (STATE.pointer.id !== null && e.pointerId !== undefined && e.pointerId !== STATE.pointer.id) {
      return;
    }
    STATE.pointer.vx = e.clientX - STATE.pointer.x;
    STATE.pointer.vy = e.clientY - STATE.pointer.y;
    STATE.pointer.x = e.clientX;
    STATE.pointer.y = e.clientY;
  }

  function onPointerUp(e) {
    if (STATE.pointer.id !== null && e.pointerId !== undefined && e.pointerId !== STATE.pointer.id) {
      return;
    }
    STATE.pointer.active = false;
    STATE.pointer.id = null;
    STATE.pointer.grabbedIdx = -1;
  }

  canvas.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });

  // Prevención estricta de gestos de zoom / scroll elástico de Safari fuera de la carta abierta
  document.addEventListener(
    "touchmove",
    (e) => {
      if (STATE.scene === 4 && scrollContent.contains(e.target)) {
        return; // Permitir lectura/scroll fluido dentro del pergamino
      }
      e.preventDefault();
    },
    { passive: false }
  );

  // --------------------------------------------------------------------------
  // ORQUESTADOR DE LÍNEA DE TIEMPO E INTERACCIÓN
  // --------------------------------------------------------------------------
  function evaluateTimelineAndPhases(t, stretchRatio) {
    const TL = CONFIG.TIMELINE;

    if (STATE.scene === 1) {
      // Fase 1
      if (STATE.threadPhase === 0 && t >= TL.phase1At) {
        STATE.threadPhase = 1;
        STATE.phaseChangedAt = t;
        setNarrativePhrase(CONFIG.texts.phase1, CONFIG.texts.phase1Hint, true);
      }

      // Fase 2 ("Se puede estirar.") — respuesta inmediata al estirar con el dedo o marca musical
      const activePull2 =
        STATE.pointer.active &&
        STATE.pointer.grabbedIdx !== -1 &&
        stretchRatio > 0.045 &&
        t - STATE.phaseChangedAt > 1.0;

      if (
        STATE.threadPhase === 1 &&
        (activePull2 ||
          (t - STATE.phaseChangedAt > 2.0 && (stretchRatio > 0.065 || STATE.stretchAccum > 0.2)) ||
          t >= TL.phase2At)
      ) {
        STATE.threadPhase = 2;
        STATE.phaseChangedAt = t;
        setNarrativePhrase(CONFIG.texts.phase2, null, false);
      }

      // Fase 3 ("Nunca se rompe.") — al estirarlo más con el dedo o marca musical
      const activePull3 =
        STATE.pointer.active &&
        STATE.pointer.grabbedIdx !== -1 &&
        stretchRatio > 0.115 &&
        t - STATE.phaseChangedAt > 1.6;

      if (
        STATE.threadPhase === 2 &&
        (activePull3 ||
          (t - STATE.phaseChangedAt > 2.5 && (stretchRatio > 0.135 || STATE.stretchAccum > 0.58)) ||
          t >= TL.phase3At)
      ) {
        STATE.threadPhase = 3;
        STATE.phaseChangedAt = t;
        setNarrativePhrase(CONFIG.texts.phase3, null, false);
      }

      // Paso a Escena 2 (Transformación en "Flor Angelina") sincronizado con el Clímax del Coro (44s)
      const readyEarly =
        STATE.threadPhase === 3 &&
        t - STATE.phaseChangedAt > 3.6 &&
        STATE.stretchAccum > 1.15 &&
        t >= TL.allowEarlyTransformAfter;

      if (t >= TL.scene2TransformAt || readyEarly) {
        enterScene2(t);
      }
    } else if (STATE.scene === 2) {
      // Paso a Escena 3 (Pergamino y Lazo) en el interludio instrumental (01:07)
      if (t >= TL.scene3ScrollAt) {
        enterScene3(t);
      }
    } else if (STATE.scene === 3) {
      // Si llega al segundo verso (01:27) sin haber jalado el lazo, se desata suavemente para mantener el ritmo de la canción
      if (t >= TL.autoUntieScrollAt) {
        untieAndOpenLetter();
      }
    } else if (STATE.scene === 4) {
      updateScene4Progress(t);
    }

    // Actualizar filamento inferior de progreso de la canción
    const dur = getSongDuration();
    const pct = Math.min(100, Math.max(0, (t / dur) * 100));
    filamentFill.style.width = `${pct.toFixed(2)}%`;
  }

  // --------------------------------------------------------------------------
  // BUCLE PRINCIPAL DE ANIMACIÓN A 60 FPS
  // --------------------------------------------------------------------------
  function renderLoop(nowPerf) {
    requestAnimationFrame(renderLoop);

    const t = STATE.started ? getExperienceTime(nowPerf) : nowPerf / 1000;
    updateAudioReactivity(t);

    ctx.clearRect(0, 0, vw, vh);

    // 1. Polvo de luz bokeh rubí y dorado siempre vivo
    drawBokeh(t);

    // 2. Escena activa en Canvas
    if (!STATE.started) {
      // Hilo tenue respirando detrás de la pantalla de bienvenida
      updateRopePhysics(t * 0.6);
      ctx.save();
      ctx.globalAlpha = 0.35;
      drawRope(0);
      ctx.restore();
    } else if (STATE.scene === 1) {
      const stretchRatio = updateRopePhysics(t);
      drawRope(stretchRatio);
      evaluateTimelineAndPhases(t, stretchRatio);
    } else if (STATE.scene === 2 || (STATE.scene === 3 && nameParticles.length > 0)) {
      updateAndDrawScene2Particles(t);
      evaluateTimelineAndPhases(t, 0);
    } else {
      evaluateTimelineAndPhases(t, 0);
    }

    // 3. Micro-partículas luminosas
    updateAndDrawSparks();
  }

  // --------------------------------------------------------------------------
  // INICIO Y REINICIO DE LA EXPERIENCIA
  // --------------------------------------------------------------------------
  async function startExperience() {
    if (STATE.started) return;

    // Asegurar que las fuentes caligráficas estén listas antes de muestrear partículas
    if (document.fonts && document.fonts.ready) {
      Promise.race([
        document.fonts.ready,
        new Promise((res) => setTimeout(res, 1200)),
      ]).catch(() => {});
    }

    STATE.started = true;
    STATE.scene = 1;
    STATE.threadPhase = 0;
    STATE.stretchAccum = 0;
    STATE.maxStretchRatio = 0;
    STATE.dragCount = 0;
    STATE.startPerfTime = performance.now();

    unlockAndPlayAudio();

    introOverlay.classList.add("is-leaving");
    audioToggleBtn.classList.remove("is-hidden");
    narrativeLayer.classList.remove("is-hidden");
  }

  function resetExperience() {
    // Reiniciar estado visual y musical desde 00:00
    scrollStage.classList.remove("is-active");
    scrollStage.classList.add("is-hidden");
    parchmentWrapper.classList.remove("is-unrolled");
    silkRibbon.classList.remove("is-untying");
    updateRibbonTailCurve(0, 0);

    letterTitleEl.classList.remove("is-revealed");
    letterSubEl.classList.remove("is-revealed");
    memoryKeepsake.classList.remove("is-revealed");
    letterFooter.classList.remove("is-revealed");
    letterParagraphsEl.innerHTML = "";
    scrollContent.scrollTop = 0;
    if (memoryVideo) memoryVideo.pause();

    currentPhraseText = "";
    narrativePhrase.textContent = "";
    narrativePhrase.classList.remove("is-visible");
    narrativeLayer.classList.remove("is-hidden");

    initRope();
    nameParticles = [];
    sparks = [];

    STATE.scene = 1;
    STATE.threadPhase = 0;
    STATE.phaseChangedAt = 0;
    STATE.stretchAccum = 0;
    STATE.maxStretchRatio = 0;
    STATE.dragCount = 0;
    STATE.videoRevealed = false;
    STATE.footerRevealed = false;
    STATE.startPerfTime = performance.now();

    audioEl.currentTime = 0;
    if (!STATE.isMuted) {
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      audioEl.play().catch(() => {});
    }
  }

  startBtn.addEventListener("click", startExperience);
  replayBtn.addEventListener("click", resetExperience);

  // --------------------------------------------------------------------------
  // REDIMENSIONAMIENTO RETINA & ORIENTACIÓN EN MÓVILES
  // --------------------------------------------------------------------------
  function handleResize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2.75);
    isMobile = vw < 600;

    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initBokeh();
    initRope();

    if (STATE.scene === 2 && !convergingToScroll) {
      const newTargets = buildNameParticleTargets();
      for (let i = 0; i < nameParticles.length; i++) {
        const t = newTargets[i % newTargets.length];
        nameParticles[i].tx = t.x;
        nameParticles[i].ty = t.y;
      }
    }
  }

  window.addEventListener("resize", handleResize, { passive: true });
  window.addEventListener("orientationchange", () => {
    setTimeout(handleResize, 180);
  });

  // Inicializar escena base y arrancar renderizado
  handleResize();
  requestAnimationFrame(renderLoop);
})();
