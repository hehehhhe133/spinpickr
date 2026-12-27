(() => {
  const DAY_MS = 86400000;
  const form = (selector) => document.querySelector(selector);
  const field = (root, name) => root.querySelector(`[name="${name}"]`);
  const randomInt = (maxExclusive) => {
    if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) throw new Error('Invalid random range.');
    const cryptoApi = window.crypto;
    if (cryptoApi && typeof cryptoApi.getRandomValues === 'function' && maxExclusive <= 0x100000000) {
      const ceiling = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      const sample = new Uint32Array(1);
      try {
        do { cryptoApi.getRandomValues(sample); } while (sample[0] >= ceiling);
        return sample[0] % maxExclusive;
      } catch (_) {
        return Math.floor(Math.random() * maxExclusive);
      }
    }
    return Math.floor(Math.random() * maxExclusive);
  };
  const shuffle = (items) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const readNames = (root) => {
    const values = field(root, 'names').value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (values.length < 2) throw new Error('Enter at least two non-empty names or items, one per line.');
    if (values.length > 500) throw new Error('For this browser tool, use up to 500 names or items at a time.');
    return values;
  };
  const setStatus = (root, message, isError = false) => {
    const status = root.querySelector('[data-status]');
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  };
  const renderGroups = (root, groups) => {
    const output = root.querySelector('[data-output]');
    output.replaceChildren();
    groups.forEach((group) => {
      const section = document.createElement('section');
      section.className = 'tool-result-group';
      const heading = document.createElement('h3');
      heading.textContent = group.heading;
      section.append(heading);
      const list = document.createElement('ul');
      group.items.forEach((item) => {
        const li = document.createElement('li');
        li.textContent = item;
        list.append(li);
      });
      section.append(list);
      output.append(section);
    });
    root.dataset.copyText = groups.map((group) => `${group.heading}\n${group.items.map((item) => `• ${item}`).join('\n')}`).join('\n\n');
    root.querySelector('[data-copy]').disabled = false;
  };
  const showError = (root, error) => {
    root.querySelector('[data-output]').replaceChildren();
    root.querySelector('[data-copy]').disabled = true;
    root.dataset.copyText = '';
    setStatus(root, error.message || 'Something went wrong. Check your entries and try again.', true);
  };
  const cleanPrevious = (root) => {
    root.querySelector('[data-output]').replaceChildren();
    root.querySelector('[data-copy]').disabled = true;
    root.dataset.copyText = '';
  };
  const integerField = (root, name, label, min, max) => {
    const value = Number(field(root, name).value);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${label} must be a whole number from ${min.toLocaleString()} to ${max.toLocaleString()}.`);
    }
    return value;
  };
  const generate = (root) => {
    cleanPrevious(root);
    try {
      const mode = root.dataset.tool;
      let groups = [];
      if (mode === 'teams') {
        const names = shuffle(readNames(root));
        const splitMode = field(root, 'split').value;
        const requested = integerField(root, 'count', splitMode === 'size' ? 'Team size' : 'Number of teams', 2, 500);
        const teamCount = splitMode === 'size' ? Math.ceil(names.length / requested) : requested;
        if (teamCount > names.length) throw new Error('There must be at least one name in each team. Reduce the team count or change the team size.');
        const result = Array.from({ length: teamCount }, (_, i) => ({ heading: `Team ${i + 1}`, items: [] }));
        names.forEach((name, i) => result[i % teamCount].items.push(name));
        groups = result;
        setStatus(root, `${names.length} names assigned. Team sizes differ by no more than one person.`);
      } else if (mode === 'pairs') {
        const names = shuffle(readNames(root));
        const oddMode = field(root, 'odd').value;
        let remaining = [...names];
        if (remaining.length % 2 === 1 && oddMode === 'trio') {
          groups.push({ heading: 'Group of 3', items: remaining.splice(0, 3) });
        }
        let pairNumber = 1;
        while (remaining.length > 1) {
          groups.push({ heading: `Pair ${pairNumber}`, items: remaining.splice(0, 2) });
          pairNumber += 1;
        }
        if (remaining.length === 1) groups.push({ heading: 'Unpaired', items: remaining });
        setStatus(root, `${names.length} names shuffled into ${groups.length} groups. Run it again for a fresh draw.`);
      } else if (mode === 'order') {
        const items = shuffle(readNames(root));
        groups = [{ heading: 'Random order', items }];
        setStatus(root, `${items.length} items shuffled. Copy the order or shuffle again.`);
      } else if (mode === 'numbers') {
        const min = integerField(root, 'min', 'Minimum', -1000000000, 1000000000);
        const max = integerField(root, 'max', 'Maximum', -1000000000, 1000000000);
        const quantity = integerField(root, 'quantity', 'Number of results', 1, 100);
        if (min > max) throw new Error('Minimum must be less than or equal to maximum.');
        const unique = field(root, 'unique').checked;
        const rangeSize = max - min + 1;
        if (unique && quantity > rangeSize) throw new Error('There are not enough different numbers in that range.');
        const values = [];
        if (unique) {
          const chosen = new Set();
          while (chosen.size < quantity) chosen.add(min + randomInt(rangeSize));
          values.push(...chosen);
        } else {
          for (let i = 0; i < quantity; i += 1) values.push(min + randomInt(rangeSize));
        }
        groups = [{ heading: 'Random number' + (quantity === 1 ? '' : 's'), items: values.map(String) }];
        setStatus(root, `${quantity} result${quantity === 1 ? '' : 's'} generated from ${min} to ${max}.`);
      } else if (mode === 'dates') {
        const from = field(root, 'from').value;
        const to = field(root, 'to').value;
        const start = Date.parse(`${from}T00:00:00Z`);
        const end = Date.parse(`${to}T00:00:00Z`);
        const quantity = integerField(root, 'quantity', 'Number of dates', 1, 100);
        if (!from || !to || !Number.isFinite(start) || !Number.isFinite(end)) throw new Error('Choose a valid start date and end date.');
        if (start > end) throw new Error('Start date must be on or before the end date.');
        const dayCount = Math.floor((end - start) / DAY_MS) + 1;
        const unique = field(root, 'unique').checked;
        if (unique && quantity > dayCount) throw new Error('That date range does not contain enough different days.');
        let offsets;
        if (unique) {
          const chosen = new Set();
          while (chosen.size < quantity) chosen.add(randomInt(dayCount));
          offsets = [...chosen];
        } else {
          offsets = Array.from({ length: quantity }, () => randomInt(dayCount));
        }
        const dates = offsets.map((offset) => new Date(start + offset * DAY_MS).toISOString().slice(0, 10));
        groups = [{ heading: 'Random date' + (quantity === 1 ? '' : 's'), items: dates }];
        setStatus(root, `${quantity} date${quantity === 1 ? '' : 's'} selected from the inclusive date range.`);
      }
      renderGroups(root, groups);
    } catch (error) {
      showError(root, error);
    }
  };
  document.querySelectorAll('form[data-tool]').forEach((root) => {
    root.addEventListener('submit', (event) => {
      event.preventDefault();
      generate(root);
    });
    root.querySelector('[data-copy]').addEventListener('click', async () => {
      const text = root.dataset.copyText || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setStatus(root, 'Copied the results to your clipboard.');
      } catch (_) {
        const temp = document.createElement('textarea');
        temp.value = text;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.append(temp);
        temp.select();
        const copied = document.execCommand('copy');
        temp.remove();
        setStatus(root, copied ? 'Copied the results to your clipboard.' : 'Clipboard access was blocked. Select and copy the results instead.', !copied);
      }
    });
  });
  const dateForm = form('form[data-tool="dates"]');
  if (dateForm) {
    const start = field(dateForm, 'from');
    const end = field(dateForm, 'to');
    const today = new Date();
    const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    const plusThirty = new Date(todayUtc.getTime() + 30 * DAY_MS);
    start.value = todayUtc.toISOString().slice(0, 10);
    end.value = plusThirty.toISOString().slice(0, 10);
  }
})();
