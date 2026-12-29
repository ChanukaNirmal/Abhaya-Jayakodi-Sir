/* ============================================================
   LASSANA PREMIUM — Auto Animated Gallery Engine
   Zero dependencies · Works offline / locally
   ============================================================ */

(function () {
  'use strict';

  const MODES = [
    { id: 'mosaic',   label: '✦ Mosaic Wall' },
    { id: 'cinema',   label: '◈ Cinema Zoom' },
    { id: 'carousel', label: '◉ 3D Carousel' },
    { id: 'cascade',  label: '❖ Floating Cards' },
    { id: 'flip',     label: '▣ 3D Flip Grid' },
    { id: 'marquee',  label: '⇄ Infinite Strips' },
    { id: 'split',    label: '◫ Split Slide' },
    { id: 'automix',  label: '✨ Auto-Mix' }
  ];

  const REAL_MODES = MODES.slice(0, -1);

  const stage = document.getElementById('stage');
  const modeButtons = document.getElementById('modeButtons');
  const brandCount = document.getElementById('brandCount');
  const loader = document.getElementById('loader');
  const hint = document.getElementById('hint');
  const btnPlay = document.getElementById('btnPlay');
  const btnSpeed = document.getElementById('btnSpeed');
  const speedLabel = document.getElementById('speedLabel');
  const btnAutoMix = document.getElementById('btnAutoMix');
  const autoMixState = document.getElementById('autoMixState');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnFull = document.getElementById('btnFull');
  const btnHide = document.getElementById('btnHide');
  const goldDust = document.getElementById('goldDust');

  let images = [];            // display URLs
  let order = [];             // shuffled index order
  let orderCursor = 0;
  let mode = 'mosaic';
  let playing = true;
  let speed = 1;
  const speeds = [0.6, 1, 1.5, 2.2];
  let autoMix = true;
  let autoMixIndex = 0;
  let uiForcedHidden = false;
  let hideTimer = null;
  let toastTimer = null;

  // Everything created by a mode gets cleaned up on mode switch
  let timers = [];
  let rafId = null;
  let stopFn = null;
  let mixTimer = null;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const dur = (base) => (base / speed).toFixed(2) + 's';

  function clearMode() {
    timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    timers = [];
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (stopFn) { try { stopFn(); } catch (_) {} stopFn = null; }
    stage.innerHTML = '';
    stage.className = 'stage';
  }

  function after(ms, fn) {
    const t = setTimeout(() => {
      timers = timers.filter((x) => x !== t);
      fn();
    }, ms / speed);
    timers.push(t);
    return t;
  }
  function every(ms, fn) {
    const t = setInterval(fn, ms / speed);
    timers.push(t);
    return t;
  }

  function nextIndex() {
    if (orderCursor >= order.length) {
      // reshuffle for a fresh pass
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      orderCursor = 0;
    }
    return order[orderCursor++];
  }

  function shuffledOrder() {
    const arr = images.map((_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function gridSize(n) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let best = { cols: 1, rows: n, score: Infinity };
    const cap = Math.ceil(Math.sqrt(n * (vw / vh)) * 1.7);
    for (let cols = 2; cols <= Math.min(n, cap); cols++) {
      const rows = Math.ceil(n / cols);
      const cellAspect = (vw / cols) / (vh / rows);
      const aspectPenalty = Math.abs(Math.log(cellAspect / 0.80)) * 4;
      const wastePenalty = ((cols * rows - n) / n) * 2.5;
      const score = aspectPenalty + wastePenalty;
      if (score < best.score) best = { cols, rows, score };
    }
    return best;
  }

  /* ---------------- Mode 1: Mosaic Wall ---------------- */
  function buildMosaic() {
    const { cols, rows } = gridSize(images.length);
    stage.style.setProperty('--cols', cols);
    stage.style.setProperty('--rows', rows);
    stage.style.setProperty('--gap', '3px');
    const total = cols * rows;
    const tiles = [];

    for (let i = 0; i < total; i++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.setProperty('--dur', dur(rand(13, 24)));
      tile.style.setProperty('--delay', (-rand(0, 14)).toFixed(2) + 's');
      tile.style.setProperty('--kb', Math.random() > .5 ? 'kb1' : 'kb2');
      tile.style.setProperty('--glowDur', dur(rand(9, 18)));
      tile.style.setProperty('--glowDelay', (-rand(0, 12)).toFixed(2) + 's');

      const img = document.createElement('img');
      img.src = images[nextIndex()];
      img.alt = '';
      tile.appendChild(img);
      stage.appendChild(tile);
      tiles.push({ tile, img });
    }

    // Gentle continuous dissolve waves so the wall keeps renewing itself
    let wave = 0;
    every(1600, () => {
      const batch = Math.max(2, Math.round(total / 28));
      for (let k = 0; k < batch; k++) {
        const t = tiles[(wave * batch + k * 7 + Math.floor(Math.random() * total)) % total];
        t.img.style.opacity = '0';
        after(460, () => {
          t.img.src = images[nextIndex()];
          t.tile.style.setProperty('--delay', (-rand(0, 10)).toFixed(2) + 's');
          t.img.style.opacity = '1';
        });
      }
      wave++;
    });
  }

  /* ---------------- Mode 2: Cinema Ken Burns ---------------- */
  function buildCinema() {
    stage.style.setProperty('--fadeDur', dur(1.8));
    const layers = [document.createElement('div'), document.createElement('div')];
    const caption = document.createElement('div');
    caption.className = 'cinema-caption';
    layers.forEach((l) => { l.className = 'cinema-layer'; stage.appendChild(l); });
    stage.appendChild(caption);
    let active = 0;
    let count = 0;

    function show() {
      const next = 1 - active;
      const idx = nextIndex();
      layers[next].style.setProperty('--slideDur', dur(5.5));
      layers[next].innerHTML = '';
      const img = document.createElement('img');
      img.src = images[idx];
      layers[next].appendChild(img);
      void layers[next].offsetWidth;
      layers[next].classList.add('active');
      layers[active].classList.remove('active');
      active = next;
      count++;
      caption.textContent = 'LASSANA PREMIUM  ·  ' + String(count).padStart(2, '0') + ' / ' + images.length;
      caption.classList.add('show');
      after(2200, () => caption.classList.remove('show'));
    }

    layers[0].innerHTML = '<img src="' + images[nextIndex()] + '" alt="">';
    layers[0].classList.add('active');
    every(5500, show);
  }

  /* ---------------- Mode 3: 3D Coverflow Carousel ---------------- */
  function buildCarousel() {
    const bgs = [document.createElement('div'), document.createElement('div')];
    bgs.forEach((b) => { b.className = 'carousel-bg'; stage.appendChild(b); });

    const spot = document.createElement('div');
    spot.className = 'carousel-spotlight';
    stage.appendChild(spot);
    const floor = document.createElement('div');
    floor.className = 'carousel-floor';
    stage.appendChild(floor);

    const caption = document.createElement('div');
    caption.className = 'carousel-caption';
    caption.innerHTML =
      '<div class="carousel-label">LASSANA PREMIUM · <span id="cfNum">01</span> / ' + images.length + '</div>' +
      '<div class="carousel-progress"><span id="cfBar" style="width:0%"></span></div>';
    stage.appendChild(caption);
    const cfNum = caption.querySelector('#cfNum');
    const cfBar = caption.querySelector('#cfBar');

    const cardCount = clamp(Math.round(images.length / 4), 13, 19);
    const cards = [];
    for (let i = 0; i < cardCount; i++) {
      const card = document.createElement('div');
      card.className = 'cf-card';
      card.innerHTML = '<img alt="">';
      stage.appendChild(card);
      cards.push({ el: card, img: card.querySelector('img'), slot: -999, offset: 0 });
    }

    let base = 0;
    let progress = 0;
    let spinTarget = 0;
    let last = performance.now();
    let bgIdx = -1;
    let bgActive = 0;
    let centerIdx = -1;

    cards.forEach((c) => {
      c.el.addEventListener('click', () => { spinTarget += c.offset; });
    });
    const onWheel = (e) => { spinTarget += Math.sign(e.deltaY) * 1.4; };
    stage.addEventListener('wheel', onWheel, { passive: true });
    stopFn = () => stage.removeEventListener('wheel', onWheel);

    function frame(now) {
      const dt = Math.min(60, now - last);
      last = now;

      // Dwell exactly at center, then ease smoothly to the next card
      progress += dt * 0.00024 * speed;
      while (progress >= 1) { base += 1; progress -= 1; }
      const p = clamp((progress - 0.2) / 0.6, 0, 1);
      const eased = p * p * (3 - 2 * p);
      // Smooth glide toward a clicked / scrolled card
      const glide = spinTarget * Math.min(.14, dt * .00018 * speed);
      spinTarget -= glide;
      const phase = base + eased + spinTarget;

      const vw = window.innerWidth;
      const radius = Math.min(vw * 0.32, 480);
      const half = cardCount / 2;

      cards.forEach((c, i) => {
        let offset = i - (phase % cardCount);
        if (offset < -half) offset += cardCount;
        if (offset > half) offset -= cardCount;
        c.offset = offset;

        const angle = offset * 17;
        const rad = angle * Math.PI / 180;
        const cos = Math.cos(rad);
        const x = Math.sin(rad) * radius;
        const y = Math.abs(offset) * 7;
        const z = (cos - 1) * 420;
        const scale = clamp(0.58 + 0.42 * cos, 0.42, 1);
        const opacity = clamp(1.22 - Math.abs(offset) / (half + 0.7), 0, 1);
        const isCenter = Math.abs(offset) < 0.5;

        c.el.style.transform =
          'translate3d(-50%, -50%, 0) translate3d(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px, ' + z.toFixed(1) +
          'px) rotateY(' + (-angle).toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
        c.el.style.opacity = opacity.toFixed(3);
        c.el.style.zIndex = String(Math.round(100 - Math.abs(offset) * 10));
        c.el.classList.toggle('is-center', isCenter);

        const slot = Math.round(phase + i);
        if (slot !== c.slot) {
          c.slot = slot;
          const idx = ((slot % images.length) + images.length) % images.length;
          c.img.src = images[idx];
          if (isCenter && idx !== centerIdx) {
            centerIdx = idx;
            cfNum.textContent = String(idx + 1).padStart(2, '0');
            cfBar.style.width = (((idx + 1) / images.length) * 100).toFixed(1) + '%';
            if (idx !== bgIdx) {
              bgIdx = idx;
              const nextBg = 1 - bgActive;
              bgs[nextBg].style.backgroundImage = 'url("' + images[idx] + '")';
              bgs[nextBg].classList.add('active');
              bgs[bgActive].classList.remove('active');
              bgActive = nextBg;
            }
          }
        }
      });
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);
  }

  /* ---------------- Mode 4: Floating Cascade ---------------- */
  function buildCascade() {
    const bg = document.createElement('div');
    bg.className = 'cascade-bg';
    for (let i = 0; i < 12; i++) {
      const img = document.createElement('img');
      img.src = images[nextIndex()];
      bg.appendChild(img);
    }
    stage.appendChild(bg);

    const count = Math.min(22, Math.max(12, Math.round((window.innerWidth * window.innerHeight) / 75000)));
    const cards = [];
    for (let i = 0; i < count; i++) {
      const card = document.createElement('div');
      card.className = 'cascade-card';
      const w = rand(120, 230);
      const h = w * rand(1.15, 1.45);
      card.style.setProperty('--w', w.toFixed(0) + 'px');
      card.style.setProperty('--h', h.toFixed(0) + 'px');
      card.style.left = rand(2, 92).toFixed(1) + '%';
      card.style.top = rand(3, 88).toFixed(1) + '%';
      card.style.setProperty('--rot', rand(-11, 11).toFixed(1) + 'deg');
      card.style.setProperty('--dx', rand(-26, 26).toFixed(0) + 'px');
      card.style.setProperty('--dy', rand(-32, 18).toFixed(0) + 'px');
      card.style.setProperty('--floatDur', dur(rand(6, 12)));
      card.style.setProperty('--floatDelay', (-rand(0, 10)).toFixed(2) + 's');
      card.style.zIndex = String(Math.round(rand(1, 30)));
      card.innerHTML = '<div class="frame"><img alt=""></div>';
      const img = card.querySelector('img');
      img.src = images[nextIndex()];
      card.style.opacity = '0';
      stage.appendChild(card);
      after(i * 90, () => { card.style.opacity = '1'; });
      cards.push(img);
    }

    let k = 0;
    every(2400, () => {
      for (let j = 0; j < 3; j++) {
        const img = cards[(k * 3 + j) % cards.length];
        img.style.opacity = '0';
        after(420, () => {
          img.src = images[nextIndex()];
          img.style.opacity = '1';
        });
      }
      k++;
    });
  }

  /* ---------------- Mode 5: 3D Flip Grid ---------------- */
  function buildFlip() {
    stage.style.setProperty('--flipDur', dur(0.85));
    const { cols, rows } = gridSize(images.length);
    stage.style.setProperty('--cols', cols);
    stage.style.setProperty('--rows', rows);
    const total = cols * rows;
    const tiles = [];
    const busy = new Set();
    let maxWave = cols + rows;

    for (let i = 0; i < total; i++) {
      const tile = document.createElement('div');
      tile.className = 'flip-tile';
      const a = images[nextIndex()];
      const b = images[nextIndex()];
      tile.innerHTML =
        '<div class="flip-face front"><img src="' + a + '" alt="" style="--delay:' + (-rand(0, 10)).toFixed(1) + 's"></div>' +
        '<div class="flip-face back"><img src="' + b + '" alt="" style="--delay:' + (-rand(0, 10)).toFixed(1) + 's"></div>';
      stage.appendChild(tile);
      tiles.push({
        el: tile,
        front: tile.querySelector('.front img'),
        back: tile.querySelector('.back img'),
        col: i % cols,
        row: Math.floor(i / cols)
      });
    }

    let wave = 0;
    every(2300, () => {
      const band = wave % (maxWave + 4);
      tiles.forEach((t) => {
        const diag = t.col + t.row;
        if (diag < band || diag > band + 2) return;
        if (busy.has(t)) return;
        busy.add(t);
        t.back.src = images[nextIndex()];
        t.el.style.transition = '';
        t.el.classList.add('turned');
        after(920, () => {
          t.front.src = t.back.src;
          t.el.style.transition = 'none';
          t.el.classList.remove('turned');
          void t.el.offsetWidth;
          t.el.style.transition = '';
          busy.delete(t);
        });
      });
      wave++;
      if (wave > maxWave + 8) wave = 0;
    });
  }

  /* ---------------- Mode 6: Infinite Marquee ---------------- */
  function buildMarquee() {
    const rowCount = clamp(Math.round(window.innerHeight / 170), 4, 7);
    const rowHeight = window.innerHeight / rowCount - 3;
    // Portrait cards (~3:4) match the photos so the full image shows without cropping
    const cardW = clamp(Math.round(rowHeight * 0.79), 90, 240);
    for (let r = 0; r < rowCount; r++) {
      const row = document.createElement('div');
      row.className = 'marquee-row';
      const track = document.createElement('div');
      track.className = 'marquee-track';
      track.style.setProperty('--speed', dur(rand(38, 62)));
      track.style.setProperty('--dir', r % 2 === 0 ? 'normal' : 'reverse');
      track.style.setProperty('--cw', cardW + 'px');

      const used = [];
      const rowLen = clamp(Math.ceil((window.innerWidth / cardW) * 1.8), 8, 18);
      for (let i = 0; i < rowLen; i++) used.push(images[nextIndex()]);
      // Two identical halves for a seamless infinite loop
      for (let repeat = 0; repeat < 2; repeat++) {
        used.forEach((src) => {
          const card = document.createElement('div');
          card.className = 'marquee-card';
          card.style.setProperty('--src', 'url("' + src + '")');
          card.innerHTML = '<img src="' + src + '" alt="">';
          track.appendChild(card);
        });
      }
      row.appendChild(track);
      stage.appendChild(row);
    }
  }

  /* ---------------- Mode 7: Split Slide ---------------- */
  function buildSplit() {
    const left = document.createElement('div');
    const right = document.createElement('div');
    left.className = 'split-panel left';
    right.className = 'split-panel right';
    left.innerHTML = '<img alt="">';
    right.innerHTML = '<img alt="">';
    const divider = document.createElement('div');
    divider.className = 'split-divider';
    left.querySelector('img').src = images[nextIndex()];
    right.querySelector('img').src = images[nextIndex()];
    stage.appendChild(left);
    stage.appendChild(right);
    stage.appendChild(divider);

    function slide(panel, outX, inX) {
      panel.style.transition = 'transform .72s cubic-bezier(.55,0,.75,.25)';
      panel.style.transform = 'translate3d(' + outX + '%, 0, 0)';
      after(760, () => {
        panel.querySelector('img').src = images[nextIndex()];
        panel.style.transition = 'none';
        panel.style.transform = 'translate3d(' + inX + '%, 0, 0)';
        void panel.offsetWidth;
        panel.style.transition = 'transform 1.15s cubic-bezier(.22,1,.36,1)';
        panel.style.transform = 'translate3d(0, 0, 0)';
      });
    }

    every(4200, () => {
      slide(left, '-101%', '101%');
      slide(right, '101%', '-101%');
    });
  }

  /* ---------------- Mode switching ---------------- */
  function stopMixRotation() {
    if (mixTimer) { clearInterval(mixTimer); mixTimer = null; }
  }

  function startMixRotation() {
    stopMixRotation();
    mixTimer = setInterval(() => {
      if (!playing) return;
      autoMixIndex = (autoMixIndex + 1) % REAL_MODES.length;
      const m = REAL_MODES[autoMixIndex];
      setModeSwitchInternal(m.id);
      toast('AUTO-MIX  ·  ' + m.label.replace(/^\W\s*/, ''));
    }, 22000 / speed);
  }

  function setMode(nextMode, announce) {
    mode = nextMode;
    clearMode();
    if (mode === 'automix') {
      btnAutoMix.classList.add('active');
      autoMixState.textContent = 'ON';
      autoMixIndex = 0;
      const first = REAL_MODES[0];
      buildByMode(first.id);
      highlightMode(first.id);
      startMixRotation();
    } else {
      stopMixRotation();
      buildByMode(mode);
      highlightMode(mode);
    }
    if (announce && mode !== 'automix') {
      const m = MODES.find((x) => x.id === mode);
      toast(m.label.replace(/^\W\s*/, ''));
    }
    updateButtons();
  }

  function setModeSwitchInternal(id) {
    clearMode();
    mode = id;
    buildByMode(id);
    highlightMode(id);
    updateButtons();
  }

  function buildByMode(id) {
    stage.classList.add(id);
    switch (id) {
      case 'mosaic':   buildMosaic(); break;
      case 'cinema':   buildCinema(); break;
      case 'carousel': buildCarousel(); break;
      case 'cascade':  buildCascade(); break;
      case 'flip':     buildFlip(); break;
      case 'marquee':  buildMarquee(); break;
      case 'split':    buildSplit(); break;
      default:         buildMosaic();
    }
  }

  function highlightMode(id) {
    modeButtons.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === id);
    });
  }

  function updateButtons() {
    btnAutoMix.classList.toggle('active', autoMix && mode === 'automix');
    autoMixState.textContent = autoMix ? 'ON' : 'OFF';
    btnPlay.textContent = playing ? '⏸ Pause' : '▶ Play';
    speedLabel.textContent = speed + '×';
    btnSpeed.classList.toggle('active', speed !== 1);
    brandCount.textContent = images.length + ' IMAGES';
  }

  function toast(text) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  /* ---------------- Ambient gold dust ---------------- */
  function makeDust() {
    const count = Math.min(55, Math.round(window.innerWidth / 32));
    let html = '';
    for (let i = 0; i < count; i++) {
      const s = rand(1.5, 4.2).toFixed(1);
      html += '<span class="dust" style="left:' + rand(0, 100).toFixed(1) + '%;top:' + rand(20, 100).toFixed(1) +
        '%;--s:' + s + 'px;--x:' + rand(-60, 60).toFixed(0) + 'px;--d:' + rand(9, 22).toFixed(1) +
        's;--delay:' + (-rand(0, 20)).toFixed(1) + 's;--o:' + rand(.25, .8).toFixed(2) + '"></span>';
    }
    goldDust.innerHTML = html;
  }

  /* ---------------- UI controls ---------------- */
  function buildButtons() {
    MODES.forEach((m, i) => {
      const b = document.createElement('button');
      b.dataset.mode = m.id;
      b.textContent = m.label;
      b.title = 'Press ' + (i + 1);
      b.addEventListener('click', () => {
        if (m.id === 'automix') toggleAutoMix();
        else {
          autoMix = false;
          setMode(m.id, true);
        }
        wakeUI();
      });
      modeButtons.appendChild(b);
    });
  }

  function toggleAutoMix() {
    autoMix = !autoMix;
    setMode(autoMix ? 'automix' : (mode === 'automix' ? REAL_MODES[0].id : mode), true);
    toast(autoMix ? 'AUTO-MIX ON' : 'AUTO-MIX OFF');
  }

  function togglePlay() {
    playing = !playing;
    document.body.classList.toggle('paused', !playing);
    if (playing) {
      const current = mode === 'automix' ? REAL_MODES[autoMixIndex].id : mode;
      setModeSwitchInternal(current);
    }
    updateButtons();
  }

  function wakeUI() {
    if (uiForcedHidden) return;
    document.body.classList.remove('ui-hidden');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      const dock = document.getElementById('dock');
      if (dock && dock.matches(':hover')) return wakeUI();
      document.body.classList.add('ui-hidden');
    }, 4500);
  }

  document.addEventListener('mousemove', wakeUI, { passive: true });
  document.addEventListener('touchstart', wakeUI, { passive: true });

  btnPlay.addEventListener('click', () => { togglePlay(); wakeUI(); });
  btnAutoMix.addEventListener('click', () => { toggleAutoMix(); wakeUI(); });
  btnSpeed.addEventListener('click', () => {
    speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    const current = mode === 'automix' ? REAL_MODES[autoMixIndex].id : mode;
    setModeSwitchInternal(current);
    if (mode === 'automix') startMixRotation();
    updateButtons();
    toast('SPEED  ' + speed + '×');
    wakeUI();
  });
  btnShuffle.addEventListener('click', () => {
    order = shuffledOrder();
    orderCursor = 0;
    const current = mode === 'automix' ? REAL_MODES[autoMixIndex].id : mode;
    setModeSwitchInternal(current);
    toast('SHUFFLED');
    wakeUI();
  });
  btnFull.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
    wakeUI();
  });
  btnHide.addEventListener('click', () => {
    uiForcedHidden = true;
    document.body.classList.add('ui-hidden');
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); wakeUI(); }
    else if (e.key === 'h' || e.key === 'H') {
      uiForcedHidden = !uiForcedHidden;
      document.body.classList.toggle('ui-hidden', uiForcedHidden);
      if (!uiForcedHidden) wakeUI();
    } else if (e.key === 'f' || e.key === 'F') btnFull.click();
    else if (e.key >= '1' && e.key <= '8') {
      const idx = Number(e.key) - 1;
      if (MODES[idx].id === 'automix') toggleAutoMix();
      else { autoMix = false; setMode(MODES[idx].id, true); }
      wakeUI();
    }
  });

  // Drag & drop extra images straight onto the window
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files || []).filter((f) => /^image\//.test(f.type));
    if (!files.length) return;
    files.forEach((f) => images.push(URL.createObjectURL(f)));
    order = shuffledOrder();
    orderCursor = 0;
    const current = mode === 'automix' ? REAL_MODES[autoMixIndex].id : mode;
    setModeSwitchInternal(current);
    toast('ADDED  ' + files.length + '  IMAGES');
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      makeDust();
      const current = mode === 'automix' ? REAL_MODES[autoMixIndex].id : mode;
      setModeSwitchInternal(current);
    }, 300);
  });

  /* ---------------- Boot ---------------- */
  async function loadList() {
    // Local server (RUN_ME.bat) provides a live folder listing
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/images');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length) return data;
        }
      } catch (_) {}
    }
    return (typeof EMBEDDED_IMAGES !== 'undefined') ? EMBEDDED_IMAGES : [];
  }

  function toUrl(name) {
    if (/^(blob:|data:|https?:)/.test(name)) return name;
    return encodeURIComponent(name).replace(/%2F/g, '/');
  }

  async function preload(urls) {
    let done = 0;
    const batch = 8;
    for (let i = 0; i < urls.length; i += batch) {
      await Promise.all(urls.slice(i, i + batch).map((u) => new Promise((resolve) => {
        const im = new Image();
        im.onload = im.onerror = () => { done++; resolve(); };
        im.src = u;
      })));
      const pct = Math.round((done / urls.length) * 100);
      loader.querySelector('.loader-text').textContent = 'Preparing your gallery… ' + pct + '%';
    }
  }

  async function init() {
    makeDust();
    buildButtons();
    const list = await loadList();
    images = list.map(toUrl);
    order = shuffledOrder();
    brandCount.textContent = images.length + ' IMAGES';
    if (!images.length) {
      loader.querySelector('.loader-text').textContent = 'No images found in this folder';
      return;
    }
    await preload(images);
    setMode('mosaic', false);
    updateButtons();
    loader.classList.add('done');
    setTimeout(() => { hint.style.opacity = '0'; }, 7000);
    wakeUI();
  }

  init();
})();
