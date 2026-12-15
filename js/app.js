/**
 * ============================================================================
 * BIRTHDAY KEEPSAKE STORYBOOK — APPLICATION LOGIC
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
    NOTES: "birthday_keepsake_notes_v1",
    VIDEOS: "birthday_keepsake_videos_v1",
    SFX_MUTED: "birthday_keepsake_sfx_muted_v1"
  };

  const PAGE_META = {
    1: "Cover & Candles",
    2: "Birthday Letter",
    3: "Memories",
    4: "Videos & Wishes"
  };

  // ==========================================================================
  // UTILITIES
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

  function attachImageFallback(imgEl, label) {
    if (!imgEl) return;
    imgEl.addEventListener("error", () => {
      if (imgEl.dataset.fallbackApplied) return;
      imgEl.dataset.fallbackApplied = "1";
      imgEl.src = makeFallbackSvgDataUri(label || imgEl.alt);
    });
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

    // Gentle Happy Birthday celesta melody [freqHz, durationBeats]
    const BIRTHDAY_MELODY = [
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [349.23, 1], [329.63, 2],
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [392.0, 1], [349.23, 2],
      [261.63, 0.75], [261.63, 0.25], [523.25, 1], [440.0, 1], [349.23, 1], [329.63, 1], [293.66, 1.5],
      [466.16, 0.75], [466.16, 0.25], [440.0, 1], [349.23, 1], [392.0, 1], [349.23, 2.2]
    ];

    // Warm pentatonic starlight notes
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

    // Subtle Sound Effects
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
      const bufferSize = Math.floor(ac.sampleRate * 0.14);
      const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.25;
      }
      const noise = ac.createBufferSource();
      noise.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400;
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

    // Background Music Playback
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
        const ms = beats * 460;
        synthInterval = setTimeout(stepBirthday, ms);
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
      if (isPlaying) {
        stopAllMusic();
      } else {
        playCurrentTrack();
      }
    }

    function setVolume(val) {
      volume = Math.max(0, Math.min(1, Number(val)));
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
      }
      if (htmlAudio) {
        htmlAudio.volume = volume;
      }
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
        if (customSub) {
          $("#musicTrackSub").textContent = customSub;
        } else {
          $("#musicTrackSub").textContent = isPlaying ? (track.artist || "Playing") : "Paused";
        }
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
      playKeyClick,
      playWrongCode,
      playUnlockChime,
      playPageTurn,
      playCandleBlow,
      playCandleLight,
      playCelebration,
      playSecretReveal,
      ensurePlayingIfIdle: () => {
        if (!isPlaying) playCurrentTrack();
      }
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
      launchConfetti(65);

      setTimeout(() => {
        $("#passlockGate").classList.add("is-unlocking");
      }, 360);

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
      if (entered.length === passcode.length) {
        checkCode();
      }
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
      $("#gateBadge").textContent = CFG.gate?.badge || "Keepsake Vault";
      $("#gateTitle").textContent = CFG.gate?.title || "A Birthday Storybook";
      $("#gateSubtitle").textContent = CFG.gate?.subtitle || "Enter the secret combination to unseal your book.";
      $("#hintBox").textContent = CFG.passcodeHint || "No hint configured.";

      const demoBtn = $("#demoUnlockBtn");
      if (demoBtn && CFG.gate?.showDemoUnlock) {
        demoBtn.hidden = false;
        demoBtn.textContent = CFG.gate.demoLabel || `Unlock Preview (${passcode})`;
        demoBtn.addEventListener("click", () => {
          if (busy) return;
          entered = passcode;
          unlockBook();
        });
      }

      $("#hintBtn")?.addEventListener("click", () => {
        const box = $("#hintBox");
        const expanded = !box.hidden;
        box.hidden = expanded;
        $("#hintBtn").setAttribute("aria-expanded", String(!expanded));
      });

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
        if (/^[0-9]$/.test(e.key)) {
          handleDigit(e.key);
        } else if (e.key === "Backspace") {
          handleBackspace();
        } else if (e.key === "Escape") {
          handleClear();
        }
      });

      renderDots();
    }

    return { init, isLocked: () => locked };
  })();

  // ==========================================================================
  // 2. BOOK NAVIGATION (DESKTOP SPREAD / MOBILE SINGLE PAGE)
  // ==========================================================================
  const BookNav = (() => {
    let currentPage = 1;
    const totalPages = 4;

    function goToPage(nextPage, playSound = true) {
      const target = Math.max(1, Math.min(totalPages, Number(nextPage)));
      if (target === currentPage) return;

      const dir = target > currentPage ? "anim-next" : "anim-prev";
      currentPage = target;
      if (playSound) AudioSystem.playPageTurn();

      $$(".book-page").forEach((pageEl) => {
        const num = Number(pageEl.dataset.page);
        pageEl.classList.remove("is-active", "anim-next", "anim-prev");
        if (num === currentPage) {
          pageEl.classList.add("is-active", dir);
        }
      });

      $$(".page-tab").forEach((tab) => {
        tab.classList.toggle("is-active", Number(tab.dataset.goto) === currentPage);
      });

      $$(".page-dot").forEach((dot) => {
        dot.classList.toggle("is-active", Number(dot.dataset.goto) === currentPage);
      });

      $("#prevPageBtn").disabled = currentPage === 1;
      $("#nextPageBtn").disabled = currentPage === totalPages;
      $("#pageIndicatorText").textContent = `Page ${currentPage} of ${totalPages} • ${PAGE_META[currentPage]}`;

      if (window.innerWidth < 960) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }

    function init() {
      $$("[data-goto]").forEach((el) => {
        el.addEventListener("click", () => goToPage(el.dataset.goto));
      });
      $("#prevPageBtn")?.addEventListener("click", () => goToPage(currentPage - 1));
      $("#nextPageBtn")?.addEventListener("click", () => goToPage(currentPage + 1));

      $("#prevPageBtn").disabled = true;

      // Touch swipe navigation on book stage
      let touchStartX = 0;
      let touchStartY = 0;
      const stage = $("#bookStage");
      stage?.addEventListener("touchstart", (e) => {
        if (e.target.closest("input, textarea, button, select")) return;
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
      }, { passive: true });

      stage?.addEventListener("touchend", (e) => {
        if (!touchStartX) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartX = 0;
        if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) goToPage(currentPage + 1);
          else goToPage(currentPage - 1);
        }
      }, { passive: true });
    }

    return { init, goToPage, getCurrentPage: () => currentPage };
  })();

  // ==========================================================================
  // 3. PAGE 1 — COVER & INTERACTIVE CANDLES + MIC BLOW DETECTOR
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
          // Focus on low/mid broadband breath bins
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
        showToast("Mic access declined — you can tap candles or click Blow All Candles!");
      }
    }

    function init() {
      $("#topbarRecipient").textContent = `For ${CFG.recipientName}`;
      $("#coverEditionTag").textContent = CFG.cover?.editionTag || "Keepsake Edition";
      $("#coverDateTag").textContent = CFG.birthdayDate || "";
      $("#coverHeadline").textContent = CFG.cover?.headline || "Happy Birthday,";
      $("#coverRecipient").textContent = CFG.recipientName || "Friend";
      $("#coverSubheadline").textContent = CFG.cover?.subheadline || "";
      $("#wishPromptText").textContent = CFG.cover?.wishPrompt || "";

      const coverImg = $("#coverPhotoImg");
      coverImg.src = CFG.cover?.photo || makeFallbackSvgDataUri("Cover Photo");
      attachImageFallback(coverImg, "Cover Photo");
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
  // 4. PAGE 2 — BIRTHDAY WISH LETTER (TYPEWRITER & READ MODE)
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
      const target = $("#readModeContent");
      target.innerHTML = $("#letterPaper").innerHTML;
      $("#readModeModal").hidden = false;
    }

    function init() {
      $("#letterChapterLabel").textContent = CFG.letter?.chapterLabel || "Page Two • Birthday Letter";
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
  // 5. PAGE 3 — SECRET MEMORY (HOLD TO REVEAL) & PHOTO GALLERY LIGHTBOX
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
      img.src = item.src;
      img.alt = item.title;
      attachImageFallback(img, item.title);

      $("#lightboxDate").textContent = item.date || "";
      $("#lightboxLocation").textContent = item.location || "Keepsake Memory";
      $("#lightboxTitle").textContent = item.title || "";
      $("#lightboxCaption").textContent = item.caption || "";
      $("#lightboxNote").textContent = item.note || "";
      $("#lightboxModal").hidden = false;
    }

    function init() {
      const secret = CFG.secretMemory || {};
      const secretImg = $("#secretPhotoImg");
      secretImg.src = secret.src || makeFallbackSvgDataUri("Secret Memory");
      attachImageFallback(secretImg, secret.title || "Secret Memory");
      $("#secretDate").textContent = secret.date || "";
      $("#secretTitle").textContent = secret.title || "Secret Memory";
      $("#secretCaption").textContent = secret.caption || "";
      $("#secretNote").textContent = secret.note || "";

      const photos = CFG.photos || [];
      allGalleryItems = [
        ...photos,
        {
          id: "secret",
          title: secret.title || "Secret Memory",
          date: secret.date || "",
          location: "Sealed Envelope",
          src: secret.src,
          caption: secret.caption,
          note: secret.note
        }
      ];

      const grid = $("#photoGrid");
      grid.innerHTML = "";
      photos.forEach((photo, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "polaroid-card";
        card.innerHTML = `
          <div class="polaroid-thumb">
            <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
          </div>
          <div class="polaroid-info">
            <h4>${escapeHtml(photo.title)}</h4>
            <span>${escapeHtml(photo.date)}</span>
          </div>
        `;
        attachImageFallback(card.querySelector("img"), photo.title);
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
  // 6. PAGE 4 — FAVOURITE TIKTOK / LOCAL VIDEOS & SPECIAL NOTES
  // ==========================================================================
  const VideosModule = (() => {
    let videos = [];
    let editingId = null;

    function loadVideos() {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.VIDEOS);
        if (saved) {
          videos = JSON.parse(saved);
          return;
        }
      } catch {
        // fallback to config
      }
      videos = (CFG.videos || []).map((v) => ({ ...v }));
    }

    function saveVideos() {
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(videos));
    }

    function extractTikTokId(urlOrId) {
      if (!urlOrId) return "";
      const str = String(urlOrId).trim();
      if (/^\d{10,25}$/.test(str)) return str;
      const match = str.match(/\/video\/(\d{10,25})/);
      return match ? match[1] : "";
    }

    function openPlayer(video) {
      $("#videoPlayerTitle").textContent = video.title || "Favourite Video";
      $("#videoPlayerCreator").textContent = video.creator || "";
      $("#videoPlayerNote").textContent = video.note || "";

      const extLink = $("#videoOpenExternal");
      if (video.tiktokUrl) {
        extLink.href = video.tiktokUrl;
        extLink.hidden = false;
      } else {
        extLink.hidden = true;
      }

      const stage = $("#videoPlayerStage");
      stage.innerHTML = "";

      if (video.localSrc) {
        const vidEl = document.createElement("video");
        vidEl.src = video.localSrc;
        if (video.poster) vidEl.poster = video.poster;
        vidEl.controls = true;
        vidEl.playsInline = true;
        vidEl.autoplay = true;
        vidEl.addEventListener("error", () => {
          stage.innerHTML = `
            <div style="padding:24px;text-align:center;color:#f5ebd9;">
              <p style="margin:0 0 8px;font-weight:600;">Local video file not found yet</p>
              <p style="margin:0;font-size:0.84rem;opacity:0.8;">
                Drop your video at <code>${escapeHtml(video.localSrc)}</code> or click <strong>Edit</strong> to paste a TikTok URL.
              </p>
            </div>`;
        });
        stage.appendChild(vidEl);
      } else {
        const ttId = extractTikTokId(video.tiktokUrl);
        if (ttId) {
          const iframe = document.createElement("iframe");
          iframe.src = `https://www.tiktok.com/embed/v2/${ttId}`;
          iframe.allow = "encrypted-media; fullscreen";
          iframe.title = video.title || "TikTok Video";
          stage.appendChild(iframe);
        } else {
          stage.innerHTML = `
            <div style="padding:24px;text-align:center;color:#f5ebd9;">
              <p style="margin:0 0 8px;font-weight:600;">Ready for your TikTok or local clip</p>
              <p style="margin:0;font-size:0.84rem;opacity:0.8;">
                Paste a full TikTok video URL (containing <code>/video/ID</code>) or open TikTok below.
              </p>
            </div>`;
        }
      }

      $("#videoPlayerModal").hidden = false;
    }

    function openForm(video = null) {
      editingId = video ? video.id : null;
      $("#videoFormHeading").textContent = video ? "Edit Favourite Video" : "Add Favourite Video";
      $("#vidTitleInput").value = video?.title || "";
      $("#vidCreatorInput").value = video?.creator || "";
      $("#vidUrlInput").value = video?.tiktokUrl || "";
      $("#vidLocalInput").value = video?.localSrc || "";
      $("#vidNoteInput").value = video?.note || "";
      $("#videoFormModal").hidden = false;
    }

    function renderVideos() {
      const list = $("#videoList");
      list.innerHTML = "";
      if (!videos.length) {
        list.innerHTML = `<p class="leaf-subtitle">No videos yet. Click "+ Add Video" to add a TikTok URL or local clip!</p>`;
        return;
      }

      videos.forEach((vid) => {
        const ttId = extractTikTokId(vid.tiktokUrl);
        const badgeText = vid.localSrc ? "Local MP4" : ttId ? "TikTok" : "Link";
        const card = document.createElement("article");
        card.className = "video-card";
        card.innerHTML = `
          <button class="video-poster" type="button" aria-label="Play ${escapeHtml(vid.title)}" style="background:linear-gradient(145deg, ${escapeHtml(vid.accent || "#8c525f")}, #2b1e1c)">
            <span class="video-poster-play">▶</span>
            <span class="video-badge">${badgeText}</span>
          </button>
          <div class="video-body">
            <h3 class="video-title">${escapeHtml(vid.title)}</h3>
            <span class="video-creator">${escapeHtml(vid.creator || "Favourite Clip")}</span>
            <p class="video-note">${escapeHtml(vid.note || "")}</p>
            <div class="video-actions">
              <button class="mini-action-btn js-play" type="button">Watch</button>
              <button class="mini-action-btn js-edit" type="button">Edit</button>
              <button class="mini-action-btn is-danger js-del" type="button">Remove</button>
            </div>
          </div>
        `;
        card.querySelector(".video-poster").addEventListener("click", () => openPlayer(vid));
        card.querySelector(".js-play").addEventListener("click", () => openPlayer(vid));
        card.querySelector(".js-edit").addEventListener("click", () => openForm(vid));
        card.querySelector(".js-del").addEventListener("click", () => {
          videos = videos.filter((v) => v.id !== vid.id);
          saveVideos();
          renderVideos();
          showToast("Video removed");
        });
        list.appendChild(card);
      });
    }

    function init() {
      loadVideos();
      renderVideos();

      $("#addVideoBtn")?.addEventListener("click", () => openForm(null));
      $("#videoFormCloseBtn")?.addEventListener("click", () => { $("#videoFormModal").hidden = true; });
      $("#videoFormCancelBtn")?.addEventListener("click", () => { $("#videoFormModal").hidden = true; });
      $("#videoPlayerCloseBtn")?.addEventListener("click", () => {
        $("#videoPlayerStage").innerHTML = "";
        $("#videoPlayerModal").hidden = true;
      });

      $("#videoForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const entry = {
          id: editingId || `vid-${Date.now()}`,
          title: $("#vidTitleInput").value.trim(),
          creator: $("#vidCreatorInput").value.trim() || "@favourite",
          tiktokUrl: $("#vidUrlInput").value.trim(),
          localSrc: $("#vidLocalInput").value.trim(),
          note: $("#vidNoteInput").value.trim(),
          accent: "#c86446"
        };
        if (editingId) {
          videos = videos.map((v) => (v.id === editingId ? { ...v, ...entry } : v));
          showToast("Video updated");
        } else {
          videos.unshift(entry);
          showToast("Video added to keepsake");
        }
        saveVideos();
        renderVideos();
        $("#videoFormModal").hidden = true;
      });
    }

    return { init };
  })();

  const NotesModule = (() => {
    let notes = [];
    let editingNoteId = null;

    function loadNotes() {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.NOTES);
        if (saved) {
          notes = JSON.parse(saved);
          return;
        }
      } catch {
        // fallback to config
      }
      notes = (CFG.initialNotes || []).map((n) => ({ ...n }));
    }

    function saveNotes() {
      localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    }

    function formatNotesText() {
      return notes
        .map((n) => `[${n.date}] ${n.author} (${n.mood}):\n${n.text}`)
        .join("\n\n---\n\n");
    }

    function cancelEdit() {
      editingNoteId = null;
      $("#noteAuthorInput").value = "";
      $("#noteTextInput").value = "";
      $("#noteSubmitBtn").textContent = "Save Note";
      $("#noteCancelEditBtn").hidden = true;
    }

    function renderNotes() {
      const wall = $("#notesList");
      wall.innerHTML = "";
      if (!notes.length) {
        wall.innerHTML = `<p class="leaf-subtitle">No notes yet — write the first birthday wish above!</p>`;
        return;
      }

      notes.forEach((note) => {
        const item = document.createElement("article");
        item.className = "note-item";
        item.innerHTML = `
          <div class="note-item-head">
            <div class="note-author-wrap">
              <span class="note-author">${escapeHtml(note.author)}</span>
              <span class="note-mood-tag">${escapeHtml(note.mood)}</span>
            </div>
            <span class="note-date">${escapeHtml(note.date)}</span>
          </div>
          <p class="note-text">${escapeHtml(note.text)}</p>
          <div class="note-item-actions">
            <button class="mini-action-btn js-edit-note" type="button">Edit</button>
            <button class="mini-action-btn is-danger js-del-note" type="button">Delete</button>
          </div>
        `;
        item.querySelector(".js-edit-note").addEventListener("click", () => {
          editingNoteId = note.id;
          $("#noteAuthorInput").value = note.author;
          $("#noteMoodInput").value = note.mood;
          $("#noteTextInput").value = note.text;
          $("#noteSubmitBtn").textContent = "Update Note";
          $("#noteCancelEditBtn").hidden = false;
          $("#noteTextInput").focus();
        });
        item.querySelector(".js-del-note").addEventListener("click", () => {
          notes = notes.filter((n) => n.id !== note.id);
          saveNotes();
          renderNotes();
          showToast("Note deleted");
        });
        wall.appendChild(item);
      });
    }

    function init() {
      loadNotes();
      renderNotes();

      $("#noteForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const author = $("#noteAuthorInput").value.trim();
        const mood = $("#noteMoodInput").value;
        const text = $("#noteTextInput").value.trim();
        if (!author || !text) return;

        const today = new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric"
        });

        if (editingNoteId) {
          notes = notes.map((n) =>
            n.id === editingNoteId ? { ...n, author, mood, text } : n
          );
          cancelEdit();
          showToast("Note updated");
        } else {
          notes.unshift({
            id: `note-${Date.now()}`,
            author,
            mood,
            date: today,
            text
          });
          $("#noteTextInput").value = "";
          showToast("Keepsake note saved");
        }
        saveNotes();
        renderNotes();
      });

      $("#noteCancelEditBtn")?.addEventListener("click", cancelEdit);

      $("#copyNotesBtn")?.addEventListener("click", async () => {
        const text = formatNotesText();
        try {
          await navigator.clipboard.writeText(text);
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
        BookNav.goToPage(BookNav.getCurrentPage() - 1);
      } else if (e.key === "ArrowRight") {
        BookNav.goToPage(BookNav.getCurrentPage() + 1);
      }
    });
  }

  // ==========================================================================
  // BOOTSTRAP
  // ==========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    document.title = `${CFG.recipientName || "Birthday"} • Keepsake Storybook`;
    AudioSystem.initControls();
    PasslockGate.init();
    BookNav.init();
    CandlesModule.init();
    LetterModule.init();
    GalleryModule.init();
    VideosModule.init();
    NotesModule.init();
    initGlobalEvents();
  });
})();
