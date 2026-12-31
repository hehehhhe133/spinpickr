(() => {
  'use strict';
  const DAY_MS = 86400000;
  const resultsStore = new WeakMap();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const field = (root, name) => root.querySelector(`[name="${name}"]`);
  const fieldVal = (root, name, fallback = '') => { const el = field(root, name); return el ? el.value : fallback; };

  /* Unbiased CSPRNG integer via rejection sampling */
  function randomInt(maxExclusive) {
    if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) throw new Error('Invalid random range.');
    const cap = 0x100000000;
    const cryptoApi = window.crypto;
    if (cryptoApi && typeof cryptoApi.getRandomValues === 'function' && maxExclusive <= cap) {
      const ceiling = Math.floor(cap / maxExclusive) * maxExclusive;
      const sample = new Uint32Array(1);
      try {
        do { cryptoApi.getRandomValues(sample); } while (sample[0] >= ceiling);
        return sample[0] % maxExclusive;
      } catch (_) { /* fallback below */ }
    }
    return Math.floor(Math.random() * maxExclusive);
  }
  const randFloat = () => (randomInt(0x1000000) / 0x1000000);
  const shuffle = (items) => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  window.SpinPickrRandom = { randomInt, shuffle };

  function parseCSVLine(line) {
    const out = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  function extractListText(raw) {
    const lines = String(raw || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    const looksCsv = lines.slice(0, 5).some((l) => l.includes(','));
    if (!looksCsv) return lines.join('\n');
    const parsed = lines.map(parseCSVLine);
    const headerWords = /^(name|names|username|user|entry|email|participant|student|item|option)$/i;
    const startIdx = parsed[0] && headerWords.test(parsed[0][0] || '') ? 1 : 0;
    return parsed.slice(startIdx).map((row) => row.find((v) => v && !/^https?:\/\//i.test(v) && !/^[^\s]+@[^\s]+\.[^\s]+$/.test(v)) || row[0] || '').filter(Boolean).join('\n');
  }

  function readNames(root, opts = {}) {
    const max = opts.max || 5000;
    const raw = fieldVal(root, 'names');
    let values = raw.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
    if (opts.dedupe) { const seen = new Set(); values = values.filter((v) => { const k = v.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (values.length < 2 && !opts.allowOne) throw new Error('Enter at least two non-empty names or items, one per line.');
    if (values.length < 1) throw new Error('Enter at least one item.');
    if (values.length > max) throw new Error(`Use up to ${max.toLocaleString()} entries at a time.`);
    return values;
  }

  function integerField(root, name, label, min, max) {
    const value = Number(fieldVal(root, name));
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${label} must be a whole number from ${min.toLocaleString()} to ${max.toLocaleString()}.`);
    }
    return value;
  }
  function checked(root, name) { const el = field(root, name); return Boolean(el && el.checked); }
  const setStatus = (root, message, isError = false) => {
    const status = $('[data-status]', root) || $('[data-status]', root.closest('.tool-shell') || document);
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  };
  function clearOutput(root) {
    const output = $('[data-output]', root);
    if (output) output.replaceChildren();
    resultsStore.delete(root);
    root.dataset.copyText = '';
    $$('[data-copy], [data-csv], [data-export-receipt]', root).forEach((b) => { b.disabled = true; });
  }
  function showError(root, error) {
    clearOutput(root);
    setStatus(root, (error && error.message) || 'Check your entries and try again.', true);
  }
  function setResults(root, groups, metaText) {
    const output = $('[data-output]', root);
    if (output) {
      output.replaceChildren();
      groups.forEach((group) => {
        const section = document.createElement('section');
        section.className = 'tool-result-group';
        const heading = document.createElement('h2');
        heading.textContent = group.heading;
        section.append(heading);
        const isOrdered = group.ordered || /order|ranking/i.test(group.heading);
        const list = document.createElement(isOrdered ? 'ol' : 'ul');
        group.items.forEach((item) => {
          const li = document.createElement('li');
          if (item instanceof Node) li.append(item);
          else li.textContent = item;
          list.append(li);
        });
        section.append(list);
        output.append(section);
      });
    }
    resultsStore.set(root, groups);
    root.dataset.copyText = groups.map((g) => {
      const lines = g.items.map((it, i) => {
        const text = typeof it === 'string' ? it : (it.textContent || '');
        return g.ordered ? `${i + 1}. ${text}` : `- ${text}`;
      });
      return `${g.heading}\n${lines.join('\n')}`;
    }).join('\n\n') + (metaText ? `\n\n${metaText}` : '');
    $$('[data-copy], [data-csv], [data-export-receipt]', root).forEach((b) => { b.disabled = false; });
  }

  async function sha256Hex(text) {
    if (!crypto.subtle || !crypto.subtle.digest) return 'unavailable-in-this-browser';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function downloadCSV(root, customRows) {
    const groups = resultsStore.get(root) || [];
    const rows = customRows || (() => {
      const out = [['group', 'position', 'result']];
      groups.forEach((g) => g.items.forEach((it, i) => out.push([g.heading, i + 1, typeof it === 'string' ? it : (it.textContent || '')])));
      return out;
    })();
    const csv = rows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const slug = (location.pathname.split('/').filter(Boolean).pop() || 'spinpickr-results');
    window.spDownload(`${slug}-${new Date().toISOString().slice(0, 10)}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8');
    window.spToast('CSV downloaded.');
  }

  function weightedSampleWithoutReplacement(entries, quantity) {
    const pool = entries.map((e) => ({ text: e.text, weight: Math.max(1, Math.min(1000, Number(e.weight) || 1)) }));
    const picked = [];
    for (let n = 0; n < Math.min(quantity, pool.length); n++) {
      const total = pool.reduce((s, p) => s + p.weight, 0);
      let r = randomInt(total);
      let idx = 0;
      for (let i = 0; i < pool.length; i++) { r -= pool[i].weight; if (r < 0) { idx = i; break; } }
      picked.push(pool[idx].text);
      pool.splice(idx, 1);
    }
    return picked;
  }

  function playChime(kind = 'tick') {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = playChime._ctx || (playChime._ctx = new AC());
      if (ac.state === 'suspended') ac.resume();
      const notes = kind === 'win' ? [523.25, 659.25, 783.99, 1046.5] : [660];
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = kind === 'win' ? 'triangle' : 'sine';
        o.frequency.value = f;
        const t = ac.currentTime + i * 0.075;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.11, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.24);
      });
    } catch (_) {}
  }

  /* ---------- Existing 5 tools + name/letter/number/date tools ---------- */
  function generateStandard(root) {
    clearOutput(root);
    try {
      const mode = root.dataset.tool;
      let groups = [];
      if (mode === 'teams') {
        const names = shuffle(readNames(root, { max: 2000 }));
        const splitMode = fieldVal(root, 'split', 'teams');
        const requested = integerField(root, 'count', splitMode === 'size' ? 'Team size' : 'Number of teams', splitMode === 'size' ? 1 : 2, 500);
        if (splitMode === 'size' && requested < 1) throw new Error('Team size must be at least 1.');
        const teamCount = splitMode === 'size' ? Math.ceil(names.length / requested) : requested;
        if (teamCount < 1 || teamCount > names.length) throw new Error('There must be at least one name in each team. Reduce the team count.');
        const customRaw = fieldVal(root, 'teamLabels', '').trim();
        const customLabels = customRaw ? customRaw.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean) : [];
        const result = Array.from({ length: teamCount }, (_, i) => ({ heading: customLabels[i] || `Team ${i + 1}`, items: [] }));
        // Deal in round-robin so sizes differ by at most one, then rotate who gets extras on regroup.
        names.forEach((name, i) => result[i % teamCount].items.push(name));
        groups = result;
        setStatus(root, `${names.length} names assigned across ${teamCount} teams. Sizes differ by no more than one person.`);
      } else if (mode === 'pairs') {
        const names = readNames(root, { max: 2000 });
        const groupSize = integerField(root, 'size', 'Group size', 2, 6);
        const oddMode = fieldVal(root, 'odd', 'trio');
        const avoidKey = `spinpickr:pair-history:${location.pathname}`;
        const avoidRecent = checked(root, 'avoidRecent');
        let recentPairs = [];
        try { recentPairs = JSON.parse(localStorage.getItem(avoidKey) || '[]'); } catch (_) {}
        const pairKey = (arr) => arr.slice().sort((a, b) => a.localeCompare(b)).join(' + ').toLowerCase();
        const seen = new Set(recentPairs);
        let bestGroups = null, bestPenalty = Infinity;
        for (let attempt = 0; attempt < (avoidRecent ? 90 : 1); attempt++) {
          let remaining = shuffle(names);
          const candidate = [];
          if (remaining.length % groupSize !== 0 && oddMode === 'trio' && remaining.length >= groupSize + 1) {
            // Spread extras into groups of groupSize+1 rather than leaving unpaired people.
          }
          while (remaining.length) {
            if (remaining.length < groupSize && oddMode === 'trio' && candidate.length) {
              candidate[candidate.length - 1].items.push(...remaining);
              remaining = [];
              break;
            }
            const take = remaining.length < groupSize && oddMode === 'trio' ? remaining.length : Math.min(groupSize, remaining.length);
            candidate.push({ heading: '', items: remaining.splice(0, take) });
          }
          const realGroups = candidate.filter((g) => g.items.length);
          const penalty = realGroups.reduce((sum, g) => sum + (seen.has(pairKey(g.items)) ? 1 : 0), 0);
          if (penalty < bestPenalty) { bestPenalty = penalty; bestGroups = realGroups; if (penalty === 0) break; }
        }
        bestGroups.forEach((g, i) => {
          const isOdd = g.items.length !== groupSize;
          g.heading = isOdd ? (g.items.length === 1 ? 'Unpaired' : `Overflow group (${g.items.length})`) : `${groupSize === 2 ? 'Pair' : 'Group'} ${i + 1}`;
        });
        groups = bestGroups;
        if (avoidRecent) {
          const keys = bestGroups.filter((g) => g.items.length > 1).map((g) => pairKey(g.items));
          try { localStorage.setItem(avoidKey, JSON.stringify(Array.from(new Set([...keys, ...recentPairs])).slice(0, 400))); } catch (_) {}
        }
        setStatus(root, `${names.length} names randomized into ${groups.length} groups${avoidRecent ? ` · ${bestPenalty} repeated group${bestPenalty === 1 ? '' : 's'} from recent rounds` : ''}.`);
      } else if (mode === 'order') {
        const items = shuffle(readNames(root, { max: 5000 }));
        groups = [{ heading: 'Random order', items, ordered: true }];
        setStatus(root, `${items.length} items shuffled. Copy numbered order, download CSV or shuffle again.`);
      } else if (mode === 'numbers') {
        const min = integerField(root, 'min', 'Minimum', -1000000000, 1000000000);
        const max = integerField(root, 'max', 'Maximum', -1000000000, 1000000000);
        const quantity = integerField(root, 'quantity', 'Number of results', 1, 1000);
        const step = Math.max(1, integerField(root, 'step', 'Step interval', 1, 1000000));
        if (min > max) throw new Error('Minimum must be less than or equal to maximum.');
        const countInSeq = Math.floor((max - min) / step) + 1;
        if (countInSeq > 10000000) throw new Error('That range and step create over 10 million values. Narrow the range or increase the step.');
        const excluded = new Set((fieldVal(root, 'exclude', '').match(/-?\d+/g) || []).map(Number));
        const allowed = [];
        if (excluded.size) {
          for (let i = 0; i < countInSeq; i++) { const v = min + i * step; if (!excluded.has(v)) allowed.push(v); }
        }
        const poolSize = excluded.size ? allowed.length : countInSeq;
        const valueAt = (idx) => excluded.size ? allowed[idx] : (min + idx * step);
        if (poolSize < 1) throw new Error('All numbers in that range were excluded.');
        const unique = checked(root, 'unique');
        if (unique && quantity > poolSize) throw new Error(`Only ${poolSize} numbers are available in that range. Reduce quantity or turn off unique.`);
        const values = [];
        if (unique) {
          if (poolSize <= 200000) {
            const arr = Array.from({ length: poolSize }, (_, i) => i);
            for (let i = 0; i < quantity; i++) { const j = i + randomInt(poolSize - i); [arr[i], arr[j]] = [arr[j], arr[i]]; values.push(valueAt(arr[i])); }
          } else {
            const chosen = new Set();
            while (chosen.size < quantity) chosen.add(randomInt(poolSize));
            chosen.forEach((idx) => values.push(valueAt(idx)));
          }
        } else for (let i = 0; i < quantity; i++) values.push(valueAt(randomInt(poolSize)));
        const sortMode = fieldVal(root, 'sort', 'draw');
        if (sortMode === 'asc') values.sort((a, b) => a - b);
        if (sortMode === 'desc') values.sort((a, b) => b - a);
        groups = [{ heading: 'Random number' + (quantity === 1 ? '' : 's'), items: values.map(String), ordered: quantity > 1 }];
        setStatus(root, `${quantity} result${quantity === 1 ? '' : 's'} from ${min} to ${max} (step ${step})${unique ? ', no repeats' : ''}.`);
      } else if (mode === 'dates') {
        const from = fieldVal(root, 'from'), to = fieldVal(root, 'to');
        const start = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`);
        const quantity = integerField(root, 'quantity', 'Number of dates', 1, 500);
        if (!from || !to || !Number.isFinite(start) || !Number.isFinite(end)) throw new Error('Choose a valid start date and end date.');
        if (start > end) throw new Error('Start date must be on or before the end date.');
        const dayCount = Math.floor((end - start) / DAY_MS) + 1;
        if (dayCount > 36500) throw new Error('Please choose a date range of up to 100 years.');
        const dayFilter = fieldVal(root, 'days', 'all');
        const offsets = [];
        for (let d = 0; d < dayCount; d++) {
          if (dayFilter === 'all') offsets.push(d);
          else {
            const dow = new Date(start + d * DAY_MS).getUTCDay();
            if (dayFilter === 'weekdays' && dow >= 1 && dow <= 5) offsets.push(d);
            if (dayFilter === 'weekends' && (dow === 0 || dow === 6)) offsets.push(d);
          }
        }
        const unique = checked(root, 'unique');
        if (!offsets.length) throw new Error('That range contains no matching weekdays/weekends.');
        if (unique && quantity > offsets.length) throw new Error(`Only ${offsets.length} matching days exist in this range.`);
        const pool = unique ? shuffle(offsets).slice(0, quantity) : Array.from({ length: quantity }, () => offsets[randomInt(offsets.length)]);
        const fmt = fieldVal(root, 'format', 'iso');
        const dates = pool.map((offset) => {
          const dt = new Date(start + offset * DAY_MS);
          if (fmt === 'us') return `${String(dt.getUTCMonth() + 1).padStart(2, '0')}/${String(dt.getUTCDate()).padStart(2, '0')}/${dt.getUTCFullYear()}`;
          if (fmt === 'long') return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(dt);
          return dt.toISOString().slice(0, 10);
        });
        groups = [{ heading: 'Random date' + (quantity === 1 ? '' : 's'), items: dates }];
        setStatus(root, `${quantity} date${quantity === 1 ? '' : 's'} selected from ${offsets.length} matching days in the inclusive range.`);
      } else if (mode === 'namepicker') {
        const dedupe = checked(root, 'dedupe');
        const rawLines = fieldVal(root, 'names').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        let list = rawLines.map((line) => {
          const m = line.match(/^(.*?)\s*\|\s*(\d+(?:\.\d+)?)$/);
          if (m && Number(m[2]) > 0) return { text: m[1].trim(), weight: Number(m[2]) };
          return { text: line, weight: 1 };
        }).filter((x) => x.text);
        if (dedupe) {
          const seen = new Set();
          list = list.filter((x) => { const k = x.text.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
        }
        if (list.length < 1) throw new Error('Enter at least one name to draw.');
        const quantity = integerField(root, 'quantity', 'Number of winners', 1, Math.min(100, list.length));
        const winners = weightedSampleWithoutReplacement(list, quantity);
        const stamp = new Date();
        const payload = JSON.stringify({ winners, poolSize: rawLines.length, eligibleUnique: list.length, timestamp: stamp.toISOString(), rng: 'CSPRNG (crypto.getRandomValues) + rejection sampling' });
        groups = [{ heading: quantity === 1 ? 'Winner drawn' : `${quantity} winners (draw order)`, items: winners, ordered: quantity > 1 }];
        setResults(root, groups);
        const hash = awaitHashInto(payload, root);
        setStatus(root, `${quantity} winner${quantity === 1 ? '' : 's'} picked from ${list.length} eligible name${list.length === 1 ? '' : 's'} without repeats.`);
        const note = document.createElement('p');
        note.className = 'tool-note';
        note.style.gridColumn = '1 / -1';
        note.textContent = 'Local draw record integrity fingerprint (SHA-256): computing…';
        const output = $('[data-output]', root);
        if (output) output.append(note);
        hash.then((hex) => { note.textContent = `Draw time: ${stamp.toISOString()} · SHA-256 record fingerprint: ${hex.slice(0, 32)}… (full fingerprint included in CSV/JSON export)`; });
        root.dataset.receipt = JSON.stringify({ winners, timestamp: stamp.toISOString(), source: payload, note: 'Fingerprint confirms record integrity; it is not proof of advance commitment or regulated certification.' }, null, 2);
        return true;
      } else if (mode === 'giveaway') {
        const raw = fieldVal(root, 'names').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const keyword = fieldVal(root, 'keyword', '').trim().toLowerCase();
        const past = fieldVal(root, 'excludeNames', '').split(/\r?\n|,/).map((s) => s.trim().toLowerCase()).filter(Boolean);
        const pastSet = new Set(past);
        const dedupe = checked(root, 'dedupe');
        const seen = new Set();
        let filteredKeyword = 0, filteredPast = 0, filteredDupes = 0;
        const eligible = [];
        raw.forEach((entry) => {
          const key = entry.toLowerCase();
          if (keyword && !key.includes(keyword)) { filteredKeyword++; return; }
          const username = key.split(/\s+/)[0].replace(/^@/, '');
          if (pastSet.has(key) || pastSet.has(username)) { filteredPast++; return; }
          if (dedupe && seen.has(key)) { filteredDupes++; return; }
          seen.add(key);
          eligible.push(entry);
        });
        const winnersCount = integerField(root, 'quantity', 'Number of winners', 1, 50);
        const backupCount = integerField(root, 'backups', 'Backup winners', 0, 25);
        const totalNeeded = winnersCount + backupCount;
        if (!eligible.length) throw new Error('No eligible entries remain after your filters. Check keyword or exclusion list.');
        if (totalNeeded > eligible.length) throw new Error(`Only ${eligible.length} unique eligible entries remain; reduce winners + backups to ${eligible.length} or fewer.`);
        const drawn = shuffle(eligible).slice(0, totalNeeded);
        const winners = drawn.slice(0, winnersCount), backups = drawn.slice(winnersCount);
        groups = [{ heading: winnersCount === 1 ? 'Giveaway winner' : `${winnersCount} giveaway winners`, items: winners, ordered: true }];
        if (backups.length) groups.push({ heading: 'Backup winners (in order)', items: backups, ordered: true });
        const meta = `Total lines pasted: ${raw.length} | Eligible after filters: ${eligible.length} | Removed duplicates: ${filteredDupes} | Keyword filtered: ${filteredKeyword} | Past/excluded filtered: ${filteredPast} | Draw time (UTC): ${new Date().toISOString()}`;
        setResults(root, groups, meta);
        const stats = document.createElement('p');
        stats.className = 'tool-note';
        stats.style.gridColumn = '1 / -1';
        stats.textContent = `${raw.length} lines pasted → ${eligible.length} eligible entries (${filteredDupes} duplicate${filteredDupes === 1 ? '' : 's'}, ${filteredKeyword} keyword mismatch${filteredKeyword === 1 ? '' : 'es'}, ${filteredPast} previously excluded removed). Processed locally in your browser.`;
        $('[data-output]', root).append(stats);
        setStatus(root, `Picked ${winners.length} winner${winners.length === 1 ? '' : 's'}${backups.length ? ` + ${backups.length} backups` : ''} fairly using CSPRNG.`);
        return true;
      } else if (mode === 'letters') {
        const mode = fieldVal(root, 'letterMode', 'all');
        let pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        if (mode === 'vowels') pool = 'AEIOU'.split('');
        else if (mode === 'consonants') pool = 'BCDFGHJKLMNPQRSTVWXYZ'.split('');
        else if (mode === 'range') {
          const a = (fieldVal(root, 'minLetter', 'A') || 'A').trim().toUpperCase().charCodeAt(0);
          const b = (fieldVal(root, 'maxLetter', 'Z') || 'Z').trim().toUpperCase().charCodeAt(0);
          if (!(a >= 65 && a <= 90 && b >= 65 && b <= 90) || a > b) throw new Error('Choose a valid A–Z range, with start letter before end letter.');
          pool = Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i));
        } else if (mode === 'custom') {
          pool = Array.from(new Set((fieldVal(root, 'custom', '').toUpperCase().match(/[A-Z]/g) || [])));
          if (!pool.length) throw new Error('Enter custom letters from A to Z, such as ABCXYZ.');
        }
        const quantity = integerField(root, 'quantity', 'Number of letters', 1, 500);
        const unique = checked(root, 'unique');
        if (unique && quantity > pool.length) throw new Error(`Only ${pool.length} letters are in this set. Turn off no-repeat or lower the quantity.`);
        const picked = unique ? shuffle(pool).slice(0, quantity) : Array.from({ length: quantity }, () => pool[randomInt(pool.length)]);
        const casing = fieldVal(root, 'casing', 'upper');
        const formatted = picked.map((l) => casing === 'lower' ? l.toLowerCase() : l);
        groups = [{ heading: quantity === 1 ? 'Random letter' : `${quantity} random letters`, items: formatted }];
        setResults(root, groups);
        setStatus(root, `Picked ${quantity} letter${quantity === 1 ? '' : 's'} from ${pool.length} possible letter${pool.length === 1 ? '' : 's'} (${mode === 'all' ? 'full alphabet' : mode}).`);
      }
      if (!groups.length) return false;
      setResults(root, groups);
      return true;
    } catch (error) { showError(root, error); return false; }
  }

  async function awaitHashInto(payload, root) {
    const hex = await sha256Hex(payload);
    root.dataset.receiptHash = hex;
    root.dataset.csvExtra = JSON.stringify({ fingerprint_sha256: hex, generated_at: new Date().toISOString() });
    return hex;
  }

  /* ---------- Color generator ---------- */
  const lockedColors = new Map(); // index -> hex
  const hslToHex = (h, s, l) => {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hexToHsl(hex) {
    let [r, g, b] = hexToRgb(hex).map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; default: h = (r - g) / d + 4; }
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function relativeLum(hex) {
    const rgb = hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  const contrastRatio = (h1, h2) => {
    const a = relativeLum(h1), b = relativeLum(h2);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };

  function randomColorHex(mood) {
    const h = randomInt(360), r = (a, b) => a + randomInt(b - a + 1);
    if (mood === 'pastel') return hslToHex(h, r(58, 86), r(77, 88));
    if (mood === 'vibrant') return hslToHex(h, r(82, 100), r(48, 62));
    if (mood === 'warm') return hslToHex(r(0, 62) + (randomInt(2) ? 0 : 330), r(72, 96), r(50, 66));
    if (mood === 'cool') return hslToHex(r(168, 265), r(55, 92), r(44, 68));
    if (mood === 'dark') return hslToHex(h, r(35, 88), r(18, 34));
    if (mood === 'neon') return hslToHex(h, r(90, 100), r(56, 66));
    return hslToHex(h, r(45, 96), r(38, 72));
  }

  function generateColors(root) {
    clearOutput(root);
    const mood = fieldVal(root, 'mood', 'random');
    const harmony = fieldVal(root, 'harmony', 'none');
    const count = integerField(root, 'quantity', 'Number of colors', 1, 12);
    const offsets = { none: null, complementary: [0, 180], analogous: [0, 28, -28, 56, -56, 84], triadic: [0, 120, 240], tetradic: [0, 90, 180, 270] }[harmony] || null;
    const baseHex = randomColorHex(mood);
    const baseHsl = hexToHsl(baseHex);
    const colors = [];
    for (let i = 0; i < count; i++) {
      if (lockedColors.has(i)) { colors.push(lockedColors.get(i)); continue; }
      if (offsets && offsets.length) {
        const off = offsets[i % offsets.length] + (i >= offsets.length ? (Math.floor(i / offsets.length) * 12 - 12) : 0);
        const satAdjust = harmony === 'analogous' ? ((i % 2) ? -6 : 4) : 0;
        colors.push(hslToHex(baseHsl.h + off, Math.max(25, Math.min(96, baseHsl.s + satAdjust)), Math.max(20, Math.min(86, baseHsl.l + ((i % 3) - 1) * 6))));
      } else colors.push(randomColorHex(mood));
    }
    root._currentColors = colors;
    const output = $('[data-output]', root);
    const grid = document.createElement('div');
    grid.className = 'palette-grid';
    colors.forEach((hex, i) => {
      const card = document.createElement('div');
      card.className = 'swatch-card';
      const fill = document.createElement('div');
      fill.className = 'swatch-fill';
      fill.style.backgroundColor = hex;
      const lock = document.createElement('button');
      lock.type = 'button';
      lock.className = 'swatch-lock';
      lock.textContent = lockedColors.has(i) ? 'Locked' : 'Lock';
      lock.setAttribute('aria-pressed', String(lockedColors.has(i)));
      lock.title = 'Lock this color when generating again';
      lock.addEventListener('click', () => {
        if (lockedColors.has(i)) lockedColors.delete(i); else lockedColors.set(i, hex);
        generateColors(root);
      });
      fill.append(lock);
      const meta = document.createElement('div');
      meta.className = 'swatch-meta';
      const [r, g, b] = hexToRgb(hex);
      const hsl = hexToHsl(hex);
      const vals = [[`HEX ${hex}`, hex], [`RGB ${r}, ${g}, ${b}`, `rgb(${r}, ${g}, ${b})`], [`HSL ${hsl.h}, ${hsl.s}%, ${hsl.l}%`, `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`]];
      vals.forEach(([label, value]) => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.textContent = label; btn.title = 'Click to copy';
        btn.addEventListener('click', () => window.spCopy(value, `${value} copied.`));
        meta.append(btn);
      });
      card.append(fill, meta);
      grid.append(card);
    });
    output.append(grid);
    const cBlack = contrastRatio(colors[0], '#181816'), cWhite = contrastRatio(colors[0], '#FFFFFF');
    root.dataset.copyText = `Colors: ${colors.join(', ')}\nCSS: ${colors.map((c, i) => `--color-${i + 1}: ${c};`).join(' ')}\nFirst swatch contrast — on #181816: ${cBlack.toFixed(2)}:1, on #FFFFFF: ${cWhite.toFixed(2)}:1`;
    $$('[data-copy], [data-csv], [data-export-receipt]', root).forEach((b) => { b.disabled = false; });
    const summary = document.createElement('p');
    summary.className = 'tool-note';
    summary.style.gridColumn = '1 / -1';
    summary.style.marginTop = '8px';
    summary.textContent = `Palette CSS ready to copy · First color contrast: ${cBlack.toFixed(2)}:1 vs dark ink (${cBlack >= 4.5 ? 'WCAG AA pass' : 'large text only'}) and ${cWhite.toFixed(2)}:1 vs white (${cWhite >= 4.5 ? 'WCAG AA pass' : 'low contrast'}).`;
    output.append(summary);
    setStatus(root, `${colors.length}-color ${harmony !== 'none' ? harmony + ' ' : ''}palette generated. Click any value to copy it.`);
  }

  function downloadPalettePng(root) {
    const colors = root._currentColors || [];
    if (!colors.length) return;
    const c = document.createElement('canvas');
    c.width = 1400; c.height = 760;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f9f8f0'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#181816'; ctx.font = '700 46px sans-serif'; ctx.fillText('SpinPickr Color Palette', 54, 76);
    const w = (c.width - 108) / colors.length;
    colors.forEach((hex, i) => {
      ctx.fillStyle = hex; ctx.fillRect(54 + i * w, 120, w, 470);
      ctx.strokeStyle = '#181816'; ctx.lineWidth = 2; ctx.strokeRect(54 + i * w, 120, w, 470);
      ctx.fillStyle = '#181816'; ctx.font = '700 25px monospace'; ctx.fillText(hex, 54 + i * w + 14, 642);
      ctx.font = '16px sans-serif'; ctx.fillText(`Color ${i + 1}`, 54 + i * w + 14, 675);
    });
    c.toBlob((blob) => { if (blob) window.spDownload('spinpickr-palette.png', blob, 'image/png'); });
  }

  /* ---------- Coin flip ---------- */
  const coinStats = { heads: 0, tails: 0, streakSide: '', streak: 0, bestStreak: 0, history: [] };
  function runCoinFlip(root) {
    const qty = integerField(root, 'quantity', 'Coins to flip', 1, 100);
    const hLabel = (fieldVal(root, 'headsLabel', 'Heads').trim() || 'Heads');
    const tLabel = (fieldVal(root, 'tailsLabel', 'Tails').trim() || 'Tails');
    const sound = checked(root, 'coinSound');
    const disc = $('#coinDisc', root);
    const results = [];
    for (let i = 0; i < qty; i++) {
      const isHeads = randomInt(2) === 0;
      const side = isHeads ? 'heads' : 'tails';
      coinStats[side]++;
      if (coinStats.streakSide === side) coinStats.streak++; else { coinStats.streakSide = side; coinStats.streak = 1; }
      coinStats.bestStreak = Math.max(coinStats.bestStreak, coinStats.streak);
      results.push(isHeads ? hLabel : tLabel);
    }
    coinStats.history = [...results.reverse(), ...coinStats.history].slice(0, 40);
    const lastShown = results[results.length - 1];
    if (disc) {
      disc.classList.remove('is-flipping');
      void disc.offsetWidth;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) disc.classList.add('is-flipping');
      disc.textContent = lastShown;
      disc.setAttribute('aria-label', `Coin result: ${lastShown}`);
    }
    if (sound) playChime('win');
    const tally = $('#coinTally', root);
    if (tally) {
      tally.innerHTML = `<span class="tally-pill">${escapeHtml(hLabel)}: ${coinStats.heads}</span><span class="tally-pill">${escapeHtml(tLabel)}: ${coinStats.tails}</span><span class="tally-pill">Current streak: ${coinStats.streak} (${escapeHtml(coinStats.streakSide || '—')})</span><span class="tally-pill">Best streak: ${coinStats.bestStreak}</span>`;
    }
    clearOutput(root);
    groupsCoin(root, qty, results, hLabel, tLabel);
    setStatus(root, qty === 1 ? `Result: ${lastShown}` : `${qty} coins flipped: ${results.filter((r) => r === hLabel).length} ${hLabel}, ${results.filter((r) => r === tLabel).length} ${tLabel}.`);
  }
  function escapeHtml(str) { return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function groupsCoin(root, qty, results, hLabel, tLabel) {
    const groups = [{ heading: qty === 1 ? 'Coin result' : `${qty} coin flips`, items: results }];
    setResults(root, groups);
    root.dataset.copyText = `${root.dataset.copyText}\nSession tally — ${hLabel}: ${coinStats.heads}, ${tLabel}: ${coinStats.tails}`;
  }

  /* ---------- Dice roller ---------- */
  function runDice(root) {
    const sides = integerField(root, 'sides', 'Number of sides', 2, 1000);
    const count = integerField(root, 'diceCount', 'Number of dice', 1, 40);
    const mod = integerField(root, 'modifier', 'Modifier', -9999, 9999);
    const rollMode = fieldVal(root, 'rollMode', 'normal');
    const rollSet = () => Array.from({ length: count }, () => 1 + randomInt(sides));
    let rolls = rollSet(), otherRolls = null, chosenLabel = '';
    if (rollMode !== 'normal') {
      const a = rolls.reduce((x, y) => x + y, 0), bRolls = rollSet(), b = bRolls.reduce((x, y) => x + y, 0);
      const takeA = rollMode === 'advantage' ? a >= b : a <= b;
      otherRolls = takeA ? bRolls : rolls;
      rolls = takeA ? rolls : bRolls;
      chosenLabel = rollMode === 'advantage' ? 'Advantage (kept higher roll)' : 'Disadvantage (kept lower roll)';
    }
    const sum = rolls.reduce((x, y) => x + y, 0);
    const total = sum + mod;
    const tray = $('#diceTray', root);
    clearOutput(root);
    if (tray) {
      tray.replaceChildren();
      rolls.forEach((v, i) => {
        const d = document.createElement('div');
        d.className = `die-tile${sides === 20 ? ' d20' : ''}`;
        d.textContent = v;
        d.setAttribute('aria-label', `Die ${i + 1}: ${v}`);
        tray.append(d);
      });
      requestAnimationFrame(() => $$('.die-tile', tray).forEach((d) => d.classList.add('is-rolling')));
    }
    const items = [`Dice values: ${rolls.join(' + ') || '0'}`, `Dice sum: ${sum}`, `Modifier: ${mod >= 0 ? '+' : ''}${mod}`, `Final total: ${total}`];
    if (otherRolls) items.push(`Discarded ${rollMode} roll: ${otherRolls.join(' + ')}`);
    setResults(root, [{ heading: `${count}d${sides}${mod ? (mod > 0 ? `+${mod}` : mod) : ''} roll`, items }]);
    if (checked(root, 'diceSound')) playChime('tick');
    root._lastDiceCsv = [['roll', 'die_values', 'sum', 'modifier', 'total'], ['1', rolls.join('+'), sum, mod, total]];
    setStatus(root, `Total: ${total} (${rolls.join(' + ')}${mod ? ` ${mod > 0 ? '+' : '−'} ${Math.abs(mod)}` : ''})${chosenLabel ? ' · ' + chosenLabel : ''}.`);
  }

  /* ---------- Password generator ---------- */
  const WORDS = ('amber anchor apple arbor arrow atlas autumn badge bamboo banner basil beacon birch breeze brook butter cactus candle canyon cedar cherry circle citrus clover cobalt comet compass copper coral cotton crescent cricket crystal daisy dawn delta desert drifter ember falcon feather fern field fjord forest fox galaxy garden ginger glacier harbor harvest hazel hillside honey horizon island ivory jasmine juniper kelp lagoon lantern laurel lemon lilac lotus maple marble meadow mesa mint monsoon moss mountain nectar nova ocean olive onyx opal orange orchid osprey palm panda papaya pebble peony pepper pine planet plum pond prairie prism quartz quiver rain raven reef ridge river robin rocket rowan saddle sage sand sapphire savanna sequoia shadow shell silver sky slate snow solar sparrow spring spruce star summit sunset thunder timber topaz trail tulip tundra valley velvet violet volcano walnut wave willow winter wren zephyr').split(/\s+/);
  function generatePassword(root, announce = true) {
    clearOutput(root);
    try {
      const mode = fieldVal(root, 'pwMode', 'password');
      let result = '', entropyBits = 0, label = '';
      if (mode === 'passphrase') {
        const words = integerField(root, 'wordCount', 'Number of words', 3, 8);
        const sep = fieldVal(root, 'separator', '-') || '-';
        const chosen = Array.from({ length: words }, () => {
          let w = WORDS[randomInt(WORDS.length)];
          if (randomInt(2) === 0) w = w.charAt(0).toUpperCase() + w.slice(1);
          if (checked(root, 'passNumbers')) w += randomInt(10);
          return w;
        });
        result = chosen.join(sep);
        entropyBits = words * Math.log2(WORDS.length * 2 * (checked(root, 'passNumbers') ? 10 : 1));
        label = `${words}-word passphrase`;
      } else {
        const length = integerField(root, 'length', 'Password length', 8, 64);
        const sets = [];
        if (checked(root, 'upper')) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
        if (checked(root, 'lower')) sets.push('abcdefghijkmnopqrstuvwxyz');
        if (checked(root, 'numbers')) sets.push('23456789');
        if (checked(root, 'symbols')) sets.push('!@#$%^&*()-_=+[]{};:,.?~');
        const ambiguous = '0O1lI|`"\'';
        const pools = sets.map((s) => checked(root, 'excludeAmbiguous') ? Array.from(s).filter((c) => !ambiguous.includes(c)).join('') : s).filter(Boolean);
        if (!pools.length) throw new Error('Select at least one character type (uppercase, lowercase, numbers or symbols).');
        if (length < pools.length) throw new Error(`Length must be at least ${pools.length} so every selected character type is included.`);
        const fullPool = pools.join('');
        const chars = pools.map((p) => p.charAt(randomInt(p.length)));
        while (chars.length < length) chars.push(fullPool.charAt(randomInt(fullPool.length)));
        const shuffled = shuffle(chars);
        result = shuffled.join('');
        entropyBits = length * Math.log2(fullPool.length);
        label = `${length}-character password`;
      }
      const outInput = $('#passwordOutput', root);
      if (outInput) outInput.value = result;
      root.dataset.copyText = result;
      const fill = $('#pwStrengthFill', root);
      const text = $('#pwStrengthText', root);
      const pct = Math.max(6, Math.min(100, Math.round(entropyBits / 1.28)));
      let strength = 'Moderate', color = '#f6c92f';
      if (entropyBits >= 100) { strength = 'Very strong'; color = '#3f965b'; }
      else if (entropyBits >= 80) { strength = 'Strong'; color = '#5aa46f'; }
      else if (entropyBits >= 60) { strength = 'Good'; color = '#d4a817'; }
      else { strength = 'Weak for sensitive accounts'; color = '#c73e2f'; }
      if (fill) { fill.style.width = pct + '%'; fill.style.backgroundColor = color; }
      const guesses = Math.pow(2, Math.min(entropyBits, 1024));
      const secondsAt10B = guesses / 1e10;
      let crackText = '';
      if (secondsAt10B > 31557600 * 1e9) crackText = 'far beyond billions of years';
      else if (secondsAt10B > 31557600 * 1e6) crackText = 'millions of years';
      else if (secondsAt10B > 31557600) crackText = `about ${(secondsAt10B / 31557600).toFixed(1)} years`;
      else if (secondsAt10B > 3600) crackText = `about ${(secondsAt10B / 3600).toFixed(1)} hours`;
      else crackText = 'under an hour';
      if (text) text.textContent = `${strength} · ~${Math.round(entropyBits)} bits entropy · Brute-force estimate at 10 billion guesses/sec: ${crackText} (offline attack estimate only; always use a unique password per site).`;
      const lenRange = field(root, 'length');
      if (lenRange) lenRange.disabled = mode === 'passphrase';
      $$('[data-copy]', root).forEach((b) => { b.disabled = false; });
      if (announce) setStatus(root, `${label} generated locally with crypto.getRandomValues. Not sent or saved anywhere.`);
    } catch (error) { showError(root, error); }
  }

  /* ---------- Image picker ---------- */
  const imagePool = [];
  let imageSeq = 1;
  function renderImageGrid(root) {
    const grid = $('#imagePreviewGrid', root);
    const counter = $('#imagePoolCount', root);
    if (counter) counter.textContent = `${imagePool.length} image${imagePool.length === 1 ? '' : 's'} ready`;
    if (!grid) return;
    grid.replaceChildren();
    imagePool.slice(0, 120).forEach((img) => {
      const fig = document.createElement('figure');
      fig.className = 'image-thumb';
      fig.style.margin = '0';
      const el = document.createElement('img');
      el.src = img.src; el.alt = img.name; el.loading = 'lazy';
      const cap = document.createElement('figcaption');
      cap.textContent = img.name;
      const rm = document.createElement('button');
      rm.type = 'button'; rm.textContent = '×'; rm.title = `Remove ${img.name}`; rm.setAttribute('aria-label', `Remove ${img.name}`);
      rm.addEventListener('click', () => {
        const idx = imagePool.findIndex((x) => x.id === img.id);
        if (idx >= 0) imagePool.splice(idx, 1);
        renderImageGrid(root);
      });
      fig.append(el, rm, cap);
      grid.append(fig);
    });
  }
  function addImageFiles(root, files) {
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type));
    if (!list.length) return;
    let pending = list.slice(0, 60).length;
    const done = () => { pending--; if (pending === 0) { renderImageGrid(root); setStatus(root, `${imagePool.length} local image(s) loaded. Nothing is uploaded.`); } };
    list.slice(0, 60).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawSrc = String(reader.result || '');
        const im = new Image();
        im.onload = () => {
          try {
            const maxSide = 900;
            const scale = Math.min(1, maxSide / Math.max(im.width || maxSide, im.height || maxSide));
            if (scale < 1) {
              const c = document.createElement('canvas');
              c.width = Math.round(im.width * scale); c.height = Math.round(im.height * scale);
              c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
              imagePool.push({ id: imageSeq++, name: file.name, src: c.toDataURL('image/jpeg', 0.88) });
            } else imagePool.push({ id: imageSeq++, name: file.name, src: rawSrc });
          } catch (_) { imagePool.push({ id: imageSeq++, name: file.name, src: rawSrc }); }
          done();
        };
        im.onerror = () => done();
        im.src = rawSrc;
      };
      reader.onerror = () => done();
      reader.readAsDataURL(file);
    });
  }
  function runImagePicker(root) {
    clearOutput(root);
    if (!imagePool.length) { showError(root, new Error('Add at least one image (upload files, drag & drop, or add an image URL) first.')); return; }
    const qty = integerField(root, 'quantity', 'Number of images to pick', 1, 24);
    const unique = checked(root, 'unique');
    if (unique && qty > imagePool.length) { showError(root, new Error(`You only have ${imagePool.length} image(s). Lower the pick count or turn off no-repeat.`)); return; }
    const winners = [];
    if (unique) winners.push(...shuffle(imagePool).slice(0, qty));
    else for (let i = 0; i < qty; i++) winners.push(imagePool[randomInt(imagePool.length)]);

    const out = $('[data-output]', root);
    const wrap = document.createElement('div');
    wrap.className = 'winner-gallery';
    winners.forEach((w, idx) => {
      const card = document.createElement('div');
      card.className = 'winner-photo-card';
      const image = document.createElement('img');
      image.src = imagePool[(idx * 7) % imagePool.length].src;
      image.alt = 'Randomly selected candidate';
      const label = document.createElement('div');
      label.textContent = `Pick ${idx + 1}`;
      card.append(image, label);
      wrap.append(card);
      const rounds = 10 + idx * 3;
      let step = 0;
      const timer = setInterval(() => {
        step++;
        if (step >= rounds) {
          clearInterval(timer);
          image.src = w.src; image.alt = `Winner: ${w.name}`;
          label.textContent = `${idx + 1}. ${w.name}`;
        } else {
          image.src = imagePool[randomInt(imagePool.length)].src;
        }
      }, 45);
    });
    out.append(wrap);
    root.dataset.copyText = winners.map((w, i) => `${i + 1}. ${w.name}`).join('\n');
    $$('[data-copy]', root).forEach((b) => { b.disabled = false; });
    root._winnerImages = winners;
    setStatus(root, `Selected ${winners.length} random image${winners.length === 1 ? '' : 's'}${unique ? ' without repeats' : ''}.`);
  }

  /* ---------- Shared form binding ---------- */
  document.querySelectorAll('form[data-tool]').forEach((root) => {
    // Add CSV download beside Copy when a results output exists.
    const copyBtn = $('[data-copy]', root);
    if (copyBtn && !$('[data-csv]', root) && !['password', 'color', 'imagepicker'].includes(root.dataset.tool)) {
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button'; csvBtn.className = 'btn ghost'; csvBtn.dataset.csv = ''; csvBtn.disabled = true; csvBtn.textContent = 'Download CSV';
      copyBtn.after(csvBtn);
    }

    root.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = root.dataset.tool;
      if (mode === 'color') generateColors(root);
      else if (mode === 'coin') runCoinFlip(root);
      else if (mode === 'dice') runDice(root);
      else if (mode === 'password') generatePassword(root, true);
      else if (mode === 'imagepicker') runImagePicker(root);
      else generateStandard(root);
    });

    root.addEventListener('click', async (e) => {
      const copy = e.target.closest('[data-copy]');
      if (copy && !copy.disabled) {
        if (root.dataset.tool === 'password') {
          await window.spCopy(root.dataset.copyText || '', 'Password copied. Store it in a password manager.');
        } else if (root.dataset.tool === 'color') {
          await window.spCopy(root.dataset.copyText || '', 'Palette codes copied.');
        } else await window.spCopy(root.dataset.copyText || '', 'Results copied to clipboard.');
        return;
      }
      const csv = e.target.closest('[data-csv]');
      if (csv && !csv.disabled) {
        if (root._lastDiceCsv) downloadCSV(root, root._lastDiceCsv);
        else downloadCSV(root);
        return;
      }
      const setFieldBtn = e.target.closest('[data-set-field]');
      if (setFieldBtn) {
        const targetField = field(root, setFieldBtn.dataset.setField);
        if (targetField) {
          if (targetField.type === 'checkbox') targetField.checked = setFieldBtn.dataset.value === 'true';
          else targetField.value = setFieldBtn.dataset.value;
        }
        return;
      }
      const preset = e.target.closest('[data-preset-range]');
      if (preset) {
        const [min, max] = preset.dataset.presetRange.split(':').map(Number);
        if (field(root, 'min')) field(root, 'min').value = min;
        if (field(root, 'max')) field(root, 'max').value = max;
        if (field(root, 'quantity')) field(root, 'quantity').value = preset.dataset.presetQty || field(root, 'quantity').value;
        $$('.preset-chip', root).forEach((b) => b.classList.toggle('active', b === preset));
        generateStandard(root);
        return;
      }
      const sidePreset = e.target.closest('[data-dice-sides]');
      if (sidePreset) {
        if (field(root, 'sides')) field(root, 'sides').value = sidePreset.dataset.diceSides;
        $$('[data-dice-sides]', root).forEach((b) => b.classList.toggle('active', b === sidePreset));
        runDice(root);
        return;
      }
      if (e.target.closest('[data-reset-coin]')) {
        coinStats.heads = 0; coinStats.tails = 0; coinStats.streak = 0; coinStats.bestStreak = 0; coinStats.streakSide = ''; coinStats.history = [];
        $('#coinDisc', root).textContent = 'Flip me';
        $('#coinTally', root).innerHTML = '<span class="tally-pill">Heads: 0</span><span class="tally-pill">Tails: 0</span><span class="tally-pill">Streak: 0</span>';
        clearOutput(root);
        setStatus(root, 'Tally reset. Ready for a fresh flip.');
        return;
      }
      if (e.target.closest('[data-fill-sample]')) {
        const targetId = e.target.closest('[data-fill-sample]').dataset.fillSample || 'teamNames';
        const target = document.getElementById(targetId);
        if (target) {
          target.value = ['Aarav', 'Maya', 'Liam', 'Priya', 'Noah', 'Zoe', 'Arjun', 'Sofia', 'Ethan', 'Ananya', 'Lucas', 'Meera', 'Oliver', 'Diya', 'Leo', 'Kavya', 'Mia', 'Rohan', 'Emma', 'Vihaan', 'Isla', 'Kabir', 'Chloe', 'Dev'].join('\n');
          target.dispatchEvent(new Event('input', { bubbles: true }));
          target.focus();
          window.spToast('Sample list added — edit it or generate now.');
        }
        return;
      }
      if (e.target.closest('[data-clear-names]')) {
        const targetId = e.target.closest('[data-clear-names]').dataset.clearNames;
        const target = document.getElementById(targetId);
        if (target) { target.value = ''; target.focus(); }
        clearOutput(root);
        setStatus(root, 'List cleared.');
        return;
      }
      if (e.target.closest('[data-export-receipt]')) {
        const data = root.dataset.receipt;
        if (!data) { window.spToast('Run a draw first to create its record.'); return; }
        const obj = JSON.parse(data);
        obj.record_sha256 = root.dataset.receiptHash || '';
        window.spDownload(`draw-record-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, JSON.stringify(obj, null, 2), 'application/json');
        window.spToast('Draw record JSON downloaded.');
        return;
      }
      if (e.target.closest('[data-certificate-png]')) {
        if (!resultsStore.get(root)) { window.spToast('Draw winners first to create a certificate card.'); return; }
        const groups = resultsStore.get(root);
        const canvas = document.createElement('canvas');
        canvas.width = 1400; canvas.height = 980;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#f9f8f0'; ctx.fillRect(0, 0, 1400, 980);
        ctx.strokeStyle = '#181816'; ctx.lineWidth = 5; ctx.strokeRect(28, 28, 1344, 924);
        ctx.fillStyle = '#f36e20'; ctx.fillRect(62, 62, 250, 48);
        ctx.fillStyle = '#181816'; ctx.font = 'bold 25px sans-serif'; ctx.fillText('SPINPICKR DRAW', 82, 95);
        ctx.font = '58px Georgia, serif'; ctx.fillText('Giveaway Winner Record', 62, 196);
        ctx.font = '24px sans-serif'; ctx.fillStyle = '#44423b'; ctx.fillText(`Generated locally · ${new Date().toLocaleString()}`, 62, 240);
        let y = 310;
        groups.forEach((g) => {
          ctx.fillStyle = '#ffa7f0'; ctx.fillRect(62, y - 30, Math.min(520, g.heading.length * 13 + 34), 42);
          ctx.fillStyle = '#181816'; ctx.font = 'bold 25px sans-serif'; ctx.fillText(g.heading, 76, y);
          y += 52;
          g.items.slice(0, 12).forEach((it) => {
            const text = typeof it === 'string' ? it : (it.textContent || '');
            ctx.font = 'bold 31px sans-serif'; ctx.fillText(text.slice(0, 58), 82, y);
            y += 44;
          });
          y += 18;
        });
        ctx.font = '20px monospace'; ctx.fillStyle = '#5c5a52';
        ctx.fillText('Browser CSPRNG draw · Keep official contest rules for regulated promotions.', 62, 912);
        canvas.toBlob((blob) => { if (blob) window.spDownload('giveaway-winner-record.png', blob, 'image/png'); });
        window.spToast('Winner record PNG downloaded.');
        return;
      }
      if (e.target.closest('[data-open-letter-wheel]')) {
        const lines = Array.from(new Set((fieldVal(root, 'custom', '') || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ').toUpperCase().match(/[A-Z]/g) || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')));
        const payload = { t: 'Random Letter Wheel', e: lines };
        const bytes = new TextEncoder().encode(JSON.stringify(payload));
        let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
        const encoded = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        window.open(`/fun-wheels/random-letter-wheel/#w=${encoded}`, '_blank', 'noopener');
        return;
      }
      if (e.target.closest('[data-palette-png]')) downloadPalettePng(root);
    });

    root.addEventListener('input', (e) => {
      if (root.dataset.tool === 'password') {
        const lenOut = $('#pwLengthValue', root);
        if (lenOut && field(root, 'length')) lenOut.textContent = field(root, 'length').value;
        if (e.target.matches('input, select')) generatePassword(root, false);
      }
    });

    // Persistent local draft for pasted rosters on this browser.
    const namesArea = field(root, 'names');
    if (namesArea && !['giveaway'].includes(root.dataset.tool)) {
      const key = `spinpickr:tooldraft:${location.pathname}`;
      try { const saved = localStorage.getItem(key); if (saved && saved.trim()) namesArea.value = saved; } catch (_) {}
      let timer;
      namesArea.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { try { localStorage.setItem(key, namesArea.value.slice(0, 200000)); } catch (_) {} }, 500);
      });
    }

    if (root.dataset.tool === 'coin') {
      const disc = $('#coinDisc', root);
      if (disc) { disc.tabIndex = 0; disc.setAttribute('role', 'button'); disc.setAttribute('aria-label', 'Flip the coin'); disc.addEventListener('click', () => root.requestSubmit()); disc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); root.requestSubmit(); } }); }
      runCoinFlip(root);
    }
    if (root.dataset.tool === 'dice') runDice(root);
    if (root.dataset.tool === 'password') generatePassword(root, false);
    if (root.dataset.tool === 'color') generateColors(root);
  });

  /* File import and date defaults (outside forms too) */
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (input.matches('[data-list-file]')) {
      const target = document.getElementById(input.dataset.listFile || '') || field(input.form || document, 'names');
      const file = input.files && input.files[0];
      if (!file || !target) return;
      const reader = new FileReader();
      reader.onload = () => {
        target.value = extractListText(reader.result);
        target.dispatchEvent(new Event('input', { bubbles: true }));
        window.spToast(`Imported ${target.value.split(/\r?\n/).filter(Boolean).length} lines from ${file.name}.`);
      };
      reader.readAsText(file);
      input.value = '';
    }
    if (input.matches('[data-image-files]')) {
      const root = input.closest('form') || document;
      addImageFiles(root, input.files);
      input.value = '';
    }
  });

  // Giveaway local exclusion helper + image URL + drag/drop
  const giveawayForm = $('form[data-tool="giveaway"]');
  if (giveawayForm) {
    const key = 'spinpickr:giveaway-excluded';
    const saveBtn = $('[data-save-giveaway-exclusions]', giveawayForm);
    if (saveBtn) saveBtn.addEventListener('click', () => {
      const res = resultsStore.get(giveawayForm);
      if (!res) { window.spToast('Draw winners first, then save them to exclusions.'); return; }
      const current = (fieldVal(giveawayForm, 'excludeNames', '').trim().split(/\r?\n/).filter(Boolean));
      const fresh = res.flatMap((g) => g.items.map((x) => String(x)));
      field(giveawayForm, 'excludeNames').value = Array.from(new Set([...current, ...fresh])).join('\n');
      try { localStorage.setItem(key, field(giveawayForm, 'excludeNames').value); } catch (_) {}
      window.spToast('Winners added to exclusions. Future draws here will skip them.');
    });
    try {
      const savedEx = localStorage.getItem(key);
      if (savedEx && !field(giveawayForm, 'excludeNames').value) field(giveawayForm, 'excludeNames').value = savedEx;
    } catch (_) {}
  }

  const imageForm = $('form[data-tool="imagepicker"]');
  if (imageForm) {
    const dropzone = $('#imageDropzone', imageForm);
    if (dropzone) {
      dropzone.addEventListener('click', (e) => { if (!e.target.closest('label, button, input')) $('#imageFilesInput').click(); });
      dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#imageFilesInput').click(); } });
      dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
      dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('is-dragover'); addImageFiles(imageForm, e.dataTransfer.files); });
    }
    const addUrlBtn = $('#addImageUrlBtn', imageForm);
    if (addUrlBtn) addUrlBtn.addEventListener('click', () => {
      const input = $('#imageUrlInput', imageForm);
      const url = (input.value || '').trim();
      if (!/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) { setStatus(imageForm, 'Enter a valid image URL starting with https://', true); return; }
      const name = url.split('/').pop().split('?')[0].slice(0, 40) || `Image ${imagePool.length + 1}`;
      imagePool.push({ id: imageSeq++, name, src: url });
      input.value = '';
      renderImageGrid(imageForm);
      setStatus(imageForm, `${imagePool.length} image(s) ready. External URLs stay in your browser preview.`);
    });
    const clearBtn = $('#clearImagesBtn', imageForm);
    if (clearBtn) clearBtn.addEventListener('click', () => { imagePool.length = 0; renderImageGrid(imageForm); clearOutput(imageForm); setStatus(imageForm, 'Image list cleared.'); });
    document.addEventListener('paste', (e) => {
      const files = Array.from(e.clipboardData?.items || []).filter((it) => it.type.startsWith('image/')).map((it) => it.getAsFile()).filter(Boolean);
      if (files.length) { addImageFiles(imageForm, files); window.spToast(`Pasted ${files.length} image(s).`); }
    });
  }

  // Date tool sensible defaults
  const dateForm = $('form[data-tool="dates"]');
  if (dateForm) {
    const start = field(dateForm, 'from'), end = field(dateForm, 'to');
    if (start && !start.value) {
      const today = new Date();
      const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
      start.value = todayUtc.toISOString().slice(0, 10);
      end.value = new Date(todayUtc.getTime() + 30 * DAY_MS).toISOString().slice(0, 10);
    }
  }
})();
