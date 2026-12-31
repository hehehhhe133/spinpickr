/* SpinPickr Core Engine — crypto, rendering, audio and provably-fair primitives */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  const THEMES = {
    studio: { name: 'Executive', colors: ['#28352C', '#3667f6', '#BD2F1D', '#307927', '#546A7B', '#101010', '#6E624F', '#3D5A6C'], accent: '#3667f6', stageBg: '#1B211D' },
    blueprint: { name: 'Blueprint', colors: ['#12355B', '#1D4E89', '#3667f6', '#0B2545', '#4F7CAC', '#133C55', '#2A5C8A', '#061A2E'], accent: '#3667f6', stageBg: '#18202B' },
    signal: { name: 'Signal', colors: ['#101010', '#F3EEE5', '#BD2F1D', '#28352C', '#88837C', '#3667f6', '#4A4A44', '#2B2D30'], accent: '#BD2F1D', stageBg: '#171917' },
    forest: { name: 'Forest', colors: ['#1B4332', '#2D6A4F', '#307927', '#52796F', '#354F52', '#74A57F', '#3A5A40', '#28352C'], accent: '#307927', stageBg: '#18221B' },
    terracotta: { name: 'Terracotta', colors: ['#7F3B2A', '#B84A39', '#9C6644', '#5C3D2E', '#BD2F1D', '#C89B7B', '#6D3B47', '#3D2C29'], accent: '#BD2F1D', stageBg: '#241B18' },
    contrast: { name: 'High Contrast', colors: ['#101010', '#FFFFFF', '#0028C2', '#FF2A1A'], accent: '#101010', stageBg: '#141816' },
    carnival: { name: 'Carnival', colors: ['#e63946', '#ffb703', '#1d9bf0', '#7b2cbf', '#f72585', '#2ec4b6'], accent: '#1d9bf0', stageBg: '#1B211D' },
    ocean: { name: 'Ocean', colors: ['#0077b6', '#00b4d8', '#48cae4', '#0096c7', '#219ebc', '#023e8a'], accent: '#00b4d8', stageBg: '#141F26' }
  };

  const PRESET_LIBRARY = [
    { title: 'Yes or No', tag: 'Decision', items: ['Yes', 'No'] },
    { title: 'Yes, No or Maybe', tag: 'Decision', items: ['Yes', 'No', 'Maybe'] },
    { title: 'Decision Coach Shortlist', tag: 'Decision', items: ['Option A — bold move', 'Option B — steady choice', 'Option C — defer and gather data', 'Try a two-week experiment'] },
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
    { title: 'Lucky Prize Draw (Weighted)', tag: 'Giveaway', weightMode: true, items: ['Grand prize | 1', 'Runner-up gift | 2', 'Gift card | 4', 'Coffee voucher | 8', 'Mystery box | 3', 'Merch bundle | 5', 'Wildcard prize | 2', 'Free shipping | 10'] },
    { title: 'Quiz Q&A (Hidden Answers)', tag: 'Classroom', noteMode: true, items: ['What is the capital of Japan? :: Tokyo', 'Planet known as the Red Planet? :: Mars', 'Largest ocean on Earth? :: Pacific Ocean', 'Chemical symbol for gold? :: Au', 'How many sides does a hexagon have? :: Six', 'Speed of light approx. (km/s)? :: 299,792 km/s'] },
    { title: 'Zodiac with Hidden Info', tag: 'Astro', noteMode: true, items: ['Aries :: Mar 21 – Apr 19 · Fire', 'Taurus :: Apr 20 – May 20 · Earth', 'Gemini :: May 21 – Jun 20 · Air', 'Cancer :: Jun 21 – Jul 22 · Water', 'Leo :: Jul 23 – Aug 22 · Fire', 'Virgo :: Aug 23 – Sep 22 · Earth', 'Libra :: Sep 23 – Oct 22 · Air', 'Scorpio :: Oct 23 – Nov 21 · Water', 'Sagittarius :: Nov 22 – Dec 21 · Fire', 'Capricorn :: Dec 22 – Jan 19 · Earth', 'Aquarius :: Jan 20 – Feb 18 · Air', 'Pisces :: Feb 19 – Mar 20 · Water'] },
    { title: 'Color Palette Wheel', tag: 'Creative', items: ['Olive', 'Cobalt', 'Brick', 'Slate', 'Moss', 'Graphite', 'Stone', 'Terracotta'], colors: ['#28352C', '#3667f6', '#BD2F1D', '#546A7B', '#307927', '#101010', '#88837C', '#7F3B2A'] },
    { title: 'Classroom Brain Breaks', tag: 'Classroom', items: ['30-second stretch', 'Stand and shake out', 'Silent ten seconds', 'Compliment a classmate', 'Desk tidy sprint', 'One deep breath', 'Jumping jacks x10', 'Water sip break'] },
    { title: 'Icebreaker Questions', tag: 'Workshop', items: ['Best trip ever?', 'One superpower?', 'Sweet or savory?', 'Early bird or night owl?', 'Hidden talent?', 'Favorite childhood snack?', 'Dream concert?', 'One app you would keep?'] },
    { title: 'Writing Prompts', tag: 'Creative', items: ['A door that was not there yesterday', 'A letter from your future self', 'The last train of the night', 'A robot learning to cook', 'A forgotten treasure map', 'The secret life of houseplants'] },
    { title: 'Chore Picker', tag: 'Home', items: ['Dishes', 'Laundry', 'Vacuum', 'Take out trash', 'Wipe counters', 'Water plants', 'Tidy living room', 'Clean bathroom mirror'] },
    { title: 'Workout Challenge', tag: 'Fitness', items: ['20 squats', '15 push-ups', '30 jumping jacks', '45-second plank', '20 lunges', '30 mountain climbers', '10 burpees', '1-minute stretch'] },
    { title: 'Meeting Priority Spin', tag: 'Business', items: ['Deep work block', 'Customer calls', 'Bug triage', 'Roadmap review', 'Inbox zero sprint', 'Team unblock session'] }
  ];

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
  const effectiveWeight = (item, settings) => settings && settings.weightMode ? clamp(Math.round(Number(item.weight) || 1), 1, 1000) : 1;
  function validHex(hex) { return /^#[0-9a-f]{6}$/i.test(String(hex || '')); }
  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [24, 24, 22];
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function textColorFor(bg) {
    const lum = (rgb) => rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const l = lum(hexToRgb(bg));
    return ((l + 0.05) / 0.025) >= (1.05 / (l + 0.05)) ? '#141816' : '#ffffff';
  }
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return Math.abs(h);
  }

  /* ---------- Canvas wheel renderer ---------- */
  const imgCache = new Map();
  function getImage(src, onLoad) {
    if (!src || typeof src !== 'string' || src.length > 500000) return null;
    let rec = imgCache.get(src);
    if (!rec) {
      const im = new Image();
      rec = { im, loaded: false, cbs: [] };
      im.onload = () => { rec.loaded = true; rec.cbs.splice(0).forEach((fn) => { try { fn(); } catch (_) {} }); };
      im.src = src;
      imgCache.set(src, rec);
    }
    if (rec.loaded) return rec.im;
    if (onLoad && !rec.cbs.includes(onLoad)) rec.cbs.push(onLoad);
    return null;
  }

  function drawWheel(canvas, items, angle, opts = {}) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssSize = Math.max(120, Math.round(canvas.parentElement?.clientWidth || canvas.clientWidth || 480));
    const backing = Math.min(1900, Math.round(cssSize * dpr));
    if (canvas.width !== backing || canvas.height !== backing) { canvas.width = backing; canvas.height = backing; }
    ctx.setTransform(backing / 1000, 0, 0, backing / 1000, 0, 0);
    ctx.clearRect(0, 0, 1000, 1000);
    const cx = 500, cy = 500, innerR = 462;
    const palette = Array.isArray(opts.palette) && opts.palette.length ? opts.palette : THEMES.studio.colors;
    const spans = Array.isArray(opts.spans) && opts.spans.length === items.length ? opts.spans : items.map((it) => effectiveWeight(it, opts.weightMode ? { weightMode: true } : null));
    const total = spans.reduce((a, b) => a + b, 0) || 1;
    const count = items.length;
    const rimColor = opts.highContrast ? '#000000' : '#141816';
    const onImageLoad = opts.onImageLoad || null;

    // Instrument rim
    ctx.beginPath(); ctx.arc(cx, cy, 486, 0, TAU); ctx.fillStyle = rimColor; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 476, 0, TAU); ctx.fillStyle = opts.highContrast ? '#ffffff' : '#EDE8DC'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#101010'; ctx.stroke();

    if (!count) {
      ctx.beginPath(); ctx.arc(cx, cy, innerR, 0, TAU); ctx.fillStyle = '#EAE5DA'; ctx.fill();
    } else {
      let running = 0;
      const labelStride = count > 120 ? Math.ceil(count / 120) : 1;
      for (let i = 0; i < count; i++) {
        const a0 = angle - Math.PI / 2 + (running / total) * TAU;
        running += spans[i] || 0;
        const a1 = angle - Math.PI / 2 + (running / total) * TAU;
        const mid = (a0 + a1) / 2;
        const it = items[i];
        const fill = it.color || palette[opts.stableColors ? hashString(String(it.text)) % palette.length : i % palette.length];
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, innerR, a0, a1); ctx.closePath();
        ctx.fillStyle = fill; ctx.fill();
        ctx.lineWidth = count > 120 ? 0.6 : 1.4;
        ctx.strokeStyle = 'rgba(16,16,16,.28)'; ctx.stroke();

        if (it.image && count <= 48) {
          const im = getImage(it.image, onImageLoad);
          if (im) {
            const pr = Math.min(34, Math.max(12, (a1 - a0) * innerR * 0.28));
            const ir = innerR * 0.68;
            const ix = cx + Math.cos(mid) * ir, iy = cy + Math.sin(mid) * ir;
            ctx.save();
            ctx.beginPath(); ctx.arc(ix, iy, pr, 0, TAU); ctx.closePath(); ctx.clip();
            ctx.drawImage(im, ix - pr, iy - pr, pr * 2, pr * 2);
            ctx.restore();
            ctx.beginPath(); ctx.arc(ix, iy, pr, 0, TAU); ctx.lineWidth = 2.5; ctx.strokeStyle = '#F3EEE5'; ctx.stroke();
          }
        }

        if (i % labelStride === 0 && (count === 1 || (a1 - a0) > 0.003)) {
          ctx.save();
          ctx.translate(cx, cy);
          const shouldFlip = Math.cos(mid) < -0.015;
          ctx.rotate(shouldFlip ? mid + Math.PI : mid);
          ctx.textAlign = shouldFlip ? 'left' : 'right';
          const fontSize = count === 1 ? 38 : clamp(Math.round((a1 - a0) * 315), 9, 27);
          ctx.font = `600 ${fontSize}px "IBM Plex Sans", system-ui, sans-serif`;
          ctx.fillStyle = textColorFor(fill);
          const rawLabel = opts.mysteryWheel ? '?' : String(opts.useLabels && it.label ? it.label : (it.text || ''));
          const outerOffset = it.image && count <= 48 ? 28 : 0;
          const maxWidth = innerR - 44 - 132 - outerOffset;
          const anchorX = shouldFlip ? -(innerR - 44 - outerOffset) : (innerR - 44 - outerOffset);
          let label = rawLabel;
          if (ctx.measureText(label).width > maxWidth) {
            while (label.length > 1 && ctx.measureText(label + '…').width > maxWidth) label = label.slice(0, -1);
            label += '…';
          }
          if (opts.highContrast) { ctx.strokeStyle = textColorFor(fill) === '#141816' ? '#fff' : '#000'; ctx.lineWidth = 3; ctx.strokeText(label, anchorX, fontSize * 0.35); }
          ctx.fillText(label, anchorX, fontSize * 0.35);
          ctx.restore();
        }
      }
    }

    // Hub rings under DOM center cap
    ctx.beginPath(); ctx.arc(cx, cy, 126, 0, TAU); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(243,238,229,.5)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 112, 0, TAU); ctx.fillStyle = '#141816'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#F3EEE5'; ctx.stroke();

    // Machined bezel pegs
    const pegCount = Math.min(Math.max(count, 1), 120);
    for (let p = 0; p < pegCount; p++) {
      const a = angle - Math.PI / 2 + (p / pegCount) * TAU;
      const px = cx + Math.cos(a) * 469, py = cy + Math.sin(a) * 469;
      ctx.beginPath(); ctx.arc(px, py, count > 80 ? 3.8 : 5.2, 0, TAU); ctx.fillStyle = '#EDE8DC'; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#101010'; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, 486, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = '#101010'; ctx.stroke();
  }

  function dialRingSvgHtml() {
    let d = '';
    for (let i = 0; i < 120; i++) {
      const a = -Math.PI / 2 + (i / 120) * TAU;
      const rOuter = i % 10 === 0 ? 486 : 481;
      const rInner = i % 10 === 0 ? 466 : (i % 5 === 0 ? 470 : 473);
      d += `M${(500 + Math.cos(a) * rInner).toFixed(2)} ${(500 + Math.sin(a) * rInner).toFixed(2)}L${(500 + Math.cos(a) * rOuter).toFixed(2)} ${(500 + Math.sin(a) * rOuter).toFixed(2)}`;
    }
    return `<svg class="dial-ring" viewBox="0 0 1000 1000" aria-hidden="true"><path d="${d}" stroke="rgba(243,238,229,.38)" stroke-width="2" fill="none"/></svg>`;
  }

  /* ---------- Web Audio synthesis ---------- */
  let audioCtx = null;
  let lastTickAt = 0;
  function getAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) { return null; }
  }
  function tick(settings) {
    if (!settings.sound) return;
    const now = performance.now();
    if (now - lastTickAt < 30) return;
    lastTickAt = now;
    const ac = getAudio(); if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator(), gain = ac.createGain();
      const preset = settings.soundPreset || 'classic';
      osc.type = preset === 'arcade' ? 'square' : preset === 'soft' ? 'sine' : 'triangle';
      const f = preset === 'soft' ? 520 : preset === 'arcade' ? 980 : 1240;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.38, t + 0.03);
      gain.gain.setValueAtTime(Math.max(0.001, (settings.volume ?? 0.55) * 0.14), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(gain); gain.connect(ac.destination); osc.start(t); osc.stop(t + 0.05);
    } catch (_) {}
  }
  function drumStep(settings, intensity = 0.5) {
    if (!settings.drumRoll || !settings.sound) return;
    const ac = getAudio(); if (!ac) return;
    try {
      const t = ac.currentTime;
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(118, t); osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);
      gain.gain.setValueAtTime(Math.max(0.002, (settings.volume ?? 0.5) * 0.2 * intensity), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(gain); gain.connect(ac.destination); osc.start(t); osc.stop(t + 0.12);
    } catch (_) {}
  }
  function win(settings) {
    if (!settings.sound || !settings.cheer) return;
    const ac = getAudio(); if (!ac) return;
    try {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ac.createOscillator(), gain = ac.createGain();
        osc.type = 'triangle'; osc.frequency.value = freq;
        const t = ac.currentTime + i * 0.08;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.002, (settings.volume ?? 0.55) * 0.16), t + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
        osc.connect(gain); gain.connect(ac.destination); osc.start(t); osc.stop(t + 0.5);
      });
    } catch (_) {}
  }

  /* ---------- Provably Fair commit-and-reveal (SHA-256 + HMAC-SHA-256) ---------- */
  const PF = {
    available() { return Boolean(window.crypto && crypto.subtle && crypto.getRandomValues); },
    randomHex(bytes = 32) {
      const arr = new Uint8Array(bytes);
      crypto.getRandomValues(arr);
      return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
    },
    hexToBytes(hex) {
      const clean = String(hex || '').toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(clean)) throw new Error('Seed must be 64 hexadecimal characters (32 bytes).');
      const out = new Uint8Array(clean.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
      return out;
    },
    async sha256Hex(text) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    },
    async createCommitment(items, weightMode, clientSeed = 'spinpickr') {
      if (!PF.available()) return null;
      const poolArr = items.map((it) => [String(it.text), effectiveWeight(it, { weightMode })]).slice(0, 10000);
      const seedHex = PF.randomHex(32);
      const poolHash = await PF.sha256Hex(JSON.stringify(poolArr));
      const commitment = await PF.sha256Hex(`${seedHex}|${poolHash}`);
      return { seedHex, poolArr, poolHash, commitment, clientSeed: String(clientSeed || 'spinpickr').slice(0, 80) };
    },
    async hmacDigestBytes(seedHex, msg) {
      const key = await crypto.subtle.importKey('raw', PF.hexToBytes(seedHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
      return new Uint8Array(sig);
    },
    async drawIndexDeterministic(seedHex, clientSeed, nonce, maxExclusive) {
      if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) throw new Error('Invalid pool size for deterministic draw.');
      const baseMsg = `SpinPickr-V1|${String(clientSeed)}|${Number(nonce)}`;
      let retry = 0;
      while (retry < 32) {
        const digest = await PF.hmacDigestBytes(seedHex, retry ? `${baseMsg}|retry${retry}` : baseMsg);
        const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
        const cap = 0x100000000;
        const ceiling = Math.floor(cap / maxExclusive) * maxExclusive;
        for (let w = 0; w < 8; w++) {
          const word = view.getUint32(w * 4, false);
          if (word < ceiling) {
            const hex = Array.from(digest).map((b) => b.toString(16).padStart(2, '0')).join('');
            return { index: word % maxExclusive, digest: hex, retries: retry };
          }
        }
        retry++;
      }
      throw new Error('Deterministic rejection limit exceeded.');
    },
    async pickIndexForCommitment(commit, weightMode) {
      const weights = commit.poolArr.map((r) => weightMode ? Math.max(1, Number(r[1]) || 1) : 1);
      const total = weights.reduce((a, b) => a + b, 0) || 1;
      return PF.drawIndexDeterministic(commit.seedHex, commit.clientSeed, commit.nonce, total);
    },
    async verifyProof(proof) {
      const checks = [];
      const add = (label, pass, detail) => checks.push({ label, pass: Boolean(pass), detail: String(detail || '') });
      if (!proof || typeof proof !== 'object') {
        add('Proof format', false, 'No proof object supplied.');
        return { ok: false, checks, winnerIndex: -1, winnerText: '' };
      }
      const items = Array.isArray(proof.items) ? proof.items.map((x) => ({ t: String(x.t ?? x.text ?? ''), w: Math.max(1, Math.round(Number(x.w ?? x.weight) || 1)), c: x.c || x.color || null })) : [];
      add('Snapshot integrity', items.length >= 1 && proof.winnerIndex >= 0 && proof.winnerIndex < items.length, `${items.length} snapshot entries; recorded winnerIndex = ${proof.winnerIndex}`);
      if (!PF.available()) {
        add('Web Crypto available', false, 'Open this page over HTTPS or localhost to run Web Crypto verification.');
        return { ok: false, checks, winnerIndex: -1, winnerText: '' };
      }
      try {
        PF.hexToBytes(proof.seedHex);
        const poolArr = items.map((x) => [x.t, x.w]);
        const poolHash = await PF.sha256Hex(JSON.stringify(poolArr));
        const calcCommit = await PF.sha256Hex(`${String(proof.seedHex).toLowerCase()}|${poolHash}`);
        add('Pre-spin commitment (SHA-256)', calcCommit.toLowerCase() === String(proof.commitment || '').toLowerCase(), `Computed ${calcCommit.slice(0, 24)}… · Published ${String(proof.commitment || '').slice(0, 24)}…`);
        add('Pool snapshot hash', poolHash.toLowerCase() === String(proof.poolHash || poolHash).toLowerCase(), `poolHash ${poolHash.slice(0, 28)}…`);
        const sumW = items.reduce((s, x) => s + x.w, 0) || 1;
        const draw = await PF.drawIndexDeterministic(proof.seedHex, proof.clientSeed ?? 'spinpickr', Number(proof.nonce) || 1, sumW);
        add('HMAC-SHA-256 deterministic index', draw.index === Number(proof.winnerIndex), `Recomputed index ${draw.index} vs recorded ${proof.winnerIndex} · digest ${draw.digest.slice(0, 16)}…`);
        const winnerText = items[draw.index] ? items[draw.index].t : '';
        add('Winning entry label matches', winnerText === String(proof.winnerText ?? ''), `Recomputed winner: ${winnerText}`);
        return { ok: checks.every((c) => c.pass), checks, winnerIndex: draw.index, winnerText };
      } catch (err) {
        add('Cryptographic verification error', false, err.message || String(err));
        return { ok: false, checks, winnerIndex: -1, winnerText: '' };
      }
    },
    encodeProof(proof) {
      const bytes = new TextEncoder().encode(JSON.stringify(proof));
      let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
    decodeProof(str) {
      const clean = String(str || '').replace(/^#?proof=/, '');
      const b64 = clean.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clean.length + 3) % 4);
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
  };

  /* ---------- Spin video recorder helper ---------- */
  function videoMimeSupported() {
    if (typeof MediaRecorder === 'undefined') return '';
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    for (const t of types) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (_) {} }
    return '';
  }
  function startCanvasRecorder(canvas) {
    const mime = videoMimeSupported();
    if (!mime || !canvas || typeof canvas.captureStream !== 'function') return null;
    try {
      const stream = canvas.captureStream(60);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2400000 });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise((resolve) => {
        rec.onstop = () => {
          const blob = new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' });
          stream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
          resolve({ blob, ext: mime.includes('mp4') ? 'mp4' : 'webm', size: blob.size });
        };
      });
      rec.start(200);
      return { stop: async () => { if (rec.state !== 'inactive') { try { rec.stop(); } catch (_) {} } return stopped; } };
    } catch (_) { return null; }
  }

  window.SpinCore = {
    THEMES, PRESET_LIBRARY, TAU, clamp, secureInt, secureFloat, shuffleCrypto, effectiveWeight,
    validHex, hexToRgb, textColorFor, hashString, drawWheel, dialRingSvgHtml,
    audio: { getAudio, tick, drumStep, win },
    PF, startCanvasRecorder, videoMimeSupported
  };
})();
