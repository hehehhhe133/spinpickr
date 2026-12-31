/* SpinPickr Workbench UI — v4 */
(() => {
  'use strict';
  const C = window.SpinCore;
  if (!C) return;
  const { THEMES, PRESET_LIBRARY, TAU, secureInt, secureFloat, shuffleCrypto, effectiveWeight, validHex, drawWheel, audio, PF } = C;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const mod = (n, m) => ((n % m) + m) % m;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const MAX_LINES = 10000, MAX_VISUAL = 1000, MAX_WHEELS = 8;
  const STORAGE_KEY = `spinpickr:studio:v4:${location.pathname}`;
  const LEGACY_KEY = `spinpickr:studio:v2:${location.pathname}`;
  const LIBRARY_KEY = 'spinpickr:library:v1';

  const queryParams = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
  const paramGet = (k) => hashParams.get(k) ?? queryParams.get(k);
  const isOverlay = paramGet('overlay') === '1';
  const isSpinOnly = paramGet('view') === '1' || isOverlay;
  const autoSpinSec = Math.max(0, Number(paramGet('autospin')) || 0);
  if (paramGet('embed') === '1') document.body.classList.add('is-embed');
  if (isOverlay) document.body.classList.add('is-overlay');
  if (isSpinOnly) document.body.classList.add('spin-only');

  function paletteFor(w = currentWheel()) {
    if (w.settings.highContrast) return THEMES.contrast.colors;
    return Array.isArray(w.settings.customPalette) && w.settings.customPalette.length ? w.settings.customPalette : (THEMES[w.settings.theme] || THEMES.studio).colors;
  }
  function hexLum(hex) {
    const [r, g, b] = [hexToRgbArr(hex)].map((a) => a)[0] || [];
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r || 0) + 0.7152 * f(g || 0) + 0.0722 * f(b || 0);
  }
  function hexToRgbArr(hex) { return C.hexToRgb(hex); }

  function defaultSettings() {
    let sound = true;
    try { sound = localStorage.getItem('spinpickr-sound') !== 'off'; } catch (_) {}
    return {
      theme: 'studio', customPalette: null, accent: '#3667f6', stageBg: '#1B211D',
      duration: 5, sound, volume: 0.55, soundPreset: 'classic', cheer: true, drumRoll: false, confetti: false,
      speak: false, speakNote: true, recordVideo: true, manualStop: false, provablyFair: true,
      weightMode: false, noteMode: false, useLabels: false, mysteryWheel: false, mysteryResult: false,
      winnerMessage: 'Selected option', centerText: 'SPIN', centerImage: '', showTitle: true, stableColors: false, highContrast: false
    };
  }

  function normalizeItem(raw) {
    if (typeof raw === 'string') return { text: raw.trim().slice(0, 220), label: '', note: '', image: null, weight: 1, color: null };
    if (Array.isArray(raw)) return {
      text: String(raw[0] ?? '').trim().slice(0, 220), weight: clamp(Math.round(Number(raw[1]) || 1), 1, 1000),
      color: validHex(raw[2]) ? raw[2] : null, label: String(raw[3] || '').slice(0, 40), note: String(raw[4] || '').slice(0, 500), image: typeof raw[5] === 'string' && raw[5].startsWith('data:image/') ? raw[5] : null
    };
    if (raw && typeof raw === 'object') {
      const img = raw.image || raw.img || null;
      return {
        text: String(raw.text ?? raw.t ?? '').trim().slice(0, 220), label: String(raw.label ?? raw.l ?? '').slice(0, 40),
        note: String(raw.note ?? raw.n ?? '').slice(0, 500), image: typeof img === 'string' && img.startsWith('data:image/') && img.length < 120000 ? img : null,
        weight: clamp(Math.round(Number(raw.weight ?? raw.w) || 1), 1, 1000), color: validHex(raw.color ?? raw.c) ? (raw.color ?? raw.c) : null
      };
    }
    return { text: '', label: '', note: '', image: null, weight: 1, color: null };
  }

  function normalizeWheel(raw, fallbackTitle = 'Wheel 1') {
    const items = Array.isArray(raw?.items) ? raw.items.map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES) : [];
    const settings = Object.assign(defaultSettings(), raw?.settings || {});
    settings.theme = THEMES[settings.theme] ? settings.theme : 'studio';
    settings.duration = clamp(Number(settings.duration) || 5, 2, 12);
    settings.volume = clamp(Number(settings.volume) || 0.55, 0, 1);
    if (!Array.isArray(settings.customPalette)) settings.customPalette = null;
    const scores = {};
    if (raw?.scores && typeof raw.scores === 'object') Object.entries(raw.scores).slice(0, 10000).forEach(([k, v]) => { scores[String(k)] = Math.max(0, Number(v) || 0); });
    const rules = Array.isArray(raw?.rules) ? raw.rules.slice(0, 50).map((r) => ({ id: r.id || uid(), op: r.op === 'contains' ? 'contains' : 'equals', pattern: String(r.pattern || '').slice(0, 80), action: ['message', 'timer', 'remove', 'chain'].includes(r.action) ? r.action : 'message', value: String(r.value || '').slice(0, 200) })).filter((r) => r.pattern) : [];
    return {
      id: raw?.id || uid(), title: String(raw?.title || fallbackTitle).slice(0, 100), items,
      removed: Array.isArray(raw?.removed) ? raw.removed.map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES) : [],
      history: Array.isArray(raw?.history) ? raw.history.slice(0, 800).map((h) => ({ text: String(h.text || ''), time: Number(h.time) || Date.now(), recId: h.recId || null })).filter((h) => h.text) : [],
      scores, drawMode: ['normal', 'eliminate', 'accumulate'].includes(raw?.drawMode) ? raw.drawMode : 'normal',
      rules, settings, nonce: Math.max(1, Number(raw?.nonce) || 1), _rev: 1
    };
  }

  const cleanPageTitle = () => {
    if (document.body.classList.contains('page-home')) return 'Quick Decision Wheel';
    const h1 = document.querySelector('h1');
    return ((h1 ? h1.textContent : document.title).replace(/\s*[—|-]\s*SpinPickr.*$/i, '').replace(/\s*—\s*Free.*$/i, '').trim() || 'Custom Wheel').slice(0, 90);
  };
  const presetWithMeta = (arr) => {
    const list = (Array.isArray(arr) && arr.length ? arr : ['Yes', 'No', 'Maybe']).slice(0, MAX_LINES);
    const items = list.map((line) => {
      const s = String(line);
      if (s.includes('::')) {
        const idx = s.indexOf('::');
        return normalizeItem({ text: s.slice(0, idx).trim(), note: s.slice(idx + 2).trim() });
      }
      return normalizeItem(s);
    });
    const noteMode = items.some((i) => i.note);
    return { items, noteMode };
  };

  function serializeWheel(w) {
    return { id: w.id, title: w.title, items: w.items, removed: w.removed, history: w.history.slice(0, 300).map(({ text, time }) => ({ text, time })), scores: w.scores, drawMode: w.drawMode, rules: w.rules, nonce: w.nonce, settings: w.settings };
  }

  let workspace = null;
  let loadedFromShare = false;
  function decodeSharePayload(str) {
    const b64 = String(str).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function encodeSharePayload(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  try { workspace = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) {}
  if (!workspace) { try { workspace = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch (_) {} }
  if (workspace && Array.isArray(workspace.wheels) && workspace.wheels.length) {
    const ws = workspace.wheels.slice(0, MAX_WHEELS).map((w, i) => normalizeWheel(w, `Wheel ${i + 1}`));
    workspace = { wheels: ws, activeIndex: clamp(Number(workspace.activeIndex) || 0, 0, ws.length - 1) };
  } else {
    const initial = presetWithMeta(window.PRESET);
    const w = normalizeWheel({ title: document.body.classList.contains('page-home') ? 'Quick Decision Wheel' : (window.PRESET_TITLE || cleanPageTitle()), items: initial.items, settings: { noteMode: initial.noteMode } }, 'Wheel 1');
    workspace = { wheels: [w], activeIndex: 0 };
  }

  if (hashParams.get('w')) {
    try {
      const p = decodeSharePayload(hashParams.get('w'));
      if (p && Array.isArray(p.e)) {
        const items = p.e.map((entry) => normalizeItem(entry)).slice(0, MAX_LINES);
        const noteMode = Boolean(p.s?.noteMode || items.some((i) => i.note));
        workspace.wheels = [normalizeWheel({ title: p.t || 'Shared wheel', items, settings: Object.assign({}, defaultSettings(), p.s || {}, { noteMode }) }, 'Shared wheel')];
        workspace.activeIndex = 0;
        loadedFromShare = true;
      }
    } catch (_) { setTimeout(() => window.spToast && window.spToast('Share link payload could not be decoded. Loaded default wheel.'), 500); }
  }

  const currentWheel = () => workspace.wheels[workspace.activeIndex];
  let saveTimer = null;
  function saveWorkspace(immediate = false) {
    const write = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ wheels: workspace.wheels.map(serializeWheel), activeIndex: workspace.activeIndex }));
        if ($('#saveStatus')) $('#saveStatus').textContent = 'LOCAL SAVE ON';
      } catch (_) {
        if ($('#saveStatus')) $('#saveStatus').textContent = 'STORAGE FULL — EXPORT FILE';
      }
    };
    if (immediate) { clearTimeout(saveTimer); write(); return; }
    if ($('#saveStatus')) $('#saveStatus').textContent = 'SAVING…';
    clearTimeout(saveTimer); saveTimer = setTimeout(write, 450);
  }
  function getLibrary() { try { const l = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; } }
  function setLibrary(l) { try { localStorage.setItem(LIBRARY_KEY, JSON.stringify(l.slice(0, 40))); return true; } catch (_) { window.spToast('Storage full. Export a .spinpickr file instead.'); return false; } }

  const undoStack = [];
  function pushUndo() {
    const w = currentWheel();
    undoStack.push(JSON.stringify({ items: w.items, removed: w.removed, title: w.title, settings: w.settings, drawMode: w.drawMode, rules: w.rules }));
    if (undoStack.length > 15) undoStack.shift();
    if ($('#undoEditBtn')) $('#undoEditBtn').hidden = false;
  }
  function performUndo() {
    const snap = undoStack.pop();
    if (!snap) { window.spToast('Nothing to undo.'); return; }
    const w = currentWheel();
    Object.assign(w, JSON.parse(snap)); w._rev++;
    undoStack._last = null;
    syncAll(); saveWorkspace(true);
    if ($('#undoEditBtn')) $('#undoEditBtn').hidden = undoStack.length === 0;
    window.spToast('Restored previous state.');
  }

  /* ---------- Visual & visual-pool helpers ---------- */
  let currentAngle = 0, flapperAngle = 0, isSpinning = false, sequenceRunning = false;
  let manualCruise = null; // {stopping:boolean}
  let spinSession = null;
  let lastWinner = null;
  let pendingCommit = null;
  let commitTimer = null;
  let sessionSpins = 0;
  const recordings = []; // {id, blob, ext, text, time}
  const visualCache = { rev: -1, wheelId: '', items: [], spans: [], cum: [], total: 1, pegs: 12 };
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function buildVisualData(w, forcedIdx = null) {
    const n = w.items.length;
    let display;
    if (n <= MAX_VISUAL) display = w.items.slice();
    else {
      const idxs = Array.from({ length: MAX_VISUAL }, (_, i) => Math.floor(i * n / MAX_VISUAL));
      if (forcedIdx !== null && !idxs.includes(forcedIdx)) idxs[idxs.length - 1] = forcedIdx;
      display = idxs.map((i) => w.items[i]);
    }
    const spans = display.map((it) => effectiveWeight(it, w.settings));
    const total = spans.reduce((a, b) => a + b, 0) || 1;
    const cum = []; let acc = 0;
    spans.forEach((s) => { cum.push(acc); acc += s; });
    return { wheelId: w.id, rev: w._rev, items: display, spans, cum, total, pegs: Math.min(Math.max(display.length, 1), 120) };
  }
  function getVisual(w = currentWheel()) {
    if (spinSession) return spinSession.visual;
    if (visualCache.wheelId !== w.id || visualCache.rev !== w._rev) Object.assign(visualCache, buildVisualData(w));
    return visualCache;
  }
  function redraw() {
    const w = currentWheel();
    const vis = getVisual(w);
    drawWheel($('#wheel'), vis.items, currentAngle, {
      palette: paletteFor(w), accent: w.settings.accent, weightMode: w.settings.weightMode, spans: vis.spans,
      mysteryWheel: w.settings.mysteryWheel, useLabels: w.settings.useLabels, highContrast: w.settings.highContrast,
      stableColors: w.settings.stableColors, onImageLoad: () => { if (!isSpinning) redraw(); }
    });
  }

  function invalidateCommit() {
    pendingCommit = null;
    clearTimeout(commitTimer);
    commitTimer = setTimeout(() => prepareCommit(), 280);
  }
  async function prepareCommit(force = false) {
    const w = currentWheel();
    if (!w.settings.provablyFair || !PF.available()) {
      pendingCommit = null;
      if ($('#commitmentShort')) { $('#commitmentShort').textContent = 'CSPRNG · LOCAL'; $('#commitmentShort').parentElement.title = 'CSPRNG mode active. Enable Provably Fair (requires HTTPS) for SHA-256 commitments.'; }
      return null;
    }
    if (!force && pendingCommit && pendingCommit.wheelId === w.id && pendingCommit.nonce === w.nonce) return pendingCommit;
    try {
      const c = await PF.createCommitment(w.items, w.settings.weightMode, w.settings.clientSeed || 'spinpickr');
      if (!c) return null;
      pendingCommit = Object.assign(c, { nonce: w.nonce, wheelId: w.id });
      if ($('#commitmentShort')) {
        $('#commitmentShort').textContent = `SHA ${c.commitment.slice(0, 8)}…${c.commitment.slice(-4)}`;
        $('#commitmentShort').parentElement.title = `Full pre-spin commitment: ${c.commitment}\nPool SHA-256: ${c.poolHash}`;
      }
      return pendingCommit;
    } catch (_) { return null; }
  }

  /* ---------- Text <-> items grammar ---------- */
  function formatLeft(it, w) { return w.settings.weightMode ? `${it.text} | ${it.weight}` : it.text; }
  function itemsToText(w = currentWheel()) {
    return w.items.map((it) => (w.settings.noteMode && it.note ? `${formatLeft(it, w)} :: ${it.note}` : formatLeft(it, w))).join('\n');
  }
  function parseBulkText(raw, w = currentWheel()) {
    const queues = new Map();
    w.items.forEach((it) => { if (!queues.has(it.text)) queues.set(it.text, []); queues.get(it.text).push(it); });
    const lines = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, MAX_LINES);
    w.items = lines.map((line) => {
      let body = line, note = '';
      if (w.settings.noteMode) {
        const sep = line.indexOf('::');
        if (sep >= 0) { body = line.slice(0, sep).trim(); note = line.slice(sep + 2).trim().slice(0, 500); }
      }
      let text = body, weight = null;
      if (w.settings.weightMode) {
        const m = body.match(/^(.*?)\s*\|\s*(\d{1,4})\s*$/);
        if (m) { text = m[1].trim(); weight = clamp(Number(m[2]) || 1, 1, 1000); }
      }
      const q = queues.get(text), prev = q && q.length ? q.shift() : null;
      // Handle pasted spreadsheet TSV: take first column if tabs present and no explicit format
      if (text.includes('\t')) { const cols = text.split('\t').map((c) => c.trim()).filter(Boolean); if (cols.length) text = cols[0]; }
      return { text, label: prev ? prev.label : '', note: note || (prev ? prev.note : ''), image: prev ? prev.image : null, weight: weight || (prev ? prev.weight : 1), color: prev ? prev.color : null };
    }).filter((i) => i.text);
    w._rev++;
    Object.assign(visualCache, { rev: -1 });
    invalidateCommit();
  }

  /* ---------- Confetti (opt-in) ---------- */
  let confettiRaf = 0;
  function launchConfetti(w) {
    if (!w.settings.confetti || reducedMotion()) return;
    let c = $('#spConfettiCanvas');
    if (!c) { c = document.createElement('canvas'); c.id = 'spConfettiCanvas'; c.setAttribute('aria-hidden', 'true'); document.body.append(c); }
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = paletteFor(w);
    const parts = Array.from({ length: 90 }, (_, i) => ({ x: W * 0.5 + (secureFloat() - 0.5) * W * 0.2, y: H * 0.32, vx: (secureFloat() - 0.5) * 18, vy: -7 - secureFloat() * 11, size: 5 + secureFloat() * 6, color: colors[i % colors.length], rot: secureFloat() * TAU, vr: (secureFloat() - 0.5) * 0.3 }));
    cancelAnimationFrame(confettiRaf);
    const start = performance.now();
    function frame(now) {
      const dt = Math.min(0.03, (now - (frame.p || now)) / 1000); frame.p = now;
      const elapsed = (now - start) / 1000; g.clearRect(0, 0, W, H);
      parts.forEach((p) => { p.vy += 24 * dt; p.x += p.vx * dt * 40; p.y += p.vy * dt * 40; p.rot += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.max(0, 1 - elapsed / 2.4); g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore(); });
      if (elapsed < 2.4) confettiRaf = requestAnimationFrame(frame); else g.clearRect(0, 0, W, H);
    }
    confettiRaf = requestAnimationFrame(frame);
  }

  function indexUnderPointer(angle, vis) {
    if (!vis.items.length) return -1;
    const local = mod(-angle, TAU) / TAU * vis.total;
    let lo = 0, hi = vis.cum.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (vis.cum[mid] <= local) lo = mid; else hi = mid - 1; }
    return clamp(lo, 0, vis.items.length - 1);
  }

  function ruleMatches(rule, text) {
    if (!rule || !rule.pattern) return false;
    const t = String(text).toLowerCase(), p = rule.pattern.toLowerCase();
    return rule.op === 'contains' ? t.includes(p) : t === p;
  }

  function setSpinUi(active, manualStopping = false) {
    const w = currentWheel();
    isSpinning = active;
    const manualLive = active && manualCruise && !manualCruise.stopping;
    const main = $('#spinMainBtn'), stopBtn = $('#stopSpinBtn');
    if (main) {
      main.disabled = active ? !manualLive : (w.items.length < 2 || sequenceRunning);
      main.textContent = manualLive ? 'STOP WHEEL' : (active ? 'Spinning…' : 'Spin the wheel');
      main.classList.toggle('is-stop-mode', Boolean(manualLive));
    }
    if (stopBtn) stopBtn.hidden = !(manualLive && !manualStopping);
    $('#spinBtn').classList.toggle('is-spinning', active);
    $('#spinBtn').setAttribute('aria-disabled', String((active && !manualLive) || sequenceRunning || w.items.length < 2));
    $('#spinBtn').setAttribute('aria-busy', String(active));
    $('#optionsInput').readOnly = active || isSpinOnly;
    const pill = $('.live-pill');
    if (pill) pill.classList.toggle('is-spinning', active);
    if ($('#stageModeLabel') && active) $('#stageModeLabel').textContent = manualLive ? 'LIVE — CLICK STOP TO LAND' : 'DRAW IN PROGRESS';
    $$('#wheelTabs button, #addWheelBtn, #spinSequenceBtn').forEach((b) => { b.disabled = active || sequenceRunning; });
    if (!active) updateModeLabel();
  }

  function updateModeLabel() {
    const w = currentWheel(), el = $('#stageModeLabel');
    if (!el) return;
    if (isSpinning) return;
    if (w.settings.manualStop) el.textContent = 'MANUAL STOP ARMED';
    else if (w.settings.mysteryWheel) el.textContent = 'MYSTERY WHEEL';
    else if (w.settings.provablyFair && PF.available()) el.textContent = 'PROVABLY FAIR DRAW';
    else el.textContent = 'CSPRNG FAIR DRAW';
  }

  function speakText(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.rate = 0.94; speechSynthesis.speak(u);
    } catch (_) {}
  }

  function publicOrigin() { return /^https?:$/.test(location.protocol) ? location.origin : 'https://spinpickr.com'; }
  function verifierUrl(proof) { return `${publicOrigin()}/tools/provably-fair-verifier/#proof=${PF.encodeProof(proof)}`; }

  function buildProofObject(w, commit, winnerIdxFull, winnerObj, durationMs, finalAngle) {
    if (!commit) return null;
    return {
      version: 1, type: 'spinpickr-proof', algorithm: 'HMAC-SHA-256',
      title: w.title, timestamp: new Date().toISOString(), clientSeed: commit.clientSeed, nonce: commit.nonce,
      seedHex: commit.seedHex, poolHash: commit.poolHash, commitment: commit.commitment,
      items: commit.poolArr.map((r) => ({ t: r[0], w: r[1] })),
      winnerIndex: winnerIdxFull, winnerText: winnerObj.text,
      durationMs: Math.round(durationMs), landingAngleRad: Number(finalAngle.toFixed(6)),
      note: 'Commitment and pool snapshot fixed before spin; outcome = rejection-sampled HMAC-SHA-256(seedHex, "SpinPickr-V1|clientSeed|nonce") mod sum(weights).'
    };
  }

  function runSpin(opts = { showModal: true }) {
    const showModalOpt = opts.showModal !== false;
    const internal = Boolean(opts._internal);
    if (isSpinning || (sequenceRunning && !internal)) return Promise.resolve(null);
    const w = currentWheel();
    if (w.items.length < 2) { window.spToast('Add at least 2 options to spin.'); return Promise.resolve(null); }

    // Manual stop click while cruising triggers deceleration instead of a new spin.
    if (manualCruise) return Promise.resolve(null);

    return (async () => {
      // 1. Select outcome (provably fair HMAC or local CSPRNG)
      let commit = null, winnerIdxFull = 0, drawInfo = null;
      const usePF = w.settings.provablyFair && PF.available();
      if (usePF) {
        const curPool = w.items.map((it) => [it.text, effectiveWeight(it, w.settings)]);
        if (!pendingCommit || pendingCommit.wheelId !== w.id || pendingCommit.nonce !== w.nonce || JSON.stringify(pendingCommit.poolArr) !== JSON.stringify(curPool)) {
          await prepareCommit(true);
        }
        commit = pendingCommit;
        if (commit) {
          drawInfo = await PF.pickIndexForCommitment(commit, true);
          winnerIdxFull = drawInfo.index;
        }
      }
      if (!commit) {
        const weights = w.items.map((it) => effectiveWeight(it, w.settings));
        const totalW = weights.reduce((a, b) => a + b, 0) || 1;
        let r = secureInt(totalW);
        for (let i = 0; i < w.items.length; i++) { r -= weights[i]; if (r < 0) { winnerIdxFull = i; break; } }
      }

      const winnerObj = w.items[winnerIdxFull];
      const vis = buildVisualData(w, winnerIdxFull);
      const visIdx = Math.max(0, vis.items.indexOf(winnerObj));
      const computeTarget = (baseAngle, turns) => {
        const span = vis.spans[visIdx] || 1;
        const targetLocal = vis.cum[visIdx] + span * (0.2 + secureFloat() * 0.6);
        const targetMod = mod(-(targetLocal / vis.total) * TAU, TAU);
        return baseAngle + mod(targetMod - mod(baseAngle, TAU), TAU) + turns * TAU;
      };

      const startAngle = currentAngle;
      let targetAngle = computeTarget(startAngle, Math.ceil(w.settings.duration * 1.4) + 4);
      const durationMs = reducedMotion() ? 450 : w.settings.duration * 1000;
      const pullMs = reducedMotion() ? 0 : Math.min(240, durationMs * 0.06);
      const pullRad = reducedMotion() ? 0 : 0.11;

      const recId = 'R' + Math.random().toString(36).slice(2, 9).toUpperCase();
      const recHandle = w.settings.recordVideo ? C.startCanvasRecorder($('#wheel')) : null;
      if (recHandle) {
        recordings.unshift({ id: recId, promise: recHandle.stop(), text: winnerObj.text, time: Date.now() });
        while (recordings.length > 5) recordings.pop();
      }

      spinSession = { visual: vis };
      const useManual = w.settings.manualStop && showModalOpt && !isOverlay;
      manualCruise = useManual && !reducedMotion() ? { stopping: false, startedAt: performance.now() } : null;
      sessionSpins++;
      if ($('#spinCountReadout')) $('#spinCountReadout').textContent = String(sessionSpins);
      setSpinUi(true);

      return new Promise((resolve) => {
        const t0 = performance.now();
        let lastFrame = t0, lastPeg = Math.floor(mod(-startAngle, TAU) / (TAU / vis.pegs)), lastDrum = t0;
        let decel = null; // {start, from, to, dur}

        const finishSpin = () => {
          currentAngle = decel ? decel.to : targetAngle;
          spinSession = null; manualCruise = null;
          redraw();
          if ($('#pointerFlapper')) $('#pointerFlapper').style.transform = 'translateX(-50%) rotate(0deg)';
          const landedIdx = indexUnderPointer(currentAngle, vis);
          void landedIdx;

          const historyEntry = { text: winnerObj.text, time: Date.now(), recId: recHandle ? recId : null };
          w.history.unshift(historyEntry); w.history = w.history.slice(0, 800);
          w.scores[winnerObj.text] = (w.scores[winnerObj.text] || 0) + 1;

          // First matching reaction rule (for remove side effect)
          const matchedRule = w.rules.find((r) => ruleMatches(r, winnerObj.text)) || null;
          let alreadyRemoved = false;
          const shouldRemove = (w.drawMode === 'eliminate' || (matchedRule && matchedRule.action === 'remove')) && w.items.length > 1;
          if (shouldRemove) {
            const idx = w.items.indexOf(winnerObj);
            if (idx >= 0) { w.items.splice(idx, 1); w.removed.push(winnerObj); w._rev++; alreadyRemoved = true; }
          }

          w.nonce = (w.nonce || 1) + 1;
          pendingCommit = null;
          saveWorkspace();
          setSpinUi(false); renderTabs(); renderHistory(); renderRecentStrip(); refreshEditorMeta();
          prepareCommit(true);

          const proof = buildProofObject(w, commit, winnerIdxFull, winnerObj, (decel ? (decel.start - t0 + decel.dur) : durationMs), currentAngle);
          const result = { item: winnerObj, text: winnerObj.text, color: itemColor(winnerObj, Math.max(0, visIdx), vis), alreadyRemoved, spinId: secureInt(0xffff).toString(16).toUpperCase().padStart(4, '0'), time: new Date(), remaining: w.items.length, proof, matchedRule, recId: recHandle ? recId : null };
          lastWinner = result;

          if (window.parent && window.parent !== window) {
            try { window.parent.postMessage({ spinResult: { text: result.text, spinId: result.spinId, verifyUrl: proof ? verifierUrl(proof) : null } }, '*'); } catch (_) {}
          }
          if (showModalOpt) showWinnerModal(result);
          else setTimeout(() => resolve(result), reducedMotion() ? 40 : 400);
          if (showModalOpt) resolve(result);
        };

        function frame(now) {
          const elapsed = now - t0, dt = Math.min(50, now - lastFrame); lastFrame = now;
          if (manualCruise) {
            if (!manualCruise.stopping) {
              // Accelerate to cruise speed then hold until user presses STOP
              const ramp = Math.min(1, elapsed / 350);
              const speed = (TAU * 3.1) * ramp;
              currentAngle += speed * (dt / 1000);
              if (elapsed > 30000) requestManualStop();
            }
            if (manualCruise.stopping && !decel) {
              decel = { start: now, from: currentAngle, to: computeTarget(currentAngle, 3), dur: 2300 };
            }
            if (decel) {
              const p = clamp((now - decel.start) / decel.dur, 0, 1);
              const eased = 1 - Math.pow(1 - p, 4);
              currentAngle = decel.from + (decel.to - decel.from) * eased;
            }
          } else {
            if (elapsed < pullMs) {
              const p = elapsed / pullMs; currentAngle = startAngle - pullRad * (1 - Math.pow(1 - p, 3));
            } else {
              const p = clamp((elapsed - pullMs) / Math.max(1, durationMs - pullMs), 0, 1);
              const eased = 1 - Math.pow(1 - p, 4.2);
              currentAngle = (startAngle - pullRad) + (targetAngle - (startAngle - pullRad)) * eased;
            }
          }

          const pegIdx = Math.floor(mod(-currentAngle, TAU) / (TAU / vis.pegs));
          if (pegIdx !== lastPeg) { lastPeg = pegIdx; audio.tick(w.settings); flapperAngle = 23; }
          flapperAngle *= Math.exp(-dt / 50);
          if ($('#pointerFlapper')) $('#pointerFlapper').style.transform = `translateX(-50%) rotate(${flapperAngle.toFixed(2)}deg)`;

          if (w.settings.drumRoll && now - lastDrum > (decel ? 70 + 120 * clamp((now - decel.start) / decel.dur, 0, 1) : 95)) {
            lastDrum = now; audio.drumStep(w.settings, decel ? 0.6 : 0.8);
          }

          redraw();
          if (manualCruise && !decel) { requestAnimationFrame(frame); return; }
          if (decel) { if (now - decel.start < decel.dur) requestAnimationFrame(frame); else finishSpin(); return; }
          if (elapsed < durationMs) requestAnimationFrame(frame);
          else finishSpin();
        }
        requestAnimationFrame(frame);
      });
    })();
  }

  function requestManualStop() {
    if (!isSpinning || !manualCruise || manualCruise.stopping) return false;
    manualCruise.stopping = true;
    setSpinUi(true, true);
    if ($('#stageModeLabel')) $('#stageModeLabel').textContent = 'DECELERATING TO RESULT…';
    return true;
  }

  function itemColor(it, idx, vis) {
    if (it.color) return it.color;
    const pal = paletteFor(currentWheel());
    if (currentWheel().settings.stableColors) return pal[C.hashString(String(it.text)) % pal.length];
    void vis;
    return pal[idx % pal.length];
  }

  /* ---------- Removed items helpers ---------- */
  function removeWinnerFromWheel(removeAllDuplicates = false) {
    const w = currentWheel();
    if (!lastWinner || lastWinner.alreadyRemoved) return false;
    const before = w.items.length;
    if (removeAllDuplicates) {
      const out = [], kept = [];
      w.items.forEach((it) => (it.text === lastWinner.text ? out : kept).push(it));
      if (out.length && kept.length) { w.removed.push(...out); w.items = kept; }
    } else {
      let idx = w.items.indexOf(lastWinner.item);
      if (idx < 0) idx = w.items.findIndex((i) => i.text === lastWinner.text);
      if (idx >= 0 && w.items.length > 1) { const [gone] = w.items.splice(idx, 1); w.removed.push(gone); }
    }
    if (w.items.length !== before) {
      lastWinner.alreadyRemoved = true; lastWinner.remaining = w.items.length; w._rev++;
      saveWorkspace(true); syncAll();
      return true;
    }
    window.spToast('Keep at least 2 options to spin again.');
    return false;
  }

  /* ---------- Winner modal & rule actions ---------- */
  let ruleTimer = { rem: 0, total: 0, timer: null };
  function stopRuleTimer() { if (ruleTimer.timer) clearInterval(ruleTimer.timer); ruleTimer.timer = null; }
  function renderRuleTimer() {
    const el = $('#ruleTimerBig'); if (!el) return;
    const m = Math.floor(ruleTimer.rem / 60), s = ruleTimer.rem % 60;
    el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function startPauseRuleTimer() {
    if (ruleTimer.timer) { stopRuleTimer(); const b = $('#ruleTimerToggleBtn'); if (b) b.textContent = 'Resume'; return; }
    if (ruleTimer.rem <= 0) ruleTimer.rem = ruleTimer.total || 60;
    ruleTimer.timer = setInterval(() => {
      ruleTimer.rem--;
      renderRuleTimer();
      if (ruleTimer.rem <= 0) { stopRuleTimer(); audio.win(currentWheel().settings); }
    }, 1000);
    const b = $('#ruleTimerToggleBtn'); if (b) b.textContent = 'Pause';
  }

  function closeResultModal() {
    const modal = $('#resultModal');
    if (!modal.classList.contains('show')) return;
    stopRuleTimer();
    modal.classList.remove('show'); modal.setAttribute('aria-hidden', 'true');
    if (!$('.sp-modal.open')) document.body.classList.remove('modal-open');
    redraw();
    $('#spinBtn')?.focus({ preventScroll: true });
  }

  function celebrate(w = currentWheel()) { audio.win(w.settings); launchConfetti(w); }

  function showWinnerModal(result) {
    const w = currentWheel(), modal = $('#resultModal');
    $('#winnerEyebrow').textContent = w.settings.winnerMessage || 'Selected option';
    $('#winnerColorChip').style.backgroundColor = result.color;
    const imgEl = $('#winnerImage');
    if (imgEl) { if (result.item.image) { imgEl.src = result.item.image; imgEl.hidden = false; } else { imgEl.hidden = true; imgEl.removeAttribute('src'); } }

    const noteBox = $('#winnerNoteBox'), noteEl = $('#winnerNote');
    const revealBox = $('#mysteryRevealBox');
    if (noteBox && noteEl) {
      if (result.item.note && !w.settings.mysteryResult) { noteEl.textContent = result.item.note; noteBox.hidden = false; }
      else noteBox.hidden = true;
    }
    if (w.settings.mysteryResult) {
      winnerTextHide(true);
      if (revealBox) revealBox.hidden = false;
    } else {
      winnerTextHide(false);
      $('#winnerText').textContent = result.text;
      if (revealBox) revealBox.hidden = true;
      celebrate(w);
      if (w.settings.speak) speakText(w.settings.speakNote && result.item.note ? `${result.text}. ${result.item.note}` : result.text);
    }

    $('#winnerSub').textContent = `${result.alreadyRemoved ? `Removed · ${result.remaining} left · ` : ''}#${result.spinId} · ${result.time.toLocaleTimeString()}`;
    $('#removeWinnerBtn').textContent = result.alreadyRemoved ? 'Close' : 'Remove winner';
    $('#winnerRemoveSpinBtn').textContent = result.alreadyRemoved ? 'Spin remaining' : 'Remove & spin';

    // Video download button state
    const vidBtn = $('#winnerVideoBtn');
    if (vidBtn) {
      if (result.recId && C.videoMimeSupported()) {
        vidBtn.hidden = false; vidBtn.disabled = false; vidBtn.textContent = 'Save video'; vidBtn.dataset.recId = result.recId;
      } else vidBtn.hidden = true;
    }

    // Provably fair proof bar
    const proofBar = $('#winnerProofBar');
    if (proofBar) proofBar.hidden = !result.proof;

    // Reaction rule output
    const rBox = $('#winnerReactionBox');
    stopRuleTimer();
    if (rBox) {
      const r = result.matchedRule;
      if (r) {
        rBox.hidden = false;
        if (r.action === 'message') rBox.innerHTML = `<div class="mono-label" style="color:var(--accent-dark)">Rule triggered · “${escapeHtml(r.pattern)}”</div><div style="font-size:16px;font-weight:600">${escapeHtml(r.value)}</div>`;
        else if (r.action === 'timer') {
          const sec = clamp(Number(r.value) || 60, 1, 3600);
          ruleTimer = { rem: sec, total: sec, timer: null };
          rBox.innerHTML = `<div class="mono-label">Rule timer · ${escapeHtml(r.pattern)}</div><div class="rule-timer-big" id="ruleTimerBig">${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}</div><div style="display:flex;gap:6px;justify-content:center"><button type="button" class="outline-btn" data-timer-act="toggle" id="ruleTimerToggleBtn">Start timer</button><button type="button" class="outline-btn" data-timer-act="reset">Reset</button></div>`;
        } else if (r.action === 'chain') {
          rBox.innerHTML = `<div class="mono-label" style="margin-bottom:6px">Chain rule triggered</div><button type="button" class="btn" data-chain-rule="${escapeHtml(r.value)}">Run linked wheel →</button>`;
        } else if (r.action === 'remove') {
          rBox.innerHTML = `<div class="mono-label" style="color:var(--signal)">Rule applied: matching winner removed from pool.</div>`;
        }
      } else rBox.hidden = true;
    }

    modal.classList.add('show'); modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    setTimeout(() => (w.settings.mysteryResult ? $('#revealWinnerBtn') : $('#winnerSpinAgainBtn'))?.focus(), 40);
  }
  function winnerTextHide(hidden) { const el = $('#winnerText'); if (el) el.hidden = hidden; }

  function revealCurrentWinner() {
    if (!lastWinner) return;
    winnerTextHide(false);
    $('#winnerText').textContent = lastWinner.text;
    if ($('#mysteryRevealBox')) $('#mysteryRevealBox').hidden = true;
    if (lastWinner.item.note && $('#winnerNoteBox')) { $('#winnerNote').textContent = lastWinner.item.note; $('#winnerNoteBox').hidden = false; }
    celebrate(currentWheel());
    if (currentWheel().settings.speak) speakText(lastWinner.text);
  }

  function downloadResultPng() {
    if (!lastWinner) return;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
    const g = c.getContext('2d');
    g.fillStyle = '#F3EEE5'; g.fillRect(0, 0, 1200, 630);
    g.fillStyle = '#141816'; g.fillRect(0, 0, 1200, 88); g.fillRect(0, 574, 1200, 56);
    g.fillStyle = lastWinner.color || '#3667f6'; g.fillRect(0, 88, 1200, 8);
    g.fillStyle = '#F3EEE5'; g.font = '600 24px monospace'; g.fillText('SPINPICKR · VERIFIED SELECTION RECORD', 48, 56);
    g.fillStyle = '#54534E'; g.font = '500 22px monospace'; g.fillText(currentWheel().title.slice(0, 52), 52, 142);
    g.font = '64px Georgia, serif'; g.fillStyle = '#101010';
    const text = lastWinner.text;
    const words = text.split(/\s+/); const lines = ['']; let li = 0;
    words.forEach((word) => { const t = lines[li] ? lines[li] + ' ' + word : word; if (g.measureText(t).width > 1020 && li < 2 && lines[li]) { lines.push(word); li++; } else lines[li] = t; });
    const fs = lines.some((l) => l.length > 24) ? 50 : 68; g.font = `${fs}px Georgia, serif`;
    lines.slice(0, 3).forEach((l, i) => g.fillText(l, 52, 258 + i * (fs + 14)));
    let y = 520;
    if (lastWinner.item.note) { g.font = '24px sans-serif'; g.fillStyle = '#28352C'; g.fillText(`Info: ${lastWinner.item.note.slice(0, 72)}`, 52, 520); }
    g.font = '20px monospace'; g.fillStyle = '#F3EEE5';
    g.fillText(`${lastWinner.time.toISOString()}  ·  Spin #${lastWinner.spinId}${lastWinner.proof ? '  ·  SHA-256 proof embedded' : ''}`, 48, 610);
    void y;
    c.toBlob((b) => { if (b) window.spDownload('spinpickr-selection-record.png', b, 'image/png'); });
    window.spToast('Result card image downloaded.');
  }

  async function downloadRecordingById(recId) {
    const entry = recordings.find((r) => r.id === recId);
    if (!entry) { window.spToast('Recording no longer in memory (kept for last 5 spins until refresh).'); return; }
    const data = await entry.promise;
    window.spDownload(`spinpickr-spin-${recId}.${data.ext}`, data.blob, data.blob.type);
    window.spToast('Spin video downloaded.');
  }

  /* ---------- Provably Fair proof dialog & replay ---------- */
  async function openProofDialog(proof = lastWinner?.proof) {
    if (!proof) { window.spToast('Enable Provably Fair and complete a spin first to generate a proof.'); return; }
    const v = await PF.verifyProof(proof);
    const url = verifierUrl(proof);
    openStudioDialog('Provably Fair — Verification & Replay', (body) => {
      body.innerHTML = `
        <div class="proof-banner ${v.ok ? 'ok' : 'bad'}">${v.ok ? 'VERIFIED · Commitment and outcome match' : 'CHECK FAILED · Proof did not verify'}</div>
        <div class="proof-checks">${v.checks.map((c) => `<div class="proof-check-row ${c.pass ? 'pass' : 'fail'}"><span class="proof-mark">${c.pass ? '✓' : '✕'}</span><div><strong>${escapeHtml(c.label)}</strong><code>${escapeHtml(c.detail)}</code></div></div>`).join('')}</div>
        <div class="replay-stage"><canvas id="replayCanvas" width="700" height="700"></canvas><p id="replayStatus" style="color:#F3EEE5;font-family:var(--font-mono);font-size:12px;margin:10px 0 0">Replay canvas ready — winner: <strong>${escapeHtml(proof.winnerText)}</strong></p></div>
        <div class="tool-actions"><button type="button" class="btn" id="replaySpinBtn">Replay verified spin</button><button type="button" class="outline-btn" id="downloadProofJsonBtn">Download proof JSON</button><button type="button" class="outline-btn" id="copyVerifierUrlBtn">Copy public verify link</button></div>
        ${url.length > 7200 ? '<p class="tool-note">This snapshot has a very large entry list, so the URL is long. Use Download proof JSON and paste it into the verifier instead.</p>' : ''}
        <p class="tool-note" style="margin-top:10px">Replay re-enacts the committed outcome on the exact committed pool snapshot. Anyone with the proof can recompute the SHA-256 commitment and HMAC draw independently.</p>`;
      const rc = $('#replayCanvas', body);
      const spans = proof.items.map((x) => x.w), tot = spans.reduce((a, b) => a + b, 0) || 1;
      let rAngle = 0;
      const rItems = proof.items.map((x) => ({ text: x.t, weight: x.w, color: x.c }));
      const drawR = () => drawWheel(rc, rItems, rAngle, { palette: THEMES.studio.colors, spans, weightMode: true });
      drawR();
      $('#replaySpinBtn', body).addEventListener('click', () => {
        let cum = 0; for (let i = 0; i < proof.winnerIndex; i++) cum += spans[i];
        const targetLocal = cum + (spans[proof.winnerIndex] || 1) * 0.5;
        const modTarget = mod(-(targetLocal / tot) * TAU, TAU);
        const from = rAngle, to = from + mod(modTarget - mod(from, TAU), TAU) + TAU * 4;
        const dur = reducedMotion() ? 250 : 2100, t0 = performance.now();
        $('#replaySpinBtn', body).disabled = true;
        function step(now) {
          const p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3.4);
          rAngle = from + (to - from) * e; drawR();
          if (p < 1) requestAnimationFrame(step);
          else { rAngle = to; drawR(); $('#replayStatus', body).innerHTML = `Replay landed on: <strong>${escapeHtml(rItems[proof.winnerIndex]?.text || '')}</strong>`; $('#replaySpinBtn', body).disabled = false; }
        }
        requestAnimationFrame(step);
      });
      $('#downloadProofJsonBtn', body).addEventListener('click', () => { window.spDownload('spinpickr-proof.json', JSON.stringify(proof, null, 2), 'application/json'); window.spToast('Proof JSON downloaded.'); });
      $('#copyVerifierUrlBtn', body).addEventListener('click', () => window.spCopy(url, 'Public verification link copied.'));
    });
  }

  /* ---------- Editor, results and rules rendering ---------- */
  let removedTrayOpen = false, resultsView = 'history', slicesVisible = false, editorDraftTimer = null, sliceImageIdx = -1;

  function applyVisualSettings() {
    const w = currentWheel(), s = w.settings;
    const stage = $('#wheelStage');
    const bg = s.stageBg || '#1B211D';
    stage.style.backgroundColor = bg;
    const [r, g, b] = C.hexToRgb(bg).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    stage.classList.toggle('is-light', lum > 0.42);
    $('#spinBtn').style.backgroundColor = s.accent || '#3667f6';
    const cs = $('#spinBtn span');
    if (s.centerImage) { $('#spinBtn').style.backgroundImage = `url("${s.centerImage}")`; if (cs) cs.textContent = ''; }
    else { $('#spinBtn').style.backgroundImage = 'none'; if (cs) cs.textContent = s.centerText || 'SPIN'; }
    $('#mysteryQuickBtn')?.setAttribute('aria-pressed', String(Boolean(s.mysteryWheel)));
    $('#weightToggleBtn')?.setAttribute('aria-pressed', String(Boolean(s.weightMode)));
    $('#noteToggleBtn')?.setAttribute('aria-pressed', String(Boolean(s.noteMode)));
    $('#drawModeSelect').value = w.drawMode;
    updateModeLabel();
  }

  function refreshEditorMeta() {
    const w = currentWheel(), n = w.items.length;
    $('#entryCountBadge').textContent = n.toLocaleString();
    $('#resultCountBadge').textContent = w.history.length.toLocaleString();
    $('#ruleCountBadge').textContent = String(w.rules.length);
    $('#removedCountLabel').textContent = String(w.removed.length);
    const hint = $('#optionsHintText');
    if (hint) {
      if (n > MAX_VISUAL) hint.textContent = `${n.toLocaleString()} entries · up to ${MAX_VISUAL} slices drawn on face; fair sampling from full pool.`;
      else {
        const parts = [];
        if (w.settings.weightMode) parts.push('weights: Option | 2');
        if (w.settings.noteMode) parts.push('hidden info: Option :: detail');
        hint.textContent = `${n} entries · ${parts.length ? parts.join(' · ') + ' · ' : ''}max ${MAX_LINES.toLocaleString()}`;
      }
    }
    if (!isSpinning) {
      const dis = n < 2 || sequenceRunning;
      $('#spinMainBtn').disabled = dis;
      $('#spinBtn').setAttribute('aria-disabled', String(dis));
      if (!sequenceRunning) $('#spinMainBtn').textContent = 'Spin the wheel';
    }
    if (removedTrayOpen) renderRemovedTray();
  }

  function renderRemovedTray() {
    const tray = $('#removedTray'); if (!tray) return;
    tray.hidden = !removedTrayOpen;
    if (!removedTrayOpen) return;
    const w = currentWheel();
    const chips = w.removed.slice(0, 200).map((it, i) => `<span class="removed-chip">${escapeHtml(it.text.length > 24 ? it.text.slice(0, 23) + '…' : it.text)}<button type="button" data-restore-idx="${i}" title="Restore this entry">↺</button></span>`).join('');
    tray.innerHTML = `<div class="removed-tray-head"><span>Hidden / removed (${w.removed.length})</span><button type="button" class="text-btn" id="restoreAllInlineBtn">Restore all</button></div><div class="removed-chips">${chips || '<span class="tool-note">Removed slices will appear here with individual restore buttons.</span>'}</div>`;
  }

  function renderTabs() {
    const holder = $('#wheelTabs'); if (!holder) return;
    holder.replaceChildren();
    workspace.wheels.forEach((w, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'wheel-tab-btn' + (i === workspace.activeIndex ? ' active' : '');
      b.textContent = w.title || `Wheel ${i + 1}`; b.title = `Wheel ${i + 1}: ${w.title}`;
      b.setAttribute('aria-pressed', String(i === workspace.activeIndex));
      b.disabled = isSpinning || sequenceRunning;
      b.addEventListener('click', () => {
        if (i === workspace.activeIndex || isSpinning || sequenceRunning) return;
        workspace.activeIndex = i; pendingCommit = null;
        syncAll(); saveWorkspace(true); prepareCommit(true);
      });
      holder.append(b);
    });
    const add = $('#addWheelBtn');
    if (add) { add.hidden = workspace.wheels.length >= MAX_WHEELS; add.disabled = isSpinning || sequenceRunning; }
    const seq = $('#sequenceBar');
    if (seq) { seq.hidden = workspace.wheels.length < 2; if ($('#sequenceLabel')) $('#sequenceLabel').textContent = `${workspace.wheels.length} wheels loaded`; }
  }

  function syncAll() {
    const w = currentWheel();
    $('#wheelTitle').value = w.title;
    $('#optionsInput').value = itemsToText(w);
    $('#optionsInput').readOnly = isSpinning || isSpinOnly;
    applyVisualSettings(); refreshEditorMeta(); renderTabs(); renderSlices(); renderRules(); renderHistory(); renderRecentStrip(); redraw();
  }

  function compressImageFile(file, maxSide = 180, mime = 'image/jpeg', quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image.'));
      reader.onload = () => {
        const im = new Image();
        im.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(im.width || maxSide, im.height || maxSide));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * scale)); c.height = Math.max(1, Math.round(im.height * scale));
          const ctx = c.getContext('2d'); ctx.drawImage(im, 0, 0, c.width, c.height);
          resolve(c.toDataURL(mime, quality));
        };
        im.onerror = () => reject(new Error('Unsupported image format.'));
        im.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function renderSlices() {
    const wrap = $('#slicesEditorWrap'); if (!wrap || wrap.hidden) return;
    const w = currentWheel(), s = w.settings;
    wrap.replaceChildren();
    w.items.slice(0, 150).forEach((it, i) => {
      const row = document.createElement('div'); row.className = 'slice-row';
      const top = document.createElement('div'); top.className = 'slice-top-fields'; top.style.gridColumn = '1 / -1';
      // Color stays in col 1 via flex-like nested structure: put color inside top grid via CSS override inline
      row.style.display = 'block'; top.style.display = 'flex'; top.style.alignItems = 'center'; top.style.gap = '5px';

      const color = document.createElement('input'); color.type = 'color'; color.className = 'slice-color'; color.value = validHex(it.color || paletteFor(w)[i % paletteFor(w).length]) ? (it.color || paletteFor(w)[i % paletteFor(w).length]) : '#3667f6';
      color.title = `Slice color for ${it.text}`; color.setAttribute('aria-label', `Slice color for ${it.text}`); color.style.flex = '0 0 30px';
      color.addEventListener('change', () => { it.color = color.value; redraw(); saveWorkspace(); });

      const text = document.createElement('input'); text.type = 'text'; text.className = 'slice-text'; text.value = it.text; text.maxLength = 220; text.style.flex = '1 1 auto';
      text.setAttribute('aria-label', `Entry ${i + 1} text`);
      text.addEventListener('input', () => {
        it.text = text.value.slice(0, 220); w._rev++; refreshEditorMeta(); redraw(); saveWorkspace(); invalidateCommit();
      });
      text.addEventListener('change', () => { it.text = it.text.trim() || `Option ${i + 1}`; $('#optionsInput').value = itemsToText(w); renderSlices(); redraw(); });

      const ctrl = document.createElement('div'); ctrl.className = 'slice-row-controls';
      const imgB = document.createElement('button'); imgB.type = 'button'; imgB.className = 'slice-img-btn'; imgB.dataset.sliceImgIdx = i; imgB.title = 'Add or change slice image';
      if (it.image) imgB.innerHTML = `<img src="${it.image}" alt="">`; else imgB.textContent = '▧';
      ctrl.append(imgB);
      if (it.image) {
        const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'slice-remove'; clr.dataset.clearImgIdx = i; clr.title = 'Remove slice image'; clr.textContent = '×';
        ctrl.append(clr);
      }
      const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'slice-remove'; rm.dataset.removeSliceIdx = i; rm.textContent = '×'; rm.setAttribute('aria-label', `Remove ${it.text}`); rm.title = 'Remove entry';
      ctrl.append(rm);

      top.append(color, text, ctrl); row.append(top);

      if (s.useLabels || s.noteMode || s.weightMode) {
        const meta = document.createElement('div'); meta.className = 'slice-meta-fields'; meta.style.display = 'flex'; meta.style.flexWrap = 'wrap';
        if (s.useLabels) {
          const l = document.createElement('input'); l.type = 'text'; l.className = 'slice-meta-input'; l.placeholder = 'Short slice label'; l.value = it.label || ''; l.style.flex = '1 1 90px';
          l.setAttribute('aria-label', `Short label for ${it.text}`); l.dataset.labelIdx = i;
          l.addEventListener('input', () => { it.label = l.value.slice(0, 40); redraw(); $('#optionsInput').value = itemsToText(w); saveWorkspace(); });
          meta.append(l);
        }
        if (s.noteMode) {
          const n = document.createElement('input'); n.type = 'text'; n.className = 'slice-meta-input'; n.placeholder = 'Hidden info / activity'; n.value = it.note || ''; n.style.flex = '1 1 120px';
          n.setAttribute('aria-label', `Hidden info for ${it.text}`); n.dataset.noteIdx = i;
          n.addEventListener('input', () => { it.note = n.value.slice(0, 500); $('#optionsInput').value = itemsToText(w); saveWorkspace(); });
          meta.append(n);
        }
        if (s.weightMode) {
          const wt = document.createElement('input'); wt.type = 'number'; wt.min = '1'; wt.max = '1000'; wt.className = 'slice-weight'; wt.value = it.weight; wt.title = 'Weight';
          wt.addEventListener('change', () => { it.weight = clamp(Math.round(Number(wt.value) || 1), 1, 1000); wt.value = it.weight; $('#optionsInput').value = itemsToText(w); w._rev++; redraw(); saveWorkspace(); invalidateCommit(); });
          meta.append(wt);
        }
        row.append(meta);
      }
      wrap.append(row);
    });
    if (w.items.length > 150) { const p = document.createElement('p'); p.className = 'slices-cap-note'; p.textContent = `Showing first 150 of ${w.items.length.toLocaleString()} rows. Use Text view for full bulk editing.`; wrap.append(p); }
    if (!w.items.length) wrap.innerHTML = '<p class="empty-results">No entries yet. Add lines in Text view or click “+ Add”.</p>';
  }

  function renderRules() {
    const list = $('#rulesList'); if (!list) return;
    list.replaceChildren();
    const w = currentWheel();
    const actionNames = { message: 'Show message', timer: 'Start timer', remove: 'Auto-remove winner', chain: 'Link another wheel' };
    w.rules.forEach((r, idx) => {
      const card = document.createElement('div'); card.className = 'rule-card';
      card.innerHTML = `<div class="rule-card-top"><strong>IF result ${r.op === 'contains' ? 'contains' : 'equals'} “${escapeHtml(r.pattern)}”</strong><button type="button" class="rule-del" data-del-rule="${idx}" aria-label="Delete rule">×</button></div><p>THEN ${actionNames[r.action] || r.action}${r.value ? ` → <strong>${escapeHtml(r.value)}</strong>` : ''}</p>`;
      list.append(card);
    });
    if (!w.rules.length) list.innerHTML = '<div class="empty-results">No reaction rules yet. Add an if/then rule above—for example, if result equals “Grand Prize”, show a winner message or start a timer.</div>';
  }

  function renderHistory() {
    const w = currentWheel(), filter = ($('#resultsFilter')?.value || '').trim().toLowerCase();
    const hList = $('#historyList'), sList = $('#scoresList'); if (!hList || !sList) return;
    hList.hidden = resultsView !== 'history'; sList.hidden = resultsView !== 'scores';
    $('#historyViewBtn')?.classList.toggle('active', resultsView === 'history');
    $('#scoresViewBtn')?.classList.toggle('active', resultsView === 'scores');
    hList.replaceChildren(); sList.replaceChildren();
    const totalSpins = Object.values(w.scores).reduce((a, b) => a + b, 0);
    if (resultsView === 'history') {
      if ($('#resultsSummary')) $('#resultsSummary').textContent = `${w.history.length} spins recorded (session videos kept for last 5 until refresh)`;
      const rows = w.history.filter((h) => !filter || h.text.toLowerCase().includes(filter));
      if (!rows.length) { hList.innerHTML = '<div class="empty-results">No spins yet. Press Spin or Space to draw your first result.</div>'; return; }
      rows.slice(0, 250).forEach((h, idx) => {
        const row = document.createElement('div'); row.className = 'result-history-row';
        const dot = document.createElement('span'); dot.className = 'rank-dot'; dot.textContent = w.history.length - w.history.indexOf(h);
        void idx;
        const mid = document.createElement('div'); mid.style.minWidth = '0';
        const st = document.createElement('strong'); st.textContent = h.text; mid.append(st);
        const sm = document.createElement('small'); sm.textContent = new Date(h.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        row.append(dot, mid, sm);
        if (h.recId && recordings.some((r) => r.id === h.recId)) {
          const vb = document.createElement('button'); vb.type = 'button'; vb.className = 'history-vid-btn'; vb.dataset.historyVid = h.recId; vb.textContent = '↓ Spin video';
          row.append(vb);
        }
        hList.append(row);
      });
    } else {
      if ($('#resultsSummary')) $('#resultsSummary').textContent = `${totalSpins} total picks · scoreboard counts all rounds`;
      const entries = Object.entries(w.scores).filter(([t]) => !filter || t.toLowerCase().includes(filter)).map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
      if (!entries.length) { sList.innerHTML = '<div class="empty-results">No scores recorded yet.</div>'; return; }
      entries.slice(0, 250).forEach((e) => {
        const row = document.createElement('div'); row.className = 'score-row';
        row.innerHTML = `<div style="min-width:0"><strong>${escapeHtml(e.text)}</strong><div class="score-bar-track"><div class="score-bar-fill" style="width:${totalSpins ? (e.count / totalSpins) * 100 : 0}%"></div></div></div><span class="score-num">${totalSpins ? (e.count / totalSpins * 100).toFixed(1) : '0.0'}%</span><span class="score-num">×${e.count}</span>`;
        sList.append(row);
      });
    }
  }

  function renderRecentStrip() {
    const box = $('#recentChips'); if (!box) return;
    box.replaceChildren();
    const r = currentWheel().history.slice(0, 5);
    if (!r.length) { box.innerHTML = '<span class="recent-empty">Last 5 picks appear here</span>'; return; }
    r.forEach((h) => { const c = document.createElement('span'); c.className = 'recent-chip'; c.textContent = h.text; c.title = h.text; box.append(c); });
  }

  function exportResultsCsv() {
    const w = currentWheel(); let rows;
    if (resultsView === 'history') { rows = [['order', 'result', 'timestamp']]; w.history.slice().reverse().forEach((h, i) => rows.push([i + 1, h.text, new Date(h.time).toISOString()])); }
    else { const tot = Object.values(w.scores).reduce((a, b) => a + b, 0) || 1; rows = [['result', 'count', 'share_percent']]; Object.entries(w.scores).sort((a, b) => b[1] - a[1]).forEach(([t, c]) => rows.push([t, c, (c / tot * 100).toFixed(2)])); }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    window.spDownload('spinpickr-results.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
  }

  function downloadScoresPng() {
    const w = currentWheel(), entries = Object.entries(w.scores).sort((a, b) => b[1] - a[1]).slice(0, 30);
    const c = document.createElement('canvas'); c.width = 1200; c.height = Math.max(620, 210 + entries.length * 46);
    const g = c.getContext('2d');
    g.fillStyle = '#F3EEE5'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#141816'; g.fillRect(0, 0, 1200, 104); g.fillStyle = '#F3EEE5'; g.font = '600 30px sans-serif'; g.fillText(`${w.title} — Results Summary`.slice(0, 44), 44, 64);
    if (!entries.length) { g.fillStyle = '#101010'; g.font = '28px sans-serif'; g.fillText('No spins recorded yet.', 50, 180); }
    const tot = entries.reduce((s, [, n]) => s + n, 0) || 1, maxC = Math.max(1, ...entries.map(([, n]) => n));
    entries.forEach(([t, count], i) => {
      const y = 140 + i * 46;
      g.fillStyle = '#101010'; g.font = '600 22px sans-serif'; g.fillText(String(t).slice(0, 34), 50, y + 22);
      g.fillStyle = '#3667f6'; g.fillRect(480, y, (count / maxC) * 540, 28);
      g.font = '18px monospace'; g.fillText(`${count} (${(count / tot * 100).toFixed(1)}%)`, 1040, y + 21);
    });
    c.toBlob((b) => { if (b) window.spDownload('spinpickr-results-summary.png', b, 'image/png'); });
  }

  /* ---------- Generic dialog shell ---------- */
  let studioDialog = null, dialogCleanup = null;
  function openStudioDialog(title, mountFn, onCleanup) {
    closeStudioDialog();
    if (!studioDialog) {
      studioDialog = document.createElement('div'); studioDialog.className = 'sp-modal'; studioDialog.id = 'studioDialog';
      studioDialog.setAttribute('role', 'dialog'); studioDialog.setAttribute('aria-modal', 'true'); studioDialog.setAttribute('aria-labelledby', 'studioDialogTitle'); studioDialog.setAttribute('aria-hidden', 'true');
      studioDialog.innerHTML = '<div class="sp-dialog"><div class="sp-dialog-head"><h2 id="studioDialogTitle"></h2><button type="button" class="sp-close" data-studio-close aria-label="Close dialog">×</button></div><div class="sp-dialog-body" id="studioDialogBody"></div></div>';
      document.body.append(studioDialog);
      studioDialog.addEventListener('click', (e) => { if (e.target === studioDialog || e.target.closest('[data-studio-close]')) closeStudioDialog(); });
    }
    $('#studioDialogTitle', studioDialog).textContent = title;
    const body = $('#studioDialogBody', studioDialog); body.replaceChildren();
    dialogCleanup = typeof onCleanup === 'function' ? onCleanup : null;
    mountFn(body, studioDialog);
    window.spOpenModal(studioDialog);
  }
  function closeStudioDialog() {
    if (!studioDialog || !studioDialog.classList.contains('open')) return;
    if (dialogCleanup) { try { dialogCleanup(); } catch (_) {} dialogCleanup = null; }
    window.spCloseModal(studioDialog);
  }

  /* ---------- Templates & library ---------- */
  function loadPreset(preset) {
    pushUndo();
    const w = currentWheel();
    w.title = preset.title;
    w.items = preset.items.map((t, i) => normalizeItem({ text: t, weight: 1, color: preset.colors && preset.colors[i] ? preset.colors[i] : null }));
    if (preset.weightMode !== undefined) w.settings.weightMode = Boolean(preset.weightMode);
    if (preset.noteMode) w.settings.noteMode = true;
    w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(true); closeStudioDialog(); prepareCommit(true);
    window.spToast(`Loaded “${preset.title}”.`);
  }
  const input = $('#optionsInput');

  function openTemplatesDialog() {
    openStudioDialog('Wheel template library', (body) => {
      body.innerHTML = `<label class="sp-field">Search presets<input type="search" id="templateSearchInput" placeholder="Dinner, quiz, weighted, numbers, zodiac…"></label><div class="preset-grid" id="presetGrid"></div>`;
      const grid = $('#presetGrid', body), search = $('#templateSearchInput', body);
      const render = () => {
        const q = search.value.trim().toLowerCase(); grid.replaceChildren();
        PRESET_LIBRARY.filter((p) => !q || `${p.title} ${p.tag} ${p.items.join(' ')}`.toLowerCase().includes(q)).forEach((p) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'preset-card-btn';
          b.innerHTML = `<strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.tag)} · ${p.items.length} entries${p.weightMode ? ' · weighted' : ''}${p.noteMode ? ' · hidden answers' : ''}</small>`;
          b.addEventListener('click', () => loadPreset(p)); grid.append(b);
        });
      };
      search.addEventListener('input', render); render();
    });
  }

  function downloadWheelFile(w = currentWheel()) {
    const payload = { format: 'spinpickr-wheel', version: 4, exportedAt: new Date().toISOString(), wheel: serializeWheel(w) };
    window.spDownload(`${w.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wheel'}.spinpickr`, JSON.stringify(payload, null, 2), 'application/json');
  }
  function importWheelData(data) {
    const wd = data && data.wheel ? data.wheel : data;
    if (!wd || !Array.isArray(wd.items)) throw new Error('File does not contain a SpinPickr wheel list.');
    pushUndo(); workspace.wheels[workspace.activeIndex] = normalizeWheel(wd, 'Imported wheel');
    syncAll(); saveWorkspace(true); prepareCommit(true); closeStudioDialog(); window.spToast('Wheel file imported.');
  }

  function openLibraryDialog() {
    openStudioDialog('Save & open wheels on this device', (body) => {
      body.innerHTML = `<div class="notice-box">Named wheels save only in this browser on this device (localStorage). No login or upload. For another device, use Export or Share link.</div>
        <div class="field-grid-2" style="grid-template-columns:minmax(0,1fr) auto;align-items:end"><label class="sp-field">Name<input type="text" id="librarySaveName" maxlength="80"></label><button type="button" class="btn" id="librarySaveNow" style="margin-bottom:12px">Save current</button></div>
        <div class="tool-actions"><button type="button" class="outline-btn" id="libraryExportCurrent">Export (.spinpickr)</button><label class="outline-btn" for="libraryImportInput">Import file</label><input type="file" id="libraryImportInput" accept=".spinpickr,.json" hidden></div>
        <div class="library-list" id="libraryList"></div>`;
      $('#librarySaveName', body).value = currentWheel().title;
      const list = $('#libraryList', body);
      const drawList = () => {
        const lib = getLibrary(); list.replaceChildren();
        if (!lib.length) { list.innerHTML = '<div class="empty-results">No named wheels saved yet.</div>'; return; }
        lib.forEach((entry) => {
          const row = document.createElement('div'); row.className = 'library-row';
          row.innerHTML = `<div><strong>${escapeHtml(entry.name)}</strong><small>${entry.wheel?.items?.length || 0} entries · ${new Date(entry.savedAt).toLocaleDateString()}</small></div>`;
          const acts = document.createElement('div'); acts.className = 'library-row-actions';
          [['Open', () => { pushUndo(); workspace.wheels[workspace.activeIndex] = normalizeWheel(entry.wheel, entry.name); syncAll(); saveWorkspace(true); prepareCommit(true); closeStudioDialog(); }], ['Export', () => downloadWheelFile(normalizeWheel(entry.wheel, entry.name))], ['Delete', () => { setLibrary(getLibrary().filter((x) => x.id !== entry.id)); drawList(); }]].forEach(([label, fn]) => {
            const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); acts.append(b);
          });
          row.append(acts); list.append(row);
        });
      };
      $('#librarySaveNow', body).addEventListener('click', () => {
        const name = $('#librarySaveName', body).value.trim() || currentWheel().title; const lib = getLibrary();
        const ex = lib.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (ex) { ex.wheel = serializeWheel(currentWheel()); ex.savedAt = new Date().toISOString(); } else lib.unshift({ id: uid(), name, savedAt: new Date().toISOString(), wheel: serializeWheel(currentWheel()) });
        setLibrary(lib); drawList(); window.spToast(`Saved “${name}” locally.`);
      });
      $('#libraryExportCurrent', body).addEventListener('click', () => downloadWheelFile());
      $('#libraryImportInput', body).addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (!f) return; try { importWheelData(JSON.parse(await f.text())); } catch (err) { window.spToast(err.message || 'Invalid wheel file.'); } });
      drawList();
    });
  }

  /* ---------- Share & embed ---------- */
  function buildShareUrl(w = currentWheel(), opts = {}) {
    const e = w.items.map((it) => {
      if (it.color || (w.settings.weightMode && it.weight !== 1) || it.note || it.label) return [it.text, w.settings.weightMode ? it.weight : 1, it.color || '', it.label || '', it.note || ''];
      return it.text;
    });
    const s = {
      theme: w.settings.theme, customPalette: w.settings.customPalette, accent: w.settings.accent, stageBg: w.settings.stageBg,
      duration: w.settings.duration, sound: w.settings.sound, confetti: w.settings.confetti, weightMode: w.settings.weightMode,
      noteMode: w.settings.noteMode, useLabels: w.settings.useLabels, winnerMessage: w.settings.winnerMessage, centerText: w.settings.centerText,
      provablyFair: w.settings.provablyFair, manualStop: w.settings.manualStop, recordVideo: w.settings.recordVideo, clientSeed: w.settings.clientSeed || 'spinpickr'
    };
    return `${publicOrigin()}${location.pathname}#w=${encodeSharePayload({ t: w.title, e, s })}${opts.spinOnly ? '&view=1' : ''}`;
  }

  function openShareDialog() {
    openStudioDialog('Share snapshot, spin-only link or iframe embed', (body) => {
      body.innerHTML = `<label class="sp-field">Shareable snapshot URL (stored in URL hash — no server or database)</label>
        <div class="share-link-row"><input type="text" id="shareLinkInput" readonly><button type="button" class="btn" id="copyShareLinkBtn">Copy link</button></div>
        <div class="sp-switch-grid"><label class="sp-switch"><input type="checkbox" id="shareSpinOnly"> Spin-only mode (recipients cannot edit entries)</label><label class="sp-switch"><input type="checkbox" id="shareNativeBtnCheck" checked> Encode weights, labels &amp; notes</label></div>
        <div class="social-share-row"><button type="button" id="nativeShareBtn">Device share…</button><a id="waShareLink" href="https://wa.me/" target="_blank" rel="noopener">WhatsApp</a><a id="xShareLink" href="https://x.com/" target="_blank" rel="noopener">Post on X</a><a id="emailShareLink" href="mailto:">Email</a><button type="button" id="shareDownloadWheel">Download file</button></div>
        <div class="notice-box">Entry images stay private in your browser and are included in <code>.spinpickr</code> file exports—not in public share URLs. Lists above ~10,000 characters are best shared via file.</div>
        <div class="notice-box" id="longUrlNotice" hidden>This list makes a very long link. Messaging apps may truncate it; use Download file instead.</div>
        <hr class="section-divider"><h3 style="margin:0 0 8px">Embed on WordPress, Notion, Google Sites or an LMS</h3>
        <div class="field-grid-2"><label class="sp-field">Width (px)<input type="number" id="embedWidth" value="900" min="300" max="1600"></label><label class="sp-field">Height (px)<input type="number" id="embedHeight" value="680" min="380" max="1200"></label></div>
        <label class="sp-field">HTML iframe code<textarea id="embedCodeOutput" rows="4" readonly></textarea></label>
        <div class="tool-actions"><button type="button" class="btn" id="copyEmbedCodeBtn">Copy embed code</button><a class="outline-btn" href="/embed-wheel/" style="text-decoration:none">Open visual embed builder →</a></div>`;
      const updateLinks = () => {
        const url = buildShareUrl(currentWheel(), { spinOnly: $('#shareSpinOnly', body).checked });
        $('#shareLinkInput', body).value = url;
        $('#longUrlNotice', body).hidden = url.length <= 6800;
        $('#waShareLink', body).href = `https://wa.me/?text=${encodeURIComponent(`${currentWheel().title} — spin here: ${url}`)}`;
        $('#xShareLink', body).href = `https://twitter.com/intent/tweet?text=${encodeURIComponent('Spin this custom wheel: ' + currentWheel().title)}&url=${encodeURIComponent(url)}`;
        $('#emailShareLink', body).href = `mailto:?subject=${encodeURIComponent(currentWheel().title)}&body=${encodeURIComponent('Spin this custom wheel: ' + url)}`;
        updateEmbed(url);
      };
      const updateEmbed = (baseUrl) => {
        const url = baseUrl || $('#shareLinkInput', body).value;
        const ww = clamp(Number($('#embedWidth', body).value) || 900, 300, 1600), hh = clamp(Number($('#embedHeight', body).value) || 680, 380, 1200);
        $('#embedCodeOutput', body).value = `<iframe src="${url}&embed=1" width="${ww}" height="${hh}" style="border:0;max-width:100%" title="${escapeHtml(currentWheel().title)} — SpinPickr" allow="fullscreen" loading="lazy"></iframe>`;
      };
      $('#shareSpinOnly', body).addEventListener('change', updateLinks);
      $('#embedWidth', body).addEventListener('input', () => updateEmbed());
      $('#embedHeight', body).addEventListener('input', () => updateEmbed());
      $('#copyShareLinkBtn', body).addEventListener('click', () => window.spCopy($('#shareLinkInput', body).value, 'Share link copied.'));
      $('#copyEmbedCodeBtn', body).addEventListener('click', () => window.spCopy($('#embedCodeOutput', body).value, 'Embed code copied.'));
      $('#nativeShareBtn', body).addEventListener('click', async () => {
        const url = $('#shareLinkInput', body).value;
        if (navigator.share) { try { await navigator.share({ title: currentWheel().title, text: 'Spin this custom wheel:', url }); return; } catch (_) {} }
        window.spCopy(url, 'Link copied to share.');
      });
      $('#shareDownloadWheel', body).addEventListener('click', () => downloadWheelFile());
      updateLinks();
    });
  }

  /* ---------- Fairness simulation ---------- */
  async function runFairnessSimulation(w, onProgress) {
    const weights = w.items.map((it) => effectiveWeight(it, w.settings));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    const counts = new Array(w.items.length).fill(0);
    const sims = 10000, batches = 10;
    for (let b = 0; b < batches; b++) {
      for (let n = 0; n < sims / batches; n++) {
        let r = secureInt(totalW), idx = 0;
        for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) { idx = i; break; } }
        counts[idx]++;
      }
      if (onProgress) onProgress(Math.round(((b + 1) / batches) * 100));
      await new Promise((res) => setTimeout(res, 12));
    }
    let chi = 0, maxRel = 0;
    const stats = counts.map((c, i) => { const exp = sims * weights[i] / totalW; if (exp > 0) { chi += ((c - exp) ** 2) / exp; maxRel = Math.max(maxRel, Math.abs(c - exp) / exp); } return { label: w.items[i].text, pct: c / sims * 100, expected: exp }; });
    return { sims, n: weights.length, chi, df: Math.max(1, weights.length - 1), maxRel: maxRel * 100, stats };
  }
  function renderFairnessResults(container, r) {
    container.innerHTML = `<div class="fairness-summary"><div class="fair-stat"><strong>${r.sims.toLocaleString()}</strong><small>Simulated draws</small></div><div class="fair-stat"><strong>${(r.chi / r.df).toFixed(2)}</strong><small>Chi² / df (≈1)</small></div><div class="fair-stat"><strong>${r.maxRel.toFixed(1)}%</strong><small>Max spread</small></div></div><p class="tool-note">Chi²/df near 1.0 is normal for independent random draws. Verifies the random selector, not regulated casino certification.</p><div class="fair-bars">${r.stats.slice(0, 24).map((s) => `<div class="fair-bar-row"><span class="fair-bar-label" title="${escapeHtml(s.label)}">${escapeHtml(s.label)}</span><div class="fair-bar-track"><div class="fair-bar-fill" style="width:${Math.min(100, s.pct * 2.2)}%"></div></div><span class="fair-bar-val">${s.pct.toFixed(1)}%</span></div>`).join('')}</div>`;
  }

  function setWeightMode(on) {
    const w = currentWheel();
    if (w.settings.weightMode) parseBulkText(input.value, w);
    w.settings.weightMode = Boolean(on); w._rev++;
    input.value = itemsToText(w); applyVisualSettings(); refreshEditorMeta(); renderSlices(); redraw(); saveWorkspace(); invalidateCommit();
  }
  function setNoteMode(on) {
    const w = currentWheel();
    if (w.settings.noteMode) parseBulkText(input.value, w);
    w.settings.noteMode = Boolean(on); w._rev++;
    input.value = itemsToText(w); applyVisualSettings(); refreshEditorMeta(); renderSlices(); redraw(); saveWorkspace(); invalidateCommit();
  }

  function restoreRemovedItems() {
    const w = currentWheel(); if (!w.removed.length) { window.spToast('No hidden or removed entries.'); return; }
    pushUndo();
    const room = Math.max(0, MAX_LINES - w.items.length), back = w.removed.slice(0, room);
    w.items.push(...back); w.removed = w.removed.slice(room); w._rev++;
    syncAll(); saveWorkspace(true); prepareCommit(true);
    window.spToast(`Restored ${back.length} entries.`);
  }

  /* ---------- Customize dialog ---------- */
  function openCustomizeDialog(initialTab = 'appearance') {
    openStudioDialog('Workbench settings', (body) => {
      const w = currentWheel(), s = w.settings;
      const pal = paletteFor(w).slice(0, 6); while (pal.length < 6) pal.push('#28352C');
      body.innerHTML = `
        <div class="cust-tabs"><button type="button" class="cust-tab-btn" data-cust-tab="appearance">Appearance</button><button type="button" class="cust-tab-btn" data-cust-tab="spin">Spin &amp; audio</button><button type="button" class="cust-tab-btn" data-cust-tab="result">Odds &amp; proof</button><button type="button" class="cust-tab-btn" data-cust-tab="fairness">Fairness lab</button></div>
        <section data-cust-panel="appearance">
          <div class="theme-grid" id="custThemeGrid">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="theme-swatch-btn" data-theme-key="${k}"><span class="theme-strip" style="display:block;background:linear-gradient(90deg,${t.colors.join(',')})"></span>${t.name}</button>`).join('')}</div>
          <p class="mono-label">Custom 6-color palette</p>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:12px">${pal.map((c, i) => `<input type="color" class="palette-custom-color" data-pal-idx="${i}" value="${c}" aria-label="Custom palette color ${i + 1}" style="width:100%;height:40px;border:1px solid #101010;padding:2px;background:#fff">`).join('')}</div>
          <div class="field-grid-2">
            <label class="sp-field">Spin hub accent<input type="color" id="accentColorInput" value="${s.accent}"></label>
            <label class="sp-field">Stage background<input type="color" id="stageBgColorInput" value="${s.stageBg}"></label>
          </div>
          <div class="field-grid-2">
            <label class="sp-field">Center button text<input type="text" id="centerTextInput" maxlength="14" value="${escapeHtml(s.centerText)}"></label>
            <div class="sp-field">Center logo<div class="tool-actions"><label class="outline-btn" for="centerLogoInput" style="font-size:12px;padding:8px 10px">Upload</label><input type="file" id="centerLogoInput" accept="image/*" hidden><button type="button" class="outline-btn" id="clearCenterLogoBtn" style="font-size:12px;padding:8px 10px">Clear</button></div></div>
          </div>
        </section>
        <section data-cust-panel="spin" hidden>
          <label class="sp-field">Fixed spin duration: <strong id="spinDurationValue">${s.duration}s</strong><input type="range" id="spinDurationInput" min="2" max="12" step="0.5" value="${s.duration}"></label>
          <div class="field-grid-2">
            <label class="sp-field">Tick sound style<select id="soundPresetSelect"><option value="classic">Mechanical click</option><option value="soft">Soft wood</option><option value="arcade">Arcade blip</option></select></label>
            <label class="sp-field">Volume<input type="range" id="volumeRangeInput" min="0" max="1" step="0.05" value="${s.volume}"></label>
          </div>
          <div class="sp-switch-grid">
            <label class="sp-switch"><input type="checkbox" id="settingSoundToggle" ${s.sound ? 'checked' : ''}>Ticking sound</label>
            <label class="sp-switch"><input type="checkbox" id="cheerToggle" ${s.cheer ? 'checked' : ''}>Winner chime</label>
            <label class="sp-switch"><input type="checkbox" id="drumRollToggle" ${s.drumRoll ? 'checked' : ''}>Synthesized drumroll</label>
            <label class="sp-switch"><input type="checkbox" id="confettiToggle" ${s.confetti ? 'checked' : ''}>Confetti on win</label>
            <label class="sp-switch"><input type="checkbox" id="manualStopToggle" ${s.manualStop ? 'checked' : ''}>Manual stop mode (you click STOP)</label>
            <label class="sp-switch"><input type="checkbox" id="recordVideoToggle" ${s.recordVideo ? 'checked' : ''}>Record spin videos (last 5 in memory)</label>
          </div>
          <button type="button" class="outline-btn" id="testSoundBtn">Test audio</button>
        </section>
        <section data-cust-panel="result" hidden>
          <div class="field-grid-2">
            <label class="sp-field">After spin<select id="customDrawMode"><option value="normal">Normal — keep on wheel</option><option value="eliminate">Elimination — remove winner</option><option value="accumulate">Scoreboard — accumulate counts</option></select></label>
            <label class="sp-field">Winner label heading<input type="text" id="winnerMessageInput" maxlength="60" value="${escapeHtml(s.winnerMessage)}"></label>
          </div>
          <div class="sp-switch-grid">
            <label class="sp-switch"><input type="checkbox" id="pfToggle" ${s.provablyFair ? 'checked' : ''}>Provably Fair commitment + HMAC</label>
            <label class="sp-switch"><input type="checkbox" id="customWeightToggle" ${s.weightMode ? 'checked' : ''}>Weighted probabilities</label>
            <label class="sp-switch"><input type="checkbox" id="customNoteToggle" ${s.noteMode ? 'checked' : ''}>Hidden info / answer mode</label>
            <label class="sp-switch"><input type="checkbox" id="useLabelsToggle" ${s.useLabels ? 'checked' : ''}>Use short slice labels</label>
          </div>
          <label class="sp-field">Client seed (mixed into provably-fair draw)<input type="text" id="clientSeedInput" maxlength="60" value="${escapeHtml(s.clientSeed || 'spinpickr')}"></label>
          <hr class="section-divider">
          <div class="tool-actions"><button type="button" class="outline-btn" id="restoreAllRemovedBtn">Restore removed (${w.removed.length})</button><button type="button" class="outline-btn" id="resetScoreboardBtn">Reset scoreboard</button></div>
        </section>
        <section data-cust-panel="fairness" hidden>
          <p style="margin-top:0;font-size:14px">Run <strong>10,000 local draws</strong> using this wheel’s exact weighted selector to inspect the empirical distribution.</p>
          <button type="button" class="btn" id="runFairnessBtn">Run 10,000 spins test</button><div id="fairnessResultsBox" style="margin-top:12px"></div>
        </section>`;
      $('#soundPresetSelect', body).value = s.soundPreset || 'classic';
      $('#customDrawMode', body).value = w.drawMode;
      const selectTab = (t) => { $$('.cust-tab-btn', body).forEach((b) => b.classList.toggle('active', b.dataset.custTab === t)); $$('[data-cust-panel]', body).forEach((p) => { p.hidden = p.dataset.custPanel !== t; }); };
      $$('.cust-tab-btn', body).forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.custTab)));
      selectTab(initialTab);
      const markThemes = () => $$('.theme-swatch-btn', body).forEach((b) => b.classList.toggle('active', !s.customPalette && b.dataset.themeKey === s.theme));
      markThemes();
      $('#custThemeGrid', body).addEventListener('click', (e) => {
        const b = e.target.closest('[data-theme-key]'); if (!b) return;
        s.theme = b.dataset.themeKey; s.customPalette = null; s.accent = THEMES[s.theme].accent; s.stageBg = THEMES[s.theme].stageBg || '#1B211D';
        $('#accentColorInput', body).value = s.accent; $('#stageBgColorInput', body).value = s.stageBg;
        markThemes(); applyVisualSettings(); redraw(); saveWorkspace();
      });
      $$('.palette-custom-color', body).forEach((inp) => inp.addEventListener('input', () => { s.customPalette = $$('.palette-custom-color', body).map((x) => x.value); markThemes(); redraw(); saveWorkspace(); }));
      $('#accentColorInput', body).addEventListener('input', (e) => { s.accent = e.target.value; applyVisualSettings(); redraw(); saveWorkspace(); });
      $('#stageBgColorInput', body).addEventListener('input', (e) => { s.stageBg = e.target.value; applyVisualSettings(); saveWorkspace(); });
      $('#centerTextInput', body).addEventListener('input', (e) => { s.centerText = e.target.value || 'SPIN'; applyVisualSettings(); saveWorkspace(); });
      $('#clearCenterLogoBtn', body).addEventListener('click', () => { s.centerImage = ''; applyVisualSettings(); saveWorkspace(true); window.spToast('Center logo removed.'); });
      $('#centerLogoInput', body).addEventListener('change', async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        try { s.centerImage = await compressImageFile(f, 256, 'image/png', 1); applyVisualSettings(); saveWorkspace(true); window.spToast('Center logo set.'); } catch (err) { window.spToast(err.message); }
      });

      $('#spinDurationInput', body).addEventListener('input', (e) => { s.duration = Number(e.target.value); $('#spinDurationValue', body).textContent = `${s.duration}s`; saveWorkspace(); });
      $('#soundPresetSelect', body).addEventListener('change', (e) => { s.soundPreset = e.target.value; saveWorkspace(); });
      $('#volumeRangeInput', body).addEventListener('input', (e) => { s.volume = Number(e.target.value); saveWorkspace(); });
      $('#settingSoundToggle', body).addEventListener('change', (e) => { s.sound = e.target.checked; updateSoundIcon(); try { localStorage.setItem('spinpickr-sound', s.sound ? 'on' : 'off'); } catch (_) {} saveWorkspace(); });
      $('#cheerToggle', body).addEventListener('change', (e) => { s.cheer = e.target.checked; saveWorkspace(); });
      $('#drumRollToggle', body).addEventListener('change', (e) => { s.drumRoll = e.target.checked; saveWorkspace(); });
      $('#confettiToggle', body).addEventListener('change', (e) => { s.confetti = e.target.checked; saveWorkspace(); });
      $('#manualStopToggle', body).addEventListener('change', (e) => { s.manualStop = e.target.checked; applyVisualSettings(); saveWorkspace(); });
      $('#recordVideoToggle', body).addEventListener('change', (e) => { s.recordVideo = e.target.checked; saveWorkspace(); });
      $('#testSoundBtn', body).addEventListener('click', () => { const a = s.sound, c = s.cheer; s.sound = true; s.cheer = true; audio.win(s); s.sound = a; s.cheer = c; });

      $('#customDrawMode', body).addEventListener('change', (e) => { w.drawMode = e.target.value; $('#drawModeSelect').value = w.drawMode; applyVisualSettings(); saveWorkspace(); });
      $('#winnerMessageInput', body).addEventListener('input', (e) => { s.winnerMessage = e.target.value || 'Selected option'; saveWorkspace(); });
      $('#pfToggle', body).addEventListener('change', (e) => { s.provablyFair = e.target.checked; pendingCommit = null; applyVisualSettings(); prepareCommit(true); saveWorkspace(); });
      $('#customWeightToggle', body).addEventListener('change', (e) => { setWeightMode(e.target.checked); e.target.checked = s.weightMode; });
      $('#customNoteToggle', body).addEventListener('change', (e) => { setNoteMode(e.target.checked); e.target.checked = s.noteMode; });
      $('#useLabelsToggle', body).addEventListener('change', (e) => { s.useLabels = e.target.checked; redraw(); renderSlices(); saveWorkspace(); });
      $('#clientSeedInput', body).addEventListener('input', (e) => { s.clientSeed = e.target.value.slice(0, 60) || 'spinpickr'; invalidateCommit(); saveWorkspace(); });
      $('#restoreAllRemovedBtn', body).addEventListener('click', (e) => { restoreRemovedItems(); e.target.textContent = `Restore removed (${w.removed.length})`; });
      $('#resetScoreboardBtn', body).addEventListener('click', () => { w.scores = {}; renderHistory(); saveWorkspace(); window.spToast('Scoreboard reset.'); });
      $('#runFairnessBtn', body).addEventListener('click', async (e) => {
        const btn = e.currentTarget; btn.disabled = true;
        try { const r = await runFairnessSimulation(w, (p) => { btn.textContent = `Testing… ${p}%`; }); btn.textContent = 'Run again (10,000 spins)'; renderFairnessResults($('#fairnessResultsBox', body), r); }
        finally { btn.disabled = false; }
      });
    });
  }

  function openInstantDrawDialog() {
    openStudioDialog('Instant multi-pick — no spin animation', (body) => {
      const w = currentWheel();
      body.innerHTML = `<p class="tool-note">Pick multiple winners at once from ${w.items.length.toLocaleString()} entries using unbiased sampling without replacement.</p>
        <div class="field-grid-2"><label class="sp-field">Number of winners<input type="number" id="instantQty" min="1" max="100" value="${Math.min(3, Math.max(1, w.items.length))}"></label><label class="sp-switch" style="align-self:end"><input type="checkbox" id="instantDedupe" checked> Treat duplicate labels as one</label></div>
        <button type="button" class="btn" id="runInstantDrawBtn">Draw now</button><div class="instant-results" id="instantResultsBox" aria-live="polite"></div>
        <div class="tool-actions"><button type="button" class="outline-btn" id="copyInstantBtn">Copy</button><button type="button" class="outline-btn" id="csvInstantBtn">Download CSV</button></div>`;
      let picked = [];
      const draw = () => {
        try {
          const dedupe = $('#instantDedupe', body).checked, pool = [], seen = new Set();
          w.items.forEach((it) => { const k = dedupe ? it.text.toLowerCase() : uid(); if (!seen.has(k)) { seen.add(k); pool.push(it.text); } });
          const qty = Number($('#instantQty', body).value);
          if (!Number.isInteger(qty) || qty < 1 || qty > 100) throw new Error('Choose 1 to 100 winners.');
          if (qty > pool.length) throw new Error(`Only ${pool.length} unique entries available.`);
          const sh = shuffleCrypto(pool); picked = sh.slice(0, qty);
          $('#instantResultsBox', body).innerHTML = picked.map((p) => `<div class="instant-winner-pill">${escapeHtml(p)}</div>`).join('');
        } catch (e) { window.spToast(e.message); }
      };
      $('#runInstantDrawBtn', body).addEventListener('click', draw);
      $('#copyInstantBtn', body).addEventListener('click', () => window.spCopy(picked.map((p, i) => `${i + 1}. ${p}`).join('\n'), 'Winners copied.'));
      $('#csvInstantBtn', body).addEventListener('click', () => window.spDownload('spinpickr-multi-pick.csv', '\uFEFFrank,winner\n' + picked.map((p, i) => `${i + 1},"${p.replace(/"/g, '""')}"`).join('\n'), 'text/csv'));
      draw();
    });
  }

  function openShortcutsDialog() {
    openStudioDialog('Keyboard & accessibility controls', (body) => {
      body.innerHTML = `<table class="seo-table"><tbody>
        <tr><td><kbd>Space</kbd> / <kbd>Ctrl</kbd>+<kbd>Enter</kbd></td><td>Spin — or press STOP when Manual Stop is cruising</td></tr>
        <tr><td><kbd>F</kbd></td><td>Toggle full-screen presentation stage</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Close result/dialog or exit full-screen</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>/</kbd></td><td>Search all SpinPickr wheels and tools</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>Undo list changes (outside text fields)</td></tr></tbody></table>
        <p class="tool-note">Screen-reader note: results are announced through an assertive aria-live region and the result dialog receives keyboard focus. Reduced-motion system settings shorten spin animations to ~0.45s.</p>`;
    });
  }

  /* ---------- Toolbar actions & rules form ---------- */
  function handleListAction(action) {
    const w = currentWheel();
    if (isSpinning) { window.spToast('Wait for the current spin to finish.'); return; }
    if (action === 'undo') { performUndo(); return; }
    if (action === 'remove-wheel') {
      if (workspace.wheels.length <= 1) { window.spToast('Keep at least one wheel.'); return; }
      workspace.wheels.splice(workspace.activeIndex, 1); workspace.activeIndex = clamp(workspace.activeIndex, 0, workspace.wheels.length - 1); pendingCommit = null; syncAll(); saveWorkspace(true); prepareCommit(true); return;
    }
    if (action === 'restore') { restoreRemovedItems(); return; }
    if (action === 'export-list') { window.spDownload('wheel-entries.txt', itemsToText(w)); return; }
    if (action === 'manual-stop') { w.settings.manualStop = !w.settings.manualStop; applyVisualSettings(); saveWorkspace(); window.spToast(`Manual stop ${w.settings.manualStop ? 'enabled — spin and click STOP when ready' : 'disabled'}.`); return; }
    pushUndo();
    if (action === 'shuffle') w.items = shuffleCrypto(w.items);
    else if (action === 'sort') w.items.sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true }));
    else if (action === 'reverse') w.items.reverse();
    else if (action === 'dedupe') { const seen = new Set(); w.items = w.items.filter((i) => { const k = i.text.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); }
    else if (action === 'clear') { w.removed.push(...w.items); w.items = []; }
    w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(); invalidateCommit();
    $$('details.menu-details[open]').forEach((d) => d.removeAttribute('open'));
    if (action === 'clear') window.spToast('Entries moved to hidden tray.', { actionLabel: 'Undo', action: performUndo });
    else window.spToast(`${action} applied.`);
  }

  function importListText(raw, name = 'file') {
    const lines = String(raw || '').split(/\r?\n/).filter((l) => l.trim());
    let text = raw;
    if (lines.slice(0, 5).some((l) => l.includes(','))) {
      text = lines.map((line) => {
        // CSV: support weight,label,text? Keep simple: first column, or if weightMode and first is numeric weight use first two.
        const m = line.match(/^"((?:[^"]|"")*)"|^([^,]*)/);
        return (m ? (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]) : line).trim();
      }).filter(Boolean).join('\n');
    }
    pushUndo(); input.value = text; parseBulkText(input.value, currentWheel()); input.value = itemsToText(currentWheel());
    syncAll(); saveWorkspace(true); prepareCommit(true);
    window.spToast(`Imported ${currentWheel().items.length.toLocaleString()} entries from ${name}.`);
  }

  /* ---------- Event bindings ---------- */
  let overlayCycleTimer = null;
  function updateSoundIcon() {
    const s = currentWheel().settings.sound;
    const ic = $('#soundIcon');
    if (ic) ic.innerHTML = s
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
    $('#soundBtn').setAttribute('aria-pressed', String(s));
  }

  function selectPanel(which) {
    const map = { entries: '#entriesPanel', results: '#resultsPanel', rules: '#rulesPanel' };
    Object.entries(map).forEach(([k, sel]) => { $(sel).hidden = k !== which; });
    $('#entriesTab').classList.toggle('active', which === 'entries');
    $('#resultsTab').classList.toggle('active', which === 'results');
    $('#rulesTab').classList.toggle('active', which === 'rules');
    ['#entriesTab', '#resultsTab', '#rulesTab'].forEach((id) => $(id).setAttribute('aria-selected', String(id.slice(1) === which + 'Tab')));
    $('#editorColumn').classList.remove('is-collapsed');
    if ($('#showEditorBtn')) $('#showEditorBtn').hidden = true;
    if (which === 'entries') renderSlices(); if (which === 'results') renderHistory(); if (which === 'rules') renderRules();
  }

  function switchEditorView(showRows) {
    slicesVisible = showRows;
    $('#textEditorWrap').hidden = showRows; $('#slicesEditorWrap').hidden = !showRows;
    $('#textViewBtn').classList.toggle('active', !showRows); $('#slicesViewBtn').classList.toggle('active', showRows);
    if (showRows) renderSlices();
  }

  function setStageFullscreen(on) {
    document.body.classList.toggle('stage-fullscreen', on);
    $('#fullscreenBtn').setAttribute('aria-pressed', String(on));
    if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setTimeout(redraw, 60);
  }

  async function runSequence() {
    if (sequenceRunning || isSpinning || workspace.wheels.length < 2) return;
    sequenceRunning = true; renderTabs(); setSpinUi(false);
    const out = [], origin = workspace.activeIndex;
    for (let i = 0; i < workspace.wheels.length; i++) {
      if (workspace.wheels[i].items.length < 2) continue;
      workspace.activeIndex = i; syncAll();
      await runSpin({ showModal: false, _internal: true });
      if (lastWinner) out.push({ wheel: workspace.wheels[i].title, winner: lastWinner.text });
    }
    sequenceRunning = false; workspace.activeIndex = clamp(origin, 0, workspace.wheels.length - 1);
    setSpinUi(false); syncAll(); saveWorkspace(true);
    if (out.length) openStudioDialog('Wheel sequence summary', (body) => {
      body.innerHTML = `<div class="preset-grid">${out.map((r, i) => `<div class="preset-card-btn"><strong>${i + 1}. ${escapeHtml(r.wheel)}</strong><small style="font-size:16px;font-weight:600;color:var(--ink)">${escapeHtml(r.winner)}</small></div>`).join('')}</div><div class="tool-actions" style="margin-top:12px"><button type="button" class="btn" id="copySeqBtn">Copy summary</button></div>`;
      $('#copySeqBtn', body).addEventListener('click', () => window.spCopy(out.map((r, i) => `${i + 1}. ${r.wheel}: ${r.winner}`).join('\n'), 'Sequence summary copied.'));
    });
  }

  function bindEvents() {
    $('#spinMainBtn').addEventListener('click', () => { if (requestManualStop()) return; if (!sequenceRunning) runSpin({ showModal: true }); });
    $('#stopSpinBtn')?.addEventListener('click', requestManualStop);
    $('#spinBtn').addEventListener('click', () => { if (requestManualStop()) return; if (!sequenceRunning) runSpin({ showModal: true }); });
    $('#wheel').addEventListener('click', () => { if (requestManualStop()) return; if (!sequenceRunning) runSpin({ showModal: true }); });
    $('#quickDrawBtn')?.addEventListener('click', openInstantDrawDialog);
    $('#soundBtn').addEventListener('click', () => { const s = currentWheel().settings; s.sound = !s.sound; try { localStorage.setItem('spinpickr-sound', s.sound ? 'on' : 'off'); } catch (_) {} updateSoundIcon(); saveWorkspace(); if (s.sound) audio.tick(s); });
    $('#fullscreenBtn').addEventListener('click', () => setStageFullscreen(!document.body.classList.contains('stage-fullscreen')));
    $('#exitFullscreenBtn').addEventListener('click', () => setStageFullscreen(false));
    $('#overlayQuickBtn')?.addEventListener('click', (e) => { const st = $('#wheelStage'); st.classList.toggle('preview-transparent'); e.currentTarget.setAttribute('aria-pressed', String(st.classList.contains('preview-transparent'))); });
    $('#mysteryQuickBtn').addEventListener('click', () => { const s = currentWheel().settings; s.mysteryWheel = !s.mysteryWheel; applyVisualSettings(); redraw(); saveWorkspace(); });

    $('#templatesBtn').addEventListener('click', openTemplatesDialog);
    $('#shortcutsBtn').addEventListener('click', openShortcutsDialog);
    $('#customizeBtn').addEventListener('click', () => openCustomizeDialog('appearance'));
    $('#customColorsBtn').addEventListener('click', () => openCustomizeDialog('appearance'));
    $('#saveWheelBtn').addEventListener('click', openLibraryDialog);
    $('#libraryBtn').addEventListener('click', openLibraryDialog);
    $('#shareWheelBtn').addEventListener('click', openShareDialog);
    $('#spinSequenceBtn')?.addEventListener('click', runSequence);

    $('#wheelTitle').addEventListener('input', (e) => { currentWheel().title = e.target.value.slice(0, 100); renderTabs(); saveWorkspace(); });
    input.addEventListener('input', () => { clearTimeout(editorDraftTimer); editorDraftTimer = setTimeout(() => { parseBulkText(input.value, currentWheel()); refreshEditorMeta(); redraw(); saveWorkspace(); }, 70); });
    input.addEventListener('change', () => { parseBulkText(input.value, currentWheel()); refreshEditorMeta(); renderSlices(); redraw(); saveWorkspace(true); });
    input.addEventListener('dragover', (e) => e.preventDefault());
    input.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f && /\.(txt|csv)$/i.test(f.name)) { e.preventDefault(); f.text().then((t) => importListText(t, f.name)); } });

    $('#importFileInput').addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (!f) return; importListText(await f.text(), f.name); e.target.value = ''; });
    $('#imageEntriesInput')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/')).slice(0, 60);
      if (!files.length) return;
      const w = currentWheel(); pushUndo();
      for (const f of files) {
        if (w.items.length >= 10000) break;
        try { const dataUrl = await compressImageFile(f, 180, 'image/jpeg', 0.8); w.items.push(normalizeItem({ text: f.name.replace(/\.[^.]+$/, ''), image: dataUrl })); } catch (_) {}
      }
      w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(true);
      e.target.value = ''; window.spToast(`Added ${files.length} image entries. Edit labels in Rows view.`);
    });
    $('#sliceImagePickerInput')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f || sliceImageIdx < 0) return;
      const w = currentWheel(), it = w.items[sliceImageIdx]; if (!it) return;
      try { it.image = await compressImageFile(f, 180, 'image/jpeg', 0.8); w._rev++; renderSlices(); redraw(); saveWorkspace(true); window.spToast('Slice image updated.'); } catch (err) { window.spToast(err.message); }
    });

    $('#addEntryForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = $('#singleEntryInput'), raw = f.value.trim(); if (!raw) return;
      if (currentWheel().items.length >= MAX_LINES) { window.spToast('10,000 entry limit reached.'); return; }
      const w = currentWheel(), parts = raw.split('::'), left = parts[0].trim();
      let text = left, weight = 1, note = w.settings.noteMode && parts[1] ? parts[1].trim() : '';
      if (w.settings.weightMode) { const m = left.match(/^(.*?)\s*\|\s*(\d+)$/); if (m) { text = m[1].trim(); weight = clamp(Number(m[2]) || 1, 1, 1000); } }
      w.items.push(normalizeItem({ text, weight, note })); w._rev++; f.value = '';
      input.value = itemsToText(w); refreshEditorMeta(); renderSlices(); redraw(); saveWorkspace(); invalidateCommit(); f.focus();
    });

    $('#weightToggleBtn').addEventListener('click', () => setWeightMode(!currentWheel().settings.weightMode));
    $('#noteToggleBtn')?.addEventListener('click', () => setNoteMode(!currentWheel().settings.noteMode));
    $('#drawModeSelect').addEventListener('change', (e) => { currentWheel().drawMode = e.target.value; applyVisualSettings(); saveWorkspace(); });
    $('#textViewBtn').addEventListener('click', () => switchEditorView(false));
    $('#slicesViewBtn').addEventListener('click', () => switchEditorView(true));
    $('#removedTrayBtn')?.addEventListener('click', () => { removedTrayOpen = !removedTrayOpen; renderRemovedTray(); });
    $('#removedTray')?.addEventListener('click', (e) => {
      if (e.target.closest('#restoreAllInlineBtn')) { restoreRemovedItems(); return; }
      const rb = e.target.closest('[data-restore-idx]'); if (!rb) return;
      const w = currentWheel(), idx = Number(rb.dataset.restoreIdx);
      if (w.removed[idx]) { w.items.push(w.removed.splice(idx, 1)[0]); w._rev++; syncAll(); saveWorkspace(true); prepareCommit(true); }
    });

    $('#slicesEditorWrap').addEventListener('click', (e) => {
      const imgB = e.target.closest('[data-slice-img-idx]');
      if (imgB) { sliceImageIdx = Number(imgB.dataset.sliceImgIdx); $('#sliceImagePickerInput').click(); return; }
      const clr = e.target.closest('[data-clear-img-idx]');
      if (clr) { currentWheel().items[Number(clr.dataset.clearImgIdx)].image = null; currentWheel()._rev++; renderSlices(); redraw(); saveWorkspace(true); return; }
      const rm = e.target.closest('[data-remove-slice-idx]');
      if (rm) {
        const w = currentWheel(), idx = Number(rm.dataset.removeSliceIdx); pushUndo();
        const [gone] = w.items.splice(idx, 1); if (gone) w.removed.push(gone);
        w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(); invalidateCommit();
      }
    });

    document.addEventListener('click', (e) => {
      const ab = e.target.closest('[data-wheel-action]'); if (ab) handleListAction(ab.dataset.wheelAction);
      const inline = e.target.closest('[data-load-lines]');
      if (inline) {
        const lines = inline.dataset.loadLines.split('\n').map((s) => s.trim()).filter(Boolean);
        if (lines.length >= 2) {
          pushUndo(); const w = currentWheel(), parsed = presetWithMeta(lines);
          w.items = parsed.items; w.settings.noteMode = w.settings.noteMode || parsed.noteMode;
          if (inline.dataset.presetTitle) w.title = inline.dataset.presetTitle.slice(0, 90);
          w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(true); prepareCommit(true);
          window.spToast(`Loaded ${w.items.length} options.`);
        }
      }
    });

    $('#addWheelBtn').addEventListener('click', () => {
      if (workspace.wheels.length >= MAX_WHEELS || isSpinning) return;
      const n = workspace.wheels.length + 1;
      workspace.wheels.push(normalizeWheel({ title: `Wheel ${n}`, items: ['Option A', 'Option B', 'Option C'] }, `Wheel ${n}`));
      workspace.activeIndex = workspace.wheels.length - 1; pendingCommit = null; syncAll(); saveWorkspace(true); prepareCommit(true);
    });

    $('#entriesTab').addEventListener('click', () => selectPanel('entries'));
    $('#resultsTab').addEventListener('click', () => selectPanel('results'));
    $('#rulesTab')?.addEventListener('click', () => selectPanel('rules'));
    $('#hideEditorBtn').addEventListener('click', () => { const c = $('#editorColumn').classList.toggle('is-collapsed'); $('#showEditorBtn').hidden = !c; });
    $('#showEditorBtn').addEventListener('click', () => { $('#editorColumn').classList.remove('is-collapsed'); $('#showEditorBtn').hidden = true; });

    $('#historyViewBtn').addEventListener('click', () => { resultsView = 'history'; renderHistory(); });
    $('#scoresViewBtn').addEventListener('click', () => { resultsView = 'scores'; renderHistory(); });
    $('#resultsFilter').addEventListener('input', renderHistory);
    $('#exportResultsBtn').addEventListener('click', exportResultsCsv);
    $('#downloadScoresPngBtn')?.addEventListener('click', downloadScoresPng);
    $('#copyResultsBtn').addEventListener('click', () => {
      const w = currentWheel();
      window.spCopy(resultsView === 'history' ? w.history.map((h, i) => `${w.history.length - i}. ${h.text}`).join('\n') : Object.entries(w.scores).sort((a, b) => b[1] - a[1]).map(([t, c]) => `${t}: ${c}`).join('\n'), 'Results copied.');
    });
    $('#clearResultsBtn').addEventListener('click', () => {
      const w = currentWheel(), ph = w.history.slice(), ps = Object.assign({}, w.scores);
      w.history = []; w.scores = {}; renderHistory(); renderRecentStrip(); refreshEditorMeta(); saveWorkspace();
      window.spToast('Results cleared.', { actionLabel: 'Undo', action: () => { w.history = ph; w.scores = ps; renderHistory(); renderRecentStrip(); saveWorkspace(); } });
    });
    $('#historyList').addEventListener('click', (e) => { const vb = e.target.closest('[data-history-vid]'); if (vb) downloadRecordingById(vb.dataset.historyVid); });

    // Rules form & templates
    $('#addRuleForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const op = $('#ruleOp').value, pattern = $('#rulePattern').value.trim(), action = $('#ruleAction').value, value = $('#ruleValue').value.trim();
      if (!pattern) { window.spToast('Enter text to match (e.g. Grand Prize).'); return; }
      if (['message', 'timer', 'chain'].includes(action) && !value) { window.spToast('Fill in the rule value (message, seconds, or wheel title).'); return; }
      currentWheel().rules.push({ id: uid(), op, pattern, action, value }); $('#rulePattern').value = ''; $('#ruleValue').value = '';
      renderRules(); refreshEditorMeta(); saveWorkspace(); window.spToast('Reaction rule added.');
    });
    $$('[data-add-rule-template]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.addRuleTemplate;
      const tpl = {
        message: { op: 'equals', pattern: 'Grand Prize', action: 'message', value: 'Grand Prize winner! Present this screen to claim.' },
        timer: { op: 'contains', pattern: 'Quiz', action: 'timer', value: '45' },
        remove: { op: 'equals', pattern: 'Eliminate', action: 'remove', value: '' },
        chain: { op: 'equals', pattern: 'Bonus Round', action: 'chain', value: 'Wheel 2' }
      }[kind];
      if (tpl) { currentWheel().rules.push(Object.assign({ id: uid() }, tpl)); renderRules(); refreshEditorMeta(); saveWorkspace(); window.spToast('Template rule added — edit or delete it anytime.'); }
    }));
    $('#rulesList')?.addEventListener('click', (e) => { const d = e.target.closest('[data-del-rule]'); if (d) { currentWheel().rules.splice(Number(d.dataset.delRule), 1); renderRules(); refreshEditorMeta(); saveWorkspace(); } });

    // Result modal events
    const modal = $('#resultModal');
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close-result]')) closeResultModal(); });
    $('#revealWinnerBtn').addEventListener('click', revealCurrentWinner);
    $('#winnerSpinAgainBtn').addEventListener('click', () => { closeResultModal(); setTimeout(() => runSpin({ showModal: true }), 80); });
    $('#removeWinnerBtn').addEventListener('click', () => { if (!lastWinner?.alreadyRemoved) removeWinnerFromWheel(false); closeResultModal(); });
    $('#winnerRemoveSpinBtn').addEventListener('click', () => {
      if (!lastWinner?.alreadyRemoved) removeWinnerFromWheel(false);
      closeResultModal();
      if (currentWheel().items.length >= 2) setTimeout(() => runSpin({ showModal: true }), 80);
      else window.spToast('Only one option left — add more or restore hidden items.');
    });
    $('#winnerRemoveAllBtn')?.addEventListener('click', () => { removeWinnerFromWheel(true); closeResultModal(); });
    $('#winnerSpeakBtn').addEventListener('click', () => { if (lastWinner) speakText(currentWheel().settings.speakNote && lastWinner.item.note ? `${lastWinner.text}. ${lastWinner.item.note}` : lastWinner.text); });
    $('#winnerCopyBtn').addEventListener('click', () => { if (lastWinner) window.spCopy(`${lastWinner.text}${lastWinner.item.note ? '\n' + lastWinner.item.note : ''}`, 'Winner copied.'); });
    $('#winnerPngBtn').addEventListener('click', downloadResultPng);
    $('#winnerVideoBtn').addEventListener('click', (e) => { const id = e.currentTarget.dataset.recId; if (id) downloadRecordingById(id); });
    $('#winnerShareBtn').addEventListener('click', async () => {
      if (!lastWinner) return;
      const text = `${currentWheel().title}: ${lastWinner.text}${lastWinner.item.note ? ' — ' + lastWinner.item.note : ''}`;
      const url = lastWinner.proof ? verifierUrl(lastWinner.proof) : publicOrigin() + location.pathname;
      if (navigator.share) { try { await navigator.share({ title: currentWheel().title, text: lastWinner.proof ? `${text} (Verify draw)` : text, url }); return; } catch (_) {} }
      window.spCopy(`${text}\n${url}`, 'Winner and verification link copied.');
    });
    $('#winnerProofBtn')?.addEventListener('click', () => { const p = lastWinner?.proof; closeResultModal(); openProofDialog(p); });
    $('#winnerProofDownloadBtn')?.addEventListener('click', () => { if (lastWinner?.proof) window.spDownload('spinpickr-proof.json', JSON.stringify(lastWinner.proof, null, 2), 'application/json'); });
    $('#openProofBarBtn')?.addEventListener('click', () => { if (lastWinner?.proof) openProofDialog(lastWinner.proof); else openProofVerifierInfo(); });
    $('#winnerReactionBox')?.addEventListener('click', (e) => {
      const tb = e.target.closest('[data-timer-act]');
      if (tb) {
        if (tb.dataset.timerAct === 'toggle') startPauseRuleTimer();
        else { stopRuleTimer(); ruleTimer.rem = ruleTimer.total; renderRuleTimer(); const b = $('#ruleTimerToggleBtn'); if (b) b.textContent = 'Start timer'; }
        return;
      }
      const cb = e.target.closest('[data-chain-rule]');
      if (cb) {
        const val = cb.dataset.chainRule.toLowerCase().replace(/^wheel\s*/, '').trim();
        let idx = workspace.wheels.findIndex((w) => w.title.toLowerCase().includes(val));
        if (idx < 0 && /^\d+$/.test(val)) idx = clamp(parseInt(val, 10) - 1, 0, workspace.wheels.length - 1);
        if (idx < 0) idx = (workspace.activeIndex + 1) % workspace.wheels.length;
        closeResultModal(); workspace.activeIndex = idx; syncAll();
        setTimeout(() => runSpin({ showModal: true }), 100);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (modal.classList.contains('show')) { e.preventDefault(); closeResultModal(); return; }
        if (studioDialog?.classList.contains('open')) { e.preventDefault(); closeStudioDialog(); return; }
        if (document.body.classList.contains('stage-fullscreen')) { e.preventDefault(); setStageFullscreen(false); return; }
      }
      if (modal.classList.contains('show') && e.key === 'Tab') {
        const f = $$('button:not([disabled]), [href], input, select, textarea', modal).filter((el) => el.offsetParent !== null);
        if (f.length) { const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
        return;
      }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !modal.classList.contains('show') && !studioDialog?.classList.contains('open')) { e.preventDefault(); if (!requestManualStop() && !sequenceRunning) runSpin({ showModal: true }); return; }
      if (typing || modal.classList.contains('show') || studioDialog?.classList.contains('open')) return;
      if (e.code === 'Space') { e.preventDefault(); if (!requestManualStop() && !sequenceRunning) runSpin({ showModal: true }); }
      else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setStageFullscreen(!document.body.classList.contains('stage-fullscreen')); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); performUndo(); }
    });

    window.addEventListener('message', (e) => {
      if (window.parent === window || e.source !== window.parent) return;
      const d = e.data || {};
      if (d.name === 'spin') runSpin({ showModal: true });
      else if (d.name === 'stopSpin') requestManualStop();
      else if (d.name === 'setEntries' && Array.isArray(d.entries)) { const w = currentWheel(); w.items = d.entries.map(normalizeItem).filter((i) => i.text).slice(0, MAX_LINES); w._rev++; syncAll(); saveWorkspace(); invalidateCommit(); }
      else if (d.name === 'closeWinnerDialog') closeResultModal();
      else if (d.name === 'removeWinner') { removeWinnerFromWheel(false); closeResultModal(); }
      else if (d.name === 'removeWinnerAll') { removeWinnerFromWheel(true); closeResultModal(); }
    });

    if ('ResizeObserver' in window) { let raf = 0; new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!isSpinning) redraw(); }); }).observe($('#wheelContainer')); }
    else window.addEventListener('resize', redraw);
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('stage-fullscreen')) setStageFullscreen(false); });
  }

  function openProofVerifierInfo() {
    openStudioDialog('Provably Fair verification', (body) => {
      body.innerHTML = `<p>Every spin in Provably Fair mode generates a pre-spin SHA-256 commitment over a secret 32-byte seed and your exact pool + weights. Outcomes come from HMAC-SHA-256(seed, clientSeed + nonce) with rejection sampling, and the seed is revealed in the proof after the wheel lands.</p><div class="tool-actions"><a class="btn" href="/tools/provably-fair-verifier/" style="text-decoration:none">Open public Verifier &amp; Replay tool</a></div><p class="tool-note">Complete one spin, then click “Verify &amp; Replay” in the result card to test your proof.</p>`;
    });
  }

  /* ---------- OBS builder + transparent auto-spin loop ---------- */
  function initObsFeatures() {
    if (isOverlay) {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const cycle = async () => {
        await runSpin({ showModal: true });
        while (isSpinning) await sleep(120);
        if (autoSpinSec > 0) {
          const hold = Math.max(2500, autoSpinSec * 1000 - currentWheel().settings.duration * 1000 - 600);
          overlayCycleTimer = setTimeout(() => { closeResultModal(); setTimeout(cycle, 200); }, hold);
        }
      };
      setTimeout(cycle, 1000);
    }
    const genBtn = $('#obsGenerateUrlBtn'), out = $('#obsUrlInput');
    if (!out) return;
    const build = () => {
      const share = buildShareUrl(currentWheel());
      const hash = share.split('#')[1] || '';
      const auto = Math.max(0, Number($('#obsSpinInterval')?.value) || 0);
      const qs = `?overlay=1${auto > 0 ? `&autospin=${auto}` : ''}`;
      out.value = `${publicOrigin()}${location.pathname}${qs}#${hash}`;
    };
    const update = () => { if (genBtn) genBtn.disabled = false; build(); };
    $('#obsGenerateUrlBtn')?.addEventListener('click', () => { update(); window.spToast('OBS overlay URL generated.'); });
    $('#obsSpinInterval')?.addEventListener('change', update);
    $('#obsCopyUrlBtn')?.addEventListener('click', () => { update(); window.spCopy(out.value, 'OBS URL copied.'); });
    $('#obsPreviewOverlayBtn')?.addEventListener('click', () => { update(); window.open(out.value, '_blank', 'noopener'); });
    $('#obsPreviewCheckerBtn')?.addEventListener('click', () => $('#wheelStage').classList.toggle('preview-transparent'));
    setTimeout(build, 200);
  }

  /* ---------- Public integration & test hooks ---------- */
  window.closeModal = closeResultModal;
  window.SpinPickrStudio = {
    getState: () => ({ activeIndex: workspace.activeIndex, title: currentWheel().title, count: currentWheel().items.length, items: currentWheel().items.map((i) => i.text), notes: currentWheel().items.map((i) => i.note), angle: currentAngle, history: currentWheel().history.length, isSpinning, rules: currentWheel().rules.length, wheels: workspace.wheels.length }),
    getLastWinner: () => lastWinner ? { text: lastWinner.text, note: lastWinner.item.note, proof: lastWinner.proof, recId: lastWinner.recId } : null,
    getCommitment: () => pendingCommit ? pendingCommit.commitment : null,
    setEntries: (arr, title, opts = {}) => {
      const w = currentWheel(), parsed = presetWithMeta(arr || []);
      w.items = parsed.items; if (title) w.title = String(title).slice(0, 100);
      if (opts.weightMode !== undefined) w.settings.weightMode = opts.weightMode;
      if (opts.noteMode !== undefined) w.settings.noteMode = opts.noteMode || parsed.noteMode;
      w._rev++; input.value = itemsToText(w); syncAll(); saveWorkspace(true); prepareCommit(true);
    },
    spin: () => runSpin({ showModal: true }),
    buildShareUrl,
    PF
  };

  // Initialize studio markup extras (hidden screen-reader announcer)
  const sr = document.createElement('div'); sr.className = 'sr-only'; sr.setAttribute('role', 'status'); sr.setAttribute('aria-live', 'assertive'); sr.id = 'srWinnerAnnounce'; document.body.append(sr);

  bindEvents();
  syncAll();
  updateSoundIcon();
  redraw();
  prepareCommit(true);
  initObsFeatures();

  // Hook aria announcement into winner popup via MutationObserver-free wrapper
  const origShow = showWinnerModal;
  showWinnerModal = function wrappedShow(result) { origShow(result); sr.textContent = `Selected: ${result.text}`; };

  if (loadedFromShare && !document.body.classList.contains('is-embed') && !isOverlay) setTimeout(() => window.spToast('Shared wheel loaded. Your edits stay in your browser.'), 250);
})();
