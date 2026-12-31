(() => {
  'use strict';

  document.documentElement.classList.add('js-ready');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const iconSearch = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>';

  /* ---------- Toasts ---------- */
  function ensureToastStack() {
    let stack = $('.sp-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'sp-toast-stack';
      stack.setAttribute('aria-live', 'polite');
      document.body.append(stack);
    }
    return stack;
  }
  window.spToast = function spToast(message, options = {}) {
    const stack = ensureToastStack();
    const toast = document.createElement('div');
    toast.className = 'sp-toast';
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(text);
    if (options.actionLabel && typeof options.action === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = options.actionLabel;
      btn.addEventListener('click', () => { options.action(); toast.remove(); });
      toast.append(btn);
    }
    stack.append(toast);
    while (stack.children.length > 3) stack.firstElementChild.remove();
    setTimeout(() => { if (toast.isConnected) toast.remove(); }, options.duration || 3600);
  };

  window.spCopy = async function spCopy(text, message) {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      window.spToast(message || 'Copied to clipboard.');
      return true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      window.spToast(ok ? (message || 'Copied to clipboard.') : 'Clipboard blocked — select and copy manually.');
      return ok;
    }
  };

  window.spDownload = function spDownload(filename, content, mime = 'text/plain;charset=utf-8') {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  /* ---------- Accessible modal helpers ---------- */
  const lastFocus = new WeakMap();
  window.spOpenModal = function spOpenModal(modal) {
    if (!modal) return;
    lastFocus.set(modal, document.activeElement);
    modal.classList.add('open');
    document.body.classList.add('modal-open');
    modal.removeAttribute('aria-hidden');
    const focusable = modal.querySelector('input:not([type="hidden"]), textarea, button, select, a[href]');
    if (focusable) setTimeout(() => focusable.focus(), 30);
  };
  window.spCloseModal = function spCloseModal(modal) {
    if (!modal) return;
    modal.classList.remove('open', 'show');
    modal.setAttribute('aria-hidden', 'true');
    if (!$('.modal.open, .modal.show')) document.body.classList.remove('modal-open');
    const prev = lastFocus.get(modal);
    if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus({ preventScroll: true });
  };

  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-sp-close]');
    if (closeBtn) window.spCloseModal(closeBtn.closest('.modal'));
    if (e.target.classList && e.target.classList.contains('sp-modal')) window.spCloseModal(e.target);
    const menu = e.target.closest('details.menu-details');
    if (!menu) $$('details.menu-details[open]').forEach((d) => d.removeAttribute('open'));
  });

  function trapTab(e, modal) {
    const focusables = $$('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', modal)
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- Mobile navigation ---------- */
  const header = $('.site-header');
  const menuBtn = $('.mobile-menu-btn');
  if (menuBtn && header) {
    menuBtn.addEventListener('click', () => {
      const open = header.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  /* ---------- Global command palette search ---------- */
  const index = Array.isArray(window.SPINPICKR_INDEX) ? window.SPINPICKR_INDEX : [];
  const searchModal = document.createElement('div');
  searchModal.className = 'sp-modal';
  searchModal.id = 'siteSearchModal';
  searchModal.setAttribute('role', 'dialog');
  searchModal.setAttribute('aria-modal', 'true');
  searchModal.setAttribute('aria-label', 'Search SpinPickr wheels and tools');
  searchModal.setAttribute('aria-hidden', 'true');
  searchModal.innerHTML = `
    <div class="sp-dialog">
      <div class="sp-dialog-head"><h2>Find a wheel or tool</h2><button type="button" class="sp-close" data-sp-close aria-label="Close search">×</button></div>
      <div class="sp-dialog-body">
        <label class="sr-only" for="globalSearchInput">Search wheels and tools</label>
        <input id="globalSearchInput" class="search-palette-input" type="search" placeholder="Try “wheel of names”, “giveaway”, “coin flip”, “tiffin”…" autocomplete="off">
        <div class="filter-pills" id="searchCatPills" aria-label="Filter search category">
          <button type="button" class="filter-pill active" data-search-cat="all" aria-pressed="true">All</button>
          <button type="button" class="filter-pill" data-search-cat="wheel" aria-pressed="false">Wheels</button>
          <button type="button" class="filter-pill" data-search-cat="tool" aria-pressed="false">Tools</button>
          <button type="button" class="filter-pill" data-search-cat="classroom" aria-pressed="false">Classroom</button>
          <button type="button" class="filter-pill" data-search-cat="food" aria-pressed="false">Food</button>
          <button type="button" class="filter-pill" data-search-cat="seasonal" aria-pressed="false">Seasonal</button>
        </div>
        <p class="results-summary" id="globalSearchSummary" style="margin:12px 0 6px"></p>
        <div class="search-results-list" id="globalSearchResults"></div>
      </div>
    </div>`;
  document.body.append(searchModal);

  let searchCat = 'all';
  let searchActiveIdx = 0;
  let searchMatches = [];
  const searchInput = $('#globalSearchInput', searchModal);
  const searchResults = $('#globalSearchResults', searchModal);

  function runGlobalSearch() {
    const q = searchInput.value.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    searchMatches = index.filter((item) => {
      if (searchCat !== 'all') {
        const hayType = `${item.c} ${item.t}`.toLowerCase();
        if (searchCat === 'wheel' && item.kind !== 'wheel') return false;
        if (searchCat === 'tool' && item.kind !== 'tool') return false;
        if (!['wheel', 'tool'].includes(searchCat) && !hayType.includes(searchCat)) return false;
      }
      if (!tokens.length) return Boolean(item.popular);
      const hay = `${item.t} ${item.c} ${item.k || ''} ${item.d || ''}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    }).sort((a, b) => (Number(b.popular || 0) - Number(a.popular || 0)) || a.t.localeCompare(b.t)).slice(0, 40);

    searchActiveIdx = 0;
    $('#globalSearchSummary', searchModal).textContent = tokens.length
      ? `${searchMatches.length}${searchMatches.length === 40 ? '+' : ''} matching result${searchMatches.length === 1 ? '' : 's'}`
      : 'Popular starting points';
    searchResults.replaceChildren();
    if (!searchMatches.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-results';
      empty.textContent = 'No exact match yet. Try a broader word like “name”, “team”, “food” or “random”.';
      searchResults.append(empty);
      return;
    }
    searchMatches.forEach((item, i) => {
      const a = document.createElement('a');
      a.href = item.u;
      a.className = `search-result-link${i === 0 ? ' is-active' : ''}`;
      const wrap = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = item.t;
      const small = document.createElement('small');
      small.textContent = item.d || item.c || '';
      wrap.append(strong, small);
      const tag = document.createElement('span');
      tag.className = 'tag-mini';
      tag.textContent = item.kind === 'tool' ? 'Tool' : (item.c || 'Wheel').replace(/ wheels$/i, '');
      a.append(wrap, tag);
      searchResults.append(a);
    });
  }

  function openSearch(prefill) {
    window.spOpenModal(searchModal);
    if (typeof prefill === 'string') searchInput.value = prefill;
    runGlobalSearch();
    setTimeout(() => searchInput.select(), 40);
  }

  searchInput.addEventListener('input', runGlobalSearch);
  searchInput.addEventListener('keydown', (e) => {
    const links = $$('.search-result-link', searchResults);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!links.length) return;
      searchActiveIdx = (searchActiveIdx + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle('is-active', i === searchActiveIdx));
      links[searchActiveIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && links[searchActiveIdx]) {
      e.preventDefault();
      window.location.href = links[searchActiveIdx].href;
    }
  });
  $('#searchCatPills', searchModal).addEventListener('click', (e) => {
    const btn = e.target.closest('[data-search-cat]');
    if (!btn) return;
    searchCat = btn.dataset.searchCat;
    $$('.filter-pill', $('#searchCatPills', searchModal)).forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    runGlobalSearch();
  });
  $$('[data-open-search]').forEach((btn) => btn.addEventListener('click', () => openSearch()));

  /* ---------- Homepage wheel directory ---------- */
  const dirGrid = $('#homeDirectoryGrid');
  if (dirGrid) {
    const cards = $$('.directory-item', dirGrid);
    let filter = 'all';
    const searchEl = $('#directorySearch');
    const showBtn = $('#directoryShowMore');
    const emptyEl = $('#directoryEmpty');
    let expanded = false;

    function applyDirectory() {
      const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
      let visibleCount = 0;
      let totalMatching = 0;
      cards.forEach((card) => {
        const catMatch = filter === 'all' || card.dataset.category === filter;
        const textMatch = !q || (card.textContent || '').toLowerCase().includes(q);
        const matches = catMatch && textMatch;
        if (matches) totalMatching += 1;
        const collapsed = !expanded && !q && filter === 'all' && card.classList.contains('is-extra');
        const show = matches && !collapsed;
        card.classList.toggle('grid-item-hidden', !show);
        if (show) visibleCount += 1;
      });
      const countEl = $('#directoryCount');
      if (countEl) countEl.textContent = `${visibleCount} of ${totalMatching} wheels shown`;
      if (emptyEl) emptyEl.hidden = visibleCount !== 0;
      if (showBtn) {
        const hasHiddenExtras = !expanded && !q && filter === 'all' && cards.some((c) => c.classList.contains('is-extra'));
        showBtn.parentElement.hidden = !hasHiddenExtras;
        showBtn.textContent = `Show all ${cards.length} wheels & templates`;
      }
    }
    if (searchEl) searchEl.addEventListener('input', applyDirectory);
    $$('[data-directory-cat]').forEach((btn) => btn.addEventListener('click', () => {
      filter = btn.dataset.directoryCat;
      $$('[data-directory-cat]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      applyDirectory();
    }));
    if (showBtn) showBtn.addEventListener('click', () => { expanded = true; applyDirectory(); });
    applyDirectory();
  }

  /* ---------- Global keyboard and install support ---------- */
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
      e.preventDefault();
      openSearch();
      return;
    }
    if (e.key === 'Escape') {
      $$('.sp-modal.open').forEach((m) => window.spCloseModal(m));
      if (header) header.classList.remove('menu-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
    if (e.key === 'Tab') {
      const openModal = $('.sp-modal.open:last-of-type') || $('.sp-modal.open');
      if (openModal) trapTab(e, openModal);
    }
  });

  /* PWA: deferred install prompt + explicit button fallback */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-install-app]');
    if (!btn) return;
    if (deferredInstall) {
      deferredInstall.prompt();
      const choice = await deferredInstall.userChoice.catch(() => null);
      if (choice && choice.outcome === 'accepted') window.spToast('SpinPickr is installing on your device.');
      deferredInstall = null;
    } else {
      window.spToast('To install: open your browser menu → “Install app” or “Add to Home Screen”.', { duration: 6000 });
    }
  });

  /* Scoped catalog filter (hubs and tools directory) */
  $$('[data-filter-section]').forEach((section) => {
    const inputEl = $('[data-hub-search]', section);
    const catBtns = $$('[data-hub-cat]', section);
    let cat = 'all';
    const applyHub = () => {
      const q = inputEl ? inputEl.value.trim().toLowerCase() : '';
      const cards = $$('.grid > a', section).filter((c) => !c.hasAttribute('data-hub-cat-all-exclude'));
      const countEl = $('[data-filter-count]', section);
      let shown = 0;
      cards.forEach((card) => {
        const okCat = cat === 'all' || card.dataset.hubCat === cat;
        const okText = !q || card.textContent.toLowerCase().includes(q);
        const ok = okCat && okText;
        card.classList.toggle('grid-item-hidden', !ok);
        card.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      if (countEl) countEl.textContent = `${shown} of ${cards.length} shown`;
    };
    if (inputEl) inputEl.addEventListener('input', applyHub);
    catBtns.forEach((btn) => btn.addEventListener('click', () => {
      cat = btn.dataset.hubCat;
      catBtns.forEach((b) => { const active = b === btn; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); });
      applyHub();
    }));
  });

  /* UTC studio clock + active nav state + year */
  const clockEls = $$('[data-live-clock]');
  if (clockEls.length) {
    const tickClock = () => {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const label = `UTC ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
      clockEls.forEach((el) => { el.textContent = label; el.setAttribute('datetime', d.toISOString()); });
    };
    tickClock();
    setInterval(tickClock, 1000);
  }
  const herePath = location.pathname.replace(/index\.html$/, '') || '/';
  $$('.primary-nav, .mobile-nav-panel').forEach((nav) => {
    let best = null, bestLen = -1;
    $$('a', nav).forEach((a) => {
      try {
        const p = new URL(a.href, location.origin).pathname.replace(/index\.html$/, '') || '/';
        if (p !== '/' && herePath.startsWith(p) && p.length > bestLen) { best = a; bestLen = p.length; }
      } catch (_) {}
    });
    if (best) { best.classList.add('is-current'); best.setAttribute('aria-current', 'page'); }
  });
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* Mirror pool count into stage telemetry */
  const mirrors = $$('[data-mirror-count]'), countBadge = $('#entryCountBadge');
  if (mirrors.length && countBadge) {
    const syncMirrors = () => mirrors.forEach((m) => { m.textContent = countBadge.textContent; });
    new MutationObserver(syncMirrors).observe(countBadge, { childList: true, characterData: true, subtree: true });
    syncMirrors();
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    });
  }
})();
