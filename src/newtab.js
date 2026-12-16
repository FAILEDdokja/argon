// Argon New Tab: dedicated full-screen empty-browser interface, reusing background search & routing.
(() => {
  const send = (msg) => new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (r) => {
        void chrome.runtime.lastError;
        resolve(r ?? null);
      });
    } catch { resolve(null); }
  });

  const app = document.getElementById('app');
  const bgLayer = document.getElementById('bg-layer');
  const centerWrap = document.querySelector('.center-wrap');
  const searchCard = document.querySelector('.search-card');
  const resultsWrap = document.getElementById('results-wrap');
  const emptyState = document.getElementById('empty-state');
  const input = document.getElementById('search-input');
  const list = document.getElementById('results');
  const scopePill = document.getElementById('scope-pill');
  const customizeBtn = document.getElementById('btn-customize');

  const COMMAND_MODE = /^(>|-(?![\d.(]))/;
  const SCOPE_LABELS = { tabs: 'Tabs', bookmarks: 'Bookmarks', history: 'History', closed: 'Closed', actions: 'Actions' };
  const ACTION = {
    tab: 'Switch to Tab',
    google: 'Search Google',
    suggest: 'Search Google',
    history: 'Search Again',
    command: 'Run'
  };

  const svg = (body) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    search: svg('<circle cx="8.75" cy="8.75" r="5.25"/><path d="m12.75 12.75 3.75 3.75"/>'),
    history: svg('<path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6"/><path d="M3.5 3.75V6.5h2.75"/><path d="M10 6.75V10l2.25 1.5"/>'),
    globe: svg('<circle cx="10" cy="10" r="6.75"/><path d="M3.25 10h13.5M10 3.25c2.1 2.3 2.1 11.2 0 13.5M10 3.25c-2.1 2.3-2.1 11.2 0 13.5"/>'),
    answer: svg('<rect x="4.25" y="3.25" width="11.5" height="13.5" rx="2.25"/><path d="M7 6.5h6M7.25 10h.01M10 10h.01M12.75 10h.01M7.25 13h.01M10 13h.01M12.75 13h.01"/>'),
    command: svg('<path d="m6 6.5 3.5 3.5L6 13.5M11 14h4"/>'),
    compass: svg('<circle cx="10" cy="10" r="6.75"/><path d="m12.75 7.25-1.5 4.25-4.25 1.5 1.5-4.25z"/>')
  };

  let tabId = null;
  let isPaletteOpen = false;
  let typed = '';
  let rows = [];
  let local = [];
  let remote = [];
  let sel = 0;
  let userMovedSel = false;
  const selVisible = () => typed.trim() !== '' || userMovedSel;
  let seq = 0;
  let allowFill = true;
  let hoverIdx = -1;
  let objectUrl = null;
  let maxRows = 7;
  let launchShortcut = '';
  let selfOpened = -1e9;
  let lastToggle = -1e9;

  function revokeWallpaperUrl() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  }

  async function applyAppearance(s) {
    const cfg = s && typeof s === 'object' ? s : {};
    const mode = cfg.newTabMode || 'blurred-black';
    const blur = Number.isFinite(Number(cfg.newTabBlur)) ? Number(cfg.newTabBlur) : 18;
    const darkness = Number.isFinite(Number(cfg.newTabDarkness)) ? Number(cfg.newTabDarkness) : 45;
    const opacity = Number.isFinite(Number(cfg.newTabOpacity)) ? Number(cfg.newTabOpacity) : 92;
    const n = Number(cfg.maxRows);
    maxRows = Number.isFinite(n) ? Math.min(12, Math.max(5, Math.round(n))) : 7;

    document.body.dataset.bgMode = mode;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--nt-blur', `${blur}px`);
    rootStyle.setProperty('--nt-darkness', String(darkness / 100));
    rootStyle.setProperty('--nt-opacity', String(opacity / 100));

    revokeWallpaperUrl();
    if (mode === 'solid') {
      rootStyle.setProperty('--nt-bg', cfg.newTabColor || '#0b0d12');
      rootStyle.setProperty('--nt-bg-image', 'none');
    } else if (mode === 'gradient') {
      const angle = Number.isFinite(Number(cfg.newTabGradientAngle)) ? Number(cfg.newTabGradientAngle) : 135;
      const start = cfg.newTabGradientStart || '#0f172a';
      const end = cfg.newTabGradientEnd || '#1e1b4b';
      rootStyle.setProperty('--nt-bg', start);
      rootStyle.setProperty('--nt-bg-image', `linear-gradient(${angle}deg, ${start}, ${end})`);
    } else if (mode === 'image') {
      rootStyle.setProperty('--nt-bg', '#07080c');
      let imgCss = 'url(assets/newtab.jpg)';
      if (cfg.newTabImageSource === 'custom' && window.ArgonWallpaperStore) {
        const blob = await window.ArgonWallpaperStore.loadWallpaper();
        if (blob) {
          objectUrl = URL.createObjectURL(blob);
          imgCss = `url("${objectUrl}")`;
        }
      }
      rootStyle.setProperty('--nt-bg-image', imgCss);
    } else {
      rootStyle.setProperty('--nt-bg', '#07080c');
      rootStyle.setProperty('--nt-bg-image', 'none');
    }
    void bgLayer;
  }

  function parseScope(raw) {
    const m = (raw || '').match(/^\s*@(tabs|bookmarks|history|closed|actions)(?:\s+(.*))?$/i);
    if (!m) return null;
    const id = m[1].toLowerCase();
    const hasSpace = /\s/.test((raw || '').replace(/^\s+/, '').slice(1));
    if (!hasSpace && (raw || '').trim().length < id.length + 1) return null;
    return { id, label: SCOPE_LABELS[id], query: (m[2] || '').trim() };
  }

  function syncScopePill() {
    const sc = parseScope(typed);
    if (sc) {
      scopePill.textContent = sc.label;
      scopePill.hidden = false;
    } else {
      scopePill.hidden = true;
    }
  }

  function faviconUrl(url) {
    try { return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`); } catch { return ''; }
  }

  function iconFor(r) {
    const box = document.createElement('span');
    box.className = 'row-ico';
    if (r.kind === 'google' || r.kind === 'suggest') box.innerHTML = ICON.search;
    else if (r.kind === 'history') box.innerHTML = ICON.history;
    else if (r.kind === 'answer') box.innerHTML = ICON.answer;
    else if (r.kind === 'command') box.innerHTML = ICON.command;
    else if (r.kind === 'scope') box.innerHTML = ICON.compass;
    else if (r.internal) box.innerHTML = ICON.compass;
    else {
      const img = document.createElement('img');
      img.alt = '';
      img.src = faviconUrl(r.icon || r.url);
      img.onerror = () => { box.innerHTML = ICON.globe; };
      box.append(img);
    }
    return box;
  }

  function merge() {
    if (COMMAND_MODE.test(typed.trim()) || typed.trim().startsWith('@')) return local;
    const seen = new Set(local.map((r) => (['url', 'page', 'tab', 'bookmark', 'internal'].includes(r.kind) ? 'u:' + (r.url || '').replace(/\/$/, '')
      : r.kind === 'answer' ? 'a' : 's:' + r.title.toLowerCase())));
    const extra = remote.filter((r) => {
      if (r.kind === 'suggest' && seen.has('s:' + r.title.toLowerCase())) return false;
      seen.add('s:' + r.title.toLowerCase());
      return true;
    });
    const merged = [...local];
    const g = merged.findIndex((r) => r.kind === 'google');
    const at = g >= 0 ? g + 1 : 0;
    merged.splice(at, 0, ...extra);
    return merged.slice(0, Math.max(maxRows, local.filter((r) => r.kind === 'tab').length));
  }

  function syncExpandedUi() {
    centerWrap.classList.toggle('expanded', isPaletteOpen);
    searchCard.classList.toggle('expanded', isPaletteOpen);
    input.setAttribute('aria-expanded', isPaletteOpen ? 'true' : 'false');
    resultsWrap.classList.toggle('has-rows', isPaletteOpen && rows.length > 0);
    emptyState.hidden = !(isPaletteOpen && rows.length === 0);
  }

  function render() {
    syncExpandedUi();
    if (!isPaletteOpen || !rows.length) {
      list.replaceChildren();
      input.setAttribute('aria-activedescendant', '');
      return;
    }
    const frag = document.createDocumentFragment();
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = `row kind-${r.kind}` + (i === sel && selVisible() ? ' sel' : '');
      li.setAttribute('role', 'option');
      li.id = 'nt-row-' + i;
      const text = document.createElement('span');
      text.className = 'row-text';
      const title = document.createElement('span');
      title.className = 'row-title';
      title.textContent = r.title;
      text.append(title);
      if (r.subtitle) text.append(Object.assign(document.createElement('span'), { className: 'row-sub', textContent: r.subtitle }));
      const action = document.createElement('span');
      action.className = 'row-action';
      action.textContent = r.action || ACTION[r.kind] || 'Open';
      li.append(iconFor(r), text, action);
      if (['tab', 'bookmark', 'internal', 'history', 'scope', 'closed'].includes(r.kind) || (r.kind === 'page' && r.removable)) {
        li.append(Object.assign(document.createElement('span'), {
          className: 'row-badge',
          textContent: r.kind === 'tab' ? 'Tab' : r.kind === 'bookmark' ? 'Bookmark' : r.kind === 'internal' ? (r.badge || 'Internal') : r.kind === 'scope' ? (r.badge || 'Scope') : r.kind === 'closed' ? 'Closed' : 'History'
        }));
      }
      frag.append(li);
    });
    list.replaceChildren(frag);
    hoverIdx = -1;
    markSelected(false);
  }

  function markSelected(scroll = true) {
    const els = list.children;
    const visible = selVisible();
    for (let i = 0; i < els.length; i++) els[i].classList.toggle('sel', visible && i === sel);
    input.setAttribute('aria-activedescendant', visible && rows[sel] ? 'nt-row-' + sel : '');
    if (scroll && visible) els[sel]?.scrollIntoView({ block: 'nearest' });
  }

  function applyAutofill() {
    if (!allowFill || !typed || sel !== 0 || input.value !== typed || input.selectionStart !== input.value.length) return;
    const fill = rows[0]?.complete;
    if (!fill || !fill.toLowerCase().startsWith(typed.toLowerCase())) return;
    input.value = typed + fill.slice(typed.length);
    input.setSelectionRange(typed.length, input.value.length);
  }

  async function update() {
    const id = ++seq;
    const q = typed;
    syncScopePill();
    const trimmed = q.trim();
    if (!trimmed && !isPaletteOpen) {
      local = [];
      remote = [];
      rows = [];
      render();
      return;
    }
    const [res, sug] = await Promise.all([
      send({ type: 'query', q, tabId }),
      trimmed && !COMMAND_MODE.test(trimmed) && !trimmed.startsWith('@') ? send({ type: 'suggest', q }) : Promise.resolve([])
    ]);
    if (id !== seq) return;
    local = Array.isArray(res) ? res : [];
    remote = Array.isArray(sug) ? sug : [];
    rows = merge();
    sel = 0;
    userMovedSel = false;
    render();
    applyAutofill();
  }

  function openInlinePalette() {
    if (isPaletteOpen) return;
    isPaletteOpen = true;
    userMovedSel = false;
    input.focus({ preventScroll: true });
    update();
  }

  function closeInlinePalette() {
    if (!isPaletteOpen) return;
    isPaletteOpen = false;
    sel = 0;
    userMovedSel = false;
    if (input.value !== typed) {
      input.value = typed;
      input.setSelectionRange(typed.length, typed.length);
    }
    if (!typed.trim()) {
      local = [];
      remote = [];
      rows = [];
    }
    render();
    input.focus({ preventScroll: true });
  }

  function toggleInlinePalette() {
    lastToggle = performance.now();
    if (isPaletteOpen) closeInlinePalette();
    else openInlinePalette();
  }

  function move(d) {
    if (!rows.length) return;
    if (!selVisible()) {
      userMovedSel = true;
      sel = d > 0 ? 0 : rows.length - 1;
    } else {
      userMovedSel = true;
      sel = (sel + d + rows.length) % rows.length;
    }
    markSelected(true);
    if (input.value !== typed) {
      input.value = typed;
      input.setSelectionRange(typed.length, typed.length);
    }
    if (sel === 0 && typed) applyAutofill();
  }

  async function go(e, row, fromClick = false) {
    if (!typed.trim() && !userMovedSel && !fromClick) return;
    if (row?.kind === 'scope') {
      typed = `@${row.scope} `;
      input.value = typed;
      userMovedSel = false;
      allowFill = false;
      return update();
    }
    if (row?.kind === 'answer' && row.copy) {
      navigator.clipboard?.writeText(row.copy).catch(() => {});
      return;
    }
    const mode = e.ctrlKey || e.metaKey || e.button === 1 ? 'background' : 'here';
    if (e.altKey && typed.trim()) {
      await send({ type: 'open', url: 'https://www.google.com/search?q=' + encodeURIComponent(typed.trim()).replace(/%20/g, '+'), mode, tabId });
      return;
    }
    if (row) {
      await send({ type: 'open', row, mode, tabId });
    } else if (typed.trim()) {
      await send({ type: 'go', q: typed, mode, tabId });
    }
  }

  function matchesShortcut(e, combo) {
    if (!combo) return false;
    const parts = combo.split('+');
    const key = parts[parts.length - 1];
    if (e.ctrlKey !== parts.includes('Ctrl') || e.altKey !== parts.includes('Alt') || e.shiftKey !== parts.includes('Shift') || e.metaKey !== parts.includes('Meta')) return false;
    const evKey = e.key?.length === 1 ? e.key.toUpperCase() : e.key === ' ' ? 'Space' : e.key;
    if (evKey === key) return true;
    const code = e.code || '';
    const codeKey = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : code;
    return codeKey === key;
  }

  addEventListener('keydown', (e) => {
    if (e.isComposing || e.repeat || !e.isTrusted) return;
    if (launchShortcut && matchesShortcut(e, launchShortcut)) {
      const now = performance.now();
      if (now - lastToggle > 250) {
        e.preventDefault();
        e.stopImmediatePropagation();
        selfOpened = now;
        toggleInlinePalette();
      }
    }
  }, true);

  input.addEventListener('input', (e) => {
    allowFill = !e.inputType?.startsWith('delete');
    userMovedSel = false;
    typed = input.value;
    if (typed.trim() && !isPaletteOpen) isPaletteOpen = true;
    update();
  });

  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (parseScope(typed)) {
        typed = '';
        input.value = '';
        userMovedSel = false;
        allowFill = false;
        return update();
      }
      if (isPaletteOpen) {
        closeInlinePalette();
        return;
      }
      if (typed) {
        typed = '';
        input.value = '';
        userMovedSel = false;
        return update();
      }
      return;
    }
    if (e.key === 'Tab') { e.preventDefault(); return move(e.shiftKey ? -1 : 1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); return move(1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); return move(-1); }
    if (e.key === 'Enter') { e.preventDefault(); return go(e, rows[sel]); }
    if (e.key === 'Delete' && e.shiftKey && selVisible() && rows[sel]?.removable) {
      e.preventDefault();
      send({ type: 'remove', row: rows[sel] }).then(() => update());
      return;
    }
    if ((e.key === 'ArrowRight' || e.key === 'End') && input.selectionEnd === input.value.length && input.selectionStart < input.selectionEnd) {
      typed = input.value;
      allowFill = false;
      update();
    }
  });

  list.addEventListener('mousemove', (e) => {
    const li = e.target.closest?.('.row');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i === hoverIdx) return;
    list.children[hoverIdx]?.classList.remove('hover');
    hoverIdx = i;
    if (i >= 0 && (i !== sel || !selVisible())) li.classList.add('hover');
  });
  list.addEventListener('mouseleave', () => { list.children[hoverIdx]?.classList.remove('hover'); hoverIdx = -1; });
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('mouseup', (e) => {
    if (e.button > 1) return;
    const li = e.target.closest?.('.row');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i >= 0) go(e, rows[i], true);
  });

  document.addEventListener('mousedown', (e) => {
    if (isPaletteOpen && !searchCard.contains(e.target) && !customizeBtn.contains(e.target)) {
      closeInlinePalette();
    }
  });

  customizeBtn.addEventListener('click', () => {
    send({ type: 'open-manager', section: 'settings' });
  });

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type === 'toggle') {
      if (performance.now() - selfOpened < 1000) {
        selfOpened = -1e9;
        return void reply('ok');
      }
      const hadFocus = document.hasFocus();
      show();
      toggleInlinePalette();
      window.focus();
      input.focus({ preventScroll: true });
      reply(hadFocus ? 'ok' : 'ok-unfocused');
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.shortcut) {
      launchShortcut = typeof changes.shortcut.newValue === 'string' ? changes.shortcut.newValue : '';
    }
    if (area === 'local' && changes.argonSettings) {
      applyAppearance(changes.argonSettings.newValue);
    }
  });

  addEventListener('unload', revokeWallpaperUrl);

  // Focus: Chromium focuses the address bar on New Tab navigations, so the page keeps asking for focus until it
  // gets it (or the person clicks somewhere / types). A focused page means typing lands in Argon's input.
  function claimFocus() {
    let tries = 0;
    const tick = () => {
      if (document.activeElement === input && document.hasFocus()) return;
      window.focus();
      input.focus({ preventScroll: true });
      if (++tries < 12) setTimeout(tick, 80);
    };
    tick();
  }
  addEventListener('focus', () => { if (document.activeElement !== input && !isPaletteOpen) input.focus({ preventScroll: true }); });

  let expandHandled = false;
  const openExpandedOnLoad = location.hash === '#expanded';
  function show() {
    if (!app.hidden && app.classList.contains('ready')) return;
    app.hidden = false;
    if (openExpandedOnLoad && !expandHandled) {
      expandHandled = true;
      openInlinePalette();
    }
    requestAnimationFrame(() => {
      app.classList.add('ready');
      claimFocus();
    });
  }

  // Fail open: the page always appears. Settings and the tab id arrive when they arrive.
  (async () => {
    typed = '';
    input.value = '';
    const hydrate = (async () => {
      const current = await chrome.tabs.getCurrent().catch(() => null);
      tabId = current?.id ?? null;
      const init = tabId == null ? await send({ type: 'newtab-init' }) : null;
      if (tabId == null) tabId = init?.tabId ?? null;
      await applyAppearance(await send({ type: 'get-settings' }));
      const cmds = await chrome.commands?.getAll?.().catch(() => []);
      launchShortcut = cmds?.find((c) => c.name === 'toggle-palette')?.shortcut || '';
    })().catch(() => {});
    // Wait briefly so the wallpaper doesn't pop in after the page, but never block on it.
    await Promise.race([hydrate, new Promise((r) => setTimeout(r, 400))]);
    show();
  })();
})();
