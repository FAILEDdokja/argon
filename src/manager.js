// Argon Browser Hub: Settings, Extensions Manager, Downloads, History, and Native Internal Pages.
(() => {
  const SVG = {
    gear: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="2.5"/><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5.05 5.05l1.4 1.4M13.55 13.55l1.4 1.4M5.05 14.95l1.4-1.4M13.55 6.45l1.4-1.4"/></svg>',
    puzzle: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4.5a1.75 1.75 0 0 1 3.5 0V6H15v3.5h-1.5a1.75 1.75 0 0 0 0 3.5H15v3.5H4.5V13H6a1.75 1.75 0 0 0 0-3.5H4.5V6H8z"/></svg>',
    download: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5v9M6.25 8.75 10 12.5l3.75-3.75M4 16h12"/></svg>',
    history: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6"/><path d="M3.5 3.75V6.5h2.75"/><path d="M10 6.75V10l2.25 1.5"/></svg>',
    compass: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="6.75"/><path d="m12.75 7.25-1.5 4.25-4.25 1.5 1.5-4.25z"/></svg>',
    search: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8.75" cy="8.75" r="5.25"/><path d="m12.75 12.75 3.75 3.75"/></svg>',
    globe: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="6.75"/><path d="M3.25 10h13.5M10 3.25c2.1 2.3 2.1 11.2 0 13.5M10 3.25c-2.1 2.3-2.1 11.2 0 13.5"/></svg>',
    keyboard: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="2.75" y="5" width="14.5" height="10" rx="2"/><path d="M6 8.25h.01M9 8.25h.01M12 8.25h.01M14.25 8.25h.01M6.5 11.75h7"/></svg>',
    bookmark: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 3.75h9a1 1 0 0 1 1 1v11.5L10 13l-5.5 3.25V4.75a1 1 0 0 1 1-1z"/></svg>',
    shield: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.25 15.5 5.5v4.25c0 3.5-2.3 5.9-5.5 7-3.2-1.1-5.5-3.5-5.5-7V5.5L10 3.25z"/></svg>',
    code: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m7.25 6.5-3.5 3.5 3.5 3.5M12.75 6.5l3.5 3.5-3.5 3.5M11 4.5 9 15.5"/></svg>',
    terminal: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="m6.5 8 2.5 2-2.5 2M10.5 12h3"/></svg>',
    'book-open': '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5.5c-1.8-1.2-4-1.5-6.25-1.25v10.5c2.25-.25 4.45.05 6.25 1.25 1.8-1.2 4-1.5 6.25-1.25V4.25C14 4 11.8 4.3 10 5.5z"/><path d="M10 5.5V16"/></svg>',
    star: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3.25 2.05 4.15 4.6.67-3.32 3.24.78 4.58L10 13.73l-4.11 2.16.78-4.58-3.32-3.24 4.6-.67L10 3.25z"/></svg>',
    'star-filled': '<svg viewBox="0 0 20 20" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="m10 3.25 2.05 4.15 4.6.67-3.32 3.24.78 4.58L10 13.73l-4.11 2.16.78-4.58-3.32-3.24 4.6-.67L10 3.25z"/></svg>'
  };

  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = SVG[el.dataset.icon] || '';
  });

  const TABS = {
    settings: { title: 'Settings', subtitle: 'Configure Argon and jump to native Helium/Chromium settings.' },
    extensions: { title: 'Extensions', subtitle: 'Inspect, toggle, and manage installed extensions and permissions.' },
    downloads: { title: 'Downloads', subtitle: 'Monitor active downloads, open files, and manage download history.' },
    history: { title: 'History', subtitle: 'Search, revisit, and clear your browsing history.' },
    internal: { title: 'Internal Pages', subtitle: 'Direct access to native Helium and Chromium browser pages.' }
  };

  const NATIVE_SETTINGS = [
    { title: 'General Settings', desc: 'Startup, profiles, default browser', url: 'chrome://settings' },
    { title: 'Privacy & Security', desc: 'Safe browsing, site permissions, HTTPS', url: 'chrome://settings/privacy' },
    { title: 'Clear Browsing Data', desc: 'Delete cookies, cache, and site data', url: 'chrome://settings/clearBrowserData' },
    { title: 'Search Engines', desc: 'Manage default search engine & site search', url: 'chrome://settings/search' },
    { title: 'Appearance', desc: 'Theme, toolbar, fonts, page zoom', url: 'chrome://settings/appearance' },
    { title: 'Password Manager', desc: 'Saved passwords and passkeys', url: 'chrome://password-manager/passwords' },
    { title: 'Cookies & Site Data', desc: 'Third-party cookies and permissions', url: 'chrome://settings/cookies' },
    { title: 'Downloads Location', desc: 'Default folder and ask-before-saving', url: 'chrome://settings/downloads' },
    { title: 'Languages', desc: 'Display language and spell check', url: 'chrome://settings/languages' },
    { title: 'System & Performance', desc: 'Memory saver, hardware acceleration', url: 'chrome://settings/system' },
    { title: 'Extension Shortcuts', desc: 'Configure browser-level extension shortcuts', url: 'chrome://extensions/shortcuts' },
    { title: 'Experiments (Flags)', desc: 'Advanced Chromium & Helium flags', url: 'chrome://flags' }
  ];

  const DEFAULT_SETTINGS = {
    searchEngine: 'google',
    maxRows: 7,
    backdropBlur: true,
    showTabs: true,
    showBookmarks: true,
    showHistory: true,
    showSuggest: true,
    showCalculator: true,
    inlineAutofill: true,
    contextMenus: true,
    launchShortcut: 'Alt+Space',
    newTabMode: 'blurred-black',
    newTabColor: '#0b0d12',
    newTabGradientStart: '#0f172a',
    newTabGradientEnd: '#1e1b4b',
    newTabGradientAngle: 135,
    newTabImageSource: 'preset',
    newTabBlur: 18,
    newTabDarkness: 45,
    newTabOpacity: 92,
    newTabImageUpdatedAt: 0
  };

  const NEWTAB_DEFAULTS = {
    newTabMode: DEFAULT_SETTINGS.newTabMode,
    newTabColor: DEFAULT_SETTINGS.newTabColor,
    newTabGradientStart: DEFAULT_SETTINGS.newTabGradientStart,
    newTabGradientEnd: DEFAULT_SETTINGS.newTabGradientEnd,
    newTabGradientAngle: DEFAULT_SETTINGS.newTabGradientAngle,
    newTabImageSource: DEFAULT_SETTINGS.newTabImageSource,
    newTabBlur: DEFAULT_SETTINGS.newTabBlur,
    newTabDarkness: DEFAULT_SETTINGS.newTabDarkness,
    newTabOpacity: DEFAULT_SETTINGS.newTabOpacity,
    newTabImageUpdatedAt: 0
  };

  let shortcutRecording = false;

  let activeTab = 'settings';
  let searchQuery = '';
  let extFilter = 'all';
  let dlFilter = 'all';
  let historyRange = '7d';
  let internalFilter = 'all';
  let internalSort = 'favorites';
  let currentSettings = { ...DEFAULT_SETTINGS };
  let dlPollTimer = null;

  const searchInput = document.getElementById('search-input');
  const headerActions = document.getElementById('header-actions');
  const statusBanner = document.getElementById('status-banner');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalSub = document.getElementById('modal-sub');
  const modalIcon = document.getElementById('modal-icon');
  const modalBody = document.getElementById('modal-body');
  const modalFoot = document.getElementById('modal-foot');

  const send = (msg) => new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (r) => {
      void chrome.runtime.lastError;
      resolve(r ?? null);
    });
  });

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
    for (const c of children) {
      if (c !== null && c !== undefined && c !== false) node.append(c);
    }
    return node;
  }

  function showBanner(msg, isError = false) {
    if (!msg) {
      statusBanner.hidden = true;
      return;
    }
    statusBanner.textContent = msg;
    statusBanner.className = isError ? 'banner error' : 'banner';
    statusBanner.hidden = false;
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => { statusBanner.hidden = true; }, 4000);
  }

  async function openTab(url) {
    if (/^(chrome|edge|brave|helium|about):/i.test(url)) {
      const res = await send({ type: 'open-internal', url, mode: 'new' });
      if (res?.error) showBanner(`Could not open ${url}: ${res.error}`, true);
      return;
    }
    try {
      await chrome.tabs.create({ url });
    } catch (e) {
      showBanner(`Could not open ${url}: ${e?.message || e}`, true);
    }
  }

  function faviconUrl(url) {
    try { return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`); } catch { return ''; }
  }

  function formatBytes(n) {
    if (!Number.isFinite(n) || n < 0) return '';
    if (n < 1024) return `${n} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
    return `${n.toFixed(n >= 10 ? 1 : 2)} ${units[i]}`;
  }

  function formatTime(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // ---------- Shortcuts Status ----------

  async function refreshShortcutPill() {
    const pill = document.getElementById('shortcut-pill');
    try {
      const s = await send({ type: 'get-settings' });
      if (s && typeof s === 'object' && !s.error) currentSettings = { ...DEFAULT_SETTINGS, ...s };
      const configured = currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut;
      const cmds = await chrome.commands.getAll();
      const globalCmd = cmds.find((c) => c.name === 'toggle-palette')?.shortcut || '';
      pill.textContent = `Launch: ${configured}${globalCmd && globalCmd !== configured ? ` (Global: ${globalCmd})` : ''}`;
      pill.className = 'shortcut-pill ok';
    } catch {
      pill.textContent = `Launch: ${currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut}`;
    }
  }

  // ---------- Modal ----------

  function openModal({ title, subtitle = '', iconUrl = '', bodyNodes = [], footButtons = [] }) {
    modalTitle.textContent = title;
    modalSub.textContent = subtitle;
    if (iconUrl) {
      modalIcon.src = iconUrl;
      modalIcon.hidden = false;
    } else {
      modalIcon.hidden = true;
    }
    modalBody.replaceChildren(...bodyNodes);
    modalFoot.replaceChildren(...footButtons);
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    modalBackdrop.hidden = true;
  }

  document.getElementById('modal-close').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });

  // ---------- Tab Navigation ----------

  function setTab(tab, updateHash = true) {
    if (!TABS[tab]) tab = 'settings';
    activeTab = tab;
    if (updateHash && location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);

    document.querySelectorAll('.nav-item').forEach((b) => {
      b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false');
    });
    document.getElementById('page-title').textContent = TABS[tab].title;
    document.getElementById('page-subtitle').textContent = TABS[tab].subtitle;

    for (const k of Object.keys(TABS)) {
      document.getElementById(`view-${k}`).hidden = k !== tab;
    }
    searchInput.value = searchQuery;
    renderCurrentTab();
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      searchQuery = '';
      setTab(btn.dataset.tab);
    });
  });

  document.getElementById('btn-welcome').addEventListener('click', () => {
    openTab(chrome.runtime.getURL('src/welcome.html'));
  });

  // ---------- Settings View ----------

  async function saveSettings(patch) {
    const next = { ...currentSettings, ...patch };
    const saved = await send({ type: 'save-settings', settings: next });
    if (saved && typeof saved === 'object' && !saved.error) {
      currentSettings = saved;
      showBanner('Settings saved');
    } else {
      showBanner('Failed to save settings', true);
    }
  }

  function toggleRow(title, desc, key) {
    const input = el('input', { type: 'checkbox' });
    input.checked = Boolean(currentSettings[key]);
    input.addEventListener('change', () => saveSettings({ [key]: input.checked }));
    const sw = el('label', { class: 'switch' }, input, el('span', { class: 'switch-track' }), el('span', { class: 'switch-thumb' }));
    return el('div', { class: 'setting-row' },
      el('div', { class: 'setting-info' }, el('h3', { text: title }), el('p', { text: desc })),
      sw
    );
  }

  async function renderSettings() {
    const view = document.getElementById('view-settings');
    headerActions.replaceChildren(
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://settings') }, 'Open chrome://settings'),
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://extensions/shortcuts') }, 'Shortcuts')
    );

    const s = await send({ type: 'get-settings' });
    if (s && typeof s === 'object' && !s.error) currentSettings = { ...DEFAULT_SETTINGS, ...s };

    const q = searchQuery.trim().toLowerCase();
    const matches = (text) => !q || text.toLowerCase().includes(q);

    const nodes = [];

    // Argon Preferences
    const argonRows = [];
    if (matches('Default Search Engine google duckduckgo bing brave kagi startpage')) {
      const sel = el('select', { class: 'select', 'aria-label': 'Default Search Engine' },
        el('option', { value: 'google', text: 'Google' }),
        el('option', { value: 'duckduckgo', text: 'DuckDuckGo' }),
        el('option', { value: 'bing', text: 'Bing' }),
        el('option', { value: 'brave', text: 'Brave Search' }),
        el('option', { value: 'kagi', text: 'Kagi' }),
        el('option', { value: 'startpage', text: 'Startpage' })
      );
      sel.value = currentSettings.searchEngine;
      sel.addEventListener('change', () => saveSettings({ searchEngine: sel.value }));
      argonRows.push(el('div', { class: 'setting-row' },
        el('div', { class: 'setting-info' }, el('h3', { text: 'Default Search Engine' }), el('p', { text: 'Used for plain searches in the Argon palette and context menu.' })),
        sel
      ));
    }

    if (matches('Maximum Palette Rows results height')) {
      const sel = el('select', { class: 'select', 'aria-label': 'Maximum Palette Rows' },
        ...[5, 6, 7, 8, 9, 10].map((n) => el('option', { value: String(n), text: `${n} rows` }))
      );
      sel.value = String(currentSettings.maxRows);
      sel.addEventListener('change', () => saveSettings({ maxRows: Number(sel.value) }));
      argonRows.push(el('div', { class: 'setting-row' },
        el('div', { class: 'setting-info' }, el('h3', { text: 'Maximum Palette Rows' }), el('p', { text: 'Number of results shown in the floating command palette.' })),
        sel
      ));
    }

    const toggles = [
      ['Backdrop Blur', 'Apply subtle background blur behind the floating palette.', 'backdropBlur'],
      ['Inline Autofill', 'Complete matching domains and past searches directly in the palette input.', 'inlineAutofill'],
      ['Show Open Tabs', 'Prioritize matching open tabs in palette results.', 'showTabs'],
      ['Show Bookmarks', 'Include saved bookmarks in palette results.', 'showBookmarks'],
      ['Show Browsing History', 'Include visited pages and past searches in palette results.', 'showHistory'],
      ['Show Search Suggestions', 'Fetch live autocomplete suggestions while typing.', 'showSuggest'],
      ['Inline Calculator', 'Evaluate arithmetic expressions directly in the palette.', 'showCalculator'],
      ['Context Menu Actions', 'Add Argon actions to page, link, image, and selection right-click menus.', 'contextMenus']
    ];
    for (const [title, desc, key] of toggles) {
      if (matches(`${title} ${desc}`)) argonRows.push(toggleRow(title, desc, key));
    }

    if (argonRows.length) {
      nodes.push(el('div', { class: 'section-title', text: 'Argon Preferences' }));
      nodes.push(el('div', { class: 'card' }, ...argonRows));
      nodes.push(el('div', { style: 'margin-top: 10px; display: flex; justify-content: flex-end;' },
        el('button', {
          class: 'btn-ghost btn-sm',
          type: 'button',
          onclick: async () => {
            await saveSettings({ ...DEFAULT_SETTINGS });
            if (window.ArgonWallpaperStore) await window.ArgonWallpaperStore.clearWallpaper().catch(() => {});
            renderSettings();
          }
        }, 'Reset Argon defaults')
      ));
    }

    // Keyboard Shortcuts Section
    const shortcutRows = [];
    if (matches('Keyboard Shortcuts Launch Argon record reset shortcut keybind')) {
      const errorEl = el('p', { class: 'setting-error', hidden: true });
      const captureBtn = el('button', {
        class: 'btn shortcut-capture',
        type: 'button',
        'aria-label': 'Record launch Argon shortcut',
        text: currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut
      });
      const resetBtn = el('button', {
        class: 'btn-ghost btn-sm',
        type: 'button',
        text: 'Reset',
        disabled: (currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut) === DEFAULT_SETTINGS.launchShortcut
      });

      const refreshLaunchUi = () => {
        const current = currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut;
        captureBtn.classList.remove('recording');
        captureBtn.textContent = current;
        resetBtn.disabled = current === DEFAULT_SETTINGS.launchShortcut;
        function matchesCombo(e, combo) {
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

  document.addEventListener('keydown', (e) => {
    if (shortcutRecording || e.repeat || e.isComposing) return;
    const combo = currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut;
    if (matchesCombo(e, combo)) {
      e.preventDefault();
      e.stopPropagation();
      send({ type: 'toggle-palette-for-tab' });
    }
  });

  refreshShortcutPill();
      };

      const RESERVED_COMBOS = new Set([
        'Ctrl+W', 'Meta+W', 'Ctrl+T', 'Meta+T', 'Ctrl+N', 'Meta+N',
        'Ctrl+Shift+T', 'Meta+Shift+T', 'Ctrl+Q', 'Meta+Q',
        'Ctrl+R', 'Meta+R', 'Ctrl+L', 'Meta+L', 'Alt+F4', 'Shift+Delete'
      ]);
      const DISALLOWED_KEYS = new Set([
        'Enter', 'Tab', 'Escape', 'Backspace', 'Delete',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Home', 'End', 'Insert', 'PageUp', 'PageDown'
      ]);

      const validateLaunchShortcut = async (e) => {
        if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return { pending: true };
        const mods = [];
        if (e.ctrlKey) mods.push('Ctrl');
        if (e.altKey) mods.push('Alt');
        if (e.shiftKey) mods.push('Shift');
        if (e.metaKey) mods.push('Meta');
        if (!mods.some((m) => m === 'Ctrl' || m === 'Alt' || m === 'Meta')) {
          return { error: 'Include Ctrl, Alt, or Meta so normal typing is never intercepted.' };
        }
        const code = e.code || '';
        const key = code.startsWith('Key') ? code.slice(3)
          : code.startsWith('Digit') ? code.slice(5)
          : code === 'Space' || e.key === ' ' ? 'Space'
          : code === 'Comma' || e.key === ',' ? 'Comma'
          : code === 'Period' || e.key === '.' ? 'Period'
          : /^F([1-9]|1[0-2])$/i.test(e.key) ? e.key.toUpperCase()
          : e.key.length === 1 ? e.key.toUpperCase()
          : e.key;
        if (!key || DISALLOWED_KEYS.has(key)) {
          return { error: `${key || 'This key'} is reserved for navigation and cannot be used.` };
        }
        const combo = [...mods, key].join('+');
        if (RESERVED_COMBOS.has(combo)) {
          return { error: `${combo} conflicts with a reserved browser shortcut.` };
        }
        try {
          const cmds = await chrome.commands.getAll();
          const conflict = cmds.find((c) => c.name !== 'toggle-palette' && c.shortcut && c.shortcut.toLowerCase() === combo.toLowerCase());
          if (conflict) {
            return { error: `${combo} conflicts with command "${conflict.name}".` };
          }
        } catch { /* commands API unavailable */ }
        return { combo };
      };

      const stopRecording = () => {
        if (!shortcutRecording) return;
        shortcutRecording = false;
        removeEventListener('keydown', onCapture, true);
        refreshLaunchUi();
      };
      const onCapture = async (e) => {
        if (!shortcutRecording) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) {
          errorEl.hidden = true;
          stopRecording();
          return;
        }
        const check = await validateLaunchShortcut(e);
        if (check.pending) return;
        if (check.error) {
          errorEl.textContent = check.error;
          errorEl.hidden = false;
          stopRecording();
          return;
        }
        errorEl.hidden = true;
        stopRecording();
        await saveSettings({ launchShortcut: check.combo });
        refreshLaunchUi();
      };

      captureBtn.addEventListener('click', () => {
        if (shortcutRecording) return stopRecording();
        shortcutRecording = true;
        errorEl.hidden = true;
        captureBtn.classList.add('recording');
        captureBtn.textContent = 'Press shortcut…';
        addEventListener('keydown', onCapture, true);
      });
      resetBtn.addEventListener('click', async () => {
        stopRecording();
        errorEl.hidden = true;
        await saveSettings({ launchShortcut: DEFAULT_SETTINGS.launchShortcut });
        refreshLaunchUi();
      });

      shortcutRows.push(el('div', { class: 'setting-row' },
        el('div', { class: 'setting-info' },
          el('h3', { text: 'Launch Argon' }),
          el('p', { text: 'Shortcut to open or toggle Argon across all websites and Argon pages immediately without reinstalling.' }),
          errorEl
        ),
        el('div', { class: 'shortcut-control' }, captureBtn, resetBtn)
      ));

      let globalShortcutText = 'Checking…';
      try {
        const cmds = await chrome.commands.getAll();
        const g = cmds.find((c) => c.name === 'toggle-palette')?.shortcut;
        globalShortcutText = g ? `Currently: ${g}` : 'Not set in browser';
      } catch { globalShortcutText = 'Unavailable'; }

      shortcutRows.push(el('div', { class: 'setting-row' },
        el('div', { class: 'setting-info' },
          el('h3', { text: 'Browser Global Shortcut' }),
          el('p', { text: `${globalShortcutText}. Chromium MV3 restricts extensions from modifying chrome://extensions/shortcuts programmatically; use this page to customize the global shortcut on restricted chrome:// pages or the address bar.` })
        ),
        el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTab('chrome://extensions/shortcuts') }, 'Open Browser Shortcuts')
      ));
    }

    if (shortcutRows.length) {
      nodes.push(el('div', { class: 'section-title', text: 'Keyboard Shortcuts' }));
      nodes.push(el('div', { class: 'card' }, ...shortcutRows));
    }

    // New Tab Appearance Section
    const newTabRows = [];
    if (matches('New Tab Appearance background mode blurred black solid color wallpaper image gradient blur darkness opacity reset')) {
      const modeSel = el('select', { class: 'select', 'aria-label': 'Background Mode' },
        el('option', { value: 'blurred-black', text: 'Blurred Black (Default)' }),
        el('option', { value: 'solid', text: 'Solid Color' }),
        el('option', { value: 'image', text: 'Custom Image / Wallpaper' }),
        el('option', { value: 'gradient', text: 'Gradient' })
      );
      modeSel.value = currentSettings.newTabMode || DEFAULT_SETTINGS.newTabMode;
      modeSel.addEventListener('change', async () => {
        await saveSettings({ newTabMode: modeSel.value });
        renderSettings();
      });
      newTabRows.push(el('div', { class: 'setting-row' },
        el('div', { class: 'setting-info' },
          el('h3', { text: 'Background Mode' }),
          el('p', { text: 'Applies only to the empty-browser New Tab page. Never affects the floating popup palette.' })
        ),
        modeSel
      ));

      const mode = currentSettings.newTabMode || DEFAULT_SETTINGS.newTabMode;
      if (mode === 'solid') {
        const colorInput = el('input', { type: 'color', class: 'color-input', value: currentSettings.newTabColor || DEFAULT_SETTINGS.newTabColor, 'aria-label': 'Background Color' });
        colorInput.addEventListener('change', () => saveSettings({ newTabColor: colorInput.value }));
        newTabRows.push(el('div', { class: 'setting-row' },
          el('div', { class: 'setting-info' }, el('h3', { text: 'Background Color' }), el('p', { text: 'Choose a solid color for the New Tab canvas.' })),
          el('div', { class: 'color-control' }, colorInput)
        ));
      } else if (mode === 'gradient') {
        const startInput = el('input', { type: 'color', class: 'color-input', value: currentSettings.newTabGradientStart || DEFAULT_SETTINGS.newTabGradientStart, 'aria-label': 'Gradient Start Color' });
        const endInput = el('input', { type: 'color', class: 'color-input', value: currentSettings.newTabGradientEnd || DEFAULT_SETTINGS.newTabGradientEnd, 'aria-label': 'Gradient End Color' });
        startInput.addEventListener('change', () => saveSettings({ newTabGradientStart: startInput.value }));
        endInput.addEventListener('change', () => saveSettings({ newTabGradientEnd: endInput.value }));
        newTabRows.push(el('div', { class: 'setting-row' },
          el('div', { class: 'setting-info' }, el('h3', { text: 'Gradient Colors' }), el('p', { text: 'Start and end colors for the background gradient.' })),
          el('div', { class: 'color-control' }, startInput, endInput)
        ));

        const angleVal = el('span', { class: 'range-value', text: `${currentSettings.newTabGradientAngle ?? 135}°` });
        const angleInput = el('input', { type: 'range', min: 0, max: 360, step: 5, value: currentSettings.newTabGradientAngle ?? 135, 'aria-label': 'Gradient Angle' });
        angleInput.addEventListener('input', () => { angleVal.textContent = `${angleInput.value}°`; });
        angleInput.addEventListener('change', () => saveSettings({ newTabGradientAngle: Number(angleInput.value) }));
        newTabRows.push(el('div', { class: 'setting-row' },
          el('div', { class: 'setting-info' }, el('h3', { text: 'Gradient Angle' }), el('p', { text: 'Direction of the linear gradient.' })),
          el('div', { class: 'range-control' }, angleInput, angleVal)
        ));
      } else if (mode === 'image') {
        const wpErr = el('p', { class: 'setting-error', hidden: true });
        const fileInput = el('input', { type: 'file', accept: 'image/*', hidden: true });
        const sourceSel = el('select', { class: 'select', 'aria-label': 'Wallpaper Source' },
          el('option', { value: 'preset', text: 'Argon Default Wallpaper' }),
          el('option', { value: 'custom', text: 'Custom Uploaded Image' })
        );
        sourceSel.value = currentSettings.newTabImageSource || 'preset';
        sourceSel.addEventListener('change', () => saveSettings({ newTabImageSource: sourceSel.value }));

        const uploadBtn = el('button', { class: 'btn btn-sm', type: 'button', onclick: () => fileInput.click() }, 'Upload Image');
        fileInput.addEventListener('change', async () => {
          const file = fileInput.files?.[0];
          fileInput.value = '';
          if (!file) return;
          if (!file.type.startsWith('image/')) {
            wpErr.textContent = 'Please select a valid image file.';
            wpErr.hidden = false;
            return;
          }
          if (file.size > 15 * 1024 * 1024) {
            wpErr.textContent = 'Image must be smaller than 15 MB.';
            wpErr.hidden = false;
            return;
          }
          wpErr.hidden = true;
          try {
            if (window.ArgonWallpaperStore) {
              await window.ArgonWallpaperStore.saveWallpaper(file);
            }
            await saveSettings({ newTabImageSource: 'custom', newTabImageUpdatedAt: Date.now() });
            sourceSel.value = 'custom';
          } catch (err) {
            wpErr.textContent = `Could not store wallpaper: ${err?.message || err}`;
            wpErr.hidden = false;
          }
        });

        newTabRows.push(el('div', { class: 'setting-row' },
          el('div', { class: 'setting-info' },
            el('h3', { text: 'Wallpaper' }),
            el('p', { text: 'Uploaded images are stored in IndexedDB so local settings stay fast and within quota.' }),
            wpErr
          ),
          el('div', { class: 'shortcut-control' }, sourceSel, uploadBtn, fileInput)
        ));
      }

      const rangeRow = (title, desc, key, min, max, unit) => {
        const val = currentSettings[key] ?? DEFAULT_SETTINGS[key];
        const valEl = el('span', { class: 'range-value', text: `${val}${unit}` });
        const input = el('input', { type: 'range', min, max, step: 1, value: val, 'aria-label': title });
        input.addEventListener('input', () => { valEl.textContent = `${input.value}${unit}`; });
        input.addEventListener('change', () => saveSettings({ [key]: Number(input.value) }));
        return el('div', { class: 'setting-row' },
          el('div', { class: 'setting-info' }, el('h3', { text: title }), el('p', { text: desc })),
          el('div', { class: 'range-control' }, input, valEl)
        );
      };

      newTabRows.push(rangeRow('Blur Intensity', 'Softness of the background blur on the New Tab page.', 'newTabBlur', 0, 40, 'px'));
      newTabRows.push(rangeRow('Darkness Overlay', 'Darkens the background to keep the floating search bar prominent.', 'newTabDarkness', 0, 90, '%'));
      newTabRows.push(rangeRow('Background Opacity', 'Opacity of the background layer.', 'newTabOpacity', 10, 100, '%'));
    }

    if (newTabRows.length) {
      nodes.push(el('div', { class: 'section-title', text: 'New Tab Appearance' }));
      nodes.push(el('div', { class: 'card' }, ...newTabRows));
      nodes.push(el('div', { style: 'margin-top: 10px; display: flex; justify-content: flex-end;' },
        el('button', {
          class: 'btn-ghost btn-sm',
          type: 'button',
          onclick: async () => {
            if (window.ArgonWallpaperStore) await window.ArgonWallpaperStore.clearWallpaper().catch(() => {});
            await saveSettings({ ...NEWTAB_DEFAULTS });
            renderSettings();
          }
        }, 'Reset appearance')
      ));
    }

    // Native Settings
    const filteredNative = NATIVE_SETTINGS.filter((item) => matches(`${item.title} ${item.desc} ${item.url}`));
    if (filteredNative.length) {
      nodes.push(el('div', { class: 'section-title', text: 'Native Browser Settings (Helium / Chromium)' }));
      nodes.push(el('div', { class: 'grid-cards' }, ...filteredNative.map((item) =>
        el('button', { class: 'link-card', type: 'button', onclick: () => openTab(item.url) },
          el('strong', { text: item.title }),
          el('span', { text: item.desc }),
          el('code', { text: item.url })
        )
      )));
    }

    if (!nodes.length) {
      nodes.push(el('div', { class: 'empty' }, el('strong', { text: 'No matching settings' }), el('span', { text: 'Try a different search term.' })));
    }

    view.replaceChildren(...nodes);
  }

  // ---------- Extensions View ----------

  async function renderExtensions() {
    const view = document.getElementById('view-extensions');
    headerActions.replaceChildren(
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://extensions') }, 'Open chrome://extensions'),
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://extensions/shortcuts') }, 'Shortcuts')
    );

    let list = [];
    try {
      list = await chrome.management.getAll();
    } catch (e) {
      view.replaceChildren(el('div', { class: 'empty' }, el('strong', { text: 'Cannot read extensions' }), el('span', { text: String(e?.message || e) })));
      return;
    }

    const selfId = chrome.runtime.id;
    const q = searchQuery.trim().toLowerCase();
    const extensions = list
      .filter((x) => x.type === 'extension' || x.type === 'packaged_app' || x.type === 'hosted_app')
      .filter((x) => extFilter === 'all' || (extFilter === 'enabled' ? x.enabled : !x.enabled))
      .filter((x) => !q || `${x.name} ${x.description || ''} ${x.id}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));

    const counts = {
      all: list.length,
      enabled: list.filter((x) => x.enabled).length,
      disabled: list.filter((x) => !x.enabled).length
    };

    const filterBar = el('div', { class: 'filter-bar' },
      el('div', { class: 'chips' },
        ...[['all', `All (${counts.all})`], ['enabled', `Enabled (${counts.enabled})`], ['disabled', `Disabled (${counts.disabled})`]].map(([id, label]) =>
          el('button', {
            class: `chip${extFilter === id ? ' active' : ''}`,
            type: 'button',
            onclick: () => { extFilter = id; renderExtensions(); }
          }, label)
        )
      ),
      el('span', { class: 'muted', style: 'font-size: 12.5px;', text: 'Install unpacked or update extensions in chrome://extensions' })
    );

    if (!extensions.length) {
      view.replaceChildren(filterBar, el('div', { class: 'empty' }, el('strong', { text: 'No extensions match' }), el('span', { text: 'Adjust your search or filter.' })));
      return;
    }

    const cards = extensions.map((ext) => {
      const isSelf = ext.id === selfId;
      const iconUrl = ext.icons?.slice().sort((a, b) => b.size - a.size)[0]?.url || '';
      const iconBox = el('div', { class: 'item-icon' });
      if (iconUrl) {
        const img = el('img', { src: iconUrl, alt: '' });
        img.onerror = () => { iconBox.innerHTML = SVG.puzzle; };
        iconBox.append(img);
      } else {
        iconBox.innerHTML = SVG.puzzle;
      }

      const toggleInput = el('input', { type: 'checkbox', 'aria-label': `Toggle ${ext.name}` });
      toggleInput.checked = ext.enabled;
      toggleInput.disabled = isSelf || ext.mayDisable === false;
      toggleInput.addEventListener('change', async () => {
        try {
          await chrome.management.setEnabled(ext.id, toggleInput.checked);
          showBanner(`${ext.name} ${toggleInput.checked ? 'enabled' : 'disabled'}`);
        } catch (e) {
          toggleInput.checked = !toggleInput.checked;
          showBanner(`Could not change ${ext.name}: ${e?.message || e}`, true);
        }
      });

      const actions = el('div', { class: 'item-actions' },
        el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openExtensionDetails(ext, iconUrl) }, 'Details'),
        ext.optionsUrl && ext.enabled ? el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTab(ext.optionsUrl) }, 'Options') : null,
        el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTab(`chrome://extensions/?id=${ext.id}`) }, 'Site Access'),
        !isSelf && ext.mayDisable !== false ? el('button', {
          class: 'btn-danger btn-sm',
          type: 'button',
          onclick: async () => {
            try {
              await chrome.management.uninstall(ext.id, { showConfirmDialog: true });
            } catch (e) {
              if (!/cancel/i.test(String(e?.message || e))) showBanner(`Could not uninstall ${ext.name}: ${e?.message || e}`, true);
            }
          }
        }, 'Remove') : null,
        el('label', { class: 'switch', title: isSelf ? 'Manage Argon from chrome://extensions' : 'Enable / Disable' },
          toggleInput, el('span', { class: 'switch-track' }), el('span', { class: 'switch-thumb' })
        )
      );

      return el('div', { class: 'item-card' },
        iconBox,
        el('div', { class: 'item-main' },
          el('div', { class: 'item-title-row' },
            el('span', { class: 'item-title', text: ext.name }),
            el('span', { class: 'badge', text: `v${ext.version}` }),
            el('span', { class: `badge ${ext.enabled ? 'ok' : 'warn'}`, text: ext.enabled ? 'Enabled' : 'Disabled' }),
            ext.installType === 'development' ? el('span', { class: 'badge', text: 'Unpacked' }) : null,
            isSelf ? el('span', { class: 'badge', text: 'Current' }) : null
          ),
          el('div', { class: 'item-sub', text: ext.description || ext.id })
        ),
        actions
      );
    });

    view.replaceChildren(filterBar, el('div', { class: 'list-stack' }, ...cards));
  }

  async function openExtensionDetails(ext, iconUrl) {
    let warnings = [];
    try {
      warnings = await chrome.management.getPermissionWarningsById(ext.id);
    } catch { warnings = []; }

    const perms = [...(ext.permissions || []), ...(ext.hostPermissions || [])];
    const bodyNodes = [
      el('p', { style: 'margin:0;', text: ext.description || 'No description provided.' }),
      el('div', {},
        el('h4', { text: 'Metadata' }),
        el('div', { class: 'note-box', text: `ID: ${ext.id}\nVersion: ${ext.version} · Install type: ${ext.installType}` })
      ),
      el('div', {},
        el('h4', { text: 'Permission Warnings' }),
        warnings.length
          ? el('ul', { class: 'perm-list' }, ...warnings.map((w) => el('li', { text: w })))
          : el('p', { class: 'muted', style: 'margin:0;', text: 'No special permission warnings.' })
      ),
      el('div', {},
        el('h4', { text: 'Declared API & Host Permissions' }),
        perms.length
          ? el('ul', { class: 'perm-list' }, ...perms.map((p) => el('li', { text: p })))
          : el('p', { class: 'muted', style: 'margin:0;', text: 'None declared.' })
      ),
      el('div', { class: 'note-box', text: 'Chromium security model: per-site host access toggles, incognito allowance, and error logs are managed on the native chrome://extensions details page.' })
    ];

    const footButtons = [
      ext.homepageUrl ? el('button', { class: 'btn', type: 'button', onclick: () => openTab(ext.homepageUrl) }, 'Homepage') : null,
      ext.optionsUrl && ext.enabled ? el('button', { class: 'btn', type: 'button', onclick: () => openTab(ext.optionsUrl) }, 'Extension Options') : null,
      el('button', { class: 'btn-primary', type: 'button', onclick: () => openTab(`chrome://extensions/?id=${ext.id}`) }, 'Open Native Details & Site Access')
    ];

    openModal({
      title: ext.name,
      subtitle: `v${ext.version} · ${ext.enabled ? 'Enabled' : 'Disabled'}`,
      iconUrl,
      bodyNodes,
      footButtons
    });
  }

  // ---------- Downloads View ----------

  async function renderDownloads() {
    const view = document.getElementById('view-downloads');
    headerActions.replaceChildren(
      el('button', {
        class: 'btn',
        type: 'button',
        onclick: async () => {
          await chrome.downloads.erase({ state: 'complete' });
          showBanner('Cleared completed download history (files on disk untouched)');
          renderDownloads();
        }
      }, 'Clear Completed'),
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://downloads') }, 'Open chrome://downloads')
    );

    let items = [];
    try {
      items = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 200 });
    } catch (e) {
      view.replaceChildren(el('div', { class: 'empty' }, el('strong', { text: 'Cannot read downloads' }), el('span', { text: String(e?.message || e) })));
      return;
    }

    const q = searchQuery.trim().toLowerCase();
    const filtered = items
      .filter((d) => dlFilter === 'all' || d.state === dlFilter)
      .filter((d) => !q || `${d.filename || ''} ${d.url || ''}`.toLowerCase().includes(q));

    const hasActive = items.some((d) => d.state === 'in_progress');
    if (hasActive && !dlPollTimer) {
      dlPollTimer = setInterval(() => { if (activeTab === 'downloads') renderDownloads(); }, 800);
    } else if (!hasActive && dlPollTimer) {
      clearInterval(dlPollTimer);
      dlPollTimer = null;
    }

    const filterBar = el('div', { class: 'filter-bar' },
      el('div', { class: 'chips' },
        ...[['all', 'All'], ['in_progress', 'In Progress'], ['complete', 'Completed'], ['interrupted', 'Interrupted']].map(([id, label]) =>
          el('button', {
            class: `chip${dlFilter === id ? ' active' : ''}`,
            type: 'button',
            onclick: () => { dlFilter = id; renderDownloads(); }
          }, label)
        )
      )
    );

    if (!filtered.length) {
      view.replaceChildren(filterBar, el('div', { class: 'empty' }, el('strong', { text: 'No downloads' }), el('span', { text: q ? 'No downloads match your search.' : 'Files you download will appear here.' })));
      return;
    }

    const cards = filtered.map((d) => {
      const name = (d.filename || d.url || 'Download').split(/[\\/]/).pop() || d.url;
      const pct = d.totalBytes > 0 ? Math.min(100, Math.round((d.bytesReceived / d.totalBytes) * 100)) : null;
      const sizeText = d.state === 'in_progress'
        ? `${formatBytes(d.bytesReceived)}${d.totalBytes > 0 ? ` / ${formatBytes(d.totalBytes)} (${pct}%)` : ''}`
        : `${formatBytes(d.fileSize >= 0 ? d.fileSize : d.bytesReceived)} · ${formatTime(new Date(d.startTime).getTime())}`;

      const stateBadge = d.state === 'complete'
        ? el('span', { class: `badge ${d.exists === false ? 'warn' : 'ok'}`, text: d.exists === false ? 'Removed from disk' : 'Completed' })
        : d.state === 'in_progress'
          ? el('span', { class: `badge ${d.paused ? 'warn' : ''}`, text: d.paused ? 'Paused' : 'Downloading' })
          : el('span', { class: 'badge danger', text: d.error ? `Failed (${d.error})` : 'Interrupted' });

      const actions = el('div', { class: 'item-actions' });
      if (d.state === 'in_progress') {
        if (d.paused && d.canResume) {
          actions.append(el('button', { class: 'btn-primary btn-sm', type: 'button', onclick: () => chrome.downloads.resume(d.id).then(renderDownloads) }, 'Resume'));
        } else if (!d.paused) {
          actions.append(el('button', { class: 'btn btn-sm', type: 'button', onclick: () => chrome.downloads.pause(d.id).then(renderDownloads) }, 'Pause'));
        }
        actions.append(el('button', { class: 'btn-danger btn-sm', type: 'button', onclick: () => chrome.downloads.cancel(d.id).then(renderDownloads) }, 'Cancel'));
      } else if (d.state === 'complete') {
        if (d.exists !== false) {
          actions.append(
            el('button', { class: 'btn btn-sm', type: 'button', onclick: () => chrome.downloads.open(d.id) }, 'Open'),
            el('button', { class: 'btn btn-sm', type: 'button', onclick: () => chrome.downloads.show(d.id) }, 'Show in Folder')
          );
        }
        actions.append(el('button', { class: 'btn-ghost btn-sm', type: 'button', onclick: () => chrome.downloads.erase({ id: d.id }).then(renderDownloads) }, 'Remove'));
      } else {
        if (d.url && /^https?:/i.test(d.url)) {
          actions.append(el('button', { class: 'btn btn-sm', type: 'button', onclick: () => chrome.downloads.download({ url: d.url }).then(renderDownloads) }, 'Retry'));
        }
        actions.append(el('button', { class: 'btn-ghost btn-sm', type: 'button', onclick: () => chrome.downloads.erase({ id: d.id }).then(renderDownloads) }, 'Remove'));
      }

      const main = el('div', { class: 'item-main' },
        el('div', { class: 'item-title-row' }, el('span', { class: 'item-title', text: name }), stateBadge),
        el('div', { class: 'item-sub', text: `${sizeText} · ${d.url || ''}` }),
        d.state === 'in_progress' && pct !== null
          ? el('div', { class: 'progress-wrap' }, el('div', { class: 'progress-bar', style: `width:${pct}%` }))
          : null
      );

      const iconBox = el('div', { class: 'item-icon' });
      iconBox.innerHTML = SVG.download;

      return el('div', { class: 'item-card' }, iconBox, main, actions);
    });

    view.replaceChildren(filterBar, el('div', { class: 'list-stack' }, ...cards));
  }

  // ---------- History View ----------

  function rangeStart(key) {
    const now = Date.now();
    if (key === '1h') return now - 3600e3;
    if (key === '24h') return now - 24 * 3600e3;
    if (key === '7d') return now - 7 * 24 * 3600e3;
    if (key === '30d') return now - 30 * 24 * 3600e3;
    return 0;
  }

  async function renderHistory() {
    const view = document.getElementById('view-history');
    const clearBtn = el('button', {
      class: 'btn-danger',
      type: 'button',
      onclick: async () => {
        if (clearBtn.dataset.confirm !== '1') {
          clearBtn.dataset.confirm = '1';
          clearBtn.textContent = 'Click again to confirm';
          setTimeout(() => { clearBtn.dataset.confirm = ''; clearBtn.textContent = 'Clear Selected Range'; }, 3500);
          return;
        }
        const startTime = rangeStart(historyRange);
        await chrome.history.deleteRange({ startTime, endTime: Date.now() });
        showBanner('Cleared history for selected range');
        renderHistory();
      }
    }, 'Clear Selected Range');

    headerActions.replaceChildren(
      clearBtn,
      el('button', { class: 'btn', type: 'button', onclick: () => openTab('chrome://history') }, 'Open chrome://history')
    );

    const startTime = rangeStart(historyRange);
    let items = [];
    try {
      items = await chrome.history.search({ text: searchQuery.trim(), startTime, maxResults: 300 });
    } catch (e) {
      view.replaceChildren(el('div', { class: 'empty' }, el('strong', { text: 'Cannot read history' }), el('span', { text: String(e?.message || e) })));
      return;
    }

    const filterBar = el('div', { class: 'filter-bar' },
      el('div', { class: 'chips' },
        ...[['1h', 'Last Hour'], ['24h', '24 Hours'], ['7d', '7 Days'], ['30d', '30 Days'], ['all', 'All Time']].map(([id, label]) =>
          el('button', {
            class: `chip${historyRange === id ? ' active' : ''}`,
            type: 'button',
            onclick: () => { historyRange = id; renderHistory(); }
          }, label)
        )
      ),
      el('span', { class: 'muted', style: 'font-size: 12.5px;', text: `${items.length} entries` })
    );

    if (!items.length) {
      view.replaceChildren(filterBar, el('div', { class: 'empty' }, el('strong', { text: 'No history entries' }), el('span', { text: 'Try expanding the time range or changing your search.' })));
      return;
    }

    const cards = items.map((h) => {
      const iconBox = el('div', { class: 'item-icon' });
      const img = el('img', { src: faviconUrl(h.url), alt: '' });
      img.onerror = () => { iconBox.innerHTML = SVG.globe; };
      iconBox.append(img);

      return el('div', { class: 'item-card' },
        iconBox,
        el('div', { class: 'item-main' },
          el('div', { class: 'item-title-row' },
            el('span', { class: 'item-title', text: h.title || h.url }),
            h.visitCount > 1 ? el('span', { class: 'badge', text: `${h.visitCount} visits` }) : null
          ),
          el('div', { class: 'item-sub', text: `${formatTime(h.lastVisitTime)} · ${h.url}` })
        ),
        el('div', { class: 'item-actions' },
          el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTab(h.url) }, 'Open'),
          el('button', {
            class: 'btn-ghost btn-sm',
            type: 'button',
            onclick: async () => {
              await chrome.history.deleteUrl({ url: h.url });
              renderHistory();
            }
          }, 'Remove')
        )
      );
    });

    view.replaceChildren(filterBar, el('div', { class: 'list-stack' }, ...cards));
  }

  // ---------- Internal Pages Registry View ----------

  const importFileInput = document.getElementById('import-file');
  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files?.[0];
    importFileInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { registry, categories } = await ArgonRegistry.ensureRegistry();
      const preview = ArgonRegistry.inspectImport(text, registry, categories);
      if (!preview.ok) return showBanner(preview.error, true);
      openImportPreviewModal(preview);
    } catch (e) {
      showBanner(`Failed to read import file: ${e?.message || e}`, true);
    }
  });

  async function renderInternal() {
    const view = document.getElementById('view-internal');
    const { registry, categories } = await ArgonRegistry.ensureRegistry();
    const entries = registry.entries || [];

    headerActions.replaceChildren(
      el('button', { class: 'btn-primary', type: 'button', onclick: () => openEntryModal(null, categories) }, '+ Add Page'),
      el('button', { class: 'btn', type: 'button', onclick: () => openCategoriesModal(categories, entries) }, 'Categories'),
      el('button', { class: 'btn', type: 'button', onclick: () => importFileInput.click() }, 'Import'),
      el('button', { class: 'btn', type: 'button', onclick: exportInternalPages }, 'Export')
    );

    const favCount = entries.filter((e) => e.favorite).length;
    const catChips = [
      ['all', `All (${entries.length})`],
      ['favorites', `★ Favorites (${favCount})`],
      ...categories.map((c) => [c, `${c} (${entries.filter((e) => e.category === c).length})`])
    ];

    const sortSel = el('select', { class: 'select', 'aria-label': 'Sort internal pages' },
      el('option', { value: 'favorites', text: 'Favorites first' }),
      el('option', { value: 'name', text: 'Name (A–Z)' }),
      el('option', { value: 'updated', text: 'Recently updated' }),
      el('option', { value: 'category', text: 'Category' })
    );
    sortSel.value = internalSort;
    sortSel.addEventListener('change', () => { internalSort = sortSel.value; renderInternal(); });

    const filterBar = el('div', { class: 'filter-bar' },
      el('div', { class: 'chips' }, ...catChips.map(([id, label]) =>
        el('button', {
          class: `chip${internalFilter === id ? ' active' : ''}`,
          type: 'button',
          onclick: () => { internalFilter = id; renderInternal(); }
        }, label)
      )),
      sortSel
    );

    const q = searchQuery.trim().toLowerCase();
    const filtered = entries
      .filter((e) => {
        if (internalFilter === 'favorites') return e.favorite;
        if (internalFilter !== 'all') return e.category === internalFilter;
        return true;
      })
      .filter((e) => {
        if (!q) return true;
        const hay = `${e.name} ${e.description} ${e.url} ${e.category} ${(e.aliases || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (internalSort === 'favorites') return Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name);
        if (internalSort === 'updated') return (b.updatedAt || 0) - (a.updatedAt || 0) || a.name.localeCompare(b.name);
        if (internalSort === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
        return a.name.localeCompare(b.name);
      });

    const note = el('div', { class: 'note-box', style: 'margin-bottom: 14px;', text: 'Entries here are shared live with the Argon command palette (search by name, description, or alias). Protected system defaults are preserved across updates.' });

    if (!filtered.length) {
      view.replaceChildren(
        note,
        filterBar,
        el('div', { class: 'empty' },
          el('strong', { text: 'No matching internal pages' }),
          el('span', { text: q ? 'Try a different search term or category filter.' : 'Click "+ Add Page" to add a custom destination.' })
        )
      );
      return;
    }

    const cards = filtered.map((entry) => {
      const iconBox = el('div', { class: 'item-icon' });
      iconBox.innerHTML = SVG[entry.icon] || SVG.compass;

      const starBtn = el('button', {
        class: `btn-star${entry.favorite ? ' active' : ''}`,
        type: 'button',
        title: entry.favorite ? 'Remove from favorites' : 'Add to favorites',
        'aria-label': entry.favorite ? `Unfavorite ${entry.name}` : `Favorite ${entry.name}`,
        onclick: async () => {
          await ArgonRegistry.updateEntry(entry.id, { favorite: !entry.favorite });
          renderInternal();
        }
      });
      starBtn.innerHTML = entry.favorite ? SVG['star-filled'] : SVG.star;

      const aliasPills = entry.aliases?.length
        ? el('span', { class: 'alias-list' }, ...entry.aliases.map((a) => el('span', { class: 'alias-pill', text: a })))
        : null;

      const actions = el('div', { class: 'item-actions' },
        starBtn,
        el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openTab(entry.url) }, 'Open'),
        el('button', {
          class: 'btn btn-sm',
          type: 'button',
          onclick: async () => {
            const res = await ArgonRegistry.duplicateEntry(entry.id);
            if (!res.ok) return showBanner(res.error, true);
            showBanner(`Duplicated "${entry.name}"`);
            renderInternal();
          }
        }, 'Duplicate'),
        el('button', { class: 'btn btn-sm', type: 'button', onclick: () => openEntryModal(entry, categories) }, 'Edit'),
        entry.isDefault
          ? el('button', { class: 'btn-ghost btn-sm', type: 'button', disabled: true, title: 'Protected system default cannot be deleted' }, 'Protected')
          : el('button', { class: 'btn-danger btn-sm', type: 'button', onclick: () => openDeleteModal(entry) }, 'Delete')
      );

      return el('div', { class: 'item-card' },
        iconBox,
        el('div', { class: 'item-main' },
          el('div', { class: 'item-title-row' },
            el('span', { class: 'item-title', text: entry.name }),
            el('span', { class: 'badge', text: entry.category }),
            entry.isDefault ? el('span', { class: 'badge ok', text: 'Default' }) : null,
            entry.supported === false ? el('span', { class: 'badge warn', text: 'Browser-dependent' }) : null,
            aliasPills
          ),
          el('div', { class: 'item-sub', text: `${entry.description ? entry.description + ' · ' : ''}${entry.url}` })
        ),
        actions
      );
    });

    view.replaceChildren(note, filterBar, el('div', { class: 'list-stack' }, ...cards));
  }

  function openEntryModal(entry, categories) {
    const isEdit = Boolean(entry);
    const errBox = el('div', { class: 'form-error', hidden: true });
    const nameInput = el('input', { class: 'form-input', type: 'text', value: entry?.name || '', placeholder: 'e.g. Btrfs Documentation', maxlength: 80 });
    const urlInput = el('input', { class: 'form-input', type: 'text', value: entry?.url || '', placeholder: 'chrome://settings or https://...' });
    const descInput = el('textarea', { class: 'form-textarea', placeholder: 'Short description shown in Browser Hub and Palette', maxlength: 240 });
    descInput.value = entry?.description || '';

    const catSelect = el('select', { class: 'form-input' },
      ...categories.map((c) => el('option', { value: c, text: c }))
    );
    catSelect.value = entry?.category && categories.includes(entry.category) ? entry.category : ArgonRegistry.FALLBACK_CATEGORY;

    const iconSelect = el('select', { class: 'form-input' },
      ...ArgonRegistry.ALLOWED_ICONS.map((ic) => el('option', { value: ic, text: ic }))
    );
    iconSelect.value = entry?.icon || 'compass';

    const aliasInput = el('input', { class: 'form-input', type: 'text', value: (entry?.aliases || []).join(', '), placeholder: 'Comma-separated, e.g. btrfs, filesystem' });

    const favCheck = el('input', { type: 'checkbox' });
    favCheck.checked = Boolean(entry?.favorite);

    const httpCheck = el('input', { type: 'checkbox' });
    httpCheck.checked = Boolean(entry?.allowHttp || entry?.url?.startsWith('http://'));

    const body = el('div', { class: 'form-grid' },
      errBox,
      el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Display Name *' }), nameInput),
      el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Destination URL * (chrome://, helium://, about:, https://)' }), urlInput),
      el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Description' }), descInput),
      el('div', { class: 'form-row-2' },
        el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Category' }), catSelect),
        el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Icon' }), iconSelect)
      ),
      el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Aliases (comma-separated)' }), aliasInput),
      el('label', { class: 'form-check' }, favCheck, el('span', { text: 'Mark as Favorite' })),
      el('label', { class: 'form-check' }, httpCheck, el('span', { text: 'Allow insecure http:// destination' }))
    );

    const saveBtn = el('button', {
      class: 'btn-primary',
      type: 'button',
      onclick: async () => {
        const payload = {
          name: nameInput.value,
          url: urlInput.value,
          description: descInput.value,
          category: catSelect.value,
          icon: iconSelect.value,
          aliases: aliasInput.value,
          favorite: favCheck.checked,
          allowHttp: httpCheck.checked
        };
        const res = isEdit
          ? await ArgonRegistry.updateEntry(entry.id, payload)
          : await ArgonRegistry.addEntry(payload);
        if (!res.ok) {
          errBox.textContent = res.error;
          errBox.hidden = false;
          return;
        }
        closeModal();
        showBanner(isEdit ? `Updated "${res.entry.name}"` : `Added "${res.entry.name}"`);
        renderInternal();
      }
    }, isEdit ? 'Save Changes' : 'Add Page');

    const foot = [
      entry?.isDefault ? el('button', {
        class: 'btn-ghost',
        type: 'button',
        onclick: async () => {
          const res = await ArgonRegistry.resetDefaultEntry(entry.id);
          if (res.ok) {
            closeModal();
            showBanner(`Reset "${res.entry.name}" to default`);
            renderInternal();
          }
        }
      }, 'Reset Default') : null,
      el('button', { class: 'btn', type: 'button', onclick: closeModal }, 'Cancel'),
      saveBtn
    ];

    openModal({
      title: isEdit ? `Edit: ${entry.name}` : 'Add Internal Page',
      subtitle: entry?.isDefault ? 'Protected system default (metadata editable)' : 'Saved to Argon Internal Pages Registry',
      bodyNodes: [body],
      footButtons: foot
    });
    setTimeout(() => nameInput.focus(), 20);
  }

  function openDeleteModal(entry) {
    openModal({
      title: 'Delete Internal Page',
      subtitle: entry.url,
      bodyNodes: [
        el('p', { style: 'margin:0;', text: `Are you sure you want to delete "${entry.name}"? This action cannot be undone.` })
      ],
      footButtons: [
        el('button', { class: 'btn', type: 'button', onclick: closeModal }, 'Cancel'),
        el('button', {
          class: 'btn-danger',
          type: 'button',
          onclick: async () => {
            const res = await ArgonRegistry.deleteEntry(entry.id);
            if (!res.ok) return showBanner(res.error, true);
            closeModal();
            showBanner(`Deleted "${entry.name}"`);
            renderInternal();
          }
        }, 'Delete')
      ]
    });
  }

  function openCategoriesModal(categories, entries) {
    const errBox = el('div', { class: 'form-error', hidden: true });
    const newInput = el('input', { class: 'form-input', type: 'text', placeholder: 'New category name…', maxlength: 32 });
    const listWrap = el('div', { class: 'list-stack' });

    const refreshList = async () => {
      const latest = await ArgonRegistry.ensureRegistry();
      const cats = latest.categories;
      const ents = latest.registry.entries;
      listWrap.replaceChildren(...cats.map((c) => {
        const count = ents.filter((e) => e.category === c).length;
        const isFallback = c === ArgonRegistry.FALLBACK_CATEGORY;
        const row = el('div', { class: 'cat-row' },
          el('div', {}, el('strong', { text: c }), el('span', { class: 'muted', style: 'margin-left:8px;font-size:12px;', text: `${count} entries` })),
          el('div', { class: 'item-actions' },
            !isFallback ? el('button', {
              class: 'btn btn-sm',
              type: 'button',
              onclick: async () => {
                const next = prompt(`Rename category "${c}" to:`, c);
                if (next === null || next.trim() === c) return;
                const res = await ArgonRegistry.renameCategory(c, next);
                if (!res.ok) { errBox.textContent = res.error; errBox.hidden = false; return; }
                errBox.hidden = true;
                if (internalFilter === c) internalFilter = next.trim();
                await refreshList();
                renderInternal();
              }
            }, 'Rename') : null,
            !isFallback ? el('button', {
              class: 'btn-danger btn-sm',
              type: 'button',
              onclick: async () => {
                const res = await ArgonRegistry.deleteCategory(c);
                if (!res.ok) { errBox.textContent = res.error; errBox.hidden = false; return; }
                errBox.hidden = true;
                if (internalFilter === c) internalFilter = 'all';
                await refreshList();
                renderInternal();
              }
            }, 'Delete') : el('span', { class: 'badge', text: 'Fallback' })
          )
        );
        return row;
      }));
    };

    const addRow = el('div', { style: 'display:flex;gap:8px;' },
      newInput,
      el('button', {
        class: 'btn-primary',
        type: 'button',
        onclick: async () => {
          const res = await ArgonRegistry.addCategory(newInput.value);
          if (!res.ok) { errBox.textContent = res.error; errBox.hidden = false; return; }
          errBox.hidden = true;
          newInput.value = '';
          await refreshList();
          renderInternal();
        }
      }, 'Add')
    );

    refreshList();
    openModal({
      title: 'Manage Categories',
      subtitle: 'Deleting a category safely moves its entries to Custom.',
      bodyNodes: [errBox, addRow, listWrap],
      footButtons: [el('button', { class: 'btn', type: 'button', onclick: closeModal }, 'Done')]
    });
  }

  async function exportInternalPages() {
    const config = await ArgonRegistry.exportConfig();
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `argon-internal-pages-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showBanner(`Exported ${config.entries.length} custom entries`);
  }

  function openImportPreviewModal(preview) {
    const modeSelect = el('select', { class: 'form-input' },
      el('option', { value: 'merge-rename', text: 'Merge and rename duplicate IDs (Recommended)' }),
      el('option', { value: 'skip', text: 'Skip entries with duplicate IDs' }),
      el('option', { value: 'overwrite-user', text: 'Overwrite matching user-created entries (defaults stay protected)' })
    );

    const summary = el('div', { class: 'note-box', text: `Valid entries: ${preview.valid.length} · Rejected: ${preview.rejected.length} · Duplicate IDs: ${preview.duplicateIds.length} · Alias conflicts: ${preview.aliasConflicts.length}${preview.newCategories.length ? ` · New categories: ${preview.newCategories.join(', ')}` : ''}` });

    const bodyNodes = [summary];
    if (preview.valid.length) {
      bodyNodes.push(
        el('div', {},
          el('h4', { text: 'Entries to Import' }),
          el('ul', { class: 'perm-list' }, ...preview.valid.slice(0, 15).map((v) =>
            el('li', { text: `${v.entry.name} (${v.entry.url})${v.hasDupId ? ' [duplicate ID]' : ''}${v.conflictingAliases.length ? ` [alias conflict: ${v.conflictingAliases.join(', ')}]` : ''}` })
          ))
        )
      );
    }
    if (preview.rejected.length) {
      bodyNodes.push(
        el('div', {},
          el('h4', { text: 'Rejected Entries' }),
          el('ul', { class: 'perm-list' }, ...preview.rejected.slice(0, 10).map((r) =>
            el('li', { text: `${r.name}: ${r.reason}` })
          ))
        )
      );
    }
    bodyNodes.push(el('label', { class: 'form-field' }, el('span', { class: 'form-label', text: 'Conflict Resolution' }), modeSelect));

    openModal({
      title: 'Import Preview',
      subtitle: 'Review entries before merging into your registry',
      bodyNodes,
      footButtons: [
        el('button', { class: 'btn', type: 'button', onclick: closeModal }, 'Cancel'),
        el('button', {
          class: 'btn-primary',
          type: 'button',
          disabled: preview.valid.length === 0,
          onclick: async () => {
            const res = await ArgonRegistry.applyImport(preview, modeSelect.value);
            closeModal();
            showBanner(`Imported: ${res.added} added, ${res.updated} updated, ${res.skipped} skipped`);
            renderInternal();
          }
        }, 'Import Entries')
      ]
    });
  }

  function renderCurrentTab() {
    if (activeTab === 'settings') return renderSettings();
    if (activeTab === 'extensions') return renderExtensions();
    if (activeTab === 'downloads') return renderDownloads();
    if (activeTab === 'history') return renderHistory();
    if (activeTab === 'internal') return renderInternal();
  }

  // ---------- Events & Keyboard Shortcuts ----------

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderCurrentTab();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modalBackdrop.hidden) return closeModal();
      if (document.activeElement === searchInput && searchInput.value) {
        searchInput.value = '';
        searchQuery = '';
        return renderCurrentTab();
      }
    }
    const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if ((e.key === '/' && !inInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }
    if (!inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const map = { '1': 'settings', '2': 'extensions', '3': 'downloads', '4': 'history', '5': 'internal' };
      if (map[e.key]) {
        e.preventDefault();
        searchQuery = '';
        setTab(map[e.key]);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    const tab = location.hash.replace(/^#/, '');
    if (TABS[tab] && tab !== activeTab) setTab(tab, false);
  });

  if (chrome.downloads) {
    for (const ev of [chrome.downloads.onCreated, chrome.downloads.onChanged, chrome.downloads.onErased]) {
      ev.addListener(() => { if (activeTab === 'downloads') renderDownloads(); });
    }
  }
  if (chrome.management) {
    for (const ev of [chrome.management.onEnabled, chrome.management.onDisabled, chrome.management.onInstalled, chrome.management.onUninstalled]) {
      ev.addListener(() => { if (activeTab === 'extensions') renderExtensions(); });
    }
  }
  if (chrome.history) {
    for (const ev of [chrome.history.onVisited, chrome.history.onVisitRemoved]) {
      ev.addListener(() => { if (activeTab === 'history') renderHistory(); });
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes[ArgonRegistry.STORAGE_KEY] || changes[ArgonRegistry.CATEGORIES_KEY])) {
      if (activeTab === 'internal' && modalBackdrop.hidden) renderInternal();
    }
  });

  function matchesCombo(e, combo) {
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

  document.addEventListener('keydown', (e) => {
    if (shortcutRecording || e.repeat || e.isComposing) return;
    const combo = currentSettings.launchShortcut || DEFAULT_SETTINGS.launchShortcut;
    if (matchesCombo(e, combo)) {
      e.preventDefault();
      e.stopPropagation();
      send({ type: 'toggle-palette-for-tab' });
    }
  });

  refreshShortcutPill();
  const initialTab = location.hash.replace(/^#/, '');
  setTab(TABS[initialTab] ? initialTab : 'settings', false);
})();
