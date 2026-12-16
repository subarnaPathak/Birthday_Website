/**
 * ============================================================================
 * SECRETBOOK — APPLICATION LOGIC
 * ============================================================================
 */
(() => {
  "use strict";

  const CFG = window.SITE_CONFIG || window.CONFIG;
  if (!CFG) {
    console.error("SITE_CONFIG missing. Ensure config/site-config.js loads before js/app.js.");
    return;
  }

  const STORAGE_KEYS = {
    SFX_MUTED: "secretbook_sfx_muted_v1",
    NOTE_REACTIONS: "secretbook_note_reactions_v1",
    BG_THEME: "secretbook_bg_theme_v1"
  };

  const PAGE_META = {
    1: "Front Cover",
    2: "Birthday & Candles",
    3: "Birthday Letter",
    4: "Favourite Photos",
    5: "Best Videos & Notes",
    6: "Back Cover"
  };

  const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "svg"];

  // ==========================================================================
  // UTILITIES & AUTO-RESOLVING MEDIA HELPERS
  // ==========================================================================
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeFallbackSvgDataUri(label = "Keepsake Photo") {
    const safeLabel = escapeHtml(label).slice(0, 32);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f2dec6"/><stop offset="100%" stop-color="#d7a489"/>
      </linearGradient></defs>
      <rect width="600" height="450" fill="url(#g)"/>
      <circle cx="300" cy="195" r="56" fill="#fff7ea" opacity="0.75"/>
      <text x="300" y="205" text-anchor="middle" font-size="38">📸</text>
      <text x="300" y="305" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#4f3328">${safeLabel}</text>
      <text x="300" y="338" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#6f4d3f">Drop image in assets/photos/</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  /**
   * Probes basePath with .jpg, .jpeg, .png, .webp first, then falls back to .svg.
   * Calls onResolved(resolvedSrc) and updates imgEl.src cleanly.
   */
  function resolveImageSource(imgEl, basePath, label, onResolved) {
    if (!basePath) {
      const uri = makeFallbackSvgDataUri(label);
      if (imgEl) imgEl.src = uri;
      onResolved?.(uri);
      return;
    }

    // If caller passed a direct extension, use it with SVG fallback
    if (/\.(jpg|jpeg|png|webp|svg|gif)$/i.test(basePath)) {
      if (imgEl) {
        imgEl.src = basePath;
        imgEl.addEventListener("error", () => {
          if (imgEl.dataset.fallbackApplied) return;
          imgEl.dataset.fallbackApplied = "1";
          imgEl.src = makeFallbackSvgDataUri(label);
        });
      }
      onResolved?.(basePath);
      return;
    }

    let idx = 0;
    const tryNext = () => {
      if (idx >= PHOTO_EXTENSIONS.length) {
        const uri = makeFallbackSvgDataUri(label);
        if (imgEl) imgEl.src = uri;
        onResolved?.(uri);
        return;
      }
      const candidate = `${basePath}.${PHOTO_EXTENSIONS[idx++]}`;
      const probe = new Image();
      probe.onload = () => {
        if (imgEl) imgEl.src = candidate;
        onResolved?.(candidate);
      };
      probe.onerror = tryNext;
      probe.src = candidate;
    };
    tryNext();
  }

  let toastTimer = null;
  function showToast(message) {
    const banner = $("#toastBanner");
    if (!banner) return;
    banner.textContent = message;
    banner.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => banner.classList.remove("is-visible"), 2800);
  }

  // ==========================================================================
  // AUDIO & WEB AUDIO SYNTHESIS SYSTEM
  // ==========================================================================
  const AudioSystem = (() => {
    let ctx = null;
    let masterGain = null;
    let htmlAudio = null;
    let synthInterval = null;
    let synthStep = 0;
    let isPlaying = false;
    let sfxMuted = localStorage.getItem(STORAGE_KEYS.SFX_MUTED) === "true";
    let volume = typeof CFG.music?.defaultVolume === "number" ? CFG.music.defaultVolume : 0.45;
    let currentTrackIndex = 0;

    const BIRTHDAY_MELODY = [
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [349.23, 1], [329.63, 2],
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [392.0, 1], [349.23, 2],
      [261.63, 0.75], [261.63, 0.25], [523.25, 1], [440.0, 1], [349.23, 1], [329.63, 1], [293.66, 1.5],
      [466.16, 0.75], [466.16, 0.25], [440.0, 1], [349.23, 1], [392.0, 1], [349.23, 2.2]
    ];

    const STARLIGHT_NOTES = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 440.0];

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTone(freq, duration = 0.22, type = "sine", gainLevel = 0.14, delay = 0) {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    function playSfxTone(freq, duration, type, gainLevel, delay = 0) {
      if (sfxMuted) return;
      playTone(freq, duration, type, gainLevel, delay);
    }

    function playKeyClick() {
      playSfxTone(580, 0.05, "triangle", 0.12);
    }

    function playWrongCode() {
      playSfxTone(190, 0.14, "sawtooth", 0.11, 0);
      playSfxTone(145, 0.2, "sawtooth", 0.11, 0.12);
    }

    function playUnlockChime() {
      [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, idx) => {
        playSfxTone(f, 0.48, "sine", 0.16, idx * 0.075);
      });
    }

    function playPageTurn() {
      if (sfxMuted) return;
      const ac = ensureContext();
      if (!ac) return;
      const bufferSize = Math.floor(ac.sampleRate * 0.16);
      const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.28;
      }
      const noise = ac.createBufferSource();
      noise.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1450;
      const g = ac.createGain();
      g.gain.value = 0.28;
      noise.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      noise.start();
    }

    function playCandleBlow() {
      if (sfxMuted) return;
      const ac = ensureContext();
      if (!ac) return;
      const bufferSize = Math.floor(ac.sampleRate * 0.26);
      const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 650;
      const g = ac.createGain();
      g.gain.value = 0.45;
      src.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      src.start();
    }

    function playCandleLight() {
      playSfxTone(740, 0.16, "sine", 0.12, 0);
      playSfxTone(987.77, 0.22, "sine", 0.12, 0.06);
    }

    function playCelebration() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        playSfxTone(f, 0.65, "triangle", 0.16, i * 0.08);
      });
    }

    function playSecretReveal() {
      [392.0, 493.88, 587.33, 739.99, 987.77].forEach((f, i) => {
        playSfxTone(f, 0.55, "sine", 0.14, i * 0.09);
      });
    }

    function playPopChime() {
      playSfxTone(660, 0.1, "sine", 0.11, 0);
      playSfxTone(880, 0.14, "sine", 0.11, 0.05);
    }

    function stopAllMusic() {
      if (htmlAudio) {
        htmlAudio.pause();
        htmlAudio = null;
      }
      if (synthInterval) {
        clearTimeout(synthInterval);
        synthInterval = null;
      }
      isPlaying = false;
      updateMusicUI();
    }

    function startSynthLoop(mode = "birthdayBox") {
      ensureContext();
      synthStep = 0;
      isPlaying = true;
      updateMusicUI("Built-in Keepsake Synth");

      const stepBirthday = () => {
        if (!isPlaying) return;
        const [freq, beats] = BIRTHDAY_MELODY[synthStep % BIRTHDAY_MELODY.length];
        playTone(freq, beats * 0.55, "sine", 0.14, 0);
        playTone(freq * 0.5, beats * 0.6, "triangle", 0.05, 0);
        synthStep++;
        synthInterval = setTimeout(stepBirthday, beats * 460);
      };

      const stepStarlight = () => {
        if (!isPlaying) return;
        const freq = STARLIGHT_NOTES[synthStep % STARLIGHT_NOTES.length];
        playTone(freq, 1.4, "sine", 0.11, 0);
        if (synthStep % 2 === 0) {
          playTone(freq * 0.5, 1.8, "triangle", 0.045, 0.04);
        }
        synthStep++;
        synthInterval = setTimeout(stepStarlight, 720);
      };

      if (mode === "starlight") stepStarlight();
      else stepBirthday();
    }

    function playCurrentTrack() {
      stopAllMusic();
      const tracks = CFG.music?.tracks || [];
      const track = tracks[currentTrackIndex] || {
        title: "Birthday Music Box",
        artist: "Built-in Keepsake Synth",
        src: null,
        fallbackSynth: "birthdayBox"
      };

      $("#musicTrackTitle").textContent = track.title;

      if (track.src) {
        const audio = new Audio(track.src);
        audio.loop = true;
        audio.volume = volume;
        htmlAudio = audio;

        let settled = false;
        audio.addEventListener("error", () => {
          if (settled) return;
          settled = true;
          htmlAudio = null;
          startSynthLoop(track.fallbackSynth || "birthdayBox");
        });

        audio.play()
          .then(() => {
            if (settled) return;
            settled = true;
            isPlaying = true;
            updateMusicUI(track.artist || "Playing local audio");
          })
          .catch(() => {
            if (settled) return;
            settled = true;
            htmlAudio = null;
            startSynthLoop(track.fallbackSynth || "birthdayBox");
          });
      } else {
        startSynthLoop(track.fallbackSynth || "birthdayBox");
      }
    }

    function togglePlay() {
      if (isPlaying) stopAllMusic();
      else playCurrentTrack();
    }

    function setVolume(val) {
      volume = Math.max(0, Math.min(1, Number(val)));
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
      }
      if (htmlAudio) htmlAudio.volume = volume;
    }

    function toggleSfxMute() {
      sfxMuted = !sfxMuted;
      localStorage.setItem(STORAGE_KEYS.SFX_MUTED, String(sfxMuted));
      updateMusicUI();
      showToast(sfxMuted ? "Sound effects muted" : "Sound effects enabled");
    }

    function updateMusicUI(customSub) {
      const pill = $("#musicPill");
      const sfxBtn = $("#sfxToggleBtn");
      const tracks = CFG.music?.tracks || [];
      const track = tracks[currentTrackIndex];
      if (pill) pill.classList.toggle("is-playing", isPlaying);
      if (sfxBtn) {
        sfxBtn.classList.toggle("is-muted", sfxMuted);
        sfxBtn.setAttribute("aria-pressed", String(sfxMuted));
      }
      if (track) {
        $("#musicTrackTitle").textContent = track.title;
        $("#musicTrackSub").textContent = customSub || (isPlaying ? (track.artist || "Playing") : "Paused");
      }
    }

    function initControls() {
      const select = $("#trackSelect");
      const tracks = CFG.music?.tracks || [];
      if (select) {
        select.innerHTML = tracks
          .map((t, i) => `<option value="${i}">${escapeHtml(t.title)}</option>`)
          .join("");
        select.addEventListener("change", () => {
          currentTrackIndex = Number(select.value) || 0;
          if (isPlaying) playCurrentTrack();
          else updateMusicUI("Ready to play");
        });
      }

      const volSlider = $("#volumeSlider");
      if (volSlider) {
        volSlider.value = String(volume);
        volSlider.addEventListener("input", () => setVolume(volSlider.value));
      }

      $("#musicToggleBtn")?.addEventListener("click", togglePlay);
      $("#sfxToggleBtn")?.addEventListener("click", toggleSfxMute);
      const compactBtn = $("#musicCompactBtn");
      const musicPill = $("#musicPill");
      compactBtn?.addEventListener("click", () => {
        const isExpanded = musicPill.classList.toggle("is-expanded");
        compactBtn.setAttribute("aria-expanded", String(isExpanded));
        compactBtn.setAttribute("aria-label", isExpanded ? "Close music controls" : "Open music controls");
      });

      const expandBtn = $("#musicExpandBtn");
      const drawer = $("#musicDrawer");
      expandBtn?.addEventListener("click", () => {
        const isOpen = !drawer.hidden;
        drawer.hidden = isOpen;
        expandBtn.setAttribute("aria-expanded", String(!isOpen));
      });

      updateMusicUI("Tap play for music");
    }

    return {
      initControls,
      startMusic: playCurrentTrack,
      playKeyClick,
      playWrongCode,
      playUnlockChime,
      playPageTurn,
      playCandleBlow,
      playCandleLight,
      playCelebration,
      playSecretReveal,
      playPopChime
    };
  })();

  // ==========================================================================
  // CONFETTI PARTICLE ENGINE
  // ==========================================================================
  function launchConfetti(count = 110) {
    const canvas = $("#confettiCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#d97757", "#e6c692", "#7a9b80", "#fff4df", "#c47686", "#f0b45b"];
    const pieces = Array.from({ length: count }, () => ({
      x: canvas.width * (0.25 + Math.random() * 0.5),
      y: canvas.height * 0.48,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1
    }));

    let frame = 0;
    function tick() {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.vx *= 0.99;
        p.rot += p.vRot;
        if (frame > 85) p.alpha -= 0.018;
        if (p.alpha <= 0 || p.y > canvas.height + 40) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive > 0) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // ==========================================================================
  // 1. PASSLOCK KEYPAD GATE
  // ==========================================================================
  const PasslockGate = (() => {
    const passcode = String(CFG.passcode || "1215").replace(/\D/g, "").slice(0, 6) || "1215";
    let entered = "";
    let locked = true;
    let busy = false;

    function renderDots(stateClass = "") {
      const container = $("#pinDots");
      if (!container) return;
      container.innerHTML = "";
      for (let i = 0; i < passcode.length; i++) {
        const dot = document.createElement("span");
        dot.className = "pin-dot";
        if (i < entered.length) dot.classList.add("is-filled");
        if (stateClass && i < entered.length) dot.classList.add(stateClass);
        container.appendChild(dot);
      }
    }

    function setStatus(msg, type = "") {
      const el = $("#gateStatus");
      if (!el) return;
      el.textContent = msg;
      el.className = "gate-status" + (type ? ` is-${type}` : "");
    }

    function unlockBook() {
      locked = false;
      busy = true;
      renderDots("is-success");
      setStatus("Unlocked! Opening your keepsake…", "success");
      $("#vaultLockIcon")?.classList.add("is-unlocked");
      AudioSystem.playUnlockChime();
      AudioSystem.startMusic();
      launchConfetti(65);

      setTimeout(() => $("#passlockGate").classList.add("is-unlocking"), 360);
      setTimeout(() => {
        $("#passlockGate").hidden = true;
        const shell = $("#storybookShell");
        shell.hidden = false;
        shell.removeAttribute("aria-hidden");
        busy = false;
      }, 860);
    }

    function relockBook() {
      locked = true;
      entered = "";
      $("#vaultLockIcon")?.classList.remove("is-unlocked");
      renderDots();
      setStatus("Enter passcode");
      const shell = $("#storybookShell");
      shell.hidden = true;
      shell.setAttribute("aria-hidden", "true");
      const gate = $("#passlockGate");
      gate.hidden = false;
      gate.classList.remove("is-unlocking");
    }

    function checkCode() {
      if (entered === passcode) {
        unlockBook();
      } else {
        busy = true;
        renderDots("is-error");
        setStatus("Incorrect combination — try again", "error");
        AudioSystem.playWrongCode();
        const card = $(".vault-card");
        card?.classList.remove("is-shaking");
        void card?.offsetWidth;
        card?.classList.add("is-shaking");

        setTimeout(() => {
          entered = "";
          renderDots();
          setStatus("Enter passcode");
          busy = false;
        }, 620);
      }
    }

    function handleDigit(d) {
      if (!locked || busy || entered.length >= passcode.length) return;
      AudioSystem.playKeyClick();
      entered += d;
      renderDots();
      if (entered.length === passcode.length) checkCode();
    }

    function handleBackspace() {
      if (!locked || busy || !entered.length) return;
      AudioSystem.playKeyClick();
      entered = entered.slice(0, -1);
      renderDots();
    }

    function handleClear() {
      if (!locked || busy) return;
      AudioSystem.playKeyClick();
      entered = "";
      renderDots();
      setStatus("Enter passcode");
    }

    function init() {
      $("#gateBadge").textContent = CFG.gate?.badge || "Birthday Secretbook Vault";
      $("#gateTitle").textContent = CFG.gate?.title || "Birthday Secretbook";
      $("#gateSubtitle").textContent = CFG.gate?.subtitle || "Enter the secret combination to open your Birthday Secretbook.";
      const gatePortrait = $("#gatePortraitImg");
      resolveImageSource(gatePortrait, "./assets/photos/first_1", `${CFG.recipientName || "Birthday"} Portrait`);
      gatePortrait.alt = `${CFG.recipientName || "Birthday"} portrait`;
      $$(".key-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const digit = btn.dataset.key;
          const action = btn.dataset.action;
          if (digit !== undefined) handleDigit(digit);
          else if (action === "backspace") handleBackspace();
          else if (action === "clear") handleClear();
        });
      });

      $("#relockBtn")?.addEventListener("click", relockBook);

      document.addEventListener("keydown", (e) => {
        if (!locked) return;
        if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
        else if (e.key === "Backspace") handleBackspace();
        else if (e.key === "Escape") handleClear();
      });

      renderDots();
    }

    return { init, isLocked: () => locked };
  })();

  // ==========================================================================
  // 2. BOOK PAGE-FLIP NAVIGATION (SPINE-HINGED 3D PHYSICAL BOOK FLIP)
  // ==========================================================================
  const BookNav = (() => {
    let currentPage = 1;
    let isFlipping = false;
    let flipCleanupTimer = null;
    const totalPages = 6;

    function stripIds(node) {
      if (!node) return node;
      if (node.removeAttribute) node.removeAttribute("id");
      node.querySelectorAll?.("[id]").forEach((el) => el.removeAttribute("id"));
      return node;
    }

    function syncControls() {
      const label = `Page ${currentPage} of ${totalPages} • ${PAGE_META[currentPage]}`;
      const chapterBadge = $("#topbarChapterBadge");
      if (chapterBadge) chapterBadge.textContent = label;
      $("#flipCornerPrev").disabled = currentPage === 1;
      $("#flipCornerNext").disabled = currentPage === totalPages;

      $$(".page-dot").forEach((dot) => {
        dot.classList.toggle("is-active", Number(dot.dataset.dot) === currentPage);
      });
    }

    function flipToPage(nextPage, playSound = true) {
      const target = Math.max(1, Math.min(totalPages, Number(nextPage)));
      if (target === currentPage || isFlipping) return;

      const isForward = target > currentPage;
      const oldPageEl = $(`.book-page[data-page="${currentPage}"]`);
      const newPageEl = $(`.book-page[data-page="${target}"]`);
      const overlay = $("#bookFlipOverlay");

      currentPage = target;
      if (playSound) AudioSystem.playPageTurn();
      syncControls();

      if (!overlay || !oldPageEl || !newPageEl) {
        $$(".book-page").forEach((p) => p.classList.toggle("is-active", Number(p.dataset.page) === currentPage));
        return;
      }

      isFlipping = true;
      clearTimeout(flipCleanupTimer);
      overlay.innerHTML = "";

      const isDesktopSpread = window.innerWidth >= 960;

      if (isDesktopSpread) {
        if (oldPageEl.classList.contains("front-cover-page") || newPageEl.classList.contains("front-cover-page")) {
          const sheet = document.createElement("div");
          sheet.className = `flip-sheet flip-cover ${isForward ? "flip-cover-open" : "flip-cover-close"}`;
          const frontFace = document.createElement("div");
          frontFace.className = "flip-face flip-face-front";
          const backFace = document.createElement("div");
          backFace.className = "flip-face flip-face-back";
          const frontPage = stripIds(oldPageEl.cloneNode(true));
          const backPage = stripIds(newPageEl.cloneNode(true));
          frontPage.classList.add("is-active");
          backPage.classList.add("is-active");
          frontFace.appendChild(frontPage);
          backFace.appendChild(backPage);
          sheet.append(frontFace, backFace);
          oldPageEl.classList.remove("is-active");
          newPageEl.classList.add("is-active");
          overlay.appendChild(sheet);
          flipCleanupTimer = setTimeout(() => {
            overlay.innerHTML = "";
            isFlipping = false;
          }, 920);
          return;
        }

        const oldLeft = oldPageEl.querySelector(".spread-left");
        const oldRight = oldPageEl.querySelector(".spread-right");
        const newLeft = newPageEl.querySelector(".spread-left");
        const newRight = newPageEl.querySelector(".spread-right");

        // Underlying static half that waits until the swinging leaf lands on it
        const underHalf = document.createElement("div");
        underHalf.className = "flip-face";
        underHalf.style.position = "absolute";
        underHalf.style.top = "0";
        underHalf.style.bottom = "0";
        underHalf.style.width = "50%";
        underHalf.style.zIndex = "1";

        const sheet = document.createElement("div");
        sheet.className = `flip-sheet ${isForward ? "flip-next" : "flip-prev"}`;
        sheet.style.zIndex = "2";

        const frontFace = document.createElement("div");
        frontFace.className = "flip-face flip-face-front";
        const backFace = document.createElement("div");
        backFace.className = "flip-face flip-face-back";

        if (isForward) {
          underHalf.style.left = "0";
          underHalf.style.borderRadius = "18px 0 0 18px";
          if (oldLeft) underHalf.appendChild(stripIds(oldLeft.cloneNode(true)));
          if (oldRight) frontFace.appendChild(stripIds(oldRight.cloneNode(true)));
          if (newLeft) backFace.appendChild(stripIds(newLeft.cloneNode(true)));
        } else {
          underHalf.style.left = "50%";
          underHalf.style.borderRadius = "0 18px 18px 0";
          if (oldRight) underHalf.appendChild(stripIds(oldRight.cloneNode(true)));
          if (oldLeft) frontFace.appendChild(stripIds(oldLeft.cloneNode(true)));
          if (newRight) backFace.appendChild(stripIds(newRight.cloneNode(true)));
        }

        sheet.appendChild(frontFace);
        sheet.appendChild(backFace);

        oldPageEl.classList.remove("is-active");
        newPageEl.classList.add("is-active");

        overlay.appendChild(underHalf);
        overlay.appendChild(sheet);

        flipCleanupTimer = setTimeout(() => {
          overlay.innerHTML = "";
          isFlipping = false;
        }, 780);
      } else {
        // Mobile single-page book flip
        const sheet = document.createElement("div");
        sheet.className = `flip-sheet ${isForward ? "flip-next" : "flip-prev"}`;
        const frontFace = document.createElement("div");
        frontFace.className = "flip-face flip-face-front";
        frontFace.style.overflowY = "hidden";

        if (isForward) {
          frontFace.appendChild(stripIds(oldPageEl.cloneNode(true)));
          frontFace.firstElementChild?.classList.add("is-active");
          oldPageEl.classList.remove("is-active");
          newPageEl.classList.add("is-active");
        } else {
          oldPageEl.classList.remove("is-active");
          newPageEl.classList.add("is-active");
          frontFace.appendChild(stripIds(newPageEl.cloneNode(true)));
          frontFace.firstElementChild?.classList.add("is-active");
        }

        sheet.appendChild(frontFace);
        overlay.appendChild(sheet);

        flipCleanupTimer = setTimeout(() => {
          overlay.innerHTML = "";
          isFlipping = false;
          window.scrollTo({ top: 0, behavior: "smooth" });
        }, 640);
      }
    }

    function init() {
      $("#flipCornerPrev")?.addEventListener("click", () => flipToPage(currentPage - 1));
      $("#flipCornerNext")?.addEventListener("click", () => flipToPage(currentPage + 1));

      syncControls();

      // Drag across the open spread to turn pages, like pulling a paper leaf.
      let dragStart = null;
      const stage = $("#bookStage");
      stage?.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.target.closest("input, textarea, button, select, a, video")) return;
        dragStart = { x: e.clientX, y: e.clientY };
      });
      stage?.addEventListener("pointerup", (e) => {
        if (!dragStart) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        dragStart = null;
        if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          flipToPage(currentPage + (dx < 0 ? 1 : -1));
        }
      });
      stage?.addEventListener("pointercancel", () => { dragStart = null; });
    }

    return { init, flipToPage, getCurrentPage: () => currentPage };
  })();

  // ==========================================================================
  // 3. PAGE 2 — BIRTHDAY & INTERACTIVE CANDLES + MIC BLOW DETECTOR
  // ==========================================================================
  const CandlesModule = (() => {
    const count = Math.max(1, Math.min(9, Number(CFG.cover?.candleCount) || 5));
    let litStates = Array(count).fill(true);
    let celebratedOnce = false;
    let micStream = null;
    let micRaf = null;
    let micCooldown = 0;

    function updateStatus() {
      const litCount = litStates.filter(Boolean).length;
      $("#candleCountBadge").textContent =
        litCount === 0
          ? "All candles blown! Wish granted ✨"
          : `${litCount} of ${count} candles lit`;

      if (litCount === 0) {
        $("#wishCelebrationBanner").hidden = false;
        if (!celebratedOnce) {
          celebratedOnce = true;
          AudioSystem.playCelebration();
          launchConfetti(130);
          stopMicListening();
        }
      } else {
        $("#wishCelebrationBanner").hidden = true;
      }
    }

    function renderCandles() {
      const row = $("#candlesContainer");
      row.innerHTML = "";
      litStates.forEach((isLit, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "candle-btn" + (isLit ? "" : " is-blown");
        btn.setAttribute("aria-label", `Candle ${idx + 1}: ${isLit ? "lit, tap to blow out" : "blown out, tap to relight"}`);
        btn.innerHTML = `
          <span class="candle-flame-wrap">
            <span class="candle-flame"></span>
            <span class="candle-smoke"></span>
          </span>
          <span class="candle-wick"></span>
          <span class="candle-wax"></span>
        `;
        btn.addEventListener("click", () => toggleCandle(idx, btn));
        row.appendChild(btn);
      });
      updateStatus();
    }

    function toggleCandle(idx, btnEl) {
      const wasLit = litStates[idx];
      litStates[idx] = !wasLit;
      if (wasLit) {
        AudioSystem.playCandleBlow();
        btnEl.classList.add("is-blown", "just-blown");
        setTimeout(() => btnEl.classList.remove("just-blown"), 1000);
      } else {
        celebratedOnce = false;
        AudioSystem.playCandleLight();
        btnEl.classList.remove("is-blown");
      }
      btnEl.setAttribute("aria-label", `Candle ${idx + 1}: ${litStates[idx] ? "lit" : "blown out"}`);
      updateStatus();
    }

    function blowAll() {
      const buttons = $$(".candle-btn");
      let delay = 0;
      litStates.forEach((isLit, idx) => {
        if (!isLit) return;
        setTimeout(() => {
          if (!litStates[idx]) return;
          litStates[idx] = false;
          AudioSystem.playCandleBlow();
          buttons[idx]?.classList.add("is-blown", "just-blown");
          setTimeout(() => buttons[idx]?.classList.remove("just-blown"), 1000);
          updateStatus();
        }, delay);
        delay += 95;
      });
    }

    function relightAll() {
      celebratedOnce = false;
      litStates = Array(count).fill(true);
      AudioSystem.playCandleLight();
      renderCandles();
    }

    function stopMicListening() {
      if (micRaf) cancelAnimationFrame(micRaf);
      micRaf = null;
      if (micStream) {
        micStream.getTracks().forEach((t) => t.stop());
        micStream = null;
      }
      $("#micStatusBox").hidden = true;
      $("#micMeterFill").style.width = "0%";
    }

    async function startMicListening() {
      if (micStream) {
        stopMicListening();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast("Microphone blow detection isn't supported here — tap the candles instead!");
        return;
      }
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ac = new AudioCtx();
        const source = ac.createMediaStreamSource(micStream);
        const analyser = ac.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        $("#micStatusBox").hidden = false;

        const monitor = (now) => {
          if (!micStream) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          const bins = Math.min(36, data.length);
          for (let i = 1; i < bins; i++) sum += data[i];
          const avg = sum / (bins - 1);
          const pct = Math.min(100, Math.round((avg / 115) * 100));
          $("#micMeterFill").style.width = `${pct}%`;

          if (avg > 62 && now > micCooldown) {
            micCooldown = now + 260;
            const nextLit = litStates.findIndex(Boolean);
            if (nextLit !== -1) {
              const btn = $$(".candle-btn")[nextLit];
              if (btn) toggleCandle(nextLit, btn);
            }
          }
          micRaf = requestAnimationFrame(monitor);
        };
        micRaf = requestAnimationFrame(monitor);
      } catch {
        showToast("Mic access declined — tap candles or click Blow All Candles!");
      }
    }

    function init() {
      $("#topbarRecipient").textContent = `For ${CFG.recipientName}`;
      $("#frontCoverRecipient").textContent = CFG.recipientName || "Someone Wonderful";
      const senderDisplay = String(CFG.senderName || "Someone who loves you").replace(/^with (?:all )?my love[, ]*/i, "");
      $("#frontCoverSender").textContent = senderDisplay || CFG.senderName;
      $("#coverEditionTag").textContent = CFG.cover?.editionTag || "Keepsake Edition";
      $("#coverDateTag").textContent = CFG.birthdayDate || "";
      $("#coverHeadline").textContent = CFG.cover?.headline || "Happy Birthday,";
      $("#coverRecipient").textContent = CFG.recipientName || "Friend";
      $("#backCoverRecipient").textContent = CFG.recipientName || "Friend";
      $("#backCoverFrom").textContent = CFG.senderName || "With love";
      const backFunnyPhoto = $("#backFunnyPhoto");
      resolveImageSource(backFunnyPhoto, "./assets/photos/funny_1", "Funny Birthday Memory");
      backFunnyPhoto.alt = `A funny memory of ${CFG.recipientName || "the birthday star"}`;
      $("#coverSubheadline").textContent = CFG.cover?.subheadline || "";
      $("#wishPromptText").textContent = CFG.cover?.wishPrompt || "";

      const coverImg = $("#coverPhotoImg");
      resolveImageSource(coverImg, CFG.cover?.photoBase || CFG.cover?.photo, "Cover Photo");
      coverImg.alt = `${CFG.recipientName || "Birthday"} birthday portrait`;
      ["front_1", "front_2", "front_3"].forEach((name, index) => {
        const img = $(`#frontCoverImg${index + 1}`);
        resolveImageSource(img, `./assets/photos/${name}`, `Front Cover Photo ${index + 1}`);
        img.alt = `${CFG.recipientName || "Birthday"} front cover photo ${index + 1}`;
      });
      $("#coverPhotoCaption").textContent = CFG.cover?.photoCaption || "";
      $("#coverPhotoDate").textContent = CFG.cover?.photoDate || "";

      renderCandles();

      $("#blowAllBtn")?.addEventListener("click", blowAll);
      $("#relightBtn")?.addEventListener("click", relightAll);
      $("#micBlowBtn")?.addEventListener("click", startMicListening);
      $("#micStopBtn")?.addEventListener("click", stopMicListening);
    }

    return { init };
  })();

  // ==========================================================================
  // 4. PAGE 3 — BIRTHDAY WISH LETTER (TYPEWRITER & READ MODE)
  // ==========================================================================
  const LetterModule = (() => {
    let typingTimer = null;
    let isTyping = false;

    function renderStaticLetter() {
      clearTimeout(typingTimer);
      isTyping = false;
      $("#typewriterBtn").innerHTML = "<span>⌨️ Typewriter Reveal</span>";
      const body = $("#letterBody");
      body.innerHTML = (CFG.letter?.paragraphs || [])
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
    }

    function runTypewriter() {
      if (isTyping) {
        renderStaticLetter();
        return;
      }

      const paragraphs = CFG.letter?.paragraphs || [];
      const body = $("#letterBody");
      body.innerHTML = "";
      isTyping = true;
      $("#typewriterBtn").innerHTML = "<span>⏭ Skip Typing</span>";

      let pIdx = 0;
      let cIdx = 0;
      let currentP = document.createElement("p");
      body.appendChild(currentP);

      function step() {
        if (!isTyping) return;
        const text = paragraphs[pIdx];
        if (!text) {
          renderStaticLetter();
          return;
        }
        if (cIdx < text.length) {
          currentP.textContent += text[cIdx];
          cIdx++;
          typingTimer = setTimeout(step, 18);
        } else {
          pIdx++;
          cIdx = 0;
          if (pIdx < paragraphs.length) {
            currentP = document.createElement("p");
            body.appendChild(currentP);
            typingTimer = setTimeout(step, 260);
          } else {
            renderStaticLetter();
          }
        }
      }
      step();
    }

    function openReadMode() {
      $("#readModeContent").innerHTML = $("#letterPaper").innerHTML;
      $("#readModeModal").hidden = false;
    }

    function init() {
      $("#letterChapterLabel").textContent = CFG.letter?.chapterLabel || "Page Three • Birthday Letter";
      $("#letterStampDate").textContent = CFG.letter?.stampDate || CFG.birthdayDate || "";
      $("#letterStampLocation").textContent = CFG.letter?.stampLocation || "Keepsake Post";
      $("#letterSenderPreview").textContent = CFG.senderName || "With Love";
      $("#letterSalutation").textContent = CFG.letter?.salutation || `Dear ${CFG.recipientName},`;
      $("#letterClosing").textContent = CFG.letter?.closing || "Warmly,";
      $("#letterSignature").textContent = CFG.letter?.signature || "";
      $("#letterPostscript").textContent = CFG.letter?.postscript || "";

      renderStaticLetter();

      $("#typewriterBtn")?.addEventListener("click", runTypewriter);
      $("#readModeBtn")?.addEventListener("click", openReadMode);
      $("#readModeCloseBtn")?.addEventListener("click", () => {
        $("#readModeModal").hidden = true;
      });
    }

    return { init };
  })();

  // ==========================================================================
  // 5. PAGE 4 — SECRET PHOTO & FAVOURITE PHOTOS GALLERY (photo_1, photo_2...)
  // ==========================================================================
  const GalleryModule = (() => {
    let allGalleryItems = [];
    let currentLightboxIdx = 0;
    let holdRaf = null;
    let holdStart = 0;
    let secretRevealed = false;
    const HOLD_DURATION = 1200;
    const CIRCUMFERENCE = 276.46;

    function revealSecret() {
      if (secretRevealed) return;
      secretRevealed = true;
      AudioSystem.playSecretReveal();
      launchConfetti(55);
      $("#secretLockedView").hidden = true;
      $("#secretRevealedView").hidden = false;
    }

    function resealSecret() {
      secretRevealed = false;
      $("#secretRevealedView").hidden = true;
      $("#secretLockedView").hidden = false;
      $("#holdRingProgress").style.strokeDashoffset = String(CIRCUMFERENCE);
    }

    function initHoldButton() {
      const btn = $("#secretHoldBtn");
      const ring = $("#holdRingProgress");
      if (!btn || !ring) return;

      const cancelHold = () => {
        if (holdRaf) cancelAnimationFrame(holdRaf);
        holdRaf = null;
        btn.classList.remove("is-holding");
        if (!secretRevealed) ring.style.strokeDashoffset = String(CIRCUMFERENCE);
      };

      const startHold = (e) => {
        if (secretRevealed) return;
        e.preventDefault();
        btn.classList.add("is-holding");
        holdStart = performance.now();

        const tick = (now) => {
          const elapsed = now - holdStart;
          const progress = Math.min(1, elapsed / HOLD_DURATION);
          ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - progress));
          if (progress >= 1) {
            btn.classList.remove("is-holding");
            revealSecret();
          } else {
            holdRaf = requestAnimationFrame(tick);
          }
        };
        holdRaf = requestAnimationFrame(tick);
      };

      btn.addEventListener("pointerdown", startHold);
      btn.addEventListener("pointerup", cancelHold);
      btn.addEventListener("pointerleave", cancelHold);
      btn.addEventListener("pointercancel", cancelHold);
      btn.addEventListener("dblclick", revealSecret);
      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          revealSecret();
        }
      });

      $("#resealSecretBtn")?.addEventListener("click", resealSecret);
    }

    function openLightbox(index) {
      if (!allGalleryItems.length) return;
      currentLightboxIdx = (index + allGalleryItems.length) % allGalleryItems.length;
      const item = allGalleryItems[currentLightboxIdx];

      const img = $("#lightboxImg");
      delete img.dataset.fallbackApplied;
      img.alt = item.title;
      if (item.resolvedSrc) {
        img.src = item.resolvedSrc;
      } else {
        resolveImageSource(img, item.basePath || item.src, item.title);
      }

      $("#lightboxDate").textContent = item.date || "";
      $("#lightboxLocation").textContent = item.location || "Favourite Photo";
      $("#lightboxTitle").textContent = item.title || "";
      $("#lightboxCaption").textContent = item.caption || "";
      $("#lightboxNote").textContent = item.note || "";
      $("#lightboxModal").hidden = false;
    }

    function init() {
      const secret = CFG.secretPhoto || {};
      const secretImg = $("#secretPhotoImg");
      const secretEntry = {
        id: "photo_secret",
        title: secret.title || "Secret Favourite Photo",
        date: secret.date || "",
        location: "Sealed Envelope",
        basePath: secret.basePath || "./assets/photos/photo_secret",
        caption: secret.caption || "",
        note: secret.note || "",
        resolvedSrc: ""
      };
      resolveImageSource(secretImg, secretEntry.basePath, secretEntry.title, (src) => {
        secretEntry.resolvedSrc = src;
      });
      $("#secretDate").textContent = secretEntry.date;
      $("#secretTitle").textContent = secretEntry.title;
      $("#secretCaption").textContent = secretEntry.caption;
      $("#secretNote").textContent = secretEntry.note;

      const photos = (CFG.favouritePhotos || []).map((p, idx) => ({
        ...p,
        basePath: p.basePath || `./assets/photos/photo_${idx + 1}`,
        resolvedSrc: ""
      }));

      allGalleryItems = [...photos, secretEntry];

      const grid = $("#photoGrid");
      grid.innerHTML = "";
      photos.forEach((photo, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "polaroid-card";
        card.innerHTML = `
          <div class="polaroid-thumb">
            <img src="./assets/photos/photo_${idx + 1}.svg" alt="${escapeHtml(photo.title)}" loading="lazy" />
          </div>
          <div class="polaroid-info">
            <h4>${escapeHtml(photo.title)}</h4>
            <span>${escapeHtml(photo.date)}</span>
          </div>
        `;
        const imgEl = card.querySelector("img");
        resolveImageSource(imgEl, photo.basePath, photo.title, (src) => {
          photo.resolvedSrc = src;
        });
        card.addEventListener("click", () => openLightbox(idx));
        grid.appendChild(card);
      });

      $("#secretOpenLightboxBtn")?.addEventListener("click", () => {
        openLightbox(photos.length);
      });

      $("#lightboxCloseBtn")?.addEventListener("click", () => {
        $("#lightboxModal").hidden = true;
      });
      $("#lightboxPrevBtn")?.addEventListener("click", () => openLightbox(currentLightboxIdx - 1));
      $("#lightboxNextBtn")?.addEventListener("click", () => openLightbox(currentLightboxIdx + 1));

      initHoldButton();
    }

    return {
      init,
      isLightboxOpen: () => !$("#lightboxModal").hidden,
      prev: () => openLightbox(currentLightboxIdx - 1),
      next: () => openLightbox(currentLightboxIdx + 1)
    };
  })();

  // ==========================================================================
  // 6. PAGE 5 LEFT — BEST VIDEOS TABLE (video_1, video_2, ...)
  // ==========================================================================
  const BestVideosModule = (() => {
    function openVideoPlayer(video, idx) {
      $("#videoPlayerTitle").textContent = video.title || `Video ${idx + 1}`;
      $("#videoPlayerCreator").textContent = `${video.vibe || "Best Clip"} • ${video.id || `video_${idx + 1}`}`;
      $("#videoPlayerNote").textContent = video.note || "";

      const base = video.basePath || `./assets/videos/video_${idx + 1}`;
      const stage = $("#videoPlayerStage");
      stage.innerHTML = "";

      const videoEl = document.createElement("video");
      videoEl.controls = true;
      videoEl.playsInline = true;
      videoEl.autoplay = true;

      const candidates = [`${base}.mp4`, `${base}.webm`, `${base}.mov`];
      let extIndex = 0;

      const tryNextVideo = () => {
        if (extIndex >= candidates.length) {
          stage.innerHTML = `
            <div style="padding:24px;text-align:center;color:#f5ebd9;">
              <p style="margin:0 0 8px;font-weight:600;">Video file ready to drop in</p>
              <p style="margin:0;font-size:0.84rem;opacity:0.82;">
                Place your clip at <code>${escapeHtml(base)}.mp4</code> (or <code>.webm</code>) in <code>assets/videos/</code> to watch it right here!
              </p>
            </div>`;
          return;
        }
        videoEl.src = candidates[extIndex++];
      };

      videoEl.addEventListener("error", tryNextVideo);
      stage.appendChild(videoEl);
      tryNextVideo();

      $("#videoPlayerModal").hidden = false;
    }

    function init() {
      const videos = CFG.videos || [];
      const tbody = $("#bestVideosTbody");
      tbody.innerHTML = "";

      videos.forEach((vid, idx) => {
        const tr = document.createElement("tr");
        const numLabel = String(idx + 1).padStart(2, "0");
        tr.innerHTML = `
          <td class="vid-rank">${numLabel}</td>
          <td class="vid-title-cell">
            <strong>${escapeHtml(vid.title)}</strong>
            <small>${escapeHtml(vid.id || `video_${idx + 1}`)}.mp4</small>
          </td>
          <td><span class="vid-vibe-pill">${escapeHtml(vid.vibe || "Highlight")}</span></td>
          <td>${escapeHtml(vid.duration || "—")}</td>
          <td>
            <button class="vid-play-btn" type="button" aria-label="Play ${escapeHtml(vid.title)}">
              ▶ Play
            </button>
          </td>
        `;
        tr.addEventListener("click", () => openVideoPlayer(vid, idx));
        tbody.appendChild(tr);
      });

      $("#videoPlayerCloseBtn")?.addEventListener("click", () => {
        $("#videoPlayerStage").innerHTML = "";
        $("#videoPlayerModal").hidden = true;
      });
    }

    return { init };
  })();

  // ==========================================================================
  // 7. PAGE 5 RIGHT — INTERACTIVE SURPRISE NOTES FROM notes/note_1.js...
  // ==========================================================================
  const NotesModule = (() => {
    const REACTION_EMOJIS = ["❤️", "🥳", "🥹", "✨"];
    const loadedNotes = [];
    const openedSet = new Set();
    let reactionsMap = {};

    // Global registration hook used by notes/note_1.js, note_2.js, ...
    window.registerBirthdayNote = (noteObj) => {
      if (!noteObj || typeof noteObj !== "object") return;
      loadedNotes.push(noteObj);
    };

    function loadReactions() {
      try {
        reactionsMap = JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTE_REACTIONS) || "{}");
      } catch {
        reactionsMap = {};
      }
    }

    function saveReactions() {
      localStorage.setItem(STORAGE_KEYS.NOTE_REACTIONS, JSON.stringify(reactionsMap));
    }

    function loadNotesSequentially(callback) {
      let index = 1;
      const maxProbe = 25;

      function loadNext() {
        if (index > maxProbe) {
          callback();
          return;
        }
        const script = document.createElement("script");
        script.src = `./notes/note_${index}.js`;
        script.onload = () => {
          index++;
          loadNext();
        };
        script.onerror = () => {
          script.remove();
          callback();
        };
        document.body.appendChild(script);
      }
      loadNext();
    }

    function updateCounter() {
      const total = loadedNotes.length;
      const opened = openedSet.size;
      $("#notesOpenedCount").textContent = `${opened} of ${total} opened`;
      $("#toggleAllNotesBtn").textContent =
        total > 0 && opened === total ? "✉️ Fold All" : "💌 Unfold All";
    }

    function renderDeck(spotlightId = null) {
      const deck = $("#notesDeck");
      deck.innerHTML = "";

      if (!loadedNotes.length) {
        deck.innerHTML = `<p class="leaf-subtitle">Add <code>note_1.js</code> inside the <code>notes/</code> folder to show notes here.</p>`;
        updateCounter();
        return;
      }

      loadedNotes.forEach((note, idx) => {
        const noteId = note.id || `note_${idx + 1}`;
        const theme = ["butter", "blush", "sage", "lavender"].includes(note.color)
          ? note.color
          : ["butter", "blush", "sage", "lavender"][idx % 4];
        const isOpen = openedSet.has(noteId);

        const card = document.createElement("article");
        card.className = `note-flip-card theme-${theme}` + (spotlightId === noteId ? " is-spotlight" : "");
        card.dataset.noteId = noteId;

        const topBar = `
          <div class="note-card-top">
            <span class="note-file-badge">${escapeHtml(noteId)}</span>
            <span class="note-mood-tag">${escapeHtml(note.tag || "Wish")}</span>
          </div>
        `;

        if (!isOpen) {
          card.innerHTML = `
            ${topBar}
            <button class="note-sealed-trigger" type="button" aria-label="Unfold note from ${escapeHtml(note.from)}">
              <span class="note-seal-icon">✉</span>
              <span class="note-sealed-from">From ${escapeHtml(note.from || "A Friend")}</span>
              <span class="note-sealed-hint">Tap to unfold surprise</span>
            </button>
          `;
          card.querySelector(".note-sealed-trigger").addEventListener("click", () => {
            openedSet.add(noteId);
            AudioSystem.playPageTurn();
            renderDeck(noteId);
            if (openedSet.size === loadedNotes.length) {
              launchConfetti(60);
              showToast("All birthday notes unfolded!");
            }
          });
        } else {
          const noteReacts = reactionsMap[noteId] || {};
          const reactionButtonsHtml = REACTION_EMOJIS.map((emoji) => {
            const count = noteReacts[emoji] || 0;
            return `
              <button class="reaction-chip${count > 0 ? " is-active" : ""}" type="button" data-emoji="${emoji}">
                <span>${emoji}</span>${count > 0 ? `<span>${count}</span>` : ""}
              </button>
            `;
          }).join("");

          card.innerHTML = `
            ${topBar}
            <div class="note-unfolded-body">
              <div class="note-author-row">
                <span class="note-author">${escapeHtml(note.from || "Friend")}</span>
                <span class="note-date">${escapeHtml(note.date || "")}</span>
              </div>
              <p class="note-text">${escapeHtml(note.message || "")}</p>
              <div class="note-reactions-row">
                <div class="reaction-group">${reactionButtonsHtml}</div>
                <button class="note-fold-btn" type="button">Fold</button>
              </div>
            </div>
          `;

          card.querySelectorAll(".reaction-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
              const emoji = chip.dataset.emoji;
              if (!reactionsMap[noteId]) reactionsMap[noteId] = {};
              reactionsMap[noteId][emoji] = (reactionsMap[noteId][emoji] || 0) + 1;
              saveReactions();
              AudioSystem.playPopChime();
              renderDeck();
            });
          });

          card.querySelector(".note-fold-btn").addEventListener("click", () => {
            openedSet.delete(noteId);
            AudioSystem.playKeyClick();
            renderDeck();
          });
        }

        deck.appendChild(card);
      });

      updateCounter();

      if (spotlightId) {
        const spotEl = deck.querySelector(`[data-note-id="${CSS.escape(spotlightId)}"]`);
        spotEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    function formatNotesText() {
      return loadedNotes
        .map((n, i) => `[${n.id || `note_${i + 1}`}] From ${n.from} (${n.tag || "Wish"} • ${n.date || ""}):\n${n.message}`)
        .join("\n\n---\n\n");
    }

    function init() {
      loadReactions();
      loadNotesSequentially(() => {
        renderDeck();
      });

      $("#randomNoteBtn")?.addEventListener("click", () => {
        if (!loadedNotes.length) return;
        const pickIdx = Math.floor(Math.random() * loadedNotes.length);
        const pick = loadedNotes[pickIdx];
        const pickId = pick.id || `note_${pickIdx + 1}`;
        openedSet.add(pickId);
        AudioSystem.playSecretReveal();
        launchConfetti(45);
        renderDeck(pickId);
        showToast(`Spotlight on ${pickId} from ${pick.from}!`);
      });

      $("#toggleAllNotesBtn")?.addEventListener("click", () => {
        if (!loadedNotes.length) return;
        const allOpen = openedSet.size === loadedNotes.length;
        if (allOpen) {
          openedSet.clear();
          AudioSystem.playKeyClick();
        } else {
          loadedNotes.forEach((n, i) => openedSet.add(n.id || `note_${i + 1}`));
          AudioSystem.playPageTurn();
          launchConfetti(50);
        }
        renderDeck();
      });

      $("#copyNotesBtn")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(formatNotesText());
          showToast("All birthday notes copied to clipboard!");
        } catch {
          showToast("Could not copy automatically — try Export instead.");
        }
      });

      $("#exportNotesBtn")?.addEventListener("click", () => {
        const blob = new Blob([formatNotesText()], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${(CFG.recipientName || "birthday").toLowerCase()}-keepsake-notes.txt`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Exported keepsake notes (.txt)");
      });
    }

    return { init };
  })();

  // ==========================================================================
  // GLOBAL KEYBOARD SHORTCUTS & MODAL BACKDROP CLOSING
  // ==========================================================================
  function initGlobalEvents() {
    $$(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          if (backdrop.id === "videoPlayerModal") {
            $("#videoPlayerStage").innerHTML = "";
          }
          backdrop.hidden = true;
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      const anyModalOpen = $$(".modal-backdrop").some((m) => !m.hidden);
      if (e.key === "Escape") {
        $$(".modal-backdrop").forEach((m) => {
          if (!m.hidden) {
            if (m.id === "videoPlayerModal") $("#videoPlayerStage").innerHTML = "";
            m.hidden = true;
          }
        });
        return;
      }

      if (GalleryModule.isLightboxOpen()) {
        if (e.key === "ArrowLeft") GalleryModule.prev();
        if (e.key === "ArrowRight") GalleryModule.next();
        return;
      }

      if (PasslockGate.isLocked() || anyModalOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft") {
        BookNav.flipToPage(BookNav.getCurrentPage() - 1);
      } else if (e.key === "ArrowRight") {
        BookNav.flipToPage(BookNav.getCurrentPage() + 1);
      }
    });
  }

  // ==========================================================================
  // BACKGROUND COLOR THEME CONTROLLER
  // ==========================================================================
  const ThemeModule = (() => {
    function applyTheme(preset, customCss = "") {
      if (customCss) {
        document.body.removeAttribute("data-bg-theme");
        document.body.style.setProperty("--custom-bg", customCss);
      } else {
        document.body.style.removeProperty("--custom-bg");
        document.body.setAttribute("data-bg-theme", preset || "espresso");
      }

      $$(".bg-swatch").forEach((btn) => {
        btn.classList.toggle("is-active", !customCss && btn.dataset.theme === preset);
      });
    }

    function init() {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.BG_THEME);
      if (savedTheme) {
        applyTheme(savedTheme, "");
      } else if (CFG.theme?.customBackground) {
        applyTheme("", CFG.theme.customBackground);
      } else {
        applyTheme(CFG.theme?.backgroundPreset || "espresso", "");
      }

      $$(".bg-swatch").forEach((btn) => {
        btn.addEventListener("click", () => {
          const themeName = btn.dataset.theme;
          localStorage.setItem(STORAGE_KEYS.BG_THEME, themeName);
          applyTheme(themeName, "");
          showToast(`Background changed to ${btn.title}`);
        });
      });
    }

    return { init };
  })();

  // ==========================================================================
  // BOOTSTRAP
  // ==========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    document.title = `${CFG.recipientName || "Birthday"} • Birthday Secretbook`;
    ThemeModule.init();
    AudioSystem.initControls();
    PasslockGate.init();
    BookNav.init();
    CandlesModule.init();
    LetterModule.init();
    GalleryModule.init();
    BestVideosModule.init();
    NotesModule.init();
    initGlobalEvents();
  });
})();
