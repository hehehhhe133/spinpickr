/* SpinPickr Pro Tools controllers — v4 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const TAU = Math.PI * 2;
  const C = window.SpinCore;
  const DATA = window.SP_DATA || {};
  const toast = (m) => { if (window.spToast) window.spToast(m); };
  const copy = (t, m) => { if (window.spCopy) window.spCopy(t, m); };
  const download = (n, c, type) => { if (window.spDownload) window.spDownload(n, c, type); };

  function encodeB64Url(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeB64Url(str) {
    const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    const b64 = clean + '==='.slice((clean.length + 3) % 4);
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function wheelShareUrl(entries, title, extraSettings) {
    const clean = entries.map((e) => String(e).trim()).filter(Boolean).slice(0, 2000);
    const hash = '#w=' + encodeB64Url({ t: title || 'Shared wheel', e: clean, s: Object.assign({}, extraSettings || {}) });
    return `${location.origin}/spin-the-wheel/${hash}`;
  }
  window.spWheelShareUrl = wheelShareUrl;

  function animateMiniWheel(canvas, entries, onDone, durationMs = 3600) {
    if (!C || !canvas) { onDone(); return; }
    const items = entries.map((t) => typeof t === 'string' ? { text: t, weight: 1 } : t);
    if (items.length < 1) return;
    const pick = C.secureInt(items.length);
    const palette = C.THEMES.studio.colors;
    let angle = 0;
    // Draw once with angle=0 to compute landing span
    const weights = items.map((it) => it.weight || 1);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let before = 0; for (let i = 0; i < pick; i++) before += weights[i];
    const span = weights[pick] || 1;
    const targetLocal = before + span * 0.5;
    const targetMod = (((-(targetLocal / total) * TAU) % TAU) + TAU) % TAU;
    const finalAngle = Math.ceil(angle / TAU) * TAU + 5 * TAU + targetMod;
    const t0 = performance.now();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduced ? 250 : durationMs;
    function frame(now) {
      const p = clamp((now - t0) / dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 4);
      C.drawWheel(canvas, items, finalAngle * ease, { palette });
      if (p < 1) requestAnimationFrame(frame); else onDone(items[pick].text, pick);
    }
    requestAnimationFrame(frame);
  }

  /* ==================== 1. Multi-wheel board ==================== */
  const MW_PRESETS = {
    team: { title: '4-Team Draft Board', sets: [['Red Hawks', 'Blue Bears', 'Green Vipers', 'Gold Falcons', 'Black Wolves', 'Silver Sharks'], ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6', 'Player 7', 'Player 8'], ['Forward', 'Midfielder', 'Defender', 'Goalkeeper', 'Flex', 'Captain'], ['Stadium A', 'Stadium B', 'Court 1', 'Court 2', 'Field North', 'Field South']] },
    decision: { title: 'Multi-Constraint Decision Matrix', sets: [['Yes', 'No', 'Maybe', 'Delegate'], ['Today', 'This week', 'Next sprint', 'Backlog'], ['Low effort', 'Medium effort', 'High effort'], ['Cheap', 'Moderate', 'Premium']] },
    classroom: { title: 'Classroom Rotation Board', sets: [['Group A', 'Group B', 'Group C', 'Group D', 'Group E', 'Group F'], ['Reading', 'Math stations', 'Science lab', 'Project work', 'Peer review'], ['Station 1', 'Station 2', 'Station 3', 'Station 4', 'Library'], ['Teacher A', 'Teacher B', 'Student lead', 'Independent']] }
  };
  MW_PRESETS.pizza = { title: 'Dinner Night Stack', sets: [['Pizza', 'Sushi', 'Tacos', 'Burgers', 'Pasta', 'Curry', 'Salad', 'BBQ'], ['Spicy', 'Mild', 'Savory', 'Sweet', 'Crispy'], ['Under 20 min', 'Under 45 min', 'Order in', 'Meal prep'], ['Couch', 'Dining table', 'Picnic', 'Rooftop']] };

  function initMultiWheel() {
    const root = $('#multiWheelApp');
    if (!root || !C) return;
    let count = 4, cols = 4;
    let wheels = [];
    const defaultSet = MW_PRESETS.team.sets;
    for (let i = 0; i < 8; i++) wheels.push({ title: `Wheel ${i + 1}`, items: defaultSet[i % 4].slice(), angle: 0, spinning: false, result: '' });
    const grid = $('#mwGrid');

    function renderGrid() {
      grid.className = `mw-grid cols-${cols > 2 ? 4 : 2}${count > 4 ? ' mw-many' : count === 3 ? ' mw-medium' : ''}`;
      grid.innerHTML = wheels.slice(0, count).map((w, i) => `
        <div class="mw-card" data-mw-card="${i}">
          <div class="mw-card-head">
            <input class="mw-title-input" data-mw-title="${i}" value="${esc(w.title)}" aria-label="Wheel ${i + 1} title">
            <span class="mw-channel">CH ${String(i + 1).padStart(2, '0')}</span>
          </div>
          <div class="mw-stage" data-mw-spin="${i}" title="Click to spin this wheel">
            <canvas id="mwCanvas${i}" width="440" height="440" aria-label="${esc(w.title)}"></canvas>
          </div>
          <div class="mw-result"><span>Result</span><strong data-mw-result="${i}">${esc(w.result || '—')}</strong></div>
          <div class="mw-edit">
            <textarea data-mw-entries="${i}" aria-label="Entries for ${esc(w.title)}" placeholder="One option per line">${esc(w.items.join('\n'))}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px;gap:6px">
              <span class="mono-label" data-mw-count="${i}">${w.items.length} options</span>
              <div style="display:flex;gap:5px">
                <button type="button" class="text-btn" data-mw-apply="${i}">Apply list</button>
                <button type="button" class="outline-btn" data-mw-single="${i}" style="padding:6px 10px;font-size:12px">Spin</button>
              </div>
            </div>
          </div>
        </div>`).join('');
      wheels.slice(0, count).forEach((w, i) => C.drawWheel($(`#mwCanvas${i}`), w.items, w.angle, {}));
      $('#mwCountLabel').textContent = `${count} wheels on deck`;
      renderSummary();
    }
    function renderSummary() {
      const box = $('#mwSummaryGrid');
      if (!box) return;
      const done = wheels.slice(0, count).filter((w) => w.result);
      box.innerHTML = done.length ? done.map((w) => `<div class="mw-summary-item"><small>${esc(w.title)}</small><strong>${esc(w.result)}</strong></div>`).join('') : '<p class="tool-note" style="margin:0">Spin one wheel or hit Spin All — simultaneous results collect here.</p>';
    }
    function spinOne(i) {
      const w = wheels[i];
      if (w.spinning || w.items.length < 2) { if (w.items.length < 2) toast('Add at least 2 options to this wheel.'); return Promise.resolve(null); }
      w.spinning = true;
      return new Promise((resolve) => {
        animateMiniWheel($(`#mwCanvas${i}`), w.items, (text) => {
          w.result = text; w.spinning = false;
          const rEl = $(`[data-mw-result="${i}"]`); if (rEl) rEl.textContent = text;
          renderSummary(); resolve(text);
        }, 2800 + C.secureInt(1400));
      });
    }
    grid.addEventListener('click', (e) => {
      const sp = e.target.closest('[data-mw-spin]');
      if (sp && !e.target.closest('button')) { spinOne(Number(sp.dataset.mwSpin)); return; }
      const s1 = e.target.closest('[data-mw-single]'); if (s1) { spinOne(Number(s1.dataset.mwSingle)); return; }
      const ap = e.target.closest('[data-mw-apply]');
      if (ap) {
        const i = Number(ap.dataset.mwApply);
        const ta = $(`[data-mw-entries="${i}"]`);
        wheels[i].items = ta.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 500);
        $(`[data-mw-count="${i}"]`).textContent = `${wheels[i].items.length} options`;
        C.drawWheel($(`#mwCanvas${i}`), wheels[i].items, wheels[i].angle, {});
        toast(`Wheel ${i + 1} updated with ${wheels[i].items.length} options.`);
      }
    });
    grid.addEventListener('input', (e) => { const t = e.target.closest('[data-mw-title]'); if (t) wheels[Number(t.dataset.mwTitle)].title = t.value; });

    $('#mwCountSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-count]'); if (!b) return;
      count = Number(b.dataset.count); cols = count === 2 ? 2 : 4;
      $$('#mwCountSeg button').forEach((x) => x.classList.toggle('active', x === b));
      renderGrid();
    });
    $$('[data-mw-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = MW_PRESETS[b.dataset.mwPreset]; if (!p) return;
      wheels.forEach((w, i) => { const s = p.sets[i % p.sets.length]; w.items = s.slice(); w.result = ''; w.title = `${b.textContent.replace('Preset: ', '')} ${i + 1}`; });
      $('#mwBoardTitle').textContent = p.title;
      renderGrid(); toast(`Loaded preset: ${p.title}`);
    }));
    let allBusy = false;
    $('#mwSpinAllBtn').addEventListener('click', async () => {
      if (allBusy) return; allBusy = true;
      C.audio.tick({ sound: true, volume: 0.4 });
      await Promise.all(wheels.slice(0, count).map((_, i) => spinOne(i)));
      C.audio.win({ sound: true, cheer: true, volume: 0.5 });
      allBusy = false;
    });
    $('#mwCopySummaryBtn').addEventListener('click', () => {
      const lines = wheels.slice(0, count).map((w) => `${w.title}: ${w.result || '—'}`);
      copy(lines.join('\n'), 'Board summary copied.');
    });
    $('#mwExportCsvBtn').addEventListener('click', () => {
      const csv = 'Wheel,Result,Options\n' + wheels.slice(0, count).map((w) => `"${w.title.replace(/"/g, '""')}","${(w.result || '').replace(/"/g, '""')}",${w.items.length}`).join('\n');
      download('spinpickr-multi-wheel-summary.csv', csv, 'text/csv');
    });
    renderGrid();
  }

  /* ==================== 2. Provably Fair Verifier ==================== */
  function initVerifier() {
    const root = $('#pfVerifierApp');
    if (!root || !C) return;
    const { PF } = C;
    let currentProof = null, replayAngle = 0, replayRaf = 0;

    function drawProofWheel(proof, angle) {
      const canvas = $('#vfWheel'); if (!canvas) return;
      const items = (proof?.items || []).map((x) => ({ text: x.t, weight: x.w || 1 }));
      C.drawWheel(canvas, items, angle, { weightMode: true });
    }
    async function runVerification(proof) {
      cancelAnimationFrame(replayRaf);
      currentProof = proof;
      const res = await PF.verifyProof(proof);
      const banner = $('#vfBanner');
      banner.className = 'proof-banner ' + (res.ok ? 'ok' : 'bad');
      banner.textContent = res.ok ? '✓ VERIFIED — outcome matches pre-spin commitment' : '✕ VERIFICATION FAILED — do not trust this proof';
      const list = $('#vfChecks');
      list.innerHTML = res.checks.map((c) => `<div class="proof-check-row ${c.pass ? 'pass' : 'fail'}"><span class="proof-mark">${c.pass ? '✓' : '✕'}</span><div><strong>${esc(c.label)}</strong><small style="display:block;color:var(--muted)">${esc(c.detail)}</small></div></div>`).join('');
      $('#vfMeta').innerHTML = proof ? `
        <div><span class="mono-label">Recorded winner</span><strong style="display:block;font-size:20px">${esc(res.winnerText || '—')}</strong></div>
        <div class="tool-fields" style="margin-top:10px">
          <div><label class="mono-label">Commitment (published pre-spin)</label><input value="${esc(proof.commitment || '')}" readonly></div>
          <div><label class="mono-label">Revealed seed (hex)</label><input value="${esc(proof.seedHex || '')}" readonly></div>
          <div><label class="mono-label">Client seed</label><input value="${esc(proof.clientSeed ?? '')}" readonly></div>
          <div><label class="mono-label">Nonce</label><input value="${esc(proof.nonce ?? '')}" readonly></div>
        </div>` : '';
      if (proof && Array.isArray(proof.items)) {
        drawProofWheel(proof, replayAngle);
        $('#vfDownloadJsonBtn').disabled = false;
      } else $('#vfDownloadJsonBtn').disabled = true;
      return res;
    }

    function parseInput(raw) {
      const txt = String(raw || '').trim();
      if (!txt) throw new Error('Paste a proof link, #proof= code, or JSON proof first.');
      let clean = txt.includes('#proof=') ? txt.split('#proof=')[1].split('&')[0] : txt;
      if (clean.startsWith('proof=')) clean = clean.slice(6);
      if (clean.startsWith('{')) return JSON.parse(clean);
      return PF.decodeProof(clean);
    }

    $('#vfVerifyBtn').addEventListener('click', async () => {
      try {
        const proof = parseInput($('#vfInput').value);
        await runVerification(proof);
        history.replaceState(null, '', location.pathname + '#proof=' + PF.encodeProof(proof));
      } catch (err) { toast('Could not read proof: ' + (err.message || err)); }
    });
    $('#vfPasteBtn').addEventListener('click', async () => {
      try { $('#vfInput').value = await navigator.clipboard.readText(); $('#vfVerifyBtn').click(); }
      catch (_) { toast('Clipboard blocked — paste into the box with Ctrl+V / Cmd+V.'); }
    });
    $('#vfFileInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('#vfInput').value = await f.text(); $('#vfVerifyBtn').click(); e.target.value = '';
    });
    $('#vfReplayBtn').addEventListener('click', () => {
      if (!currentProof || !Array.isArray(currentProof.items)) { toast('Verify a proof first.'); return; }
      const items = currentProof.items.map((x) => ({ text: x.t, weight: x.w || 1 }));
      const weights = items.map((it) => it.weight), total = weights.reduce((a, b) => a + b, 0) || 1;
      let before = 0; for (let i = 0; i < currentProof.winnerIndex; i++) before += weights[i];
      const targetLocal = before + (weights[currentProof.winnerIndex] || 1) * 0.5;
      const targetMod = (((-(targetLocal / total) * TAU) % TAU) + TAU) % TAU;
      const start = replayAngle % TAU;
      const finalAngle = start + 6 * TAU + (((targetMod - start) % TAU) + TAU) % TAU;
      const t0 = performance.now(), dur = 4200;
      cancelAnimationFrame(replayRaf);
      $('#vfReplayStatus').textContent = 'Replaying deterministic landing from proof payload…';
      function step(now) {
        const p = clamp((now - t0) / dur, 0, 1);
        const e = 1 - Math.pow(1 - p, 4);
        replayAngle = start + (finalAngle - start) * e;
        drawProofWheel(currentProof, replayAngle);
        if (p < 1) replayRaf = requestAnimationFrame(step);
        else $('#vfReplayStatus').textContent = `Landed on: ${currentProof.items[currentProof.winnerIndex]?.t || ''}`;
      }
      replayRaf = requestAnimationFrame(step);
    });
    $('#vfDownloadJsonBtn').addEventListener('click', () => {
      if (currentProof) download('spinpickr-proof.json', JSON.stringify(currentProof, null, 2), 'application/json');
    });
    $('#vfSelfTestBtn').addEventListener('click', async () => {
      if (!PF.available()) { toast('Web Crypto requires HTTPS or localhost.'); return; }
      const pool = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'];
      const commit = await PF.createCommitment(pool.map((t) => ({ text: t, weight: 1 })), false, 'self-test-' + Date.now());
      commit.nonce = 7;
      const draw = await PF.pickIndexForCommitment(commit, true);
      const proof = { version: 1, type: 'spinpickr-proof', algorithm: 'HMAC-SHA-256', title: 'Self-test draw', timestamp: new Date().toISOString(), clientSeed: commit.clientSeed, nonce: 7, seedHex: commit.seedHex, poolHash: commit.poolHash, commitment: commit.commitment, items: commit.poolArr.map((r) => ({ t: r[0], w: r[1] })), winnerIndex: draw.index, winnerText: pool[draw.index] };
      $('#vfInput').value = JSON.stringify(proof, null, 2);
      await runVerification(proof);
      $('#vfReplayBtn').click();
    });

    if (location.hash.startsWith('#proof=')) {
      try { $('#vfInput').value = decodeURIComponent(location.hash.slice(7)); runVerification(PF.decodeProof(location.hash.slice(7))); } catch (_) { toast('Invalid proof hash in URL.'); }
    } else {
      drawProofWheel({ items: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'].map((t) => ({ t, w: 1 })) }, 0);
    }
  }

  /* ==================== 3. Secret Santa ==================== */
  function initSecretSanta() {
    const root = $('#secretSantaApp'); if (!root || !C) return;
    const KEY = 'spinpickr:secret-santa:history:v1';
    let assignments = [];

    function readPast() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; } }
    function savePast(pairs) {
      try { const past = readPast(); const next = pairs.map(([a, b]) => [a.toLowerCase(), b.toLowerCase()]); localStorage.setItem(KEY, JSON.stringify([...past, ...next].slice(-500))); } catch (_) {}
    }

    function makeDerangement(names, exclusions) {
      const n = names.length;
      for (let attempt = 0; attempt < 500; attempt++) {
        const perm = C.shuffleCrypto(names.map((_, i) => i));
        let ok = true;
        for (let i = 0; i < n; i++) {
          if (perm[i] === i) { ok = false; break; }
          const key = `${i}:${perm[i]}`;
          if (exclusions.has(key)) { ok = false; break; }
        }
        if (ok) return perm;
      }
      return null;
    }

    // Restore reveal link from hash: #gift=<b64>
    if (location.hash.startsWith('#gift=')) {
      try {
        const payload = decodeB64Url(location.hash.slice(6));
        if (payload && payload.me && payload.giftFor) {
          $('#ssRevealSection').hidden = false;
          $('#ssRevealFrom').textContent = `Private assignment for ${payload.me}`;
          $('#ssRevealName').textContent = payload.giftFor;
          history.replaceState(null, '', location.pathname);
          setTimeout(() => $('#ssRevealSection').scrollIntoView({ behavior: 'smooth' }), 100);
        }
      } catch (_) { toast('Invalid reveal link.'); }
    }

    $('#ssGenerateBtn').addEventListener('click', () => {
      const names = $('#ssNames').value.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
      const unique = [...new Set(names.map((n) => n.toLowerCase()))].map((low) => names.find((n) => n.toLowerCase() === low));
      if (unique.length < 3) { toast('Add at least 3 different names for a Secret Santa draw.'); return; }
      if (unique.length > 500) { toast('Maximum 500 participants per draw.'); return; }
      const exclText = $('#ssExclusions').value;
      const exclusions = new Set();
      exclText.split(/\r?\n/).forEach((line) => {
        const parts = line.split(/->|,|:/).map((s) => s.trim().toLowerCase()).filter(Boolean);
        if (parts.length >= 2) { exclusions.add(`${unique.findIndex((u) => u.toLowerCase() === parts[0])}:${unique.findIndex((u) => u.toLowerCase() === parts[1])}`); }
      });
      if ($('#ssAvoidLastYear').checked) readPast().forEach(([a, b]) => {
        const ia = unique.findIndex((u) => u.toLowerCase() === a), ib = unique.findIndex((u) => u.toLowerCase() === b);
        if (ia >= 0 && ib >= 0) exclusions.add(`${ia}:${ib}`);
      });
      const perm = makeDerangement(unique, exclusions);
      if (!perm) { toast('No valid matching exists with these exclusions. Remove a few constraints and retry.'); return; }
      if ($('#ssRememberYear').checked) savePast(perm.map((j, i) => [unique[i], unique[j]]));

      const origin = location.origin;
      assignments = unique.map((name, i) => {
        const giver = name, recipient = unique[perm[i]];
        const token = C.PF.available() ? C.PF.randomHex(8) : String(Math.random()).slice(2, 12);
        const hash = '#gift=' + encodeB64Url({ me: giver, giftFor: recipient, salt: token });
        const url = `${origin}/tools/secret-santa-generator/${hash}`;
        return { person: giver, recipient, url };
      });
      renderAssignments();
      toast(`Generated ${assignments.length} private links. Share each link only with its recipient.`);
    });

    function renderAssignments() {
      const wrap = $('#ssResults');
      wrap.hidden = assignments.length === 0;
      $('#ssCountLabel').textContent = `${assignments.length} private links`;
      $('#ssLinksList').innerHTML = assignments.map((a, i) => `
        <div class="ss-person-row">
          <div><strong>${esc(a.person)}</strong><small>Private link ${i + 1} — reveals one gift recipient</small></div>
          <div class="ss-link-actions">
            <button type="button" class="btn" data-ss-copy="${i}">Copy link</button>
            <a class="outline-btn" href="https://wa.me/?text=${encodeURIComponent(`Secret Santa for ${a.person}: ${a.url}`)}" target="_blank" rel="noopener" style="text-decoration:none">WhatsApp</a>
            <a class="outline-btn" href="mailto:?subject=${encodeURIComponent('Your Secret Santa assignment')}&body=${encodeURIComponent(`Hi ${a.person},\n\nOpen your private link to see who you are gifting:\n${a.url}\n` )}" style="text-decoration:none">Email</a>
          </div>
        </div>`).join('');
      $('#ssMasterList').innerHTML = assignments.map((a) => `<tr><td>${esc(a.person)}</td><td>${esc(a.recipient)}</td></tr>`).join('');
    }
    $('#ssLinksList').addEventListener('click', (e) => { const b = e.target.closest('[data-ss-copy]'); if (b) copy(assignments[Number(b.dataset.ssCopy)].url, 'Private link copied — send it only to that person.'); });
    $('#ssCopyAllBtn').addEventListener('click', () => copy(assignments.map((a) => `${a.person}: ${a.url}`).join('\n'), 'All private links copied.'));
    $('#ssExportCsvBtn').addEventListener('click', () => download('secret-santa-master.csv', 'Giver,Recipient,PrivateLink\n' + assignments.map((a) => `"${a.person.replace(/"/g, '""')}","${a.recipient.replace(/"/g, '""')}",${a.url}`).join('\n'), 'text/csv'));
    $('#ssMasterToggleBtn').addEventListener('click', () => { const m = $('#ssMasterWrap'); m.hidden = !m.hidden; $('#ssMasterToggleBtn').textContent = m.hidden ? 'Show master list (organizer only)' : 'Hide master list'; });
    $('#ssLoadSampleBtn').addEventListener('click', () => { $('#ssNames').value = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Sara', 'Vikram', 'Zoya'].join('\n'); });
  }

  /* ==================== 4. Magic 8 Ball ==================== */
  function initEightBall() {
    const root = $('#eightBallApp'); if (!root || !C) return;
    const answers = (DATA.eightBall && DATA.eightBall.length) ? DATA.eightBall : ['It is certain', 'Yes definitely', 'Ask again later', 'Cannot predict now', 'Very doubtful', 'Outlook good'];
    const history = [];
    let busy = false;
    function shake(customPool) {
      if (busy) return;
      const custom = $('#eightCustomPool') ? $('#eightCustomPool').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
      const pool = (customPool || (custom.length >= 2 ? custom : answers));
      const ans = pool[C.secureInt(pool.length)];
      const q = ($('#eightQuestion')?.value || '').trim();
      const ball = $('#eightBallEl');
      busy = true;
      ball.classList.remove('shaking'); void ball.offsetWidth; ball.classList.add('shaking');
      $('#eightAnswerText').textContent = '…';
      setTimeout(() => {
        $('#eightAnswerText').textContent = ans;
        if ($('#eightLastQuestion')) $('#eightLastQuestion').textContent = q ? `“${q}”` : 'Classic random reading';
        history.unshift({ q, ans });
        $('#eightHistoryList').innerHTML = history.slice(0, 20).map((h) => `<div class="recent-chip" style="display:block;text-align:left;padding:9px 12px"><small style="font-family:var(--font-mono);font-size:10px;color:var(--muted);display:block">${esc(h.q || 'No question typed')}</small><strong>${esc(h.ans)}</strong></div>`).join('');
        C.audio.drumStep({ sound: true, volume: 0.35 }, 1);
        busy = false;
      }, 760);
    }
    $('#eightShakeBtn').addEventListener('click', () => shake());
    $('#eightBallEl').addEventListener('click', () => shake());
    $('#eightBallEl').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shake(); } });
    $('#eightClearHistoryBtn').addEventListener('click', () => { history.length = 0; $('#eightHistoryList').innerHTML = ''; });
  }

  /* ==================== 5. Horse Race Generator ==================== */
  function horseSvg(color) {
    return `<svg viewBox="0 0 64 56" aria-hidden="true"><circle cx="45" cy="13" r="7" fill="${color}" stroke="#141816" stroke-width="2"/><path d="M16 26 C20 16, 42 16, 50 24 L56 34 L48 36 L44 28 L36 30 L32 44 L26 44 L28 32 L18 34 L14 46 L8 46 L12 30 Z" fill="${color}" stroke="#141816" stroke-width="2" stroke-linejoin="round"/><circle cx="38" cy="8" r="4" fill="#F3EEE5" stroke="#141816" stroke-width="1.6"/><path d="M34 14 L44 22 L34 26 Z" fill="#3667f6"/></svg>`;
  }
  function initHorseRace() {
    const root = $('#horseRaceApp'); if (!root || !C) return;
    let racers = [], running = false, animId = 0;
    const palette = ['#3667f6', '#BD2F1D', '#307927', '#28352C', '#8a5a00', '#546A7B', '#7F3B2A', '#12355B', '#6D3B47', '#101010', '#30798b', '#6E624F'];

    function parseRacers() {
      const lines = $('#hrNames').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
      racers = lines.map((name, i) => ({ name, color: palette[i % palette.length] }));
      renderTrack();
    }
    function renderTrack() {
      $('#hrLanes').innerHTML = racers.map((r, i) => `
        <div class="horse-lane">
          <div class="horse-name"><span class="horse-swatch" style="background:${r.color}"></span><span>${esc(r.name)}</span></div>
          <div class="horse-lane-run"><div class="horse-runner" id="hrRunner${i}" style="transform:translateX(0px)">${horseSvg(r.color)}</div></div>
        </div>`).join('');
      $('#hrLaneCount').textContent = `${racers.length} lanes`;
    }
    function resetPositions() { cancelAnimationFrame(animId); running = false; racers.forEach((_, i) => { const el = $(`#hrRunner${i}`); if (el) el.style.transform = 'translateX(0px)'; }); }

    $('#hrApplyBtn').addEventListener('click', () => { if (running) return; parseRacers(); });
    $('#hrSampleBtn').addEventListener('click', () => { $('#hrNames').value = ['Thunderbolt', 'Midnight Jet', 'Cobalt Comet', 'Olive Express', 'Crimson Arrow', 'Silver Bullet'].join('\n'); if (!running) parseRacers(); });

    $('#hrStartBtn').addEventListener('click', () => {
      if (running) return;
      if (racers.length < 2) parseRacers();
      if (racers.length < 2) { toast('Enter at least 2 racer names.'); return; }
      running = true;
      const n = racers.length;
      // Fairness: uniform CSPRNG winner chosen before animation; speed curves only choreograph visuals.
      const winner = C.secureInt(n);
      const baseDur = 6200 + C.secureInt(2600);
      const speeds = racers.map((_, i) => i === winner ? baseDur : baseDur * (1.06 + C.secureFloat() * 0.24));
      const exps = racers.map(() => 1.55 + C.secureFloat() * 0.85);
      // Ensure non-winners do not overtake winner's early position beyond finish: cap non-winner early curve slightly until winner finishes.
      const firstTrack = $('.horse-lane-run', $('#hrLanes'));
      const laneW = Math.max(200, firstTrack.clientWidth - 44 - 28);
      const t0 = performance.now();
      $('#hrStatus').textContent = 'Race in progress…';
      C.audio.drumStep({ sound: true, volume: 0.4 }, 0.8);

      function frame(now) {
        const elapsed = now - t0;
        let crossed = -1;
        racers.forEach((r, i) => {
          const u = clamp(elapsed / speeds[i], 0, 1);
          // Mild sinusoidal bob so lanes jostle realistically while respecting finish order
          const bob = i !== winner && u < 0.92 ? Math.sin(elapsed / 420 + i * 1.7) * 0.018 * (1 - u) : 0;
          const eased = (1 - Math.pow(1 - u, exps[i])) + bob;
          const x = clamp(eased, 0, 1) * laneW;
          const el = $(`#hrRunner${i}`); if (el) el.style.transform = `translateX(${x.toFixed(1)}px)`;
          if (u >= 1 && crossed < 0 && i === winner) crossed = i;
        });
        if (elapsed < baseDur) {
          animId = requestAnimationFrame(frame);
        } else {
          // Finish all remaining quickly for clean visual completion
          racers.forEach((_, i) => { const el = $(`#hrRunner${i}`); if (el) el.style.transform = `translateX(${(laneW * (i === winner ? 1 : 0.985 - i * 0.002)).toFixed(1)}px)`; });
          const w = racers[winner];
          $('#hrStatus').textContent = `Winner: ${w.name}`;
          $('#hrWinnerName').textContent = w.name;
          $('#hrWinnerBanner').hidden = false;
          const hist = $('#hrHistory');
          const row = document.createElement('span'); row.className = 'bingo-pill'; row.textContent = `${w.name} (${n} lanes)`;
          hist.prepend(row);
          C.audio.win({ sound: true, cheer: true, volume: 0.5 });
          running = false;
          setTimeout(() => { if (!running) resetPositions(); }, 4000);
        }
      }
      animId = requestAnimationFrame(frame);
    });

    // Auto-init from textarea or preset buttons
    $$('[data-hr-preset]').forEach((b) => b.addEventListener('click', () => { if (running) return; $('#hrNames').value = b.dataset.hrPreset; parseRacers(); }));
    parseRacers();
  }

  /* ==================== 6. Finger Picker ==================== */
  function initFingerPicker() {
    const root = $('#fingerPickerApp'); if (!root || !C) return;
    const board = $('#fingerBoard');
    const touches = new Map(); // key -> {x,y,num}
    let nextNum = 1, picking = false, autoTimer = null;

    function drawTouches(chosenKey) {
      $$('.finger-touch', board).forEach((el) => el.remove());
      for (const [key, t] of touches) {
        const el = document.createElement('div');
        el.className = 'finger-touch' + (chosenKey != null ? (String(key) === String(chosenKey) ? ' chosen' : ' faded') : '');
        el.style.left = t.x + 'px'; el.style.top = t.y + 'px';
        el.style.background = t.color || '#3667f6';
        el.textContent = t.num;
        board.append(el);
      }
      $('#fpCountLabel').textContent = `${touches.size} finger${touches.size === 1 ? '' : 's'} on screen`;
    }
    const colors = ['#3667f6', '#BD2F1D', '#307927', '#28352C', '#8a5a00', '#546A7B', '#7F3B2A', '#6D3B47'];

    function addPoint(key, clientX, clientY) {
      if (picking) return;
      const r = board.getBoundingClientRect();
      const x = clamp(clientX - r.left, 62, r.width - 62), y = clamp(clientY - r.top, 62, r.height - 62);
      if (!touches.has(key)) touches.set(key, { x, y, num: nextNum++, color: colors[(nextNum - 2) % colors.length] });
      else { touches.get(key).x = x; touches.get(key).y = y; }
      drawTouches();
      scheduleAutoPick();
    }
    function removePoint(key) {
      if (picking) return;
      touches.delete(key); drawTouches();
      if (touches.size < 2) clearTimeout(autoTimer);
    }
    function scheduleAutoPick() {
      clearTimeout(autoTimer);
      if (touches.size < 2) return;
      autoTimer = setTimeout(() => { if (touches.size >= 2 && !picking) pickWinner(); }, 2400);
    }
    async function pickWinner() {
      if (picking || touches.size < 2) { if (touches.size < 2) toast('Need at least 2 touches (or tap the board to place circles).'); return; }
      clearTimeout(autoTimer);
      picking = true;
      const keys = Array.from(touches.keys());
      let cd = 3;
      const cdEl = $('#fpCountdown'); cdEl.hidden = false; cdEl.textContent = String(cd);
      await new Promise((resolve) => {
        const iv = setInterval(() => {
          cd--;
          if (cd <= 0) { clearInterval(iv); resolve(); } else cdEl.textContent = String(cd);
        }, 520);
      });
      cdEl.hidden = true;
      const chosenKey = keys[C.secureInt(keys.length)];
      drawTouches(chosenKey);
      $('#fpWinnerBanner').hidden = false;
      $('#fpWinnerText').textContent = `Circle #${touches.get(chosenKey).num} wins`;
      C.audio.win({ sound: true, cheer: true, volume: 0.5 });
      picking = false;
    }

    board.addEventListener('pointerdown', (e) => {
      if (picking) return;
      if (e.pointerType === 'mouse') {
        const key = 'm' + Date.now() + '_' + touches.size;
        addPoint(key, e.clientX, e.clientY);
        return;
      }
      try { board.setPointerCapture(e.pointerId); } catch (_) {}
      addPoint('p' + e.pointerId, e.clientX, e.clientY);
    });
    board.addEventListener('pointermove', (e) => { if (touches.has('p' + e.pointerId)) addPoint('p' + e.pointerId, e.clientX, e.clientY); });
    ['pointerup', 'pointercancel'].forEach((ev) => board.addEventListener(ev, (e) => removePoint('p' + e.pointerId)));

    $('#fpPickBtn').addEventListener('click', pickWinner);
    $('#fpClearBtn').addEventListener('click', () => { clearTimeout(autoTimer); touches.clear(); $('#fpWinnerBanner').hidden = true; drawTouches(); });
    $('#fpSimulateBtn').addEventListener('click', () => {
      touches.clear();
      const r = board.getBoundingClientRect();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        touches.set('sim' + i, { x: r.width / 2 + Math.cos(a) * Math.min(r.width, r.height) * 0.3, y: r.height / 2 + Math.sin(a) * r.height * 0.26, num: i + 1, color: colors[i % colors.length] });
      }
      drawTouches(); scheduleAutoPick();
    });
  }

  /* ==================== 7. Twitch Giveaway Picker ==================== */
  function initTwitch() {
    const root = $('#twitchPickerApp'); if (!root || !C) return;
    const pool = new Map(); // key: username lower -> {user, msg, time, count}
    let ws = null, mode = 'offline', demoIv = null, connecting = false, winner = null, spinAngle = 0, drawnIds = [];
    const demoNames = ['pixel_nova', 'strider_tv', 'luna_plays', 'kairo_x', 'mintywolf', 'orbitqueen', 'vexel_', 'saffronkid', 'driftking77', 'noirfox', 'echo_val', 'zephryn', 'maplebyte', 'turbopanda', 'cobaltjay'];
    const demoMsgs = ['!enter', '!raffle GL everyone', 'let gooo', 'good luck all!', '!join', 'picked the best wheel', '!giveaway', 'GG streamer'];

    function setStatus(kind, text) {
      const led = $('#twStatusLed'); led.className = 'status-led ' + kind; led.querySelector('span').textContent = text;
      $('#twModeBanner').hidden = mode !== 'demo';
    }
    function addChatter(user, msg, isDemo = false) {
      if (!user || user.startsWith('justinfan')) return;
      const key = user.toLowerCase();
      const kw = ($('#twKeyword')?.value || '').trim().toLowerCase();
      if (kw && !msg.toLowerCase().includes(kw)) return;
      const feed = $('#twChatFeed');
      if (feed && feed.querySelectorAll('.chat-row').length < 400) {
        const row = document.createElement('div'); row.className = 'chat-row';
        row.innerHTML = `<div><strong>${esc(user)}</strong> <span style="color:rgba(243,238,229,.85)">${esc(msg.slice(0, 160))}</span></div><small>${isDemo ? 'DEMO' : new Date().toLocaleTimeString([], { hour12: false })}</small>`;
        feed.prepend(row);
      }
      if (pool.has(key)) { const e = pool.get(key); e.count++; e.msg = msg; e.time = Date.now(); }
      else pool.set(key, { user, msg, time: Date.now(), count: 1 });
      updateStats();
    }
    function updateStats() {
      $('#twPoolCount').textContent = String(pool.size);
      const list = Array.from(pool.values());
      $('#twPoolPreview').innerHTML = list.slice(0, 30).map((p) => `<span class="bingo-pill">${esc(p.user)}</span>`).join('') || '<span class="tool-note">Chatters matching your filter appear here.</span>';
    }
    function disconnect() {
      mode = 'offline'; connecting = false;
      if (ws) { try { ws.close(); } catch (_) {} ws = null; }
      if (demoIv) { clearInterval(demoIv); demoIv = null; }
      setStatus('', 'Disconnected');
      $('#twConnectBtn').textContent = 'Connect to live chat';
      $('#twDemoBtn').textContent = 'Start demo mode';
    }

    $('#twConnectBtn').addEventListener('click', () => {
      if (mode === 'live') { disconnect(); return; }
      disconnect();
      const channel = ($('#twChannel').value || '').trim().toLowerCase().replace(/^[@#]/, '').replace(/[^a-z0-9_]/g, '');
      if (!channel) { toast('Enter a valid Twitch channel name.'); return; }
      $('#twChannel').value = channel;
      mode = 'live'; connecting = true;
      setStatus('warn', 'Connecting…');
      $('#twConnectBtn').textContent = 'Disconnect';
      let sock;
      try { sock = new WebSocket('wss://irc-ws.chat.twitch.tv:443'); } catch (err) { mode = 'offline'; setStatus('err', 'WebSocket blocked'); toast('Could not open Twitch WebSocket.'); return; }
      ws = sock;
      sock.onopen = () => {
        try {
          sock.send('CAP REQ :twitch.tv/tags');
          sock.send('NICK justinfan' + Math.floor(10000 + Math.random() * 89999));
          sock.send('JOIN #' + channel);
        } catch (_) {}
      };
      sock.onmessage = (ev) => {
        const data = String(ev.data || '');
        data.split('\r\n').filter(Boolean).forEach((line) => {
          if (line.startsWith('PING')) { try { sock.send('PONG :tmi.twitch.tv'); } catch (_) {} return; }
          if (line.includes(' 001 ') || line.includes('ROOMSTATE') || line.includes('USERNOTICE')) {
            if (line.includes(' 001 ') || line.includes('ROOMSTATE')) { mode = 'live'; connecting = false; setStatus('live', `LIVE · #${channel}`); }
          }
          const m = line.match(/:(?:([^!]+)!.* PRIVMSG #[^\s]+ :(.*))|(?:@([^\s]*) :.*)/);
          let user = '', msg = '';
          const priv = line.match(/PRIVMSG #[^\s]+ :([\s\S]*)$/);
          if (priv) {
            msg = priv[1];
            const tags = line.startsWith('@') ? line.slice(1).split(' ')[0] : '';
            const dn = tags.match(/display-name=([^;]+)/);
            if (dn && dn[1]) user = dn[1];
            else { const um = line.match(/:([^!]+)!\S+ PRIVMSG/); user = um ? um[1] : ''; }
          }
          if (user && msg) addChatter(user, msg, false);
        });
      };
      sock.onerror = () => { if (mode === 'live') setStatus('err', 'Connection error'); };
      sock.onclose = () => { if (mode === 'live') { mode = 'offline'; setStatus('err', 'Disconnected from chat'); $('#twConnectBtn').textContent = 'Connect to live chat'; } };
      setTimeout(() => { if (mode === 'live' && connecting) setStatus('warn', 'Joining #' + channel + ' — waiting for chat activity…'); }, 2500);
    });

    $('#twDemoBtn').addEventListener('click', () => {
      if (mode === 'demo') { disconnect(); return; }
      disconnect();
      mode = 'demo';
      setStatus('warn', 'DEMO MODE — simulated chat');
      $('#twDemoBtn').textContent = 'Stop demo mode';
      for (let i = 0; i < 24; i++) setTimeout(() => { if (mode === 'demo') addChatter(demoNames[C.secureInt(demoNames.length)] + (i > 14 ? i : ''), demoMsgs[C.secureInt(demoMsgs.length)], true); }, i * 70);
      demoIv = setInterval(() => { if (mode === 'demo') addChatter(demoNames[C.secureInt(demoNames.length)], demoMsgs[C.secureInt(demoMsgs.length)], true); }, 550);
    });

    $('#twManualAddBtn').addEventListener('click', () => {
      const v = $('#twManualInput').value.trim().replace(/^@/, '');
      if (!v) return;
      v.split(/[\s,]+/).filter(Boolean).forEach((u) => addChatter(u, 'manual entry', mode === 'demo'));
      $('#twManualInput').value = '';
    });
    $('#twClearPoolBtn').addEventListener('click', () => { pool.clear(); winner = null; $('#twWinnerText').textContent = '—'; $('#twChatFeed').innerHTML = ''; updateStats(); });
    $('#twKeyword').addEventListener('change', () => { pool.clear(); updateStats(); toast('Filter changed — pool cleared so new entries follow the rule.'); });

    function drawWinner() {
      const entries = Array.from(pool.values()).map((p) => ({ text: p.user, weight: 1, _obj: p }));
      if (entries.length < 1) { toast('No eligible chatters in the pool yet.'); return; }
      const canvas = $('#twWheelCanvas');
      animateMiniWheel(canvas, entries.slice(0, 60), (text) => {
        const found = entries.find((e) => e.text === text) || entries[0];
        winner = found._obj;
        $('#twWinnerText').textContent = winner.user;
        $('#twWinnerMeta').textContent = `From ${pool.size} unique eligible chatters · last message: “${winner.msg.slice(0, 80)}”`;
        $('#twWinnerCard').hidden = false;
        if ($('#twRemoveWinner').checked && pool.size > 1) pool.delete(winner.user.toLowerCase());
        drawnIds.unshift({ user: winner.user, time: new Date().toLocaleTimeString(), mode });
        $('#twDrawLog').innerHTML = drawnIds.map((d) => `<div class="recent-chip">${esc(d.user)} <small>· ${esc(d.time)}${d.mode === 'demo' ? ' · DEMO' : ''}</small></div>`).join('');
        C.audio.win({ sound: true, cheer: true, volume: 0.5 });
        updateStats();
      }, 3600);
    }
    $('#twDrawBtn').addEventListener('click', drawWinner);
    $('#twDrawAgainBtn').addEventListener('click', drawWinner);
    $('#twExportLogBtn').addEventListener('click', () => {
      const csv = 'Winner,DrawTime,Mode\n' + drawnIds.map((d) => `"${d.user.replace(/"/g, '""')}","${d.time}","${d.mode}"`).join('\n');
      download('twitch-giveaway-draw-log.csv', csv, 'text/csv');
    });
    C.drawWheel($('#twWheelCanvas'), ['Enter', 'Chatters', 'Appear', 'Here'].map((t) => ({ text: t })), 0, {});
    window.addEventListener('beforeunload', disconnect);
  }

  /* ==================== 8. Bingo Caller ==================== */
  function initBingo() {
    const root = $('#bingoApp'); if (!root || !C) return;
    let game = '75', remaining = [], called = [], autoIv = null;
    const letters = ['B', 'I', 'N', 'G', 'O'];
    const labelFor = (n) => game === '75' ? `${letters[Math.floor((n - 1) / 15)]}-${n}` : String(n);

    function buildBoard() {
      const board = $('#bingoBoard');
      if (game === '75') {
        board.innerHTML = letters.map((L, li) => `<div class="bingo-row75"><div class="bingo-col-head">${L}</div>${Array.from({ length: 15 }, (_, k) => { const n = li * 15 + k + 1; return `<div class="bingo-cell" data-ball="${n}">${n}</div>`; }).join('')}</div>`).join('');
      } else {
        board.className = 'bingo90-grid';
        board.innerHTML = Array.from({ length: 90 }, (_, i) => `<div class="bingo-cell" data-ball="${i + 1}">${i + 1}</div>`).join('');
      }
      if (game === '75') board.className = 'bingo-grid';
      paintBoard();
    }
    function paintBoard() {
      const set = new Set(called);
      $$('[data-ball]', $('#bingoBoard')).forEach((el) => {
        const n = Number(el.dataset.ball);
        el.classList.toggle('called', set.has(n));
        el.classList.toggle('current', called[called.length - 1] === n);
      });
      $('#bingoCalledCount').textContent = `${called.length} called · ${remaining.length} left`;
      const last = called[called.length - 1];
      if (last != null) {
        $('#bingoCurrentLetter').textContent = game === '75' ? letters[Math.floor((last - 1) / 15)] : 'BALL';
        $('#bingoCurrentNum').textContent = String(last);
      } else { $('#bingoCurrentLetter').textContent = game === '75' ? 'BINGO' : '1–90'; $('#bingoCurrentNum').textContent = '—'; }
      $('#bingoRecent').innerHTML = called.slice(-12).reverse().map((n) => `<span class="bingo-pill">${esc(labelFor(n))}</span>`).join('');
    }
    function resetGame() {
      stopAuto();
      remaining = C.shuffleCrypto(Array.from({ length: game === '75' ? 75 : 90 }, (_, i) => i + 1));
      called = []; buildBoard(); paintBoard();
      $('#bingoStatusLine').textContent = 'Fresh pool shuffled with CSPRNG. Ready to call.';
    }
    function callOne() {
      if (!remaining.length) { stopAuto(); $('#bingoStatusLine').textContent = 'All balls called! Reset to start a new round.'; toast('All bingo balls have been called.'); return; }
      const n = remaining.pop(); called.push(n);
      if ($('#bingoSpeak').checked && 'speechSynthesis' in window) {
        try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(labelFor(n))); } catch (_) {}
      } else if ($('#bingoSound').checked) C.audio.drumStep({ sound: true, volume: 0.45 }, 1);
      paintBoard();
      $('#bingoStatusLine').textContent = `Ball #${called.length}: ${labelFor(n)}`;
      if (!remaining.length) stopAuto();
    }
    function stopAuto() { if (autoIv) { clearInterval(autoIv); autoIv = null; } $('#bingoAutoBtn').textContent = 'Start auto-call'; }

    $('#bingoNextBtn').addEventListener('click', callOne);
    $('#bingoAutoBtn').addEventListener('click', () => {
      if (autoIv) { stopAuto(); return; }
      callOne();
      autoIv = setInterval(callOne, clamp(Number($('#bingoInterval').value) || 6, 2, 30) * 1000);
      $('#bingoAutoBtn').textContent = 'Pause auto-call';
    });
    $('#bingoResetBtn').addEventListener('click', resetGame);
    $$('[data-bingo-mode]').forEach((b) => b.addEventListener('click', () => {
      game = b.dataset.bingoMode;
      $$('[data-bingo-mode]').forEach((x) => x.classList.toggle('active', x === b));
      $('#bingoBoard').className = game === '75' ? 'bingo-grid' : 'bingo90-grid';
      resetGame();
    }));
    resetGame();
  }

  /* ==================== 9. Random Challenges Hub ==================== */
  function initChallenges() {
    const root = $('#challengeHubApp'); if (!root || !C) return;
    const items = $$('.challenge-item', root);
    let timerIv = null, timerRem = 0;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

    function filtered() {
      const cat = $('#chFilterCat').value, diff = $('#chFilterDiff').value, env = $('#chFilterEnv').value, grp = $('#chFilterGroup').value, maxM = Number($('#chFilterMin').value) || 60, q = $('#chSearch').value.trim().toLowerCase();
      return items.filter((el) => {
        const ok = (cat === 'all' || el.dataset.c === cat)
          && (diff === 'all' || el.dataset.d === diff)
          && (env === 'any' || el.dataset.env === env || el.dataset.env === 'any')
          && (grp === 'any' || el.dataset.g === grp || el.dataset.g === 'any')
          && Number(el.dataset.m) <= maxM
          && (!q || el.textContent.toLowerCase().includes(q));
        el.style.display = ok ? '' : 'none';
        return ok;
      });
    }
    function renderCount(list) {
      $('#chVisibleCount').textContent = `${list.length} of ${items.length} challenges shown`;
    }
    ['chFilterCat', 'chFilterDiff', 'chFilterEnv', 'chFilterGroup', 'chFilterMin'].forEach((id) => $('#' + id).addEventListener('change', () => renderCount(filtered())));
    $('#chSearch').addEventListener('input', () => renderCount(filtered()));
    $('#chResetFiltersBtn').addEventListener('click', () => {
      $('#chFilterCat').value = 'all'; $('#chFilterDiff').value = 'all'; $('#chFilterEnv').value = 'any'; $('#chFilterGroup').value = 'any'; $('#chFilterMin').value = '60'; $('#chSearch').value = '';
      renderCount(filtered());
    });

    function generate() {
      const vis = filtered();
      if (!vis.length) { toast('No challenges match those exact filters — loosen one filter.'); return; }
      const el = vis[C.secureInt(vis.length)];
      const text = $('p', el).textContent;
      const meta = el.dataset;
      const catLabel = el.dataset.cname || meta.c;
      $('#chGenText').textContent = text;
      $('#chGenTags').innerHTML = `<span class="gen-tag">${esc(catLabel)}</span><span class="gen-tag">Level ${esc(meta.d)}/3</span><span class="gen-tag">${esc(meta.m)} min target</span><span class="gen-tag">${esc(meta.env)}</span><span class="gen-tag">${esc(meta.g)}</span>`;
      timerRem = Number(meta.m) * 60 || 300; updateTimer(); stopTimer();
      $('#chTimerWrap').hidden = false;
    }
    function updateTimer() { $('#chTimerDisplay').textContent = fmt(timerRem); }
    function stopTimer() { if (timerIv) { clearInterval(timerIv); timerIv = null; } $('#chTimerToggleBtn').textContent = 'Start timer'; }
    $('#chGenerateBtn').addEventListener('click', generate);
    $('#chTimerToggleBtn').addEventListener('click', () => {
      if (timerIv) { stopTimer(); return; }
      if (timerRem <= 0) timerRem = 300;
      timerIv = setInterval(() => {
        timerRem--; updateTimer();
        if (timerRem <= 0) { stopTimer(); C.audio.win({ sound: true, cheer: true, volume: 0.5 }); toast('Challenge timer complete!'); }
      }, 1000);
      $('#chTimerToggleBtn').textContent = 'Pause';
    });
    $('#chTimerResetBtn').addEventListener('click', () => { stopTimer(); timerRem = 300; updateTimer(); });

    items.forEach((el) => {
      const btn = el.querySelector('button'); if (!btn) return;
      btn.addEventListener('click', () => {
        const t = el.querySelector('p').textContent;
        location.href = '/spin-the-wheel/#w=' + encodeB64Url({ t: 'Challenge remix', e: [t, 'Do a remix version', 'Double or nothing round', 'Skip this round'] });
      });
    });
    $('#chSendToWheelBtn').addEventListener('click', () => {
      const vis = filtered().map((el) => el.querySelector('p').textContent).slice(0, 400);
      if (vis.length < 2) { toast('Need at least 2 visible challenges for a wheel.'); return; }
      location.href = `/spin-the-wheel/#w=${encodeB64Url({ t: 'Custom Challenges & Dares', e: vis })}`;
    });
    renderCount(filtered());
  }

  /* ==================== 10. Truth or Dare ==================== */
  function initTruthDare() {
    const root = $('#truthDareApp'); if (!root || !C) return;
    const all = (DATA.truthDare || []);
    let bag = [], history = [], timerIv = null, timerRem = 0;
    const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

    function pool() {
      const type = $('#tdType').value, aud = $('#tdAudience').value, lvl = $('#tdLevel').value;
      return all.filter((p) => (type === 'all' || p.type === type) && (aud === 'all' || p.aud === aud || p.aud === 'friends') && (lvl === 'all' || p.lvl === lvl));
    }
    function refillBag() { bag = C.shuffleCrypto(pool().slice()); }
    function updatePoolCount() { $('#tdPoolCount').textContent = `${pool().length} prompts match filters`; }
    ['tdType', 'tdAudience', 'tdLevel'].forEach((id) => $('#' + id).addEventListener('change', () => { bag = []; updatePoolCount(); }));

    function drawCard(forceType) {
      const origType = $('#tdType').value;
      if (forceType) $('#tdType').value = forceType;
      const p = pool();
      if (!p.length) { toast('No prompts match this combination — adjust filters.'); $('#tdType').value = origType; return; }
      if ($('#tdNoRepeat').checked) { if (!bag.length) refillBag(); }
      else bag = p.slice();
      const item = bag.length ? bag.pop() : p[C.secureInt(p.length)];
      $('#tdType').value = origType;
      const tag = item.type === 'dare' ? 'DARE' : 'TRUTH';
      $('#tdCardTag').className = 'gen-tag' + (item.type === 'dare' ? ' dare' : '');
      $('#tdCardTag').textContent = tag;
      $('#tdCardMeta').innerHTML = `<span class="gen-tag">${esc(item.lvl)}</span><span class="gen-tag">${esc(item.aud)}</span>`;
      $('#tdGenText').textContent = item.t;
      history.unshift({ type: tag, text: item.t });
      $('#tdHistory').innerHTML = history.slice(0, 12).map((h) => `<div class="recent-chip" style="display:block;text-align:left;padding:8px 10px"><small style="font-family:var(--font-mono);font-size:9.5px;color:var(--muted);display:block">${h.type}</small>${esc(h.text)}</div>`).join('');
      if (item.type === 'dare') { timerRem = 60; stopTimer(); updateTimer(); $('#tdTimerWrap').hidden = false; } else $('#tdTimerWrap').hidden = true;
    }
    function updateTimer() { $('#tdTimerDisplay').textContent = fmt(timerRem); }
    function stopTimer() { if (timerIv) { clearInterval(timerIv); timerIv = null; } $('#tdTimerBtn').textContent = 'Start 60s timer'; }
    $('#tdDrawBtn').addEventListener('click', () => drawCard());
    $('#tdTruthBtn').addEventListener('click', () => drawCard('truth'));
    $('#tdDareBtn').addEventListener('click', () => drawCard('dare'));
    $('#tdTimerBtn').addEventListener('click', () => {
      if (timerIv) { stopTimer(); return; }
      if (timerRem <= 0) timerRem = 60;
      timerIv = setInterval(() => { timerRem--; updateTimer(); if (timerRem <= 0) { stopTimer(); C.audio.win({ sound: true, cheer: true, volume: 0.5 }); toast('Dare timer up!'); } }, 1000);
      $('#tdTimerBtn').textContent = 'Pause';
    });
    $('#tdToWheelBtn').addEventListener('click', () => {
      const p = pool().map((x) => x.t).slice(0, 500);
      location.href = `/fun-wheels/truth-or-dare-wheel/#w=${encodeB64Url({ t: 'Custom Truth or Dare', e: p })}`;
    });
    updatePoolCount();
  }

  /* ==================== 11. Visual Embed Builder ==================== */
  function initEmbedBuilder() {
    const root = $('#embedBuilderApp'); if (!root || !C) return;
    let timer = null;
    function buildSrc(forCode) {
      const entries = $('#ebEntries').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 1000);
      const mode = $('#ebMode').value; // standard | view | overlay
      const theme = $('#ebTheme').value;
      const extra = {};
      if ($('#ebAutospin').checked) extra.autospin = $('#ebAutospinSec').value || '15';
      const base = forCode ? 'https://spinpickr.com/spin-the-wheel/' : `${location.origin}/spin-the-wheel/`;
      let q = '';
      if (mode === 'view') q = '?view=1&embed=1';
      else if (mode === 'overlay') q = '?overlay=1&embed=1';
      else q = '?embed=1';
      if (extra.autospin) q += `&autospin=${encodeURIComponent(extra.autospin)}`;
      const s = Object.assign({ theme }, theme !== 'studio' ? {} : {});
      const payload = { t: $('#ebTitle').value || 'Embedded Wheel', e: entries.length >= 2 ? entries : ['Option A', 'Option B', 'Option C'], s };
      return `${base}${q}#w=${encodeB64Url(payload)}`;
    }
    function update() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const src = buildSrc(false), codeSrc = buildSrc(true);
        $('#ebPreviewFrame').src = src;
        const w = clamp(Number($('#ebWidth').value) || 760, 280, 1600), h = clamp(Number($('#ebHeight').value) || 720, 380, 1200);
        $('#ebCode').value = `<iframe src="${codeSrc}" width="${w}" height="${h}" style="border:0;max-width:100%;background:transparent" title="${esc($('#ebTitle').value || 'Embedded Wheel')}" allow="fullscreen; autoplay" loading="lazy"></iframe>`;
        $('#ebDirectUrl').value = codeSrc;
      }, 350);
    }
    ['ebEntries', 'ebTitle', 'ebMode', 'ebTheme', 'ebWidth', 'ebHeight', 'ebAutospin', 'ebAutospinSec'].forEach((id) => {
      const el = $('#' + id); if (!el) return;
      el.addEventListener('input', update); el.addEventListener('change', update);
    });
    $$('[data-eb-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = C.PRESET_LIBRARY[Number(b.dataset.ebPreset)];
      if (p) { $('#ebEntries').value = p.items.join('\n'); $('#ebTitle').value = p.title; update(); }
    }));
    $('#ebCopyCodeBtn').addEventListener('click', () => copy($('#ebCode').value, 'Embed HTML copied.'));
    $('#ebCopyUrlBtn').addEventListener('click', () => copy($('#ebDirectUrl').value, 'Direct embed URL copied.'));
    update();
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { initMultiWheel(); } catch (e) { console.error('mw', e); }
    try { initVerifier(); } catch (e) { console.error('vf', e); }
    try { initSecretSanta(); } catch (e) { console.error('ss', e); }
    try { initEightBall(); } catch (e) { console.error('e8', e); }
    try { initHorseRace(); } catch (e) { console.error('hr', e); }
    try { initFingerPicker(); } catch (e) { console.error('fp', e); }
    try { initTwitch(); } catch (e) { console.error('tw', e); }
    try { initBingo(); } catch (e) { console.error('bi', e); }
    try { initChallenges(); } catch (e) { console.error('ch', e); }
    try { initTruthDare(); } catch (e) { console.error('td', e); }
    try { initEmbedBuilder(); } catch (e) { console.error('eb', e); }
  });
})();
