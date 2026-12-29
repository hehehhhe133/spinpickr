(() => {
  'use strict';

  const MAX_LINES = 10000;
  const MAX_VISUAL = 1000;
  const MAX_WHEELS = 4;
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const STORAGE_PREFIX = `spinpickr:studio:v2:${location.pathname}`;
  const LIBRARY_KEY = 'spinpickr:library:v1';

  const THEMES = {
    studio: { name: 'Studio', colors: ['#f36e20', '#ffa7f0', '#83a17c', '#f6dd38', '#58b7c7', '#ff8769'], accent: '#f36e20' },
    carnival: { name: 'Carnival', colors: ['#e63946', '#ffb703', '#1d9bf0', '#7b2cbf', '#f72585', '#2ec4b6'], accent: '#ffb703' },
    ocean: { name: 'Ocean', colors: ['#0077b6', '#00b4d8', '#48cae4', '#0096c7', '#72efdd', '#4361ee'], accent: '#00b4d8' },
    sunset: { name: 'Sunset', colors: ['#ff6b35', '#f7c548', '#d94f70', '#ff9770', '#9d4edd', '#f15bb5'], accent: '#ff6b35' },
    forest: { name: 'Meadow', colors: ['#2d6a4f', '#74c69d', '#95d5b2', '#b7e4c7', '#40916c', '#d8f3dc'], accent: '#52b788' },
    candy: { name: 'Candy', colors: ['#ff9ecd', '#a0c4ff', '#bdb2ff', '#ffc6ff', '#fdffb6', '#caffbf'], accent: '#ff9ecd' },
    midnight: { name: 'Midnight', colors: ['#3a0ca3', '#4361ee', '#4cc9f0', '#7209b7', '#f72585', '#560bad'], accent: '#4cc9f0' },
    mono: { name: 'Ink & Lime', colors: ['#181816', '#f6dd38', '#f9f8f0', '#83a17c', '#3d3d38', '#e9e6d7'], accent: '#f6dd38' }
  };

  const PRESET_LIBRARY = [
    { title: 'Yes or No', tag: 'Quick decision', items: ['Yes', 'No'] },
    { title: 'Yes, No or Maybe', tag: 'Quick decision', items: ['Yes', 'No', 'Maybe'] },
    { title: 'What to Eat Tonight', tag: 'Food', items: ['Pizza', 'Tacos', 'Biryani', 'Pasta', 'Burgers', 'Sushi', 'Salad bowls', 'Thai curry', 'Indian thali', 'Homemade wraps'] },
    { title: 'Numbers 1–10', tag: 'Numbers', items: Array.from({ length: 10 }, (_, i) => String(i + 1)) },
    { title: 'Numbers 1–20', tag: 'Numbers', items: Array.from({ length: 20 }, (_, i) => String(i + 1)) },
    { title: 'Numbers 1–50', tag: 'Numbers', items: Array.from({ length: 50 }, (_, i) => String(i + 1)) },
    { title: 'Alphabet A–Z', tag: 'Classroom', items: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') },
    { title: 'Days of the Week', tag: 'Planning', items: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
    { title: 'Months of the Year', tag: 'Planning', items: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] },
    { title: 'Coin Flip: Heads or Tails', tag: 'Chance', items: ['Heads', 'Tails'] },
    { title: 'Six-Sided Dice', tag: 'Games', items: ['1', '2', '3', '4', '5', '6'] },
    { title: 'Truth or Dare', tag: 'Party', items: ['Truth', 'Dare', 'Truth', 'Dare', 'Wild card', 'Skip pass'] },
    { title: 'Lucky Prize Draw', tag: 'Giveaway', items: ['Grand prize', 'Runner-up gift', 'Gift card', 'Free coffee', 'Mystery box', 'Spin again', 'Wildcard', 'Consolation treat'] },
    { title: 'Color Palette Wheel', tag: 'Creative', items: ['Coral red', 'Ocean blue', 'Mint green', 'Sunny yellow', 'Berry purple', 'Tangerine', 'Slate teal', 'Rose pink'], colors: ['#ef476f', '#118ab2', '#06d6a0', '#ffd166', '#8338ec', '#fb8500', '#1d3557', '#ff5d8f'] },
    { title: 'Classroom Brain Breaks', tag: 'Classroom', items: ['30-second stretch', 'Stand and shake out', 'Silent ten seconds', 'Compliment a classmate', 'Desk tidy sprint', 'One deep breath', 'Jumping jacks x10', 'Water sip break'] },
    { title: 'Icebreaker Questions', tag: 'Team building', items: ['Best trip ever?', 'One superpower?', 'Sweet or savory?', 'Early bird or night owl?', 'Hidden talent?', 'Favorite childhood snack?', 'Dream concert?', 'One app you would keep?'] },
    { title: 'Writing Prompts', tag: 'Creative', items: ['A door that was not there yesterday', 'A letter from your future self', 'The last train of the night', 'A robot learning to cook', 'A forgotten treasure map', 'The secret life of houseplants'] },
    { title: 'Chore Picker', tag: 'Home', items: ['Dishes', 'Laundry', 'Vacuum', 'Take out trash', 'Wipe counters', 'Water plants', 'Tidy living room', 'Clean bathroom mirror'] },
    { title: 'Workout Challenge', tag: 'Fitness', items: ['20 squats', '15 push-ups', '30 jumping jacks', '45-second plank', '20 lunges', '30 mountain climbers', '10 burpees', '1-minute stretch'] },
    { title: 'Date Night Ideas', tag: 'Fun', items: ['Movie marathon', 'Cook something new', 'Board game night', 'Sunset walk', 'Ice cream run', 'Karaoke at home', 'Picnic in the park', 'DIY pizza night'] }
  ];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mod = (n, m) => ((n % m) + m) % m;
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);

  /* Unbiased CSPRNG helpers */
  function secureInt(maxExclusive) {
    if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) return 0;
    const cap = 0x100000000;
    if (window.crypto && crypto.getRandomValues && maxExclusive <= cap) {
      const limit = Math.floor(cap / maxExclusive) * maxExclusive;
      const arr = new Uint32Array(1);
      try {
        do { crypto.getRandomValues(arr); } while (arr[0] >= limit);
        return arr[0] % maxExclusive;
      } catch (_) {}
    }
    return Math.floor(Math.random() * maxExclusive);
  }
  const secureFloat = () => secureInt(0x1000000) / 0x1000000;
  function shuffleCrypto(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) { const j = secureInt(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; }
    return copy;
  }
  const effectiveWeight = (item, settings) => settings.weightMode ? clamp(Math.round(Number(item.weight) || 1), 1, 1000) : 1;

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [24, 24, 22];
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function textColorFor(bg) {
    const lum = (rgb) => rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const l = lum(hexToRgb(bg));
    const inkC = (l + 0.05) / 0.02;
    const whiteC = 1.05 / (l + 0.05);
    return inkC >= whiteC ? '#171715' : '#ffffff';
  }
  function validHex(hex) { return /^#[0-9a-f]{6}$/i.test(String(hex || '')); }

  /* Web Audio synthesis (zero external audio files) */
  let audioCtx = null;
  function getAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) { return null; }
  }
  let lastTickAt = 0;
  function playTick(settings) {
    if (!settings.sound) return;
    const now = performance.now();
    if (now - lastTickAt < 32) return;
    lastTickAt = now;
    const ac = getAudio();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator(), gain = ac.createGain();
      const preset = settings.soundPreset || 'classic';
      osc.type = preset === 'arcade' ? 'square' : preset === 'soft' ? 'sine' : 'triangle';
      const f = preset === 'soft' ? 540 : preset === 'arcade' ? 980 : 1180;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.032);
      gain.gain.setValueAtTime(Math.max(0.001, settings.volume * 0.14), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(t); osc.stop(t + 0.05);
    } catch (_) {}
  }
  function playWinFanfare(settings) {
    if (!settings.sound || !settings.cheer) return;
    const ac = getAudio();
    if (!ac) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator(), gain = ac.createGain();
        osc.type = 'triangle'; osc.frequency.value = freq;
        const t = ac.currentTime + i * 0.085;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.002, settings.volume * 0.17), t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.52);
      });
    } catch (_) {}
  }

  /* Data model */
  const defaultSettings = (presetSound = true) => ({
    theme: 'studio', customPalette: null, accent: '#f36e20', stageBg: '#ece8d8', darkStage: false,
    duration: 5.5, sound: presetSound, volume: 0.55, soundPreset: 'classic', cheer: true, confetti: true, speak: false,
    weightMode: false, mysteryWheel: false, mysteryResult: false, winnerMessage: 'The wheel picked',
    centerText: 'SPIN', centerImage: '', showTitle: true, stableColors: false
  });

  function normalizeItem(raw) {
    if (typeof raw === 'string') return { text: raw.trim().slice(0, 220), weight: 1, color: null };
    if (Array.isArray(raw)) return { text: String(raw[0] ?? '').trim().slice(0, 220), weight: clamp(Math.round(Number(raw[1]) || 1), 1, 1000), color: validHex(raw[2]) ? raw[2] : null };
    if (raw && typeof raw === 'object') return { text: String(raw.text ?? '').trim().slice(0, 220), weight: clamp(Math.round(Number(raw.weight) || 1), 1, 1000), color: validHex(raw.color) ? raw.color : null };
    return { text: '', weight: 1, color: null };
  }

  let savedWorkspace = null;
  try { savedWorkspace = JSON.parse(localStorage.getItem(STORAGE_PREFIX) || 'null'); } catch (_) {}

  let presetSound = true;
  try { presetSound = localStorage.getItem('spinpickr-sound') !== 'off'; } catch (_) {}

  const cleanPageTitle = () => {
    if (document.body.classList.contains('page-home')) return 'Quick Decision Wheel';
    const h1 = document.querySelector('h1');
    const raw = (h1 ? h1.textContent : document.title).replace(/\s*[—|-]\s*SpinPickr.*$/i, '').replace(/\s*—\s*Free.*$/i, '').trim();
    return (raw || 'My SpinPickr Wheel').slice(0, 90);
  };

  function normalizeWheel(raw, fallbackTitle = 'Wheel 1') {
    const items = Array.isArray(raw?.items) ? raw.items.map(normalizeItem).filter((it) => it.text).slice(0, MAX_LINES) : [];
    const settings = Object.assign(defaultSettings(presetSound), raw?.settings || {});
    settings.theme = THEMES[settings.theme] ? settings.theme : 'studio';
    settings.duration = clamp(Number(settings.duration) || 5.5, 2, 12);
    settings.volume = clamp(Number(settings.volume) || 0.55, 0, 1);
    if (settings.customPalette && !Array.isArray(settings.customPalette)) settings.customPalette = null;
    const scores = {};
    if (raw?.scores && typeof raw.scores === 'object') Object.entries(raw.scores).slice(0, 10000).forEach(([k, v]) => { scores[String(k)] = Math.max(0, Number(v) || 0); });
    const w = {
      id: raw?.id || uid(), title: String(raw?.title || fallbackTitle).slice(0, 100),
      items, removed: Array.isArray(raw?.removed) ? raw.removed.map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES) : [],
      history: Array.isArray(raw?.history) ? raw.history.slice(0, 1000).map((h) => ({ text: String(h.text || ''), time: Number(h.time) || Date.now() })) : [],
      scores, drawMode: ['normal', 'eliminate', 'accumulate'].includes(raw?.drawMode) ? raw.drawMode : 'normal',
      settings, _rev: 1
    };
    return w;
  }

  let workspace = { wheels: [normalizeWheel({ title: cleanPageTitle(), items: Array.isArray(window.PRESET) ? window.PRESET.slice(0, MAX_LINES) : ['Yes', 'No', 'Maybe'] })], activeIndex: 0 };

  if (savedWorkspace && Array.isArray(savedWorkspace.wheels) && savedWorkspace.wheels.length) {
    workspace = {
      wheels: savedWorkspace.wheels.slice(0, MAX_WHEELS).map((w, i) => normalizeWheel(w, `Wheel ${i + 1}`)),
      activeIndex: clamp(Number(savedWorkspace.activeIndex) || 0, 0, Math.min(MAX_WHEELS, savedWorkspace.wheels.length) - 1)
    };
  }

  /* Share URL payload parsing */
  function b64urlDecode(str) {
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function b64urlEncode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(location.search);
  let loadedFromShare = false;
  if (hashParams.get('w')) {
    try {
      const p = b64urlDecode(hashParams.get('w'));
      if (p && Array.isArray(p.e)) {
        const base = workspace.wheels[0];
        workspace.wheels = [normalizeWheel({
          title: p.t || base.title, items: p.e.map(normalizeItem),
          settings: Object.assign({}, base.settings, p.s || {})
        }, 'Shared wheel')];
        workspace.activeIndex = 0;
        loadedFromShare = true;
      }
    } catch (_) { setTimeout(() => window.spToast && window.spToast('That share link data could not be read, so the default wheel was loaded.'), 500); }
  }
  const isEmbed = queryParams.get('embed') === '1' || hashParams.get('embed') === '1';
  if (isEmbed) document.body.classList.add('is-embed');

  const currentWheel = () => workspace.wheels[workspace.activeIndex];
  const paletteFor = (w = currentWheel()) => (Array.isArray(w.settings.customPalette) && w.settings.customPalette.length ? w.settings.customPalette : (THEMES[w.settings.theme] || THEMES.studio).colors);
  const sliceColor = (item, idx, w = currentWheel()) => {
    if (item.color) return item.color;
    const pal = paletteFor(w);
    if (w.settings.stableColors) return pal[hashString(String(item.text)) % pal.length];
    return pal[idx % pal.length];
  };

  /* Persistence */
  let saveTimer = null;
  function serializeWheel(w) {
    return { id: w.id, title: w.title, items: w.items, removed: w.removed, history: w.history.slice(0, 500), scores: w.scores, drawMode: w.drawMode, settings: w.settings };
  }
  function saveWorkspace(immediate = false) {
    const write = () => {
      try {
        localStorage.setItem(STORAGE_PREFIX, JSON.stringify({ wheels: workspace.wheels.map(serializeWheel), activeIndex: workspace.activeIndex }));
        const status = $('#saveStatus');
        if (status) status.textContent = 'Saved on this device';
      } catch (_) {
        const status = $('#saveStatus');
        if (status) status.textContent = 'Storage full — export a file';
      }
    };
    if (immediate) { clearTimeout(saveTimer); write(); }
    else {
      const status = $('#saveStatus');
      if (status) status.textContent = 'Saving locally…';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(write, 450);
    }
  }

  function getLibrary() {
    try { const lib = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]'); return Array.isArray(lib) ? lib : []; } catch (_) { return []; }
  }
  function setLibrary(list) {
    try { localStorage.setItem(LIBRARY_KEY, JSON.stringify(list.slice(0, 30))); return true; } catch (_) { window.spToast('Browser storage is full. Export a .spinpickr file instead.'); return false; }
  }

  /* Undo snapshots */
  const undoStack = [];
  function pushUndo(label = 'Undo') {
    undoStack.push(JSON.stringify({ items: currentWheel().items, removed: currentWheel().removed, title: currentWheel().title, settings: currentWheel().settings, drawMode: currentWheel().drawMode }));
    if (undoStack.length > 15) undoStack.shift();
    const undoBtn = $('#undoEditBtn');
    if (undoBtn) undoBtn.hidden = false;
    undoStack._lastLabel = label;
  }
  function performUndo() {
    const snap = undoStack.pop();
    if (!snap) { window.spToast('Nothing to undo right now.'); return; }
    const data = JSON.parse(snap);
    const w = currentWheel();
    Object.assign(w, data);
    w._rev++;
    syncEditorFromState();
    saveWorkspace();
    const undoBtn = $('#undoEditBtn');
    if (undoBtn) undoBtn.hidden = undoStack.length === 0;
    window.spToast('Restored previous wheel list.');
  }

  /* DOM bindings */
  const canvas = $('#wheel');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const input = $('#optionsInput');
  const spinBtn = $('#spinBtn');
  const soundBtn = $('#soundBtn');
  const spinMainBtn = $('#spinMainBtn');
  const modal = $('#resultModal');
  const winnerText = $('#winnerText');

  let isSpinning = false;
  let sequenceRunning = false;
  let currentAngle = 0;
  let flapperAngle = 0;
  let spinSession = null;
  let lastWinner = null; // { item, text, color, alreadyRemoved, spinId, time }
  let visualCache = { wheelId: '', rev: -1, items: [], cum: [], spans: [], total: 1, pegs: 12 };
  let canvasSize = 800;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function buildVisualData(w, forcedWinner = null) {
    const n = w.items.length;
    let display;
    if (n <= MAX_VISUAL) display = w.items.slice();
    else {
      const indices = Array.from({ length: MAX_VISUAL }, (_, i) => Math.floor(i * n / MAX_VISUAL));
      if (forcedWinner !== null && forcedWinner !== undefined && !indices.includes(forcedWinner)) indices[indices.length - 1] = forcedWinner;
      display = indices.map((i) => w.items[i]);
    }
    const spans = display.map((it) => effectiveWeight(it, w.settings));
    const total = spans.reduce((a, b) => a + b, 0) || 1;
    const cum = [];
    let acc = 0;
    spans.forEach((s) => { cum.push(acc); acc += s; });
    const pegs = Math.min(Math.max(display.length, 1), 120);
    return { wheelId: w.id, rev: w._rev, items: display, spans, cum, total, pegs };
  }
  function getVisualData(w = currentWheel()) {
    if (spinSession) return spinSession.visual;
    if (visualCache.wheelId !== w.id || visualCache.rev !== w._rev) visualCache = buildVisualData(w);
    return visualCache;
  }
  function indexUnderPointer(angle, vis) {
    if (!vis.items.length) return -1;
    const local = mod(-angle, TAU) / TAU * vis.total;
    // Binary search cumulative spans.
    let lo = 0, hi = vis.cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (vis.cum[mid] <= local) lo = mid; else hi = mid - 1;
    }
    return clamp(lo, 0, vis.items.length - 1);
  }

  function drawWheel() {
    const w = currentWheel();
    const vis = getVisualData(w);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssSize = Math.max(220, Math.round($('#wheelContainer')?.clientWidth || 480));
    const backing = Math.min(1900, Math.round(cssSize * dpr));
    if (canvas.width !== backing || canvas.height !== backing) { canvas.width = backing; canvas.height = backing; }
    canvasSize = backing;
    ctx.setTransform(backing / 1000, 0, 0, backing / 1000, 0, 0);
    ctx.clearRect(0, 0, 1000, 1000);
    const cx = 500, cy = 500;

    // Drop shadow and outer rim
    ctx.save();
    ctx.shadowColor = 'rgba(24,24,22,.20)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 18;
    ctx.beginPath(); ctx.arc(cx, cy, 488, 0, TAU); ctx.fillStyle = '#181816'; ctx.fill();
    ctx.restore();

    ctx.beginPath(); ctx.arc(cx, cy, 480, 0, TAU); ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#181816'; ctx.stroke();

    const innerR = 462;
    const count = vis.items.length;
    if (!count) {
      ctx.beginPath(); ctx.arc(cx, cy, innerR, 0, TAU); ctx.fillStyle = '#ece8d8'; ctx.fill();
    } else {
      const spans = count === 1 ? [1] : vis.spans;
      const total = spans.reduce((a, b) => a + b, 0) || 1;
      let running = 0;
      const palette = paletteFor(w);
      ctx.font = '700 20px "Space Grotesk", sans-serif';
      const labelStride = count > 120 ? Math.ceil(count / 120) : 1;
      for (let i = 0; i < count; i++) {
        const a0 = currentAngle - Math.PI / 2 + (running / total) * TAU;
        running += spans[i];
        const a1 = currentAngle - Math.PI / 2 + (running / total) * TAU;
        const mid = (a0 + a1) / 2;
        const fill = sliceColor(vis.items[i], i, w);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, innerR, a0, a1); ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
        ctx.lineWidth = count > 120 ? 0.6 : 1.6;
        ctx.strokeStyle = 'rgba(24,24,22,.22)'; ctx.stroke();

        if (i % labelStride === 0 && (count === 1 || (a1 - a0) > 0.003)) {
          ctx.save();
          ctx.translate(cx, cy);
          // Keep text upright on the left half of the wheel.
          const shouldFlip = Math.cos(mid) < -0.015;
          if (shouldFlip) { ctx.rotate(mid + Math.PI); ctx.textAlign = 'left'; } else { ctx.rotate(mid); ctx.textAlign = 'right'; }

          const fontSize = count === 1 ? 38 : clamp(Math.round((a1 - a0) * 315), 10, 28);
          ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
          ctx.fillStyle = textColorFor(fill);
          const original = String(vis.items[i].text || '');
          let label = w.settings.mysteryWheel ? '?' : original;
          const maxWidth = innerR - 44 - 132;
          if (ctx.measureText(label).width > maxWidth) {
            while (label.length > 1 && ctx.measureText(label + '…').width > maxWidth) label = label.slice(0, -1);
            label += '…';
          }
          const anchorX = shouldFlip ? -(innerR - 44) : (innerR - 44);
          ctx.fillText(label, anchorX, fontSize * 0.35);
          ctx.restore();
        }
      }
    }

    // Inner hub ring under DOM center button
    ctx.beginPath(); ctx.arc(cx, cy, 116, 0, TAU); ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#181816'; ctx.stroke();

    // Pegs on outer band
    const pegCount = vis.pegs;
    for (let p = 0; p < pegCount; p++) {
      const a = currentAngle - Math.PI / 2 + (p / pegCount) * TAU;
      const px = cx + Math.cos(a) * 471, py = cy + Math.sin(a) * 471;
      ctx.beginPath(); ctx.arc(px, py, count > 80 ? 4.2 : 5.6, 0, TAU); ctx.fillStyle = '#181816'; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, count > 80 ? 1.8 : 2.5, 0, TAU); ctx.fillStyle = w.settings.accent || '#f6dd38'; ctx.fill();
    }

    // Outer border highlight
    ctx.beginPath(); ctx.arc(cx, cy, 486, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = '#181816'; ctx.stroke();
  }

  /* ---------- Confetti (lightweight canvas particles) ---------- */
  let confettiRaf = 0;
  function launchConfetti(w) {
    if (!w.settings.confetti || reducedMotion()) return;
    let c = $('#spConfettiCanvas');
    if (!c) {
      c = document.createElement('canvas');
      c.id = 'spConfettiCanvas'; c.setAttribute('aria-hidden', 'true');
      document.body.append(c);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = paletteFor(w).concat(['#f6dd38', '#ffffff']);
    const parts = Array.from({ length: 150 }, (_, i) => ({
      x: W * 0.5 + (secureFloat() - 0.5) * W * 0.25, y: H * 0.34,
      vx: (secureFloat() - 0.5) * 22, vy: -8 - secureFloat() * 13,
      size: 6 + secureFloat() * 7, color: colors[i % colors.length],
      rot: secureFloat() * TAU, vr: (secureFloat() - 0.5) * 0.35, life: 1
    }));
    cancelAnimationFrame(confettiRaf);
    const start = performance.now();
    function frame(now) {
      const dt = Math.min(0.032, (now - (frame.prev || now)) / 1000); frame.prev = now;
      const elapsed = (now - start) / 1000;
      g.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.vy += 25 * dt; p.vx *= 0.988; p.x += p.vx * 60 * dt * 0.45; p.y += p.vy * 60 * dt * 0.45; p.rot += p.vr;
        p.life = Math.max(0, 1 - elapsed / 2.8);
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = p.life;
        g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore();
      });
      if (elapsed < 2.8) confettiRaf = requestAnimationFrame(frame); else g.clearRect(0, 0, W, H);
    }
    confettiRaf = requestAnimationFrame(frame);
  }

  /* ---------- Spin physics + exact outcome ---------- */
  function setSpinUi(active) {
    isSpinning = active;
    if (spinMainBtn) { spinMainBtn.disabled = active || sequenceRunning || currentWheel().items.length < 2; spinMainBtn.textContent = active ? 'Spinning…' : 'Spin the wheel'; }
    spinBtn.classList.toggle('is-spinning', active);
    spinBtn.setAttribute('aria-disabled', String(active || sequenceRunning || currentWheel().items.length < 2));
    spinBtn.setAttribute('aria-busy', String(active));
    input.readOnly = active;
    const pill = $('.live-pill');
    if (pill) pill.classList.toggle('is-spinning', active);
    const modeLabel = $('#stageModeLabel');
    if (modeLabel) modeLabel.textContent = active ? 'SPINNING THE WHEEL' : modeLabelText();
    $$('#wheelTabs button, #addWheelBtn, #spinSequenceBtn').forEach((b) => { b.disabled = active || sequenceRunning; });
  }

  function runSpin(opts = { showModal: true }) {
    const showModalOpt = opts.showModal !== false;
    if (isSpinning) return Promise.resolve(null);
    const w = currentWheel();
    if (w.items.length < 2) {
      window.spToast('Add at least 2 options to spin the wheel.');
      return Promise.resolve(null);
    }
    const totalWeight = w.items.reduce((sum, it) => sum + effectiveWeight(it, w.settings), 0);
    const draw = secureInt(totalWeight);
    let acc = 0, winnerIdx = 0;
    for (let i = 0; i < w.items.length; i++) { acc += effectiveWeight(w.items[i], w.settings); if (draw < acc) { winnerIdx = i; break; } }
    const winnerObj = w.items[winnerIdx];
    const visual = buildVisualData(w, winnerIdx);
    const visIdx = Math.max(0, visual.items.indexOf(winnerObj));
    const localSpan = visual.spans[visIdx] || 1;
    const targetLocal = visual.cum[visIdx] + localSpan * (0.2 + secureFloat() * 0.6);
    const targetMod = mod(-(targetLocal / visual.total) * TAU, TAU);
    const startAngle = currentAngle;
    const delta = mod(targetMod - mod(startAngle, TAU), TAU) + (Math.ceil(w.settings.duration * 1.4) + 4) * TAU;
    const targetAngle = startAngle + delta;
    const durationMs = reducedMotion() ? 450 : w.settings.duration * 1000;
    const pullMs = reducedMotion() ? 0 : Math.min(280, durationMs * 0.07);
    const pullRad = reducedMotion() ? 0 : 0.13;

    spinSession = { visual };
    setSpinUi(true);
    if (document.activeElement && document.activeElement.blur && opts.blur !== false && document.activeElement === spinBtn) document.activeElement.blur();

    return new Promise((resolve) => {
      const t0 = performance.now();
      let lastFrame = t0;
      let lastPegIndex = Math.floor(mod(-startAngle, TAU) / (TAU / visual.pegs));

      function step(now) {
        const elapsed = now - t0;
        const dt = Math.min(50, now - lastFrame); lastFrame = now;
        if (elapsed < pullMs) {
          const p = elapsed / pullMs;
          currentAngle = startAngle - pullRad * (1 - Math.pow(1 - p, 3));
        } else {
          const p = clamp((elapsed - pullMs) / Math.max(1, durationMs - pullMs), 0, 1);
          const eased = 1 - Math.pow(1 - p, 4.3);
          currentAngle = (startAngle - pullRad) + (targetAngle - (startAngle - pullRad)) * eased;
        }
        const pegIdx = Math.floor(mod(-currentAngle, TAU) / (TAU / visual.pegs));
        if (pegIdx !== lastPegIndex) {
          lastPegIndex = pegIdx;
          playTick(w.settings);
          flapperAngle = 26;
        }
        flapperAngle *= Math.exp(-dt / 52);
        const flapper = $('#pointerFlapper');
        if (flapper) flapper.style.transform = `translateX(-50%) rotate(${flapperAngle.toFixed(2)}deg)`;

        drawWheel();
        if (elapsed < durationMs) { requestAnimationFrame(step); return; }

        currentAngle = targetAngle;
        spinSession = null;
        drawWheel();
        const landedIdx = indexUnderPointer(currentAngle, visual);
        const landedItem = visual.items[landedIdx] || winnerObj;
        const idxInMain = w.items.indexOf(landedItem);
        const resultColor = sliceColor(landedItem, Math.max(0, landedIdx), w);

        // Record score and history.
        w.history.unshift({ text: landedItem.text, time: Date.now() });
        w.history = w.history.slice(0, 1000);
        w.scores[landedItem.text] = (w.scores[landedItem.text] || 0) + 1;

        let alreadyRemoved = false;
        if (w.drawMode === 'eliminate' && idxInMain >= 0) {
          w.items.splice(idxInMain, 1);
          w.removed.push(landedItem);
          w._rev++;
          alreadyRemoved = true;
          saveWorkspace();
          refreshEditorMeta();
          renderSlices();
          drawWheel();
        }
        saveWorkspace();
        setSpinUi(false);
        renderTabs();
        renderHistory();
        renderRecentStrip();

        const result = { item: landedItem, text: landedItem.text, color: resultColor, alreadyRemoved, spinId: secureInt(0xffff).toString(16).toUpperCase().padStart(4, '0'), time: new Date(), remaining: w.items.length };
        lastWinner = result;
        if (window.parent && window.parent !== window) {
          try { window.parent.postMessage({ spinResult: { text: result.text, spinId: result.spinId } }, '*'); } catch (_) {}
        }

        if (showModalOpt) showWinnerModal(result);
        else {
          setTimeout(() => resolve(result), reducedMotion() ? 50 : 450);
          return;
        }
        resolve(result);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------- Winner modal ---------- */
  function openResultModal() {
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    setTimeout(() => $('#winnerSpinAgainBtn')?.focus(), 40);
  }
  function closeResultModal() {
    if (!modal.classList.contains('show')) return;
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    if (!$('.sp-modal.open')) document.body.classList.remove('modal-open');
    drawWheel();
    spinBtn.focus({ preventScroll: true });
  }
  function celebrate(w = currentWheel()) {
    playWinFanfare(w.settings);
    launchConfetti(w);
  }
  function revealCurrentWinner() {
    if (!lastWinner) return;
    winnerText.textContent = lastWinner.text;
    winnerText.hidden = false;
    const revealBox = $('#mysteryRevealBox');
    if (revealBox) revealBox.hidden = true;
    celebrate(currentWheel());
  }
  function showWinnerModal(result) {
    const w = currentWheel();
    $('#winnerEyebrow').textContent = w.settings.winnerMessage || 'The wheel picked';
    $('#winnerColorChip').style.backgroundColor = result.color;
    const revealBox = $('#mysteryRevealBox');
    if (w.settings.mysteryResult) {
      winnerText.hidden = true;
      if (revealBox) revealBox.hidden = false;
    } else {
      winnerText.textContent = result.text;
      winnerText.hidden = false;
      if (revealBox) revealBox.hidden = true;
      celebrate(w);
      if (w.settings.speak) speakWinner(result.text);
    }
    const timeStr = result.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    $('#winnerSub').textContent = `${result.alreadyRemoved ? `Removed from wheel · ${result.remaining} left · ` : ''}Spin #${result.spinId} · ${timeStr}`;
    const removeSpinBtn = $('#winnerRemoveSpinBtn');
    const removeCloseBtn = $('#removeWinnerBtn');
    if (removeSpinBtn) removeSpinBtn.textContent = result.alreadyRemoved ? 'Spin next remaining' : 'Remove & spin';
    if (removeCloseBtn) removeCloseBtn.textContent = result.alreadyRemoved ? 'Close' : 'Remove winner';
    openResultModal();
  }

  function removeLastWinner() {
    const w = currentWheel();
    if (!lastWinner || lastWinner.alreadyRemoved || w.items.length <= 2) {
      if (lastWinner && w.items.length <= 2) window.spToast('Keep at least 2 options on the wheel to spin again.');
      return false;
    }
    let idx = w.items.indexOf(lastWinner.item);
    if (idx < 0) idx = w.items.findIndex((it) => it.text === lastWinner.text);
    if (idx < 0) return false;
    const [removed] = w.items.splice(idx, 1);
    w.removed.push(removed);
    lastWinner.alreadyRemoved = true;
    lastWinner.remaining = w.items.length;
    w._rev++;
    saveWorkspace();
    syncEditorFromState();
    return true;
  }

  function speakWinner(text) {
    try {
      if (!('speechSynthesis' in window)) { window.spToast('Read-aloud is not supported in this browser.'); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.92;
      speechSynthesis.speak(u);
    } catch (_) {}
  }

  function downloadWinnerCardPng() {
    if (!lastWinner) return;
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 630;
    const g = c.getContext('2d');
    g.fillStyle = '#f9f8f0'; g.fillRect(0, 0, 1200, 630);
    // Decorative color strip and mini wheel motif.
    const palette = paletteFor();
    palette.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * (630 / palette.length), 34, 630 / palette.length + 1); });
    g.save(); g.translate(1040, 130);
    palette.forEach((col, i) => {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 62, i * TAU / palette.length, (i + 1) * TAU / palette.length); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = '#181816'; g.lineWidth = 2; g.stroke();
    });
    g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fillStyle = '#f36e20'; g.fill(); g.stroke();
    g.restore();
    g.strokeStyle = '#181816'; g.lineWidth = 3; g.strokeRect(58, 38, 1082, 554);
    g.fillStyle = '#181816'; g.font = '700 30px sans-serif'; g.fillText(currentWheel().title.slice(0, 40), 92, 108);
    g.fillStyle = '#ffa7f0'; g.fillRect(92, 138, Math.min(560, (currentWheel().settings.winnerMessage || 'THE WHEEL PICKED').length * 12 + 36), 38);
    g.fillStyle = '#181816'; g.font = '700 22px sans-serif'; g.fillText((currentWheel().settings.winnerMessage || 'THE WHEEL PICKED').toUpperCase().slice(0, 42), 106, 165);

    // Wrap winner name in bold display type.
    g.fillStyle = '#181816';
    const words = lastWinner.text.split(/\s+/);
    let lines = [''], li = 0;
    g.font = '72px Georgia, serif';
    words.forEach((word) => {
      const test = lines[li] ? lines[li] + ' ' + word : word;
      if (g.measureText(test).width > 960 && lines[li] && li < 2) { lines.push(word); li++; }
      else lines[li] = test;
    });
    if (lines.join(' ').length < lastWinner.text.length) lines[2] = lastWinner.text.slice(lines.slice(0, 2).join(' ').length).trim().slice(0, 28) + '…';
    const fontSize = lines.some((l) => l.length > 20) ? 56 : 74;
    g.font = `${fontSize}px Georgia, serif`;
    lines.slice(0, 3).forEach((line, i) => g.fillText(line, 92, 280 + i * (fontSize + 14)));

    g.fillStyle = '#5c5a52'; g.font = '22px monospace';
    g.fillText(`SpinPickr · ${lastWinner.time.toLocaleString()} · Spin #${lastWinner.spinId}`, 92, 548);
    c.toBlob((blob) => { if (blob) window.spDownload('spinpickr-result.png', blob, 'image/png'); });
    window.spToast('Result image downloaded.');
  }

  /* ---------- Editor & results rendering ---------- */
  let slicesVisible = false;
  let resultsView = 'history';
  let editorDraftTimer = null;

  function itemsToText(w = currentWheel()) {
    return w.items.map((it) => w.settings.weightMode ? `${it.text} | ${it.weight}` : it.text).join('\n');
  }
  function parseBulkText(raw, w = currentWheel()) {
    const oldQueues = new Map();
    w.items.forEach((it) => { const k = it.text; if (!oldQueues.has(k)) oldQueues.set(k, []); oldQueues.get(k).push(it); });
    const allLines = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const lines = allLines.slice(0, MAX_LINES);
    const next = lines.map((line) => {
      let text = line, weight = null;
      if (w.settings.weightMode) {
        const m = line.match(/^(.*?)\s*\|\s*(\d{1,4})\s*$/);
        if (m) { text = m[1].trim(); weight = clamp(Number(m[2]) || 1, 1, 1000); }
      }
      const q = oldQueues.get(text);
      const prev = q && q.length ? q.shift() : null;
      return { text, weight: weight || (prev ? prev.weight : 1), color: prev ? prev.color : null };
    }).filter((it) => it.text);
    w.items = next;
    w._rev++;
    visualCache.rev = -1;
  }

  function modeLabelText() {
    const w = currentWheel();
    if (w.settings.mysteryWheel) return 'MYSTERY LABELS ON';
    if (w.settings.weightMode) return 'WEIGHTED PROBABILITIES';
    if (w.drawMode === 'eliminate') return 'ELIMINATION MODE';
    return 'CSPRNG FAIR DRAW';
  }

  function applyWheelVisualSettings() {
    const w = currentWheel();
    const stage = $('#wheelStage');
    stage.classList.toggle('is-dark', Boolean(w.settings.darkStage));
    stage.style.backgroundColor = w.settings.darkStage ? '#1f2025' : (w.settings.stageBg || '#ece8d8');
    spinBtn.style.backgroundColor = w.settings.accent || '#f36e20';
    const centerLabel = $('span', spinBtn);
    if (w.settings.centerImage) {
      spinBtn.style.backgroundImage = `url("${w.settings.centerImage}")`;
      if (centerLabel) centerLabel.textContent = '';
    } else {
      spinBtn.style.backgroundImage = 'none';
      if (centerLabel) centerLabel.textContent = w.settings.centerText || 'SPIN';
    }
    $('#mysteryQuickBtn')?.setAttribute('aria-pressed', String(Boolean(w.settings.mysteryWheel)));
    $('#weightToggleBtn')?.setAttribute('aria-pressed', String(Boolean(w.settings.weightMode)));
    $('#drawModeSelect').value = w.drawMode;
    const modeLabel = $('#stageModeLabel');
    if (modeLabel && !isSpinning) modeLabel.textContent = modeLabelText();
  }

  function refreshEditorMeta() {
    const w = currentWheel();
    const n = w.items.length;
    $('#entryCountBadge').textContent = n.toLocaleString();
    $('#resultCountBadge').textContent = w.history.length.toLocaleString();
    $('#wheelCountLabel').textContent = `${n.toLocaleString()} option${n === 1 ? '' : 's'} in pool${w.settings.weightMode ? ' · weighted' : ''}`;
    const hint = $('#optionsHintText');
    if (hint) {
      if (n > MAX_VISUAL) hint.textContent = `${n.toLocaleString()} entries ready. Up to ${MAX_VISUAL.toLocaleString()} slices display on the face; every pool entry keeps its exact chance.`;
      else if (w.settings.weightMode) hint.textContent = `Weight syntax: Option | weight. ${n} lines on wheel (max ${MAX_LINES.toLocaleString()}).`;
      else hint.textContent = `${n} option${n === 1 ? '' : 's'} on the wheel · one per line · up to ${MAX_LINES.toLocaleString()} entries.`;
    }
    const weightsBtn = $('#weightToggleBtn');
    if (weightsBtn) weightsBtn.setAttribute('aria-pressed', String(Boolean(w.settings.weightMode)));
    if (!isSpinning) {
      const disabled = n < 2 || sequenceRunning;
      if (spinMainBtn) spinMainBtn.disabled = disabled;
      spinBtn.setAttribute('aria-disabled', String(disabled));
      if (spinMainBtn && !sequenceRunning) spinMainBtn.textContent = 'Spin the wheel';
    }
  }

  function renderTabs() {
    const holder = $('#wheelTabs');
    if (!holder) return;
    holder.replaceChildren();
    workspace.wheels.forEach((w, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wheel-tab-btn' + (i === workspace.activeIndex ? ' active' : '');
      b.textContent = w.title || `Wheel ${i + 1}`;
      b.title = w.title;
      b.setAttribute('aria-pressed', String(i === workspace.activeIndex));
      b.disabled = isSpinning || sequenceRunning;
      b.addEventListener('click', () => {
        if (i === workspace.activeIndex || isSpinning || sequenceRunning) return;
        workspace.activeIndex = i;
        input.value = itemsToText();
        syncEditorFromState();
        saveWorkspace(true);
      });
      holder.append(b);
    });
    const addBtn = $('#addWheelBtn');
    if (addBtn) { addBtn.hidden = workspace.wheels.length >= MAX_WHEELS; addBtn.disabled = isSpinning || sequenceRunning; }
    const seqBar = $('#sequenceBar');
    if (seqBar) {
      seqBar.hidden = workspace.wheels.length < 2;
      const label = $('#sequenceLabel');
      if (label) label.textContent = `${workspace.wheels.length} wheels ready for sequence`;
    }
  }

  function syncEditorFromState() {
    const w = currentWheel();
    $('#wheelTitle').value = w.title;
    input.value = itemsToText(w);
    applyWheelVisualSettings();
    refreshEditorMeta();
    renderTabs();
    renderSlices();
    renderHistory();
    renderRecentStrip();
    drawWheel();
  }

  function renderSlices() {
    const wrap = $('#slicesEditorWrap');
    if (!wrap || wrap.hidden) return;
    const w = currentWheel();
    wrap.replaceChildren();
    const shown = w.items.slice(0, 200);
    shown.forEach((it, i) => {
      const row = document.createElement('div');
      row.className = 'slice-row';
      const color = document.createElement('input');
      color.type = 'color'; color.className = 'slice-color';
      color.value = validHex(sliceColor(it, i, w)) ? sliceColor(it, i, w) : '#f36e20';
      color.title = `Color for ${it.text}`;
      color.setAttribute('aria-label', `Color for ${it.text}`);
      color.addEventListener('change', () => { it.color = color.value; drawWheel(); saveWorkspace(); });

      const text = document.createElement('input');
      text.type = 'text'; text.className = 'slice-text'; text.value = it.text; text.maxLength = 220;
      text.setAttribute('aria-label', `Entry ${i + 1}`);
      text.addEventListener('input', () => {
        it.text = text.value.slice(0, 220);
        w._rev++;
        refreshEditorMeta();
        drawWheel();
        saveWorkspace();
        // Keep textarea roughly in sync without stealing focus from the row input.
        const pos = input.selectionStart;
        input.value = itemsToText(w);
        try { input.setSelectionRange(pos, pos); } catch (_) {}
      });
      text.addEventListener('blur', () => {
        it.text = it.text.trim() || `Option ${i + 1}`;
        text.value = it.text;
        input.value = itemsToText(w);
        w._rev++; drawWheel(); saveWorkspace();
      });

      const controls = document.createElement('div');
      controls.className = 'slice-row-controls';
      if (w.settings.weightMode) {
        const weight = document.createElement('input');
        weight.type = 'number'; weight.min = '1'; weight.max = '1000'; weight.step = '1'; weight.className = 'slice-weight';
        weight.value = it.weight; weight.title = 'Relative weight'; weight.setAttribute('aria-label', `Weight for ${it.text}`);
        weight.addEventListener('change', () => {
          it.weight = clamp(Math.round(Number(weight.value) || 1), 1, 1000);
          weight.value = it.weight;
          input.value = itemsToText(w); w._rev++; drawWheel(); saveWorkspace();
        });
        controls.append(weight);
      }
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'slice-remove'; rm.textContent = '×';
      rm.setAttribute('aria-label', `Remove ${it.text}`);
      rm.addEventListener('click', () => {
        pushUndo('Remove entry');
        const [gone] = w.items.splice(i, 1);
        if (gone) w.removed.push(gone);
        w._rev++;
        input.value = itemsToText(w);
        refreshEditorMeta(); renderSlices(); drawWheel(); saveWorkspace();
      });
      controls.append(rm);
      row.append(color, text, controls);
      wrap.append(row);
    });
    if (w.items.length > shown.length) {
      const note = document.createElement('p');
      note.className = 'slices-cap-note';
      note.textContent = `Showing first 200 of ${w.items.length.toLocaleString()} rows for speed. Switch to Text view to edit the whole list.`;
      wrap.append(note);
    }
    if (!w.items.length) wrap.innerHTML = '<p class="empty-results">No slices yet. Add options in Text view or with “Add” below.</p>';
  }

  function renderHistory() {
    const w = currentWheel();
    const filter = ($('#resultsFilter')?.value || '').trim().toLowerCase();
    const historyList = $('#historyList'), scoresList = $('#scoresList');
    if (!historyList || !scoresList) return;
    historyList.hidden = resultsView !== 'history';
    scoresList.hidden = resultsView !== 'scores';
    $('#historyViewBtn')?.classList.toggle('active', resultsView === 'history');
    $('#scoresViewBtn')?.classList.toggle('active', resultsView === 'scores');
    const summary = $('#resultsSummary');
    const totalSpins = Object.values(w.scores).reduce((a, b) => a + b, 0);

    historyList.replaceChildren(); scoresList.replaceChildren();
    if (resultsView === 'history') {
      const rows = w.history.map((h, idx) => ({ ...h, num: w.history.length - idx })).filter((h) => !filter || h.text.toLowerCase().includes(filter));
      if (summary) summary.textContent = `${w.history.length} recorded spin${w.history.length === 1 ? '' : 's'} (newest first)`;
      if (!rows.length) { historyList.innerHTML = `<div class="empty-results">${w.history.length ? 'No history rows match your filter.' : 'No spins yet. Press Spin or hit Space to pick your first result.'}</div>`; return; }
      rows.slice(0, 300).forEach((h) => {
        const row = document.createElement('div'); row.className = 'result-history-row';
        const dot = document.createElement('span'); dot.className = 'rank-dot'; dot.textContent = h.num;
        const strong = document.createElement('strong'); strong.textContent = h.text;
        const small = document.createElement('small'); small.textContent = new Date(h.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const mid = document.createElement('div'); mid.style.minWidth = '0'; mid.append(strong);
        row.append(dot, mid, small);
        historyList.append(row);
      });
    } else {
      const entries = Object.entries(w.scores).map(([text, count]) => ({ text, count })).filter((e) => !filter || e.text.toLowerCase().includes(filter)).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
      if (summary) summary.textContent = `${totalSpins} total pick${totalSpins === 1 ? '' : 's'} · scoreboard counts all rounds`;
      if (!entries.length) { scoresList.innerHTML = '<div class="empty-results">No scores yet. Spin to start counting results.</div>'; return; }
      entries.slice(0, 300).forEach((e) => {
        const row = document.createElement('div'); row.className = 'score-row';
        const left = document.createElement('div'); left.style.minWidth = '0';
        const st = document.createElement('strong'); st.textContent = e.text;
        const track = document.createElement('div'); track.className = 'score-bar-track';
        const fill = document.createElement('div'); fill.className = 'score-bar-fill'; fill.style.width = `${totalSpins ? (e.count / totalSpins) * 100 : 0}%`;
        track.append(fill); left.append(st, track);
        const pct = document.createElement('span'); pct.className = 'score-num'; pct.textContent = `${totalSpins ? (e.count / totalSpins * 100).toFixed(1) : '0.0'}%`;
        const cnt = document.createElement('span'); cnt.className = 'score-num'; cnt.textContent = `×${e.count}`;
        row.append(left, pct, cnt);
        scoresList.append(row);
      });
    }
  }

  function renderRecentStrip() {
    const box = $('#recentChips');
    if (!box) return;
    box.replaceChildren();
    const recent = currentWheel().history.slice(0, 5);
    if (!recent.length) { box.innerHTML = '<span class="recent-empty">Your last 5 picks appear here</span>'; return; }
    recent.forEach((h) => { const chip = document.createElement('span'); chip.className = 'recent-chip'; chip.textContent = h.text; chip.title = h.text; box.append(chip); });
  }

  function exportResultsCsv() {
    const w = currentWheel();
    const rows = [['type', 'result', 'count_or_time', 'share_percent']];
    if (resultsView === 'history') {
      w.history.slice().reverse().forEach((h, i) => rows.push([`spin_${i + 1}`, h.text, new Date(h.time).toISOString(), '']));
    } else {
      const total = Object.values(w.scores).reduce((a, b) => a + b, 0) || 1;
      Object.entries(w.scores).sort((a, b) => b[1] - a[1]).forEach(([text, count]) => rows.push(['score', text, count, (count / total * 100).toFixed(2)]));
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    window.spDownload('spinpickr-results.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
    window.spToast('Results CSV downloaded.');
  }

  /* ---------- Generic studio dialog shell ---------- */
  let dialogCleanup = null;
  let studioDialog = null;
  function openStudioDialog(title, mountFn, onCleanup) {
    closeStudioDialog();
    if (!studioDialog) {
      studioDialog = document.createElement('div');
      studioDialog.className = 'sp-modal';
      studioDialog.id = 'studioDialog';
      studioDialog.setAttribute('role', 'dialog');
      studioDialog.setAttribute('aria-modal', 'true');
      studioDialog.setAttribute('aria-labelledby', 'studioDialogTitle');
      studioDialog.setAttribute('aria-hidden', 'true');
      studioDialog.innerHTML = `<div class="sp-dialog"><div class="sp-dialog-head"><h2 id="studioDialogTitle"></h2><button type="button" class="sp-close" data-studio-close aria-label="Close dialog">×</button></div><div class="sp-dialog-body" id="studioDialogBody"></div></div>`;
      document.body.append(studioDialog);
      studioDialog.addEventListener('click', (e) => {
        if (e.target === studioDialog || e.target.closest('[data-studio-close]')) closeStudioDialog();
      });
    }
    $('#studioDialogTitle', studioDialog).textContent = title;
    const body = $('#studioDialogBody', studioDialog);
    body.replaceChildren();
    dialogCleanup = typeof onCleanup === 'function' ? onCleanup : null;
    mountFn(body, studioDialog);
    window.spOpenModal(studioDialog);
  }
  function closeStudioDialog() {
    if (!studioDialog || !studioDialog.classList.contains('open')) return;
    if (dialogCleanup) { try { dialogCleanup(); } catch (_) {} dialogCleanup = null; }
    window.spCloseModal(studioDialog);
  }

  /* ---------- Templates ---------- */
  function loadPresetIntoCurrent(preset) {
    const w = currentWheel();
    pushUndo('Load template');
    w.title = preset.title;
    w.items = preset.items.map((t, i) => normalizeItem({ text: t, weight: 1, color: preset.colors && preset.colors[i] ? preset.colors[i] : null }));
    w._rev++;
    syncEditorFromState();
    saveWorkspace();
    closeStudioDialog();
    window.spToast(`Loaded “${preset.title}” template.`);
  }

  function openTemplatesDialog() {
    openStudioDialog('Quick wheel templates', (body) => {
      body.innerHTML = `<label class="sp-field">Search templates<input type="search" id="templateSearchInput" placeholder="Dinner, classroom, numbers, prizes…"></label><div class="preset-grid" id="presetGrid"></div>`;
      const grid = $('#presetGrid', body), search = $('#templateSearchInput', body);
      const renderList = () => {
        const q = search.value.trim().toLowerCase();
        grid.replaceChildren();
        PRESET_LIBRARY.filter((p) => !q || `${p.title} ${p.tag} ${p.items.join(' ')}`.toLowerCase().includes(q)).forEach((p) => {
          const btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'preset-card-btn';
          const strong = document.createElement('strong'); strong.textContent = p.title;
          const small = document.createElement('small'); small.textContent = `${p.tag} · ${p.items.length} entries · ${p.items.slice(0, 3).join(', ')}`;
          btn.append(strong, small);
          btn.addEventListener('click', () => loadPresetIntoCurrent(p));
          grid.append(btn);
        });
      };
      search.addEventListener('input', renderList);
      renderList();
    });
  }

  /* ---------- Save library & file import/export ---------- */
  function downloadWheelFile(w = currentWheel()) {
    const payload = { format: 'spinpickr-wheel', version: 1, exportedAt: new Date().toISOString(), wheel: serializeWheel(w) };
    const safeName = w.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wheel';
    window.spDownload(`${safeName}.spinpickr`, JSON.stringify(payload, null, 2), 'application/json');
  }
  function importWheelJsonData(data, sourceLabel = 'File') {
    let wheelData = data && data.wheel ? data.wheel : data;
    if (!wheelData || !Array.isArray(wheelData.items)) throw new Error('That file does not contain a SpinPickr wheel list.');
    pushUndo('Import wheel');
    const next = normalizeWheel(wheelData, `${sourceLabel.replace(/\.[^.]+$/, '')}`);
    workspace.wheels[workspace.activeIndex] = next;
    syncEditorFromState();
    saveWorkspace(true);
    closeStudioDialog();
    window.spToast('Wheel file imported.');
  }

  function openLibraryDialog() {
    openStudioDialog('Save & open wheels on this device', (body) => {
      body.innerHTML = `
        <div class="notice-box"><strong>Private local storage:</strong> Named wheels are saved only in this browser on this device—no account needed and nothing is uploaded. For another device, export a <code>.spinpickr</code> file.</div>
        <div class="field-grid-2" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:end;margin-top:12px">
          <label class="sp-field" style="margin:0">Wheel name<input type="text" id="librarySaveName" maxlength="80"></label>
          <button type="button" class="btn" id="librarySaveNow" style="margin-bottom:13px">Save current wheel</button>
        </div>
        <div class="tool-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
          <button type="button" class="outline-btn" id="libraryExportCurrent">Export current (.spinpickr)</button>
          <label class="outline-btn" for="libraryImportInput" style="cursor:pointer">Import .spinpickr or .json</label>
          <input type="file" id="libraryImportInput" accept=".spinpickr,.json,application/json" hidden>
        </div>
        <div class="library-list" id="libraryList"></div>`;
      $('#librarySaveName', body).value = currentWheel().title;
      const listEl = $('#libraryList', body);
      const renderLibrary = () => {
        const lib = getLibrary();
        listEl.replaceChildren();
        if (!lib.length) { listEl.innerHTML = '<p class="empty-results">No saved wheels yet. Name your current wheel above and press “Save current wheel”.</p>'; return; }
        lib.forEach((entry) => {
          const row = document.createElement('div'); row.className = 'library-row';
          const meta = document.createElement('div');
          const st = document.createElement('strong'); st.textContent = entry.name;
          const sm = document.createElement('small'); sm.textContent = `${entry.wheel?.items?.length || 0} entries · Saved ${new Date(entry.savedAt).toLocaleDateString()}`;
          meta.append(st, sm);
          const actions = document.createElement('div'); actions.className = 'library-row-actions';
          const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Open';
          open.addEventListener('click', () => {
            pushUndo('Open saved wheel');
            workspace.wheels[workspace.activeIndex] = normalizeWheel(entry.wheel, entry.name);
            syncEditorFromState(); saveWorkspace(true); closeStudioDialog();
            window.spToast(`Opened “${entry.name}”.`);
          });
          const exp = document.createElement('button'); exp.type = 'button'; exp.textContent = 'Export';
          exp.addEventListener('click', () => downloadWheelFile(normalizeWheel(entry.wheel, entry.name)));
          const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Delete';
          del.addEventListener('click', () => {
            const nextLib = getLibrary().filter((x) => x.id !== entry.id);
            setLibrary(nextLib); renderLibrary();
          });
          actions.append(open, exp, del);
          row.append(meta, actions);
          listEl.append(row);
        });
      };
      $('#librarySaveNow', body).addEventListener('click', () => {
        const name = $('#librarySaveName', body).value.trim() || currentWheel().title || 'Untitled wheel';
        const lib = getLibrary();
        const existing = lib.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (existing) {
          existing.wheel = serializeWheel(currentWheel()); existing.savedAt = new Date().toISOString();
          window.spToast(`Updated saved wheel “${name}”.`);
        } else {
          lib.unshift({ id: uid(), name, savedAt: new Date().toISOString(), wheel: serializeWheel(currentWheel()) });
          window.spToast(`Saved “${name}” in this browser.`);
        }
        setLibrary(lib); renderLibrary();
      });
      $('#libraryExportCurrent', body).addEventListener('click', () => downloadWheelFile());
      $('#libraryImportInput', body).addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try { importWheelJsonData(JSON.parse(await file.text()), file.name); }
        catch (err) { window.spToast(err.message || 'Could not read that JSON file.'); }
      });
      renderLibrary();
    });
  }

  /* ---------- Share & embed ---------- */
  function publicOrigin() { return /^https?:$/.test(location.protocol) ? location.origin : 'https://spinpickr.com'; }
  function buildShareUrl(w = currentWheel()) {
    const e = w.items.map((it) => {
      if (it.color || (w.settings.weightMode && it.weight !== 1)) return [it.text, w.settings.weightMode ? it.weight : 1, it.color || undefined];
      return it.text;
    });
    const s = {
      theme: w.settings.theme, customPalette: w.settings.customPalette, accent: w.settings.accent, stageBg: w.settings.stageBg, darkStage: w.settings.darkStage,
      duration: w.settings.duration, sound: w.settings.sound, confetti: w.settings.confetti, weightMode: w.settings.weightMode,
      winnerMessage: w.settings.winnerMessage, centerText: w.settings.centerText, showTitle: w.settings.showTitle
    };
    return `${publicOrigin()}${location.pathname}#w=${b64urlEncode({ t: w.title, e, s })}`;
  }

  function openShareDialog() {
    openStudioDialog('Share or embed this wheel', (body) => {
      const shareUrl = buildShareUrl();
      body.innerHTML = `
        <label class="sp-field">Shareable snapshot link (works without login or a database)</label>
        <div class="share-link-row"><input type="text" id="shareLinkInput" readonly><button type="button" class="btn" id="copyShareLinkBtn">Copy link</button></div>
        <div class="social-share-row">
          <button type="button" class="outline-btn" id="nativeShareBtn">Device share…</button>
          <a id="waShareLink" href="https://wa.me/" target="_blank" rel="noopener">WhatsApp</a>
          <a id="xShareLink" href="https://x.com/" target="_blank" rel="noopener">Post on X</a>
          <a id="emailShareLink" href="mailto:">Email</a>
          <button type="button" class="outline-btn" id="shareDownloadWheel">Download file</button>
        </div>
        <div id="longUrlNotice" class="notice-box" hidden>Large lists make long URLs. Messaging apps may truncate links over ~7,000 characters—use the <strong>Download file</strong> option for big wheels.</div>
        <hr class="section-divider">
        <h3 style="margin:0 0 8px">Embed on a website, blog or slides</h3>
        <div class="field-grid-2"><label class="sp-field">Width (px)<input type="number" id="embedWidth" value="900" min="300" max="1600"></label><label class="sp-field">Height (px)<input type="number" id="embedHeight" value="680" min="380" max="1200"></label></div>
        <label class="sp-field">HTML iframe code<textarea id="embedCodeOutput" rows="5" readonly></textarea></label>
        <div class="tool-actions"><button type="button" class="btn" id="copyEmbedCodeBtn">Copy embed code</button></div>
        <p class="tool-note" style="margin-top:10px">Embed API: parent pages can send <code>postMessage({name:'spin'}, origin)</code> or <code>{name:'setEntries', entries:[...]}</code>. Listen for <code>spinResult</code> messages and always check <code>event.origin</code>.</p>`;
      $('#shareLinkInput', body).value = shareUrl;
      $('#longUrlNotice', body).hidden = shareUrl.length <= 6800;
      $('#waShareLink', body).href = `https://wa.me/?text=${encodeURIComponent(`${currentWheel().title} — spin here: ${shareUrl}`)}`;
      $('#xShareLink', body).href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Spin to decide: ${currentWheel().title}`)}&url=${encodeURIComponent(shareUrl)}`;
      $('#emailShareLink', body).href = `mailto:?subject=${encodeURIComponent(currentWheel().title + ' wheel')}&body=${encodeURIComponent('Try this custom wheel: ' + shareUrl)}`;
      const updateEmbed = () => {
        const ww = clamp(Number($('#embedWidth', body).value) || 900, 300, 1600);
        const hh = clamp(Number($('#embedHeight', body).value) || 680, 380, 1200);
        $('#embedCodeOutput', body).value = `<iframe src="${shareUrl}&embed=1" width="${ww}" height="${hh}" style="border:0;max-width:100%" title="${escapeHtml(currentWheel().title)} — SpinPickr wheel" allow="fullscreen" loading="lazy"></iframe>`;
      };
      updateEmbed();
      $('#embedWidth', body).addEventListener('input', updateEmbed);
      $('#embedHeight', body).addEventListener('input', updateEmbed);
      $('#copyShareLinkBtn', body).addEventListener('click', () => window.spCopy(shareUrl, 'Share link copied.'));
      $('#copyEmbedCodeBtn', body).addEventListener('click', () => window.spCopy($('#embedCodeOutput', body).value, 'Embed HTML copied.'));
      $('#nativeShareBtn', body).addEventListener('click', async () => {
        if (navigator.share) { try { await navigator.share({ title: currentWheel().title, text: 'Spin this custom wheel:', url: shareUrl }); } catch (_) {} }
        else window.spCopy(shareUrl, 'Link copied — paste it to share.');
      });
      $('#shareDownloadWheel', body).addEventListener('click', () => downloadWheelFile());
    });
  }

  /* ---------- Fairness lab (10,000 local simulated draws) ---------- */
  async function runFairnessSimulation(w, onProgress) {
    const pool = w.items.slice();
    const weights = pool.map((it) => effectiveWeight(it, w.settings));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    const cum = []; let acc = 0;
    weights.forEach((wt) => { acc += wt; cum.push(acc); });
    const counts = new Array(pool.length).fill(0);
    const sims = 10000;
    const batches = 10;
    for (let b = 0; b < batches; b++) {
      for (let n = 0; n < sims / batches; n++) {
        const r = secureInt(totalW);
        // Binary search cumulative weight.
        let lo = 0, hi = cum.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] > r) hi = mid; else lo = mid + 1; }
        counts[lo]++;
      }
      if (onProgress) onProgress(Math.round(((b + 1) / batches) * 100));
      await new Promise((res) => setTimeout(res, 12));
    }
    let chi = 0, maxRel = 0;
    const stats = counts.map((c, i) => {
      const expected = sims * weights[i] / totalW;
      if (expected > 0) { chi += ((c - expected) * (c - expected)) / expected; maxRel = Math.max(maxRel, Math.abs(c - expected) / expected); }
      return { label: pool[i].text, count: c, expected, pct: (c / sims) * 100 };
    });
    return { sims, n: pool.length, chi, df: Math.max(1, pool.length - 1), maxRel: maxRel * 100, stats };
  }

  function renderFairnessResults(container, result) {
    container.innerHTML = `
      <div class="fairness-summary">
        <div class="fair-stat"><strong>${result.sims.toLocaleString()}</strong><small>Simulated draws</small></div>
        <div class="fair-stat"><strong>${(result.chi / result.df).toFixed(2)}</strong><small>Chi² / df (≈1 ideal)</small></div>
        <div class="fair-stat"><strong>${result.maxRel.toFixed(1)}%</strong><small>Max relative spread</small></div>
      </div>
      <p class="tool-note">Chi-square ÷ degrees of freedom near 1.0 is typical for random draws (values around 0.7–1.3 are normal noise for small entry counts). This verifies the browser's weighted random selector—not any casino or regulated-randomness certification.</p>
      <div class="fair-bars"></div>`;
    const bars = $('.fair-bars', container);
    result.stats.slice(0, 24).forEach((s) => {
      const row = document.createElement('div'); row.className = 'fair-bar-row';
      const label = document.createElement('span'); label.className = 'fair-bar-label'; label.textContent = s.label; label.title = s.label;
      const track = document.createElement('div'); track.className = 'fair-bar-track';
      const fill = document.createElement('div'); fill.className = 'fair-bar-fill';
      const expectedPct = result.sims ? (s.expected / result.sims) * 100 : 0;
      const maxBar = Math.max(s.pct, expectedPct, 1);
      fill.style.width = `${Math.min(100, (s.pct / (maxBar * 1.6)) * 100)}%`;
      track.append(fill);
      const val = document.createElement('span'); val.className = 'fair-bar-val'; val.textContent = `${s.pct.toFixed(1)}%`;
      row.title = `Expected ${expectedPct.toFixed(2)}% (${Math.round(s.expected)} times), observed ${s.count} times`;
      row.append(label, track, val);
      bars.append(row);
    });
    if (result.n > 24) {
      const note = document.createElement('p'); note.className = 'tool-note'; note.textContent = `Chart shows the first 24 of ${result.n} entries; chi-square uses all ${result.n}.`; bars.after(note);
    }
  }

  /* ---------- Customize studio dialog ---------- */
  function openCustomizeDialog(initialTab = 'appearance') {
    openStudioDialog('Customize your wheel', (body) => {
      const w = currentWheel();
      const s = w.settings;
      const pal = paletteFor(w).slice(0, 6);
      while (pal.length < 6) pal.push('#f36e20');
      body.innerHTML = `
        <div class="cust-tabs" role="tablist" aria-label="Customization sections">
          <button type="button" class="cust-tab-btn" data-cust-tab="appearance">Appearance</button>
          <button type="button" class="cust-tab-btn" data-cust-tab="spin">Spin & sound</button>
          <button type="button" class="cust-tab-btn" data-cust-tab="result">Result rules</button>
          <button type="button" class="cust-tab-btn" data-cust-tab="fairness">Fairness lab</button>
        </div>
        <section data-cust-panel="appearance">
          <p class="mono-label" style="margin:0 0 8px">Color themes</p>
          <div class="theme-grid" id="custThemeGrid">
            ${Object.entries(THEMES).map(([key, t]) => `<button type="button" class="theme-swatch-btn" data-theme-key="${key}"><span class="theme-strip" style="display:block;background:linear-gradient(90deg,${t.colors.join(',')})"></span>${t.name}</button>`).join('')}
          </div>
          <p class="mono-label" style="margin:10px 0 6px">Custom slice palette (6 colors)</p>
          <div class="field-grid-3" style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:14px">
            ${pal.map((c, i) => `<input type="color" class="palette-custom-color" data-pal-idx="${i}" value="${c}" aria-label="Palette color ${i + 1}" style="width:100%;height:42px;border:1.5px solid #181816;border-radius:7px;background:#fff;padding:3px">`).join('')}
          </div>
          <div class="field-grid-2">
            <label class="sp-field">Center / accent color<input type="color" id="accentColorInput" value="${s.accent || '#f36e20'}"></label>
            <label class="sp-field">Stage background<input type="color" id="stageBgColorInput" value="${/^#[0-9a-f]{6}$/i.test(s.stageBg) ? s.stageBg : '#ece8d8'}"></label>
          </div>
          <div class="sp-switch-grid">
            <label class="sp-switch"><input type="checkbox" id="darkStageToggle" ${s.darkStage ? 'checked' : ''}>Dark presentation stage</label>
            <label class="sp-switch"><input type="checkbox" id="stableColorsToggle" ${s.stableColors ? 'checked' : ''}>Keep entry colors stable when shuffled</label>
          </div>
          <hr class="section-divider">
          <div class="field-grid-2">
            <label class="sp-field">Center button text<input type="text" id="centerTextInput" maxlength="14" value="${escapeHtml(s.centerText || 'SPIN')}"></label>
            <div class="sp-field">Center logo / photo<div class="tool-actions" style="display:flex;gap:6px;flex-wrap:wrap"><label class="outline-btn" for="centerLogoInput" style="cursor:pointer;font-size:12px">Upload image</label><input type="file" id="centerLogoInput" accept="image/*" hidden><button type="button" class="outline-btn" id="clearCenterLogoBtn" style="font-size:12px">Clear logo</button></div></div>
          </div>
        </section>
        <section data-cust-panel="spin" hidden>
          <label class="sp-field">Spin duration: <strong id="spinDurationValue">${s.duration}s</strong><input type="range" id="spinDurationInput" min="2" max="12" step="0.5" value="${s.duration}"></label>
          <div class="field-grid-2">
            <label class="sp-field">Tick sound style<select id="soundPresetSelect"><option value="classic">Classic peg click</option><option value="soft">Soft wooden tick</option><option value="arcade">Arcade blip</option></select></label>
            <label class="sp-field">Sound volume<input type="range" id="volumeRangeInput" min="0" max="1" step="0.05" value="${s.volume}"></label>
          </div>
          <div class="sp-switch-grid">
            <label class="sp-switch"><input type="checkbox" id="settingSoundToggle" ${s.sound ? 'checked' : ''}>Ticking sound during spin</label>
            <label class="sp-switch"><input type="checkbox" id="cheerToggle" ${s.cheer ? 'checked' : ''}>Winner fanfare sound</label>
            <label class="sp-switch"><input type="checkbox" id="confettiToggle" ${s.confetti ? 'checked' : ''}>Confetti celebration</label>
            <label class="sp-switch"><input type="checkbox" id="speakToggle" ${s.speak ? 'checked' : ''}>Read winner aloud automatically</label>
          </div>
          <button type="button" class="outline-btn" id="testSoundBtn">Test sound</button>
        </section>
        <section data-cust-panel="result" hidden>
          <div class="field-grid-2">
            <label class="sp-field">After a winner is picked<select id="customDrawMode"><option value="normal">Normal — keep on wheel</option><option value="eliminate">Elimination — auto-remove winner</option><option value="accumulate">Scoreboard — highlight counts</option></select></label>
            <label class="sp-field">Winner popup heading<input type="text" id="winnerMessageInput" maxlength="60" value="${escapeHtml(s.winnerMessage || 'The wheel picked')}"></label>
          </div>
          <div class="sp-switch-grid">
            <label class="sp-switch"><input type="checkbox" id="customWeightToggle" ${s.weightMode ? 'checked' : ''}>Weighted odds (use weights)</label>
            <label class="sp-switch"><input type="checkbox" id="customMysteryWheel" ${s.mysteryWheel ? 'checked' : ''}>Mystery wheel — hide slice labels (“?”)</label>
            <label class="sp-switch"><input type="checkbox" id="customMysteryResult" ${s.mysteryResult ? 'checked' : ''}>Mystery result — tap to reveal winner</label>
            <label class="sp-switch"><input type="checkbox" id="showTitleToggle" ${s.showTitle ? 'checked' : ''}>Show wheel title above the stage</label>
          </div>
          <hr class="section-divider">
          <div class="tool-actions" style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="outline-btn" id="restoreAllRemovedBtn">Restore removed entries (${w.removed.length})</button>
            <button type="button" class="outline-btn" id="resetScoreboardBtn">Reset scoreboard counts</button>
          </div>
        </section>
        <section data-cust-panel="fairness" hidden>
          <p style="margin-top:0;font-size:14.5px">Run <strong>10,000 simulated draws</strong> using the exact same unbiased random selector as this wheel. Weighted probabilities are respected. Nothing leaves your browser.</p>
          <button type="button" class="btn" id="runFairnessBtn">Run 10,000 spins test</button>
          <div id="fairnessResultsBox" style="margin-top:14px"></div>
        </section>`;

      $('#soundPresetSelect', body).value = s.soundPreset || 'classic';
      $('#customDrawMode', body).value = w.drawMode;

      const selectTab = (tab) => {
        $$('.cust-tab-btn', body).forEach((b) => b.classList.toggle('active', b.dataset.custTab === tab));
        $$('[data-cust-panel]', body).forEach((p) => { p.hidden = p.dataset.custPanel !== tab; });
      };
      $$('.cust-tab-btn', body).forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.custTab)));
      selectTab(initialTab);

      const themeGrid = $('#custThemeGrid', body);
      const markActiveTheme = () => {
        $$('.theme-swatch-btn', themeGrid).forEach((b) => b.classList.toggle('active', !s.customPalette && b.dataset.themeKey === s.theme));
      };
      markActiveTheme();
      themeGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-theme-key]');
        if (!btn) return;
        s.theme = btn.dataset.themeKey;
        s.customPalette = null;
        s.accent = THEMES[s.theme].accent;
        $('#accentColorInput', body).value = s.accent;
        markActiveTheme();
        applyWheelVisualSettings(); drawWheel(); saveWorkspace();
      });
      $$('.palette-custom-color', body).forEach((inputEl) => inputEl.addEventListener('input', () => {
        s.customPalette = $$('.palette-custom-color', body).map((x) => x.value);
        markActiveTheme(); drawWheel(); saveWorkspace();
      }));
      $('#accentColorInput', body).addEventListener('input', (e) => { s.accent = e.target.value; applyWheelVisualSettings(); saveWorkspace(); });
      $('#stageBgColorInput', body).addEventListener('input', (e) => { s.stageBg = e.target.value; s.darkStage = false; $('#darkStageToggle', body).checked = false; applyWheelVisualSettings(); saveWorkspace(); });
      $('#darkStageToggle', body).addEventListener('change', (e) => { s.darkStage = e.target.checked; applyWheelVisualSettings(); saveWorkspace(); });
      $('#stableColorsToggle', body).addEventListener('change', (e) => { s.stableColors = e.target.checked; w._rev++; drawWheel(); saveWorkspace(); });
      $('#showTitleToggle', body).addEventListener('change', (e) => { s.showTitle = e.target.checked; applyWheelVisualSettings(); saveWorkspace(); });
      $('#centerTextInput', body).addEventListener('input', (e) => { s.centerText = e.target.value || 'SPIN'; applyWheelVisualSettings(); saveWorkspace(); });
      $('#clearCenterLogoBtn', body).addEventListener('click', () => { s.centerImage = ''; applyWheelVisualSettings(); saveWorkspace(); window.spToast('Custom center logo removed.'); });
      $('#centerLogoInput', body).addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => {
          const im = new Image();
          im.onload = () => {
            const c = document.createElement('canvas'); c.width = 256; c.height = 256;
            const g = c.getContext('2d');
            const scale = Math.max(256 / im.width, 256 / im.height);
            const dw = im.width * scale, dh = im.height * scale;
            g.drawImage(im, (256 - dw) / 2, (256 - dh) / 2, dw, dh);
            s.centerImage = c.toDataURL('image/png');
            applyWheelVisualSettings(); saveWorkspace();
            window.spToast('Center logo updated (stored only on this device).');
          };
          im.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });

      $('#spinDurationInput', body).addEventListener('input', (e) => { s.duration = Number(e.target.value); $('#spinDurationValue', body).textContent = `${s.duration}s`; saveWorkspace(); });
      $('#soundPresetSelect', body).addEventListener('change', (e) => { s.soundPreset = e.target.value; saveWorkspace(); });
      $('#volumeRangeInput', body).addEventListener('input', (e) => { s.volume = Number(e.target.value); saveWorkspace(); });
      $('#settingSoundToggle', body).addEventListener('change', (e) => {
        s.sound = e.target.checked; soundBtn.setAttribute('aria-pressed', String(s.sound)); soundBtn.title = s.sound ? 'Sound on — click to mute' : 'Sound muted — click to unmute';
        try { localStorage.setItem('spinpickr-sound', s.sound ? 'on' : 'off'); } catch (_) {}
        saveWorkspace();
      });
      $('#cheerToggle', body).addEventListener('change', (e) => { s.cheer = e.target.checked; saveWorkspace(); });
      $('#confettiToggle', body).addEventListener('change', (e) => { s.confetti = e.target.checked; saveWorkspace(); });
      $('#speakToggle', body).addEventListener('change', (e) => { s.speak = e.target.checked; saveWorkspace(); });
      $('#testSoundBtn', body).addEventListener('click', () => { const prev = s.sound, prevCheer = s.cheer; s.sound = true; s.cheer = true; playWinFanfare(s); s.sound = prev; s.cheer = prevCheer; });

      $('#customDrawMode', body).addEventListener('change', (e) => { w.drawMode = e.target.value; $('#drawModeSelect').value = w.drawMode; applyWheelVisualSettings(); saveWorkspace(); });
      $('#winnerMessageInput', body).addEventListener('input', (e) => { s.winnerMessage = e.target.value || 'The wheel picked'; saveWorkspace(); });
      $('#customWeightToggle', body).addEventListener('change', (e) => { setWeightMode(e.target.checked); $('#customWeightToggle', body).checked = s.weightMode; });
      $('#customMysteryWheel', body).addEventListener('change', (e) => { s.mysteryWheel = e.target.checked; applyWheelVisualSettings(); drawWheel(); saveWorkspace(); });
      $('#customMysteryResult', body).addEventListener('change', (e) => { s.mysteryResult = e.target.checked; saveWorkspace(); });
      $('#restoreAllRemovedBtn', body).addEventListener('click', (e) => { restoreRemovedItems(); e.target.textContent = `Restore removed entries (${w.removed.length})`; });
      $('#resetScoreboardBtn', body).addEventListener('click', () => { w.scores = {}; renderHistory(); saveWorkspace(); window.spToast('Scoreboard counts reset. History kept.'); });

      $('#runFairnessBtn', body).addEventListener('click', async (e) => {
        const btn = e.currentTarget, out = $('#fairnessResultsBox', body);
        btn.disabled = true;
        out.innerHTML = '<p class="tool-note">Simulating fairly weighted CSPRNG draws…</p>';
        try {
          const result = await runFairnessSimulation(w, (p) => { btn.textContent = `Testing… ${p}%`; });
          btn.textContent = 'Run again (10,000 spins)';
          renderFairnessResults(out, result);
        } finally { btn.disabled = false; }
      });
    });
  }

  function setWeightMode(on) {
    const w = currentWheel();
    // Parse any inline weights currently visible in the textarea first.
    if (w.settings.weightMode) parseBulkText(input.value, w);
    w.settings.weightMode = Boolean(on);
    w._rev++;
    input.value = itemsToText(w);
    applyWheelVisualSettings(); refreshEditorMeta(); renderSlices(); drawWheel(); saveWorkspace();
  }

  function restoreRemovedItems() {
    const w = currentWheel();
    if (!w.removed.length) { window.spToast('No eliminated entries to restore.'); return; }
    pushUndo('Restore removed');
    const room = Math.max(0, MAX_LINES - w.items.length);
    const back = w.removed.slice(0, room);
    w.items.push(...back);
    w.removed = w.removed.slice(room);
    w._rev++;
    input.value = itemsToText(w);
    syncEditorFromState(); saveWorkspace();
    window.spToast(`Restored ${back.length} removed entr${back.length === 1 ? 'y' : 'ies'} to the wheel.`);
  }

  /* ---------- Instant multi-winner draw ---------- */
  function openInstantDrawDialog() {
    openStudioDialog('Instant multi-pick (no spinning needed)', (body) => {
      const w = currentWheel();
      const defaultQty = Math.min(3, Math.max(1, w.items.length));
      body.innerHTML = `
        <p class="tool-note" style="margin-top:0">Pick multiple winners at once from this wheel's <strong>${w.items.length.toLocaleString()}-entry</strong> pool using unbiased Fisher–Yates sampling and browser CSPRNG. Great for multi-prize raffles or quick lists.</p>
        <div class="field-grid-2">
          <label class="sp-field">How many winners?<input type="number" id="instantQty" min="1" max="100" value="${defaultQty}"></label>
          <div class="sp-field" style="justify-content:end"><label class="sp-switch"><input type="checkbox" id="instantDedupe" checked> Treat duplicate labels as one</label></div>
        </div>
        <button type="button" class="btn" id="runInstantDrawBtn">Draw winners now</button>
        <div class="instant-results" id="instantResultsBox" aria-live="polite"></div>
        <div class="tool-actions" style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="outline-btn" id="copyInstantBtn" disabled>Copy winners</button>
          <button type="button" class="outline-btn" id="csvInstantBtn" disabled>Download CSV</button>
          <button type="button" class="outline-btn" id="wheelInstantBtn" disabled>Put winners on a wheel</button>
        </div>`;
      let picked = [];
      const draw = () => {
        try {
          if (!w.items.length) throw new Error('This wheel has no entries yet.');
          const dedupe = $('#instantDedupe', body).checked;
          const pool = [];
          const seen = new Set();
          w.items.forEach((it) => {
            const k = dedupe ? it.text.toLowerCase() : it.text + '::' + pool.length + '::' + secureInt(999999);
            if (dedupe && seen.has(k)) return;
            seen.add(k); pool.push(it);
          });
          const qty = Number($('#instantQty', body).value);
          if (!Number.isInteger(qty) || qty < 1 || qty > 100) throw new Error('Choose between 1 and 100 winners.');
          if (qty > pool.length) throw new Error(`Only ${pool.length} unique ${dedupe ? 'labels' : 'entries'} are available. Lower the count or uncheck duplicate grouping.`);
          // Partial Fisher-Yates without replacement.
          const arr = pool.slice();
          for (let i = 0; i < qty; i++) { const j = i + secureInt(arr.length - i); [arr[i], arr[j]] = [arr[j], arr[i]]; }
          picked = arr.slice(0, qty).map((it) => it.text);
          const box = $('#instantResultsBox', body);
          box.replaceChildren();
          picked.forEach((text) => { const pill = document.createElement('div'); pill.className = 'instant-winner-pill'; pill.textContent = text; box.append(pill); });
          $('#copyInstantBtn', body).disabled = false; $('#csvInstantBtn', body).disabled = false; $('#wheelInstantBtn', body).disabled = workspace.wheels.length >= MAX_WHEELS;
          playWinFanfare(w.settings);
        } catch (err) { window.spToast(err.message || 'Check the draw count.'); }
      };
      $('#runInstantDrawBtn', body).addEventListener('click', draw);
      $('#copyInstantBtn', body).addEventListener('click', () => window.spCopy(picked.map((p, i) => `${i + 1}. ${p}`).join('\n'), 'Picked winners copied.'));
      $('#csvInstantBtn', body).addEventListener('click', () => {
        const csv = [['rank', 'winner'], ...picked.map((p, i) => [i + 1, `"${p.replace(/"/g, '""')}"`])].map((r) => r.join(',')).join('\r\n');
        window.spDownload('spinpickr-multi-pick.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
      });
      $('#wheelInstantBtn', body).addEventListener('click', () => {
        if (workspace.wheels.length >= MAX_WHEELS) return;
        workspace.wheels.push(normalizeWheel({ title: `Multi-pick winners`, items: picked }, 'Winners'));
        workspace.activeIndex = workspace.wheels.length - 1;
        syncEditorFromState(); saveWorkspace(true); closeStudioDialog();
        window.spToast('Winners placed on a new wheel tab.');
      });
      draw();
    });
  }

  function openShortcutsDialog() {
    openStudioDialog('Keyboard shortcuts', (body) => {
      body.innerHTML = `<div class="seo-table-wrap"><table class="seo-table"><tbody>
        <tr><td><kbd>Space</kbd> or <kbd>Ctrl</kbd> + <kbd>Enter</kbd></td><td>Spin the active wheel (when not typing in a field)</td></tr>
        <tr><td><kbd>F</kbd></td><td>Toggle presentation stage (outside text fields)</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Close result/dialog or exit full-screen stage</td></tr>
        <tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>/</kbd></td><td>Search all SpinPickr wheels and tools</td></tr>
        <tr><td><kbd>Ctrl</kbd> + <kbd>Z</kbd></td><td>Undo list removal/clear/template load (outside text fields)</td></tr>
      </tbody></table></div>
      <p class="tool-note">Fair-draw tip: a random result is independent every time. Repetition is normal unless you switch on Elimination mode or remove winners.</p>`;
    });
  }

  /* ---------- Fullscreen presentation stage ---------- */
  function setStageFullscreen(on) {
    document.body.classList.toggle('stage-fullscreen', on);
    $('#fullscreenBtn')?.setAttribute('aria-pressed', String(on));
    if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!on && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    setTimeout(() => drawWheel(), 60);
  }

  /* ---------- Multi-wheel sequence ---------- */
  async function runWheelSequence() {
    if (sequenceRunning || isSpinning || workspace.wheels.length < 2) return;
    sequenceRunning = true;
    setSpinUi(false);
    renderTabs();
    const results = [];
    const originIndex = workspace.activeIndex;
    for (let i = 0; i < workspace.wheels.length; i++) {
      if (currentWheel().items.length < 2) continue;
      workspace.activeIndex = i;
      syncEditorFromState();
      await runSpin({ showModal: false });
      if (lastWinner) results.push({ wheel: currentWheel().title, winner: lastWinner.text });
    }
    sequenceRunning = false;
    workspace.activeIndex = clamp(originIndex, 0, workspace.wheels.length - 1);
    setSpinUi(false);
    syncEditorFromState();
    saveWorkspace(true);
    if (results.length) {
      openStudioDialog('Wheel sequence results', (body) => {
        const list = document.createElement('div'); list.className = 'preset-grid';
        results.forEach((r, i) => {
          const card = document.createElement('div'); card.className = 'preset-card-btn';
          const st = document.createElement('strong'); st.textContent = `${i + 1}. ${r.wheel}`;
          const sm = document.createElement('small'); sm.style.fontSize = '16px'; sm.style.fontWeight = '700'; sm.style.color = '#181816'; sm.textContent = r.winner;
          card.append(st, sm); list.append(card);
        });
        const actions = document.createElement('div'); actions.className = 'tool-actions'; actions.style.marginTop = '14px'; actions.style.display = 'flex'; actions.style.gap = '8px'; actions.style.flexWrap = 'wrap';
        const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn'; copy.textContent = 'Copy all results';
        copy.addEventListener('click', () => window.spCopy(results.map((r, i) => `${i + 1}. ${r.wheel}: ${r.winner}`).join('\n'), 'Sequence results copied.'));
        const csv = document.createElement('button'); csv.type = 'button'; csv.className = 'outline-btn'; csv.textContent = 'Download CSV';
        csv.addEventListener('click', () => {
          const text = [['wheel', 'result'], ...results.map((r) => [r.wheel, r.winner])].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
          window.spDownload('spinpickr-sequence-results.csv', '\uFEFF' + text, 'text/csv;charset=utf-8');
        });
        actions.append(copy, csv);
        body.append(list, actions);
      });
    }
  }

  /* ---------- Toolbar and input handlers ---------- */
  function handleListAction(action) {
    const w = currentWheel();
    if (isSpinning) { window.spToast('Wait for the current spin to finish before editing.'); return; }
    if (action === 'undo') { performUndo(); return; }
    if (action === 'remove-wheel') {
      if (workspace.wheels.length <= 1) { window.spToast('Keep at least one wheel open.'); return; }
      workspace.wheels.splice(workspace.activeIndex, 1);
      workspace.activeIndex = clamp(workspace.activeIndex, 0, workspace.wheels.length - 1);
      syncEditorFromState(); saveWorkspace(true);
      window.spToast('Wheel tab removed.');
      return;
    }
    if (action === 'restore') { restoreRemovedItems(); return; }
    if (action === 'export-list') {
      window.spDownload(`${(w.title || 'wheel').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-entries.txt`, itemsToText(w));
      window.spToast('Entries downloaded as a text file.');
      return;
    }
    pushUndo(action);
    if (action === 'shuffle') w.items = shuffleCrypto(w.items);
    else if (action === 'sort') w.items.sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true, sensitivity: 'base' }));
    else if (action === 'reverse') w.items.reverse();
    else if (action === 'dedupe') {
      const seen = new Set();
      w.items = w.items.filter((it) => { const k = it.text.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    } else if (action === 'clear') { w.removed.push(...w.items); w.items = []; }
    w._rev++;
    input.value = itemsToText(w);
    syncEditorFromState(); saveWorkspace();
    $$('details.menu-details[open]').forEach((d) => d.removeAttribute('open'));
    if (action === 'clear') {
      window.spToast('Wheel cleared.', { actionLabel: 'Undo', action: performUndo, duration: 6000 });
    } else window.spToast(`${action.charAt(0).toUpperCase() + action.slice(1)} applied.`);
  }

  function bindEvents() {
    spinBtn.addEventListener('click', () => { if (!sequenceRunning) runSpin({ showModal: true }); });
    spinMainBtn?.addEventListener('click', () => { if (!sequenceRunning) runSpin({ showModal: true }); });
    canvas.addEventListener('click', () => { if (!sequenceRunning) runSpin({ showModal: true }); });
    $('#quickDrawBtn')?.addEventListener('click', openInstantDrawDialog);

    // Sound button
    const updateSoundIcon = () => {
      const sound = currentWheel().settings.sound;
      const iconHost = $('#soundIcon');
      if (iconHost) iconHost.innerHTML = sound
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
      soundBtn.setAttribute('aria-pressed', String(sound));
      soundBtn.title = sound ? 'Sound on — click to mute' : 'Sound off — click to enable';
      soundBtn.setAttribute('aria-label', soundBtn.title);
    };
    soundBtn.addEventListener('click', () => {
      const s = currentWheel().settings;
      s.sound = !s.sound;
      try { localStorage.setItem('spinpickr-sound', s.sound ? 'on' : 'off'); } catch (_) {}
      updateSoundIcon(); saveWorkspace();
      if (s.sound) { s.sound = true; playTick(s); }
    });
    updateSoundIcon();

    $('#fullscreenBtn')?.addEventListener('click', () => setStageFullscreen(!document.body.classList.contains('stage-fullscreen')));
    $('#exitFullscreenBtn')?.addEventListener('click', () => setStageFullscreen(false));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('stage-fullscreen')) setStageFullscreen(false); });

    $('#mysteryQuickBtn')?.addEventListener('click', () => {
      const s = currentWheel().settings;
      s.mysteryWheel = !s.mysteryWheel;
      applyWheelVisualSettings(); drawWheel(); saveWorkspace();
    });

    $('#templatesBtn')?.addEventListener('click', openTemplatesDialog);
    $('#shortcutsBtn')?.addEventListener('click', openShortcutsDialog);
    $('#customizeBtn')?.addEventListener('click', () => openCustomizeDialog('appearance'));
    $('#customColorsBtn')?.addEventListener('click', () => openCustomizeDialog('appearance'));
    $('#saveWheelBtn')?.addEventListener('click', openLibraryDialog);
    $('#libraryBtn')?.addEventListener('click', openLibraryDialog);
    $('#shareWheelBtn')?.addEventListener('click', openShareDialog);
    $('#spinSequenceBtn')?.addEventListener('click', runWheelSequence);

    $('#wheelTitle')?.addEventListener('input', (e) => {
      currentWheel().title = e.target.value.slice(0, 100);
      renderTabs(); applyWheelVisualSettings(); saveWorkspace();
    });

    // Bulk textarea editing (debounced redraw for large pastes)
    input.addEventListener('input', () => {
      clearTimeout(editorDraftTimer);
      editorDraftTimer = setTimeout(() => {
        parseBulkText(input.value, currentWheel());
        refreshEditorMeta(); drawWheel(); saveWorkspace();
      }, 70);
    });
    input.addEventListener('change', () => {
      clearTimeout(editorDraftTimer);
      parseBulkText(input.value, currentWheel());
      refreshEditorMeta(); renderSlices(); drawWheel(); saveWorkspace();
    });
    input.addEventListener('dragover', (e) => e.preventDefault());
    input.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file || !/\.(txt|csv)$/i.test(file.name)) return;
      e.preventDefault();
      file.text().then((txt) => importListText(txt, file.name));
    });

    $('#importFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try { importListText(await file.text(), file.name); } catch (_) { window.spToast('Could not read that file.'); }
      e.target.value = '';
    });

    $('#addEntryForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fieldEl = $('#singleEntryInput');
      let raw = fieldEl.value.trim();
      if (!raw) { fieldEl.focus(); return; }
      const w = currentWheel();
      let item = normalizeItem(raw);
      if (w.settings.weightMode) { const p = normalizeItem({ text: raw.split('|')[0], weight: Number(raw.split('|')[1]) || 1 }); item = p; }
      if (w.items.length >= MAX_LINES) { window.spToast(`Maximum ${MAX_LINES.toLocaleString()} entries reached.`); return; }
      w.items.push(item); w._rev++;
      fieldEl.value = '';
      input.value = itemsToText(w);
      refreshEditorMeta(); renderSlices(); drawWheel(); saveWorkspace();
      fieldEl.focus();
    });

    $('#weightToggleBtn')?.addEventListener('click', () => setWeightMode(!currentWheel().settings.weightMode));
    $('#drawModeSelect')?.addEventListener('change', (e) => {
      currentWheel().drawMode = e.target.value;
      applyWheelVisualSettings(); saveWorkspace();
    });

    $('#textViewBtn')?.addEventListener('click', () => switchEditorView(false));
    $('#slicesViewBtn')?.addEventListener('click', () => switchEditorView(true));

    document.addEventListener('click', (e) => {
      const actionBtn = e.target.closest('[data-wheel-action]');
      if (actionBtn) handleListAction(actionBtn.dataset.wheelAction);
      const inlineBtn = e.target.closest('[data-load-lines]');
      if (inlineBtn) {
        const lines = inlineBtn.dataset.loadLines.split('\n').map((s) => s.trim()).filter(Boolean);
        if (lines.length >= 2) {
          pushUndo('Load preset list');
          const w = currentWheel();
          w.items = lines.slice(0, MAX_LINES).map((t) => normalizeItem(t));
          if (inlineBtn.dataset.presetTitle) w.title = inlineBtn.dataset.presetTitle.slice(0, 90);
          w._rev++;
          input.value = itemsToText(w);
          syncEditorFromState(); saveWorkspace();
          window.spToast(`Loaded ${w.items.length} options. Press Spin when ready!`);
          $('#wheelStage')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
        }
      }
    });

    $('#addWheelBtn')?.addEventListener('click', () => {
      if (workspace.wheels.length >= MAX_WHEELS || isSpinning) return;
      const n = workspace.wheels.length + 1;
      workspace.wheels.push(normalizeWheel({ title: `Wheel ${n}`, items: ['Option A', 'Option B', 'Option C'] }, `Wheel ${n}`));
      workspace.activeIndex = workspace.wheels.length - 1;
      syncEditorFromState(); saveWorkspace(true);
      window.spToast(`Added Wheel ${n} tab.`);
    });

    // Panel tabs and hide-editor toggle
    const selectPanel = (which) => {
      const entries = which === 'entries';
      $('#entriesPanel').hidden = !entries;
      $('#resultsPanel').hidden = entries;
      $('#entriesTab').classList.toggle('active', entries);
      $('#resultsTab').classList.toggle('active', !entries);
      $('#entriesTab').setAttribute('aria-selected', String(entries));
      $('#resultsTab').setAttribute('aria-selected', String(!entries));
      $('#editorColumn')?.classList.remove('is-collapsed');
      if ($('#showEditorBtn')) $('#showEditorBtn').hidden = true;
      if (entries) renderSlices(); else renderHistory();
    };
    $('#entriesTab')?.addEventListener('click', () => selectPanel('entries'));
    $('#resultsTab')?.addEventListener('click', () => selectPanel('results'));
    $('#hideEditorBtn')?.addEventListener('click', () => {
      const col = $('#editorColumn');
      const collapsed = col.classList.toggle('is-collapsed');
      $('#showEditorBtn').hidden = !collapsed;
      setTimeout(drawWheel, 30);
    });
    $('#showEditorBtn')?.addEventListener('click', () => {
      $('#editorColumn').classList.remove('is-collapsed');
      $('#showEditorBtn').hidden = true;
      setTimeout(drawWheel, 30);
    });

    // Results toolbar
    $('#historyViewBtn')?.addEventListener('click', () => { resultsView = 'history'; renderHistory(); });
    $('#scoresViewBtn')?.addEventListener('click', () => { resultsView = 'scores'; renderHistory(); });
    $('#resultsFilter')?.addEventListener('input', renderHistory);
    $('#exportResultsBtn')?.addEventListener('click', exportResultsCsv);
    $('#copyResultsBtn')?.addEventListener('click', () => {
      const w = currentWheel();
      if (resultsView === 'history') {
        const text = w.history.map((h, i) => `${w.history.length - i}. ${h.text} (${new Date(h.time).toLocaleTimeString()})`).join('\n');
        window.spCopy(text || 'No spins recorded yet.', 'History copied.');
      } else {
        const text = Object.entries(w.scores).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t}: ${c}`).join('\n');
        window.spCopy(text || 'No scores recorded yet.', 'Scoreboard copied.');
      }
    });
    $('#clearResultsBtn')?.addEventListener('click', () => {
      const w = currentWheel();
      const prevHistory = w.history.slice(), prevScores = Object.assign({}, w.scores);
      w.history = []; w.scores = {};
      renderHistory(); renderRecentStrip(); refreshEditorMeta(); saveWorkspace();
      window.spToast('History and scoreboard cleared.', { actionLabel: 'Undo', action: () => { w.history = prevHistory; w.scores = prevScores; renderHistory(); renderRecentStrip(); refreshEditorMeta(); saveWorkspace(); } });
    });

    // Result modal controls
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close-result]')) closeResultModal(); });
    $('#revealWinnerBtn')?.addEventListener('click', revealCurrentWinner);
    $('#winnerSpinAgainBtn')?.addEventListener('click', () => { closeResultModal(); setTimeout(() => runSpin({ showModal: true }), 100); });
    $('#removeWinnerBtn')?.addEventListener('click', () => {
      const btn = $('#removeWinnerBtn');
      if (!lastWinner?.alreadyRemoved) removeLastWinner();
      closeResultModal();
      btn.textContent = 'Remove winner';
    });
    $('#winnerRemoveSpinBtn')?.addEventListener('click', () => {
      const w = currentWheel();
      if (!lastWinner?.alreadyRemoved) removeLastWinner();
      closeResultModal();
      if (w.items.length >= 2) setTimeout(() => runSpin({ showModal: true }), 100);
      else window.spToast('Only one option left — add more to spin again.');
    });
    $('#winnerSpeakBtn')?.addEventListener('click', () => { if (lastWinner) speakWinner(lastWinner.text); });
    $('#winnerCopyBtn')?.addEventListener('click', () => { if (lastWinner) window.spCopy(`${currentWheel().title}: ${lastWinner.text}`, 'Winner copied.'); });
    $('#winnerPngBtn')?.addEventListener('click', downloadWinnerCardPng);
    $('#winnerShareBtn')?.addEventListener('click', async () => {
      if (!lastWinner) return;
      const text = `${currentWheel().title}: ${lastWinner.text}`;
      if (navigator.share) { try { await navigator.share({ title: currentWheel().title, text }); return; } catch (_) {} }
      window.spCopy(text, 'Result text copied to share.');
    });
    $('#undoEditBtn')?.addEventListener('click', performUndo);

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (modal.classList.contains('show')) { e.preventDefault(); closeResultModal(); return; }
        if (studioDialog?.classList.contains('open')) { e.preventDefault(); closeStudioDialog(); return; }
        if (document.body.classList.contains('stage-fullscreen')) { e.preventDefault(); setStageFullscreen(false); return; }
      }
      if (modal.classList.contains('show') && e.key === 'Tab') {
        const focusables = $$('button:not([disabled]), [href], input, textarea, select, [tabindex]:not([tabindex="-1"])', modal).filter((el) => el.offsetParent !== null);
        if (focusables.length) {
          const first = focusables[0], last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
        return;
      }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !modal.classList.contains('show') && !studioDialog?.classList.contains('open')) {
        e.preventDefault(); if (!sequenceRunning) runSpin({ showModal: true }); return;
      }
      if (typing || modal.classList.contains('show') || studioDialog?.classList.contains('open')) return;
      if (e.code === 'Space') { e.preventDefault(); if (!sequenceRunning) runSpin({ showModal: true }); }
      else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setStageFullscreen(!document.body.classList.contains('stage-fullscreen')); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); performUndo(); }
    });

    // Parent-frame embed commands
    window.addEventListener('message', (e) => {
      if (window.parent === window || e.source !== window.parent) return;
      const d = e.data || {};
      if (d.name === 'spin') runSpin({ showModal: true });
      else if (d.name === 'setEntries' && Array.isArray(d.entries)) {
        const w = currentWheel();
        w.items = d.entries.map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES);
        w._rev++; input.value = itemsToText(w); syncEditorFromState(); saveWorkspace();
      } else if (d.name === 'closeWinnerDialog') closeResultModal();
      else if (d.name === 'removeWinner') { removeLastWinner(); closeResultModal(); drawWheel(); }
      else if (d.name === 'removeWinnerAll' && lastWinner) {
        const w = currentWheel();
        const removed = w.items.filter((i) => i.text === lastWinner.text);
        w.removed.push(...removed);
        w.items = w.items.filter((i) => i.text !== lastWinner.text);
        w._rev++; input.value = itemsToText(w); syncEditorFromState(); saveWorkspace(); closeResultModal();
      }
    });

    if ('ResizeObserver' in window) {
      let resizeRaf = 0;
      const ro = new ResizeObserver(() => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(() => drawWheel()); });
      ro.observe($('#wheelContainer') || canvas);
    } else window.addEventListener('resize', drawWheel);
  }

  function switchEditorView(showSlices) {
    slicesVisible = showSlices;
    $('#textEditorWrap').hidden = showSlices;
    $('#slicesEditorWrap').hidden = !showSlices;
    $('#textViewBtn')?.classList.toggle('active', !showSlices);
    $('#slicesViewBtn')?.classList.toggle('active', showSlices);
    if (showSlices) renderSlices();
  }

  function importListText(raw, fileName = 'import') {
    const lines = String(raw || '').split(/\r?\n/).filter((l) => l.trim());
    const csvLike = lines.slice(0, 5).some((l) => l.includes(','));
    let cleaned = raw;
    if (csvLike) {
      cleaned = lines.map((line) => {
        const m = line.match(/^"((?:[^"]|"")*)"|^([^,]*)/);
        return (m ? (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]) : line).trim();
      }).filter(Boolean).join('\n');
    }
    pushUndo('Import list');
    input.value = cleaned;
    parseBulkText(input.value, currentWheel());
    input.value = itemsToText(currentWheel());
    syncEditorFromState(); saveWorkspace();
    window.spToast(`Imported ${currentWheel().items.length.toLocaleString()} entries from ${fileName} (Undo available).`);
  }

  /* Stable colors by text hash */
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }
  // Public test/integration hook.
  window.closeModal = closeResultModal;
  window.SpinPickrStudio = {
    getState: () => ({ activeIndex: workspace.activeIndex, title: currentWheel().title, count: currentWheel().items.length, items: currentWheel().items.map((i) => i.text), angle: currentAngle, history: currentWheel().history.length, isSpinning }),
    setEntries: (arr, title) => {
      const w = currentWheel();
      w.items = (arr || []).map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES);
      if (title) w.title = String(title).slice(0, 100);
      w._rev++; input.value = itemsToText(w); syncEditorFromState(); saveWorkspace(true);
    },
    spin: () => runSpin({ showModal: true }),
    decodeShare: b64urlDecode,
    buildShareUrl
  };

  // Stage title banner under stage metadata
  function ensureStageBanner() {
    if (!$('#stageTitleBanner') && $('#stageModeLabel')) {
      const banner = document.createElement('div');
      banner.id = 'stageTitleBanner';
      banner.style.cssText = 'font-family:var(--font-display);font-size:clamp(22px,3vw,32px);line-height:1.05;text-align:center;margin:6px auto 2px;max-width:88%;overflow-wrap:anywhere;color:inherit';
      const meta = $('.stage-meta');
      if (meta) meta.after(banner);
    }
  }

  // Override visual settings banner update and stable color through small wrappers.
  const originalApplyVisual = applyWheelVisualSettings;
  applyWheelVisualSettings = function wrappedApplyVisual() {
    originalApplyVisual();
    ensureStageBanner();
    const banner = $('#stageTitleBanner');
    if (banner) { banner.hidden = !currentWheel().settings.showTitle; banner.textContent = currentWheel().title; }
  };

  bindEvents();
  syncEditorFromState();
  ensureStageBanner();
  applyWheelVisualSettings();
  drawWheel();
  if (loadedFromShare && !isEmbed) setTimeout(() => window.spToast('Shared wheel loaded. Edit a copy freely—your changes stay in your browser.'), 300);
})();
