// argon background worker: toggles the palette on the current tab, ranks open tabs, bookmarks and history, resolves !bangs, fetches
// Google suggestions and opens whatever you pick.

importScripts('registry.js');

const PALETTE_FILE = 'src/palette.js';
const CYCLER_FILE = 'src/cycler.js';
const POPUP_FILE = 'src/popup.html';
const FALLBACK_PAGE = 'src/palette.html';
const NEWTAB_PAGE = 'src/newtab.html';
const BANGS_URL = 'https://services.helium.imput.net/bangs.json'; // the same list Helium's address bar uses
const BANGS_MAX_AGE = 3 * 24 * 3600e3;
const DAY = 24 * 3600e3;

const isBlank = (url = '') =>
  /^(chrome|edge|brave|helium):\/\/(newtab|new-tab-page)\b/.test(url) || url === 'about:blank' || url === '';
const isInternalUrl = (url = '') => /^(about|chrome|edge|brave|helium):/i.test(url);
const isFallbackPage = (url = '') => url.startsWith(chrome.runtime.getURL(FALLBACK_PAGE));
const isPopupPage = (url = '') => url.startsWith(chrome.runtime.getURL(POPUP_FILE));
const isNewTabPage = (url = '') => url.startsWith(chrome.runtime.getURL(NEWTAB_PAGE));
const isOwnExtensionPage = (url = '') => url.startsWith(chrome.runtime.getURL(''));
// With chrome_url_overrides.newtab, Chromium keeps reporting the tab as chrome://newtab/ (its virtual URL) even though
// the page that is actually loaded is src/newtab.html. Both mean "the argon New Tab page owns this tab".
const isNewTabContext = (url = '') => isNewTabPage(url) || /^(chrome|edge|brave|helium):\/\/(newtab|new-tab-page)\b/i.test(url);

function isRestrictedUrl(url = '') {
  if (!url) return true;
  if (/^(about|chrome|edge|brave|helium|devtools|view-source|chrome-search|chrome-untrusted|chrome-extension|moz-extension):/i.test(url)) {
    return true;
  }
  if (/^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)\b/i.test(url)) {
    return true;
  }
  if (/^(https?|file):\/\/[^?#]+\.pdf(?:$|[?#])/i.test(url)) {
    return true;
  }
  return false;
}

// ---------- Argon Settings ----------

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

const SEARCH_ENGINES = {
  google: { name: 'Google', url: (q) => 'https://www.google.com/search?q=' + encodeURIComponent(q).replace(/%20/g, '+') },
  duckduckgo: { name: 'DuckDuckGo', url: (q) => 'https://duckduckgo.com/?q=' + encodeURIComponent(q) },
  bing: { name: 'Bing', url: (q) => 'https://www.bing.com/search?q=' + encodeURIComponent(q) },
  brave: { name: 'Brave Search', url: (q) => 'https://search.brave.com/search?q=' + encodeURIComponent(q) },
  kagi: { name: 'Kagi', url: (q) => 'https://kagi.com/search?q=' + encodeURIComponent(q) },
  startpage: { name: 'Startpage', url: (q) => 'https://www.startpage.com/sp/search?query=' + encodeURIComponent(q) }
};

let settings = { ...DEFAULT_SETTINGS };
let settingsLoaded = null;

const MOD_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'];
const MOD_ALIASES = { ctrl: 'Ctrl', control: 'Ctrl', alt: 'Alt', option: 'Alt', shift: 'Shift', meta: 'Meta', cmd: 'Meta', command: 'Meta' };
const RESERVED_SHORTCUTS = new Set([
  'Ctrl+W', 'Meta+W', 'Ctrl+T', 'Meta+T', 'Ctrl+N', 'Meta+N',
  'Ctrl+Shift+T', 'Meta+Shift+T', 'Ctrl+Q', 'Meta+Q',
  'Ctrl+R', 'Meta+R', 'Ctrl+L', 'Meta+L', 'Alt+F4', 'Shift+Delete',
  'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Alt+Tab', 'Meta+Tab'
]);
const DISALLOWED_KEYS = new Set([
  'Enter', 'Tab', 'Escape', 'Backspace', 'Delete',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'Insert', 'PageUp', 'PageDown'
]);

function normalizeShortcut(raw) {
  if (typeof raw !== 'string') return '';
  const parts = raw.split('+').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return '';
  const mods = new Set();
  let key = '';
  for (let i = 0; i < parts.length; i++) {
    const alias = MOD_ALIASES[parts[i].toLowerCase()];
    if (alias && i < parts.length - 1) mods.add(alias);
    else if (i === parts.length - 1 && !alias) key = parts[i];
    else return '';
  }
  if (!mods.size || (!mods.has('Ctrl') && !mods.has('Alt') && !mods.has('Meta'))) return '';
  const lower = key.toLowerCase();
  const normKey = key.length === 1 ? (key === ' ' ? 'Space' : key === ',' ? 'Comma' : key === '.' ? 'Period' : key.toUpperCase())
    : lower === 'space' ? 'Space'
    : lower === 'comma' ? 'Comma'
    : lower === 'period' ? 'Period'
    : /^f([1-9]|1[0-2])$/i.test(key) ? key.toUpperCase()
    : key;
  if (!normKey || DISALLOWED_KEYS.has(normKey)) return '';
  const combo = [...MOD_ORDER.filter((m) => mods.has(m)), normKey].join('+');
  return RESERVED_SHORTCUTS.has(combo) ? '' : combo;
}

const NEWTAB_MODES = new Set(['blurred-black', 'solid', 'image', 'gradient']);
const sanitizeHex = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : fallback);
const clampNum = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (!SEARCH_ENGINES[s.searchEngine]) s.searchEngine = DEFAULT_SETTINGS.searchEngine;
  const max = Number(s.maxRows);
  s.maxRows = Number.isFinite(max) ? Math.min(12, Math.max(5, Math.round(max))) : DEFAULT_SETTINGS.maxRows;
  for (const k of ['backdropBlur', 'showTabs', 'showBookmarks', 'showHistory', 'showSuggest', 'showCalculator', 'inlineAutofill', 'contextMenus']) {
    s[k] = Boolean(s[k]);
  }
  if (!NEWTAB_MODES.has(s.newTabMode)) s.newTabMode = DEFAULT_SETTINGS.newTabMode;
  s.newTabColor = sanitizeHex(s.newTabColor, DEFAULT_SETTINGS.newTabColor);
  s.newTabGradientStart = sanitizeHex(s.newTabGradientStart, DEFAULT_SETTINGS.newTabGradientStart);
  s.newTabGradientEnd = sanitizeHex(s.newTabGradientEnd, DEFAULT_SETTINGS.newTabGradientEnd);
  s.newTabGradientAngle = clampNum(s.newTabGradientAngle, 0, 360, DEFAULT_SETTINGS.newTabGradientAngle);
  s.newTabImageSource = s.newTabImageSource === 'custom' ? 'custom' : 'preset';
  s.newTabBlur = clampNum(s.newTabBlur, 0, 40, DEFAULT_SETTINGS.newTabBlur);
  s.newTabDarkness = clampNum(s.newTabDarkness, 0, 90, DEFAULT_SETTINGS.newTabDarkness);
  s.newTabOpacity = clampNum(s.newTabOpacity, 10, 100, DEFAULT_SETTINGS.newTabOpacity);
  s.newTabImageUpdatedAt = Math.max(0, Number(s.newTabImageUpdatedAt) || 0);
  return s;
}

function loadSettings() {
  return (settingsLoaded ??= chrome.storage.local.get('argonSettings')
    .then(({ argonSettings }) => {
      settings = sanitizeSettings(argonSettings);
      return settings;
    })
    .catch(() => settings));
}
loadSettings();

let registryEntries = [];
let registryLoaded = null;

function loadRegistry() {
  return (registryLoaded ??= ArgonRegistry.ensureRegistry()
    .then(({ registry }) => {
      registryEntries = registry.entries || [];
      return registryEntries;
    })
    .catch(() => registryEntries));
}
loadRegistry();

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.argonSettings) {
    const prevMenus = settings.contextMenus;
    settings = sanitizeSettings(changes.argonSettings.newValue);
    settingsLoaded = Promise.resolve(settings);
    if (prevMenus !== settings.contextMenus) setupContextMenus();
  }
  if (area === 'local' && changes[ArgonRegistry.STORAGE_KEY]) {
    const reg = changes[ArgonRegistry.STORAGE_KEY].newValue;
    if (reg && Array.isArray(reg.entries)) {
      registryEntries = reg.entries;
      registryLoaded = Promise.resolve(registryEntries);
    }
  }
});

// ---------- Opening the palette ----------

chrome.commands.onCommand.addListener(onShortcut);
async function onShortcut(cmd, tab) {
  tab ??= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  console.debug('[argon:diag] onShortcut', { cmd, tabId: tab?.id ?? null, url: tab?.pendingUrl || tab?.url || '' });
  if (cmd === 'toggle-palette') {
    toggle(tab);
    saveShortcut();
    return;
  }
  if (cmd === 'cycle-tabs') {
    handleCycleTabsCommand(tab);
  }
}

async function handleCycleTabsCommand(tab) {
  if (!tab?.id) return;
  const url = tab.pendingUrl || tab.url || '';
  if (isRestrictedUrl(url) && !isOwnExtensionPage(url) && !isNewTabContext(url)) {
    console.debug('[argon:diag] cycle-tabs.restricted_url_ignored', { tabId: tab.id, url });
    return;
  }

  const cmds = await chrome.commands.getAll().catch(() => []);
  const shortcut = cmds.find((c) => c.name === 'cycle-tabs')?.shortcut || '';
  saveShortcut();

  const reply = await chrome.tabs.sendMessage(tab.id, { type: 'cycler-command', shortcut }, { frameId: 0 }).catch(() => null);
  console.debug('[argon:diag] cycle-tabs.sendMessage', { tabId: tab.id, url, shortcut, reply });
  if (reply === 'ok') return;

  if (!isOwnExtensionPage(url) && !isNewTabContext(url)) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: [CYCLER_FILE] });
      const reply2 = await chrome.tabs.sendMessage(tab.id, { type: 'cycler-command', shortcut }, { frameId: 0 }).catch(() => null);
      console.debug('[argon:diag] cycle-tabs.executeScript', { tabId: tab.id, url, reply2 });
    } catch (err) {
      console.debug('[argon:diag] cycle-tabs.executeScript_error', { tabId: tab.id, url, error: String(err?.message || err) });
    }
  }
}

chrome.action.onClicked.addListener((tab) => toggle(tab, { fromAction: true }));
chrome.action?.setPopup?.({ popup: '' }).catch?.(() => {});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  ArgonRegistry.ensureRegistry();
  setupContextMenus();
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome.html') });
  else claimStartupNewTab();
});

let startupNewTabHandled = false;
async function replaceNewTabWithExtensionUrl(tab, hash = '') {
  if (tab?.id == null || tab.windowId == null) return false;
  const targetUrl = chrome.runtime.getURL(NEWTAB_PAGE) + hash;
  const created = await chrome.tabs.create({
    url: targetUrl,
    windowId: tab.windowId,
    index: tab.index,
    active: true
  }).catch(() => null);
  if (!created?.id) return false;
  await chrome.tabs.remove(tab.id).catch(() => {});
  return true;
}

// Chromium focuses the address bar on chrome://newtab/ at startup; replacing a lone New Tab with the extension URL
// hands initial focus to the page instead.
async function claimStartupNewTab() {
  if (startupNewTabHandled) return;
  startupNewTabHandled = true;
  try {
    const allowIncognito = await chrome.extension.isAllowedIncognitoAccess().catch(() => false);
    const wins = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] }).catch(() => []);
    for (const win of wins) {
      if (win.incognito && !allowIncognito) continue;
      const tabs = win.tabs || [];
      if (tabs.length !== 1) continue;
      const onlyTab = tabs[0];
      if (onlyTab.pinned) continue;
      const url = onlyTab.pendingUrl || onlyTab.url || '';
      if (isNewTabPage(url) || !isNewTabContext(url)) continue;
      await replaceNewTabWithExtensionUrl(onlyTab);
    }
  } catch (err) {
    console.debug('[argon:diag] startup.newtab_error', { error: String(err?.message || err) });
  }
}

chrome.runtime.onStartup.addListener(() => {
  claimStartupNewTab();
});

// Pages watch for the configured shortcuts where the browser delivers their key release.
async function saveShortcut() {
  const cmds = await chrome.commands.getAll().catch(() => []);
  const shortcut = cmds.find((c) => c.name === 'toggle-palette')?.shortcut || '';
  const cyclerCommandShortcut = cmds.find((c) => c.name === 'cycle-tabs')?.shortcut || '';
  console.debug('[argon:diag] commands.getAll', { shortcut, cyclerCommandShortcut });
  const saved = await chrome.storage.local.get(['shortcut', 'cyclerCommandShortcut']);
  const patch = {};
  if (saved.shortcut !== shortcut) patch.shortcut = shortcut;
  if (saved.cyclerCommandShortcut !== cyclerCommandShortcut) patch.cyclerCommandShortcut = cyclerCommandShortcut;
  if (Object.keys(patch).length) await chrome.storage.local.set(patch);
}
saveShortcut();

async function openPopup(tab) {
  if (typeof chrome.action?.openPopup !== 'function' || typeof chrome.action?.setPopup !== 'function') {
    return false;
  }
  const tabId = tab?.id;
  const setOpts = tabId != null ? { tabId, popup: POPUP_FILE } : { popup: POPUP_FILE };
  const clearOpts = tabId != null ? { tabId, popup: '' } : { popup: '' };
  try {
    await chrome.action.setPopup(setOpts);
    if (tab?.windowId != null) {
      try {
        await chrome.action.openPopup({ windowId: tab.windowId });
        return true;
      } catch {
        // Older Chromium variants may reject options or require default openPopup()
      }
    }
    await chrome.action.openPopup();
    return true;
  } catch {
    return false;
  } finally {
    chrome.action.setPopup(clearOpts).catch(() => {});
  }
}

async function openFallbackPage(tab) {
  const baseUrl = chrome.runtime.getURL(FALLBACK_PAGE);
  const hash = tab?.id != null ? `#tab=${tab.id}` : '';
  const existing = await chrome.tabs.query({ url: baseUrl + '*' }).catch(() => []);
  const match = tab?.windowId != null
    ? existing.find((t) => t.windowId === tab.windowId)
    : existing[0];
  if (match) {
    const updateOpts = { active: true };
    if (tab?.id != null && match.id !== tab.id) updateOpts.openerTabId = tab.id;
    console.debug('[argon:diag] fallback.reuse', { fallbackTabId: match.id, windowId: match.windowId, sourceTabId: tab?.id ?? null, url: match.url || '' });
    await chrome.tabs.update(match.id, updateOpts);
    await chrome.windows.update(match.windowId, { focused: true }).catch(() => {});
    return true;
  }
  const created = await chrome.tabs.create({
    url: baseUrl + hash,
    windowId: tab?.windowId,
    index: tab ? tab.index + 1 : undefined,
    openerTabId: tab?.id,
    active: true
  });
  console.debug('[argon:diag] fallback.create', { fallbackTabId: created?.id ?? null, windowId: created?.windowId ?? null, sourceTabId: tab?.id ?? null, url: baseUrl + hash });
  return true;
}

async function activateFallback(tab) {
  warm();
  if (await openPopup(tab)) return;
  await openFallbackPage(tab);
}

// The New Tab page owns its own UI. It is never redirected, closed or replaced by a popup: this only tells the page
// which tab it lives in. (It used to close the new tab and open the toolbar popup whenever another tab existed.)
async function handleNewTabInit(tab) {
  return { mode: 'empty', tabId: tab?.id ?? null };
}

let toggling = false;
async function toggle(tab, { fromAction = false } = {}) {
  if (toggling) {
    console.debug('[argon:diag] toggle.skipped_in_flight', { fromAction, tabId: tab?.id ?? null });
    return;
  }
  toggling = true;
  try {
    console.debug('[argon:diag] toggle.enter', { source: fromAction ? 'action' : 'command', tabId: tab?.id ?? null, url: tab?.pendingUrl || tab?.url || '' });
    if (!tab) {
      await activateFallback(null);
      return;
    }

    const url = tab.pendingUrl || tab.url || '';

    // New Tab: the page owns the palette, we only forward the request. Decided by message, never by URL alone,
    // because the tab reports chrome://newtab/ and would otherwise look like a page argon cannot draw on.
    if (isNewTabContext(url)) {
      let reply = null;
      for (let attempt = 0; attempt < 3 && reply !== 'ok' && reply !== 'ok-unfocused'; attempt++) {
        reply = await chrome.tabs.sendMessage(tab.id, { type: 'toggle' }, { frameId: 0 }).catch(() => null);
        if (reply !== 'ok' && reply !== 'ok-unfocused') await new Promise((r) => setTimeout(r, 120)); // page still starting
      }
      console.debug('[argon:diag] toggle.newtab', { tabId: tab.id, url, reply });
      warm();
      if (reply === 'ok') return;
      if (reply === 'ok-unfocused') {
        if (!isNewTabPage(url)) {
          await replaceNewTabWithExtensionUrl(tab, '#expanded');
        }
        return;
      }
      if (isNewTabPage(url)) return; // our page, just not ready: never pop up over it
      // A browser New Tab that argon doesn't own (override not active): take the tab over with argon's page.
      await replaceNewTabWithExtensionUrl(tab, '#expanded');
      return;
    }

    if (isOwnExtensionPage(url)) {
      const reply = await chrome.tabs.sendMessage(tab.id, { type: 'toggle' }, { frameId: 0 }).catch(() => null);
      console.debug('[argon:diag] toggle.own_extension', { tabId: tab.id, url, reply });
      if (reply === 'ok') { warm(); return; }
      if (isFallbackPage(url) || isNewTabPage(url)) return;
      await activateFallback(tab);
      return;
    }

    if (!isRestrictedUrl(url)) {
      // Already in the page (it's loaded on every page as it starts): just toggle it. Nothing else runs first.
      const reply = await chrome.tabs.sendMessage(tab.id, { type: 'toggle' }, { frameId: 0 }).catch(() => null);
      console.debug('[argon:diag] toggle.sendMessage', { tabId: tab.id, url, reply });
      warm(); // load history while you start typing
      if (reply === 'ok') return;

      // You're typing in the address bar (or other browser UI) of a real page: stay there on shortcut,
      // but open popup if the user explicitly clicked the toolbar icon.
      if (reply === 'nofocus') {
        if (fromAction) await activateFallback(tab);
        return;
      }

      // Pages opened before argon was installed or updated don't have it yet: inject it, and it opens itself.
      try {
        const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: [PALETTE_FILE] });
        console.debug('[argon:diag] toggle.executeScript', { tabId: tab.id, url, result: res?.[0]?.result });
        if (res?.[0]?.result !== false) return;
        if (!fromAction) return;
      } catch (err) {
        console.debug('[argon:diag] toggle.executeScript_error', { tabId: tab.id, url, error: String(err?.message || err) });
      }
    } else {
      console.debug('[argon:diag] toggle.restricted_url', { tabId: tab.id, url });
    }

    await activateFallback(tab);
  } finally {
    toggling = false;
  }
}

// ---------- Hold-to-Switch Tab Cycler ----------

async function getCyclerTabs(windowId, activeTabId) {
  const queryOpts = windowId != null ? { windowId } : { currentWindow: true };
  const rawTabs = await chrome.tabs.query(queryOpts).catch(() => []);
  return rawTabs
    .filter((t) => {
      const u = t.pendingUrl || t.url || '';
      return !isFallbackPage(u) && !isPopupPage(u);
    })
    .sort((a, b) => a.index - b.index)
    .map((t) => {
      const url = t.pendingUrl || t.url || '';
      let host = '';
      if (url) {
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { host = ''; }
      }
      return {
        tabId: t.id,
        windowId: t.windowId,
        index: t.index,
        title: (t.title || '').trim() || url || 'Tab',
        url,
        host,
        active: Boolean(t.active || (activeTabId != null && t.id === activeTabId)),
        pinned: Boolean(t.pinned)
      };
    });
}

async function activateTabById(targetTabId) {
  if (targetTabId == null) return false;
  const target = await chrome.tabs.get(targetTabId).catch(() => null);
  if (!target) return false;
  await chrome.tabs.update(target.id, { active: true });
  await chrome.windows.update(target.windowId, { focused: true }).catch(() => {});
  return true;
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'argon-cycler') return;
  const winId = port.sender?.tab?.windowId;
  const tabId = port.sender?.tab?.id;
  let timer = null;
  const push = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const tabs = await getCyclerTabs(winId, tabId);
        port.postMessage({ type: 'tabs-updated', tabs });
      } catch { /* port closed */ }
    }, 30);
  };
  const events = [
    chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onUpdated,
    chrome.tabs.onMoved, chrome.tabs.onActivated, chrome.tabs.onAttached, chrome.tabs.onDetached
  ];
  for (const ev of events) ev?.addListener(push);
  port.onDisconnect.addListener(() => {
    clearTimeout(timer);
    for (const ev of events) ev?.removeListener(push);
  });
});

// ---------- Messages from the palette ----------

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tabId = msg.tabId ?? sender.tab?.id;
  let run;
  if (msg.type === 'query') run = query(msg.q, tabId);
  else if (msg.type === 'suggest') run = suggest(msg.q);
  else if (msg.type === 'open') run = msg.row ? openRow(msg.row, msg.mode, tabId) : open(msg.url, msg.mode, tabId);
  else if (msg.type === 'go') run = query(msg.q, tabId).then((rows) => rows[0] && openRow(rows[0], msg.mode, tabId));
  else if (msg.type === 'remove') run = remove(msg.row);
  else if (msg.type === 'ping') run = Promise.resolve(warm()).then(() => true);
  else if (msg.type === 'toggle-palette-for-tab') run = sender.tab ? toggle(sender.tab) : Promise.resolve(false);
  else if (msg.type === 'newtab-init') run = handleNewTabInit(sender.tab);
  else if (msg.type === 'cycler-tabs') run = getCyclerTabs(sender.tab?.windowId, sender.tab?.id);
  else if (msg.type === 'activate-tab') run = activateTabById(msg.tabId);
  else if (msg.type === 'shortcuts') run = chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  else if (msg.type === 'get-settings') run = loadSettings();
  else if (msg.type === 'save-settings') {
    const next = sanitizeSettings(msg.settings);
    settings = next;
    settingsLoaded = Promise.resolve(next);
    run = chrome.storage.local.set({ argonSettings: next }).then(() => { setupContextMenus(); return next; });
  } else if (msg.type === 'open-manager') run = openManager(msg.section);
  else if (msg.type === 'open-internal') {
    const check = ArgonRegistry.validateEntryUrl(msg.url, true);
    run = check.ok ? open(check.url, msg.mode || 'new', tabId) : Promise.resolve({ error: check.error });
  }
  if (!run) return;
  run.then((r) => reply(r ?? true), (e) => reply({ error: String(e) }));
  return true;
});

// ---------- Opening results ----------

// An open tab is switched to rather than opened again. Leaving a blank tab for it closes the blank tab.
async function openRow(row, mode, tabId) {
  if (row.kind === 'command') return runCommand(row.id, tabId);
  if (row.kind === 'closed') {
    if (!row.sessionId || !chrome.sessions?.restore) return { error: 'Cannot restore closed tab' };
    await chrome.sessions.restore(row.sessionId);
    const origin = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (origin && (isBlank(origin.url) || isNewTabPage(origin.url) || isFallbackPage(origin.url))) chrome.tabs.remove(origin.id).catch(() => {});
    return;
  }
  if (row.kind !== 'tab') return open(row.url, mode, tabId);
  const target = await chrome.tabs.get(row.tabId).catch(() => null);
  if (!target) return open(row.url, mode, tabId);
  await chrome.tabs.update(target.id, { active: true });
  await chrome.windows.update(target.windowId, { focused: true });
  const origin = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
  if (origin && origin.id !== target.id && (isBlank(origin.url) || isNewTabPage(origin.url) || isFallbackPage(origin.url))) chrome.tabs.remove(origin.id).catch(() => {});
}

// mode: 'new' (default: a new tab next to this one, like Ctrl+T would have), 'here' (this tab),
// 'background' (a new tab you don't switch to). A blank tab is always reused.
async function open(url, mode = 'new', tabId) {
  if (!url) return;
  try {
    const origin = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (origin && (mode === 'here' || isBlank(origin.url) || (mode === 'new' && (isFallbackPage(origin.url) || isNewTabPage(origin.url))))) {
      await chrome.tabs.update(origin.id, { url, active: true });
      return;
    }
    await chrome.tabs.create({
      url,
      windowId: origin?.windowId,
      index: origin ? origin.index + 1 : undefined,
      openerTabId: mode === 'background' ? origin?.id : undefined,
      active: mode !== 'background'
    });
  } catch (e) {
    return { error: String(e?.message || e) };
  }
}

async function openManager(section = 'settings') {
  const allowed = new Set(['settings', 'extensions', 'downloads', 'history', 'internal']);
  const hash = allowed.has(section) ? `#${section}` : '#settings';
  const baseUrl = chrome.runtime.getURL('src/manager.html');
  const existing = await chrome.tabs.query({ url: baseUrl + '*' });
  if (existing.length) {
    const t = existing[0];
    await chrome.tabs.update(t.id, { url: baseUrl + hash, active: true });
    await chrome.windows.update(t.windowId, { focused: true });
    return;
  }
  await chrome.tabs.create({ url: baseUrl + hash });
}

// ---------- Commands ----------

// Typing ">" or "-" lists these; a search that clearly names one ("dupl") shows it too. `tab` commands act on the tab
// the palette was opened on, and need a real page there. `page` commands run in the page itself (they need the
// keypress that ran them: copying, picture-in-picture), so the palette runs those without a round trip.
const COMMANDS = [
  { id: 'pin', icon: 'pin', tab: true, title: (t) => (t.pinned ? 'Unpin Tab' : 'Pin Tab'), words: 'pin unpin' },
  { id: 'duplicate', icon: 'duplicate', tab: true, title: 'Duplicate Tab', words: 'duplicate clone copy' },
  { id: 'mute', icon: 'sound', tab: true, title: (t) => (t.mutedInfo?.muted ? 'Unmute Tab' : 'Mute Tab'), words: 'mute unmute sound audio silence' },
  { id: 'reload', icon: 'reload', tab: true, title: 'Reload Tab', words: 'reload refresh' },
  { id: 'copy', icon: 'copy', tab: true, page: true, title: 'Copy Link', words: 'copy link url address share' },
  { id: 'copy-md', icon: 'copy', tab: true, page: true, title: 'Copy as Markdown Link', words: 'copy markdown link md' },
  { id: 'pip', icon: 'pip', tab: true, page: true, title: 'Picture-in-Picture', words: 'picture in pip video float' },
  { id: 'move', icon: 'window', tab: true, title: 'Move Tab to New Window', words: 'move detach new window' },
  { id: 'reopen', icon: 'restore', title: 'Reopen Closed Tab', words: 'reopen restore undo closed' },
  { id: 'unload', icon: 'sleep', title: 'Unload Other Tabs', words: 'unload sleep discard memory free other tabs' },
  { id: 'zoom-in', icon: 'zoom', tab: true, title: 'Zoom In', words: 'zoom in bigger larger' },
  { id: 'zoom-out', icon: 'zoom', tab: true, title: 'Zoom Out', words: 'zoom out smaller' },
  { id: 'zoom-reset', icon: 'zoom', tab: true, title: 'Reset Zoom', words: 'reset zoom actual size' },
  { id: 'window', icon: 'window', title: 'New Window', words: 'new window' },
  { id: 'incognito', icon: 'incognito', title: 'New Incognito Window', words: 'new incognito private window' },
  { id: 'history', icon: 'history', title: 'Open History', words: 'history', url: 'chrome://history' },
  { id: 'downloads', icon: 'download', title: 'Open Downloads', words: 'downloads', url: 'chrome://downloads' },
  { id: 'bookmarks', icon: 'bookmark', title: 'Open Bookmarks', words: 'bookmarks favorites', url: 'chrome://bookmarks' },
  { id: 'extensions', icon: 'puzzle', title: 'Open Extensions', words: 'extensions addons', url: 'chrome://extensions' },
  { id: 'shortcuts', icon: 'keyboard', title: 'Keyboard Shortcuts', words: 'keyboard shortcuts keys hotkeys', url: 'chrome://extensions/shortcuts' },
  { id: 'settings', icon: 'gear', title: 'Browser Settings', words: 'settings preferences options', url: 'chrome://settings' },
  { id: 'settings-privacy', icon: 'gear', title: 'Privacy & Security Settings', words: 'privacy security settings chrome', url: 'chrome://settings/privacy' },
  { id: 'settings-search', icon: 'search', title: 'Search Engine Settings', words: 'search engine settings chrome', url: 'chrome://settings/search' },
  { id: 'settings-appearance', icon: 'gear', title: 'Appearance Settings', words: 'appearance theme font settings chrome', url: 'chrome://settings/appearance' },
  { id: 'clear-data', icon: 'history', title: 'Clear Browsing Data', words: 'clear browsing data cache cookies history', url: 'chrome://settings/clearBrowserData' },
  { id: 'passwords', icon: 'gear', title: 'Password Manager', words: 'passwords autofill credentials', url: 'chrome://password-manager/passwords' },
  { id: 'flags', icon: 'command', title: 'Browser Experiments (Flags)', words: 'flags experiments chrome', url: 'chrome://flags' },
  { id: 'argon-settings', icon: 'gear', title: 'Argon Settings', words: 'argon settings preferences options configure', manager: 'settings' },
  { id: 'argon-extensions', icon: 'puzzle', title: 'Argon Extensions Manager', words: 'argon extensions addons manage permissions', manager: 'extensions' },
  { id: 'argon-downloads', icon: 'download', title: 'Argon Downloads', words: 'argon downloads files', manager: 'downloads' },
  { id: 'argon-history', icon: 'history', title: 'Argon History', words: 'argon history recent', manager: 'history' }
];

function commandRows(text, origin) {
  const terms = text.toLowerCase().split(/\s+/).filter(Boolean);
  const onPage = origin && /^(https?|file):/.test(origin.url || '');
  return COMMANDS
    .filter((c) => !c.tab || onPage)
    .map((c) => ({ ...c, title: typeof c.title === 'function' ? c.title(origin) : c.title }))
    .filter((c) => {
      const words = `${c.title} ${c.words}`.toLowerCase().split(/[\s-]+/);
      return terms.every((term) => words.some((w) => w.startsWith(term)));
    })
    .map((c) => ({
      kind: 'command', id: c.id, icon: c.icon, title: c.title, page: !!c.page,
      // What page commands need to do their work in the page.
      ...(c.page ? { url: origin.url, pageTitle: origin.title } : {})
    }));
}

// The one command a search clearly names: its title (or one of its words) starts with everything you typed.
function namedCommand(phrase, origin) {
  if (phrase.length < 3) return null;
  return commandRows(phrase, origin).find((c) => c.title.toLowerCase().startsWith(phrase)) || null;
}

async function runCommand(id, tabId) {
  const t = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
  const cmd = COMMANDS.find((c) => c.id === id);
  if (!cmd || (cmd.tab && !t)) return;
  const zoom = async (f) => chrome.tabs.setZoom(t.id, f(await chrome.tabs.getZoom(t.id)));
  const steps = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
  switch (id) {
    case 'pin': return chrome.tabs.update(t.id, { pinned: !t.pinned });
    case 'duplicate': return chrome.tabs.duplicate(t.id);
    case 'mute': return chrome.tabs.update(t.id, { muted: !t.mutedInfo?.muted });
    case 'reload': return chrome.tabs.reload(t.id);
    case 'move': return chrome.windows.create({ tabId: t.id });
    case 'reopen': return chrome.sessions.restore();
    case 'unload': {
      // Every tab you're not looking at, except ones playing sound, gives its memory back until you return.
      const tabs = await chrome.tabs.query({ active: false, discarded: false, audible: false });
      return Promise.all(tabs.map((x) => chrome.tabs.discard(x.id).catch(() => {})));
    }
    case 'zoom-in': return zoom((z) => steps.find((s) => s > z + 0.01) ?? z);
    case 'zoom-out': return zoom((z) => [...steps].reverse().find((s) => s < z - 0.01) ?? z);
    case 'zoom-reset': return chrome.tabs.setZoom(t.id, 0);
    case 'window': return chrome.windows.create({});
    case 'incognito': return chrome.windows.create({ incognito: true });
    default: {
      if (cmd.manager) return openManager(cmd.manager);
      return cmd.url && chrome.tabs.create({ url: cmd.url, windowId: t?.windowId, index: t ? t.index + 1 : undefined });
    }
  }
}

// ---------- Calculator ----------

// "12*7", "(3+4)^2/7", "1.5 × 4": answered instantly, with no network. Enter copies the result.
function calculate(text) {
  const src = text.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/\s+/g, '');
  if (!/^[\d.+\-*/^()]+$/.test(src) || !/\d/.test(src) || !/\d[+\-*/^]|\)[+\-*/^(\d]|\d\(/.test(src)) return null;
  if (/^[\d-]+$/.test(src)) return null; // dates and phone numbers (2026-10-07, 555-1234) aren't sums
  let i = 0;
  const peek = () => src[i];
  const number = () => {
    const m = src.slice(i).match(/^\d*\.?\d+/);
    if (!m) throw 0;
    i += m[0].length;
    return parseFloat(m[0]);
  };
  const atom = () => {
    if (peek() === '-') { i++; return -atom(); }
    if (peek() === '+') { i++; return atom(); }
    if (peek() === '(') {
      i++;
      const v = sum();
      if (peek() !== ')') throw 0;
      i++;
      return v;
    }
    return number();
  };
  const power = () => {
    const base = atom();
    if (peek() === '^') { i++; return base ** power(); }
    return base;
  };
  const product = () => {
    let v = power();
    for (;;) {
      if (peek() === '*') { i++; v *= power(); }
      else if (peek() === '/') { i++; v /= power(); }
      else if (peek() === '(') v *= power(); // 2(3+4)
      else return v;
    }
  };
  const sum = () => {
    let v = product();
    for (;;) {
      if (peek() === '+') { i++; v += product(); }
      else if (peek() === '-') { i++; v -= product(); }
      else return v;
    }
  };
  try {
    const v = sum();
    if (i !== src.length || !Number.isFinite(v)) return null;
    return String(parseFloat(v.toPrecision(12)));
  } catch { return null; }
}

// ---------- URLs ----------

function looksLikeUrl(q) {
  if (/\s/.test(q)) return false;
  return /^[a-z][\w+.-]*:\/\//i.test(q) || /^(about|chrome|edge|helium|view-source|data|file):/i.test(q) ||
    /^localhost(:\d+)?(\/|$)/i.test(q) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(q) ||
    /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(q);
}
const toUrl = (q) => (/^[a-z][\w+.-]*:/i.test(q) && !/^localhost:/i.test(q) ? q : (/^(localhost|\d)/i.test(q) ? 'http://' : 'https://') + q);
const cleanUrl = (u = '') => u.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
const googleUrl = (q) => {
  const eng = SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.google;
  return eng.url(q);
};
const searchEngineName = () => (SEARCH_ENGINES[settings.searchEngine] || SEARCH_ENGINES.google).name;

// Past searches: the query behind a search results page, so it can be suggested as a search again.
const ENGINES = [
  [/(^|\.)google\.[a-z.]+$/, /^\/search/, 'q', 'Google'],
  [/(^|\.)bing\.com$/, /^\/search/, 'q', 'Bing'],
  [/(^|\.)duckduckgo\.com$/, /^\/$/, 'q', 'DuckDuckGo'],
  [/(^|\.)search\.brave\.com$/, /^\/search/, 'q', 'Brave'],
  [/(^|\.)kagi\.com$/, /^\/search/, 'q', 'Kagi'],
  [/(^|\.)youtube\.com$/, /^\/results/, 'search_query', 'YouTube']
];
function searchOf(url) {
  if (!/[?&](q|search_query)=/.test(url)) return null;
  let u;
  try { u = new URL(url); } catch { return null; }
  for (const [host, path, param, engine] of ENGINES) {
    if (!host.test(u.hostname) || !path.test(u.pathname)) continue;
    const q = u.searchParams.get(param)?.trim().replace(/\s+/g, ' ');
    if (!q || q.length > 200) return null;
    // Google searches are suggested again as clean Google searches; other engines keep their own page.
    return { q, engine, url: engine === 'Google' ? googleUrl(q) : url };
  }
  return null;
}

// ---------- History index ----------

// Your history is loaded into memory once, so ranking runs on every keystroke without waiting on the browser.
// Until it's ready (right after the worker starts), the browser's own history search fills in.
let index = null;
let indexing = null;

function warm() {
  setTimeout(loadBangs, 250); // parsing the bang list takes a moment: not while the first results are being made
  return (indexing ??= buildIndex().catch(() => { indexing = null; }));
}

function entry(h) {
  const url = h.url || '';
  if (!/^(https?|file):/i.test(url)) return null;
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
  const search = searchOf(url);
  const title = (search ? search.q : h.title || '').trim();
  return {
    url, host, title, search,
    tl: title.toLowerCase(), cl: cleanUrl(url).toLowerCase(),
    visits: h.visitCount || 1, typed: h.typedCount || 0, last: h.lastVisitTime || 0
  };
}

async function buildIndex() {
  const items = await chrome.history.search({ text: '', startTime: Date.now() - 365 * DAY, maxResults: 25000 });
  index = new Map();
  for (const h of items) {
    const e = entry(h);
    if (e) index.set(e.url, e);
  }
}

chrome.history.onVisited.addListener((h) => {
  if (!index) return;
  const e = entry(h);
  if (e) index.set(e.url, e);
});
chrome.history.onVisitRemoved.addListener(({ allHistory, urls }) => {
  if (allHistory) index = new Map();
  else urls?.forEach((u) => index?.delete(u));
});

async function historyItems(q) {
  if (index) return index.values();
  warm();
  const items = await chrome.history.search({ text: q, startTime: 0, maxResults: 400 });
  return items.map(entry).filter(Boolean);
}

// ---------- Ranking ----------

const WORD = /[\s\-_.,:;/|()[\]"'!?&+]/;
const URL_SEP = /[./\-_?=&#:]/;

// Where a typed word lands at the start of a word in `text` (-1 if it doesn't).
function wordStart(text, term, sep) {
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) {
    if (i === 0 || sep.test(text[i - 1])) return i;
  }
  return -1;
}

// How well every typed word matches the start of a word in the title (or past search) or address. 0 = no match.
function matchScore(terms, phrase, e) {
  let s = 0;
  for (const term of terms) {
    const t = wordStart(e.tl, term, WORD);
    const h = e.host.startsWith(term);
    const u = h ? 0 : wordStart(e.cl, term, URL_SEP);
    if (t < 0 && !h && u < 0) return 0;
    s += Math.max(t === 0 ? 5 : t > 0 ? 3 : 0, h ? 4 : u >= 0 ? 2 : 0);
  }
  if (e.tl.startsWith(phrase)) s += 4;
  if (e.host.startsWith(phrase) || e.cl.startsWith(phrase)) s += 4;
  return s;
}

function frecency(e, now) {
  return Math.log2(1 + e.visits) + 1.5 * Math.log2(1 + e.typed) + 3 * Math.exp(-(now - e.last) / (14 * DAY));
}

// Inline autofill: what you're most likely typing, completed in the search field.
// A past search ("how to ce" -> "how to center a div"), a site ("you" -> "youtube.com") or an address.
function autofill(q, phrase, list, now) {
  if (!phrase) return null;
  const domainish = !/\s/.test(phrase);
  const hosts = new Map();
  let best = null;
  const consider = (c) => {
    if (c.text.length <= phrase.length) return;
    if (!best || c.weight > best.weight || (c.weight === best.weight && c.text.length < best.text.length)) best = c;
  };
  for (const e of list) {
    const w = frecency(e, now);
    if (e.search) {
      if (e.tl.startsWith(phrase)) consider({ text: e.title, weight: w + 1, row: searchRow(e) });
    } else if (domainish) {
      if (e.host.startsWith(phrase)) {
        const h = hosts.get(e.host) || { weight: 0, url: new URL(e.url).origin + '/' };
        h.weight += w;
        hosts.set(e.host, h);
      } else if (phrase.includes('/') && e.cl.startsWith(phrase)) {
        consider({ text: cleanUrl(e.url), weight: w, row: pageRow(e) });
      }
    }
  }
  for (const [host, h] of hosts) {
    consider({ text: host, weight: h.weight + 2, row: { kind: 'url', title: host, subtitle: '', url: h.url, fill: host } });
  }
  if (!best) return null;
  // Keep what you typed as you typed it; only the rest is filled in.
  return { ...best.row, complete: q + best.text.slice(q.length) };
}

const searchRow = (e) => ({
  kind: 'history', title: e.search.q, subtitle: e.search.engine === 'Google' ? '' : e.search.engine,
  url: e.search.url, fill: e.search.q, removable: true, engine: e.search.engine
});
const pageRow = (e) => ({ kind: 'page', title: e.title || cleanUrl(e.url), subtitle: e.title ? cleanUrl(e.url) : '', url: e.url, fill: e.url, removable: true });
const tabRow = (t) => ({
  kind: 'tab',
  title: t.title || cleanUrl(t.url) || t.url || 'Browser Tab',
  subtitle: t.url ? (t.internal ? t.url : cleanUrl(t.url)) : 'Browser tab',
  url: t.url,
  fill: t.url || t.title || '',
  tabId: t.tabId,
  windowId: t.windowId,
  internal: Boolean(t.internal)
});
const bookmarkRow = (e) => ({ kind: 'bookmark', title: e.title || cleanUrl(e.url), subtitle: cleanUrl(e.url), url: e.url, fill: e.url });
const googleRow = (q) => ({ kind: 'google', title: q, subtitle: `${searchEngineName()} Search`, action: `Search ${searchEngineName()}`, url: googleUrl(q), fill: q });
const internalRow = (e, priority = false) => ({
  kind: 'internal',
  id: e.id,
  icon: e.icon || 'compass',
  title: e.name,
  subtitle: e.description || e.url,
  url: e.url,
  fill: e.name,
  badge: e.favorite ? `★ ${e.category}` : e.category,
  priority
});

function matchInternalPages(terms, phrase, entries) {
  const matches = [];
  for (const e of entries) {
    const nameL = (e.name || '').toLowerCase();
    const descL = (e.description || '').toLowerCase();
    const urlL = (e.url || '').toLowerCase();
    const aliases = e.aliases || [];
    const exactAlias = aliases.includes(phrase) || nameL === phrase;
    let score = exactAlias ? 16 : 0;
    if (!score) {
      let ok = true;
      for (const term of terms) {
        const inName = wordStart(nameL, term, WORD) >= 0;
        const inAlias = aliases.some((a) => a.startsWith(term));
        const inDesc = wordStart(descL, term, WORD) >= 0;
        const inUrl = urlL.includes(term);
        if (!inName && !inAlias && !inDesc && !inUrl) { ok = false; break; }
        score += inAlias ? 6 : inName ? 5 : inUrl ? 3 : 2;
      }
      if (!ok) continue;
    }
    if (e.favorite) score += 2;
    matches.push({ e, score, exact: exactAlias });
  }
  matches.sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score || a.e.name.localeCompare(b.e.name));
  return matches;
}

// ---------- Open tabs ----------

// Open tabs, kept until a tab opens, closes, changes or is switched to.
let tabsCache = null;
for (const ev of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onUpdated, chrome.tabs.onActivated,
  chrome.tabs.onReplaced, chrome.tabs.onAttached, chrome.tabs.onDetached, chrome.tabs.onMoved]) {
  ev?.addListener(() => { tabsCache = null; });
}

function tabEntry(t) {
  const url = t.pendingUrl || t.url || '';
  if (isFallbackPage(url) || isPopupPage(url) || isNewTabPage(url)) return null;
  if (!url && !t.title) return null;
  const internal = !/^(https?|file):/i.test(url);
  let host = '';
  if (url) {
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { host = ''; }
  }
  const search = !internal && url ? searchOf(url) : null;
  const title = (search ? search.q : t.title || '').trim();
  return {
    url, host, title, search, internal,
    tl: title.toLowerCase(), cl: url ? cleanUrl(url).toLowerCase() : '',
    visits: 1, typed: 0, last: t.lastAccessed || 0,
    tabId: t.id, windowId: t.windowId
  };
}

// Every open page except the one you're on, most recently used first.
async function openTabs(tabId) {
  const tabs = await (tabsCache ??= chrome.tabs.query({}));
  const out = [];
  for (const t of tabs) {
    if (t.id === tabId) continue;
    const e = tabEntry(t);
    if (e) out.push(e);
  }
  return out.sort((a, b) => b.last - a.last);
}

let bookmarksCache = null;
for (const ev of [chrome.bookmarks.onCreated, chrome.bookmarks.onChanged, chrome.bookmarks.onMoved,
  chrome.bookmarks.onRemoved, chrome.bookmarks.onImportEnded]) ev.addListener(() => { bookmarksCache = null; });
async function bookmarks() {
  const tree = await (bookmarksCache ??= chrome.bookmarks.getTree());
  const out = [];
  const visit = (nodes) => nodes.forEach((n) => {
    if (n.url) {
      const e = entry({ url: n.url, title: n.title });
      if (e) out.push(e);
    }
    if (n.children) visit(n.children);
  });
  visit(tree);
  return out;
}

const SCOPES = [
  { id: 'tabs', label: 'Tabs', icon: 'window', desc: 'Search currently open tabs' },
  { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark', desc: 'Search saved bookmarks' },
  { id: 'history', label: 'History', icon: 'history', desc: 'Search browsing history' },
  { id: 'closed', label: 'Closed', icon: 'restore', desc: 'Restore recently closed tabs' },
  { id: 'actions', label: 'Actions', icon: 'command', desc: 'Run Argon and browser actions' }
];

function parseScopeQuery(raw) {
  const lead = raw.replace(/^\s+/, '');
  if (!lead.startsWith('@')) return null;
  const m = lead.match(/^@([a-z]*)(?:\s+(.*))?$/i);
  if (!m) return null;
  const token = (m[1] || '').toLowerCase();
  const hasSpace = /\s/.test(lead.slice(1));
  const exact = SCOPES.find((s) => s.id === token);
  if (exact && (hasSpace || token.length === exact.id.length)) {
    return { mode: 'scope', scope: exact.id, query: (m[2] || '').trim() };
  }
  if (!hasSpace) return { mode: 'picker', prefix: token };
  return null;
}

async function closedTabs() {
  if (!chrome.sessions?.getRecentlyClosed) return [];
  let sessions = [];
  try {
    sessions = await chrome.sessions.getRecentlyClosed({ maxResults: 25 });
  } catch { return []; }
  const out = [];
  for (const s of sessions) {
    const list = s.tab ? [s.tab] : (s.window?.tabs || []);
    for (const t of list) {
      const url = t.url || '';
      if (!url || isFallbackPage(url)) continue;
      const e = tabEntry({ ...t, lastAccessed: (s.lastModified || 0) * 1000 });
      if (!e) continue;
      out.push({
        ...e,
        sessionId: t.sessionId || s.window?.sessionId,
        lastModified: s.lastModified || 0
      });
    }
  }
  return out;
}

const closedRow = (c) => ({
  kind: 'closed',
  title: c.title || cleanUrl(c.url) || c.url || 'Closed Tab',
  subtitle: c.url ? (c.internal ? c.url : cleanUrl(c.url)) : 'Recently closed',
  url: c.url,
  fill: c.url || c.title || '',
  sessionId: c.sessionId,
  internal: Boolean(c.internal)
});

async function scopedQuery(parsed, tabId) {
  if (parsed.mode === 'picker') {
    return SCOPES
      .filter((s) => !parsed.prefix || s.id.startsWith(parsed.prefix) || s.label.toLowerCase().startsWith(parsed.prefix))
      .map((s) => ({
        kind: 'scope',
        scope: s.id,
        icon: s.icon,
        title: `@${s.id}`,
        subtitle: s.desc,
        badge: 'Scope',
        action: 'Select'
      }));
  }

  const q = parsed.query.replace(/\s+/g, ' ').trim();
  const phrase = q.toLowerCase();
  const terms = phrase ? phrase.split(' ') : [];
  const max = settings.maxRows;
  const matchList = (list) => {
    if (!terms.length) return list;
    return list
      .map((item) => ({ item, score: matchScore(terms, phrase, item) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.item.last - a.item.last)
      .map((x) => x.item);
  };

  if (parsed.scope === 'tabs') {
    const tabs = await openTabs(tabId);
    return matchList(tabs).map(tabRow);
  }
  if (parsed.scope === 'bookmarks') {
    const saved = await bookmarks();
    return matchList(saved).slice(0, Math.max(max, 20)).map(bookmarkRow);
  }
  if (parsed.scope === 'history') {
    const items = q
      ? await historyItems(q)
      : (await chrome.history.search({ text: '', startTime: 0, maxResults: 80 })).map(entry).filter(Boolean);
    const list = terms.length
      ? items
          .map((e) => ({ e, score: matchScore(terms, phrase, e) + 0.8 * frecency(e, Date.now()) }))
          .filter((x) => matchScore(terms, phrase, x.e) > 0)
          .sort((a, b) => b.score - a.score)
          .map((x) => x.e)
      : items;
    return list.slice(0, Math.max(max, 20)).map((e) => (e.search ? searchRow(e) : pageRow(e)));
  }
  if (parsed.scope === 'closed') {
    const closed = await closedTabs();
    return matchList(closed).slice(0, Math.max(max, 20)).map(closedRow);
  }
  if (parsed.scope === 'actions') {
    const origin = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
    return commandRows(q, origin);
  }
  return [];
}

// ---------- Building results ----------

async function query(raw, tabId) {
  await loadSettings();
  const scopeParsed = parseScopeQuery(raw);
  if (scopeParsed) return scopedQuery(scopeParsed, tabId);
  const q = raw.replace(/^\s+/, '').replace(/\s+/g, ' ');
  const trimmed = q.trim();
  if (!trimmed) return recent(tabId);
  const here = () => (tabId != null ? chrome.tabs.get(tabId).catch(() => null) : null);

  // Command mode: ">" or "-" lists everything argon can do to this tab and the browser ("-5*2" is still math).
  if (/^(>|-(?![\d.(]))/.test(trimmed)) return commandRows(trimmed.slice(1), await here());

  // !bangs, exactly like Helium's address bar: "!yt cats", "cats !yt", or a bang being typed.
  const bang = await bangRows(q);
  if (bang) return bang;

  const phrase = trimmed.toLowerCase();
  const terms = phrase.split(' ');
  const now = Date.now();
  const [items, tabs, saved, regEntries, origin] = await Promise.all([
    settings.showHistory ? historyItems(trimmed) : [],
    settings.showTabs ? openTabs(tabId) : [],
    settings.showBookmarks ? bookmarks() : [],
    loadRegistry(),
    here()
  ]);
  const scored = [];
  for (const e of items) {
    const m = matchScore(terms, phrase, e);
    if (m) scored.push({ e, score: m + 0.8 * frecency(e, now) });
  }
  scored.sort((a, b) => b.score - a.score);
  const matchedTabs = tabs.filter((t) => matchScore(terms, phrase, t));
  const matchedBookmarks = saved.filter((e) => matchScore(terms, phrase, e));
  const matchedInternal = matchInternalPages(terms, phrase, regEntries);

  // A page that's already open is switched to instead of opened a second time.
  const openAt = new Map();
  for (const t of tabs) if (!openAt.has(t.cl)) openAt.set(t.cl, t);
  const asTab = (r) => {
    if (!['page', 'url', 'bookmark'].includes(r.kind)) return r;
    const t = openAt.get(cleanUrl(r.url).toLowerCase());
    return t ? { ...tabRow(t), complete: r.complete } : r;
  };

  const rows = [];
  const seen = new Set();
  const pages = new Map(); // address without its ?query -> row, so tracking or bot-check variants of a page don't pile up
  const add = (row) => {
    const r = asTab(row);
    const key = r.kind === 'history' || r.kind === 'google'
      ? 's:' + r.title.toLowerCase()
      : r.url ? 'u:' + cleanUrl(r.url).toLowerCase() : 'tab:' + r.tabId;
    if (seen.has(key)) return false;
    if (r.kind === 'page') {
      const path = cleanUrl(r.url.replace(/[?#].*$/, '')).toLowerCase();
      const same = pages.get(path);
      if (same) {
        // Keep the plainer address of the two.
        if (r.url.length < same.url.length) {
          rows[rows.indexOf(same)] = r;
          pages.set(path, r);
          seen.add(key);
        }
        return false;
      }
      pages.set(path, r);
    }
    seen.add(key);
    rows.push(r);
    return true;
  };
  seen.add('s:' + phrase); // searching exactly what you typed is the Google row, below

  // Arithmetic is answered on the spot, first.
  const answer = settings.showCalculator ? calculate(trimmed) : null;
  if (answer) rows.push({ kind: 'answer', title: '= ' + answer, subtitle: 'Calculator', copy: answer, action: 'Copy', url: googleUrl(trimmed), fill: trimmed });

  // A full address you typed that you've been to (or have open) goes first, exactly as typed: no autofill.
  const typedUrl = looksLikeUrl(trimmed) ? cleanUrl(toUrl(trimmed)).toLowerCase() : null;
  const isInternal = isInternalUrl(trimmed);
  const exact = typedUrl && (openAt.get(typedUrl) || scored.find((s) => s.e.cl === typedUrl)?.e);
  if (exact) add(exact.tabId ? tabRow(exact) : { ...pageRow(exact), priority: true });

  // Otherwise, typing what you'd normally type in the address bar: autofill it from history. A site you
  // have open ("you" -> youtube.com) switches to that tab.
  const fill = !exact && settings.inlineAutofill && autofill(trimmed, phrase, scored.filter((s) => !s.e.tabId).map((s) => s.e), now);
  let autofillRow = null;
  if (fill) {
    const host = fill.kind === 'url' && fill.title;
    const tab = host && tabs.find((t) => !t.internal && t.host === host);
    const row = tab ? { ...tabRow(tab), complete: fill.complete } : fill;
    if (row.kind === 'tab') add(row);
    else autofillRow = row;
  }

  // Open tabs are always ahead of bookmarks and history, in most-recently-used order.
  // Never cap matching open tabs by maxRows so every matching open tab remains reachable.
  const max = settings.maxRows;
  for (const t of matchedTabs) {
    add(tabRow(t));
  }
  for (const m of matchedInternal) {
    if (!m.exact || rows.length >= max) break;
    add(internalRow(m.e, true));
  }
  for (const e of matchedBookmarks) {
    if (rows.length >= max) break;
    add(bookmarkRow(e));
  }
  for (const m of matchedInternal) {
    if (m.exact || rows.length >= max) continue;
    add(internalRow(m.e, false));
  }
  if (typedUrl) {
    const url = toUrl(trimmed);
    const check = ArgonRegistry.validateEntryUrl(url, true);
    if (check.ok) {
      const row = { kind: 'url', title: trimmed, subtitle: isInternal ? 'Internal browser page' : 'Open address', url: check.url, fill: trimmed };
      if (add(row) && !fill && !exact) rows.unshift(rows.pop()); // a typed address with nothing to fill opens first
    }
  }

  // Internal browser URLs (chrome://, helium://, about:) should not be sent to a search engine.
  if (!isInternal) rows.push(googleRow(trimmed));
  if (autofillRow && rows.length < max) add(autofillRow);
  for (const { e } of scored) {
    if (rows.length >= max) break;
    add(e.search ? searchRow(e) : pageRow(e));
  }

  // A command you're clearly naming ("dupl" -> Duplicate Tab) comes right after.
  const named = !typedUrl && !answer && namedCommand(phrase, origin);
  if (named) rows.push(named);
  return rows;
}

// With nothing typed: a few tabs you were just on, then your most recent searches and pages.
async function recent(tabId) {
  await loadSettings();
  const max = settings.maxRows;
  const [items, tabs, here] = await Promise.all([
    settings.showHistory ? chrome.history.search({ text: '', startTime: 0, maxResults: 80 }) : [],
    settings.showTabs ? openTabs(tabId) : [],
    tabId != null ? chrome.tabs.get(tabId).catch(() => null) : null
  ]);
  const rows = [];
  const seen = new Set(here?.url ? ['u:' + cleanUrl(here.url).toLowerCase()] : []);
  const add = (row) => {
    const key = 'u:' + cleanUrl(row.url).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    rows.push(row);
  };
  for (const t of tabs) {
    const key = t.cl ? 'u:' + t.cl : 'tab:' + t.tabId;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(tabRow(t));
  }
  const saved = settings.showBookmarks ? await bookmarks() : [];
  for (const e of saved) {
    if (rows.length >= max) break;
    add(bookmarkRow(e));
  }
  for (const h of items) {
    if (rows.length >= max) break;
    const e = entry(h);
    if (!e) continue;
    const key = e.search ? 's:' + e.tl : 'u:' + e.cl;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(e.search ? searchRow(e) : pageRow(e));
  }
  return rows;
}

// Shift+Delete: forget a past search (every time you searched it) or a page.
async function remove(row) {
  if (!row?.removable) return false;
  let urls = [row.url];
  if (row.kind === 'history') {
    const q = row.title.toLowerCase();
    const pool = index ? [...index.values()] : (await chrome.history.search({ text: row.title, startTime: 0, maxResults: 500 })).map(entry).filter(Boolean);
    urls = pool.filter((e) => e.search && e.search.q.toLowerCase() === q && e.search.engine === row.engine).map((e) => e.url);
  }
  await Promise.all(urls.map((url) => chrome.history.deleteUrl({ url })));
  urls.forEach((u) => index?.delete(u));
  return true;
}

// ---------- Google suggestions ----------

const suggestCache = new Map();
let suggestAbort = null;

async function suggest(raw) {
  await loadSettings();
  if (!settings.showSuggest) return [];
  const q = raw.trim().replace(/\s+/g, ' ');
  if (!q || looksLikeUrl(q) || /(^|\s)!\S*$/.test(q)) return [];
  // With a bang, suggest searches for the words around it, on the bang's site.
  const bang = parseBang(q, await loadBangs());
  if (bang) {
    if (!bang.terms) return [];
    const [name, template] = bang.site;
    return (await googleSuggest(bang.terms))
      .filter((r) => r.kind === 'suggest')
      .map((r) => ({ ...r, url: bangUrl(template, r.title), action: `Search ${name}`, fill: bang.fillWith(r.title) }));
  }
  return googleSuggest(q);
}

async function googleSuggest(q) {
  if (suggestCache.has(q)) return suggestCache.get(q);
  suggestAbort?.abort();
  const ctrl = (suggestAbort = new AbortController());
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const hl = chrome.i18n.getUILanguage();
    const res = await fetch(`https://suggestqueries.google.com/complete/search?client=chrome&ie=UTF-8&oe=UTF-8&hl=${hl}&q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
    const [, list = [], descs = [], , meta = {}] = await res.json();
    const types = meta['google:suggesttype'] || [];
    const rows = [];
    list.forEach((text, i) => {
      const type = types[i] || 'QUERY';
      if (type === 'CALCULATOR') {
        rows.push({ kind: 'answer', title: text, subtitle: descs[i] || 'Calculator', url: googleUrl(q), fill: q });
      } else if (type === 'NAVIGATION') {
        rows.push({ kind: 'url', title: cleanUrl(text), subtitle: descs[i] || '', url: text, fill: text });
      } else if (text.toLowerCase() !== q.toLowerCase()) {
        rows.push({ kind: 'suggest', title: text, subtitle: '', url: googleUrl(text), fill: text });
      }
    });
    const out = rows.slice(0, 6);
    suggestCache.set(q, out);
    if (suggestCache.size > 200) suggestCache.delete(suggestCache.keys().next().value);
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// ---------- !bangs ----------

// Helium's own bang list ships with argon (data/bangs.json) and is refreshed from Helium's servers every few
// days, so new bangs keep working.
let bangs = null;

function loadBangs() {
  return (bangs ??= (async () => {
    const { bangList } = await chrome.storage.local.get('bangList');
    if (bangList?.data) {
      if (Date.now() - bangList.at > BANGS_MAX_AGE) refreshBangs();
      return bangList.data;
    }
    refreshBangs();
    return (await fetch(chrome.runtime.getURL('data/bangs.json'))).json();
  })().catch(() => { bangs = null; return { s: [], t: {} }; }));
}

async function refreshBangs() {
  try {
    const text = await (await fetch(BANGS_URL, { signal: AbortSignal.timeout(15000) })).text();
    const list = JSON.parse(text.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n').replace(/,(\s*[\]}])/g, '$1'));
    const data = { s: [], t: {} };
    for (const b of list) {
      if (typeof b?.s !== 'string' || typeof b.u !== 'string' || !/^https?:\/\//i.test(b.u) || !Array.isArray(b.ts)) continue;
      const i = data.s.push([b.s, b.u]) - 1;
      for (const t of b.ts) {
        const k = String(t).toLowerCase();
        if (k && !/\s/.test(k) && !(k in data.t)) data.t[k] = i;
      }
    }
    if (data.s.length < 1000) return; // something went wrong upstream: keep what we have
    await chrome.storage.local.set({ bangList: { at: Date.now(), data } });
    bangs = Promise.resolve(data);
  } catch { /* offline: the bundled list keeps working */ }
}

// Fill a bang's template the way Chromium fills a search engine's: + for spaces in the query, %20 in the path.
function bangUrl(template, terms) {
  if (!terms) return new URL(template.replace('{searchTerms}', '')).origin + '/'; // "!yt" alone opens the site
  const at = template.indexOf('{searchTerms}');
  const q = template.indexOf('?');
  const enc = encodeURIComponent(terms);
  return template.replace('{searchTerms}', q >= 0 && q < at ? enc.replace(/%20/g, '+') : enc);
}

const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

function bangRow(data, trigger, terms, fill) {
  const [name, template] = data.s[data.t[trigger]];
  const url = bangUrl(template, terms);
  return {
    kind: 'bang', title: terms || name, subtitle: terms ? `!${trigger} · ${name}` : `!${trigger} · ${hostOf(url)}`,
    action: terms ? `Search ${name}` : `Open ${name}`, url, icon: new URL(url).origin + '/', fill
  };
}

// Helium treats the first "!" as a bang when it starts the text or follows a space: "!w cats" or "cats !w".
function splitBang(q) {
  const i = q.indexOf('!');
  if (i < 0 || (i > 0 && !/\s/.test(q[i - 1]))) return null;
  const rest = q.slice(i + 1);
  const end = rest.search(/\s/);
  const trigger = (end < 0 ? rest : rest.slice(0, end)).toLowerCase();
  const terms = (q.slice(0, i) + ' ' + (end < 0 ? '' : rest.slice(end))).trim().replace(/\s+/g, ' ');
  const leading = i === 0;
  const fillFor = (t, words = terms) => (leading ? `!${t} ${words}` : `${words} !${t}`).trim() + (leading && !words ? ' ' : '');
  return { trigger, terms, typing: end < 0, fillFor };
}

// A bang Helium knows, with the words to search for.
function parseBang(q, data) {
  const b = splitBang(q);
  if (!b || data.t[b.trigger] === undefined) return null;
  return { ...b, site: data.s[data.t[b.trigger]], fillWith: (words) => b.fillFor(b.trigger, words) };
}

// Bangs people reach for most, suggested first while you type a bang (Helium's list has no popularity order).
const POPULAR = ['g', 'yt', 'w', 'gh', 'r', 'a', 'gi', 'gm', 'gt', 'so', 'mdn', 'npm', 'imdb', 'wa', 'ddg', 'b', 'x',
  'chatgpt', 't3', 'perplexity', 'claude', 'spotify', 'twitch', 'maps', 'e', 'gs', 'tw', 'pin', 'wiki', 'gd', 'reddit', 'amazon'];
const popularity = (t) => { const i = POPULAR.indexOf(t); return i < 0 ? 999 : i; };

async function bangRows(q) {
  const b = splitBang(q);
  if (!b) return null;
  const { trigger: typedTrigger, terms, typing, fillFor } = b;
  const data = await loadBangs();
  const exact = data.t[typedTrigger] !== undefined;

  if (!typing) {
    // A bang that Helium doesn't know is searched like any other text.
    if (!exact) return null;
    const rows = [bangRow(data, typedTrigger, terms, fillFor(typedTrigger))];
    if (terms) rows.push(googleRow(terms));
    return rows;
  }

  // Still typing the bang: suggest bangs that start with it (one per site, popular ones first).
  const rows = [];
  if (exact) rows.push(bangRow(data, typedTrigger, terms, fillFor(typedTrigger)));
  if (typedTrigger) {
    const bySite = new Map();
    for (const t in data.t) {
      if (t === typedTrigger || !t.startsWith(typedTrigger)) continue;
      const site = data.t[t];
      if (exact && site === data.t[typedTrigger]) continue;
      const cur = bySite.get(site);
      if (!cur || popularity(t) < popularity(cur) || (popularity(t) === popularity(cur) && t.length < cur.length)) bySite.set(site, t);
    }
    [...bySite]
      .sort((x, y) => popularity(x[1]) - popularity(y[1]) || x[1].length - y[1].length || x[0] - y[0])
      .slice(0, exact ? 5 : 6)
      .forEach(([, t]) => rows.push(bangRow(data, t, terms, fillFor(t))));
  }
  if (!rows.length) return null;
  rows.push(googleRow(terms || q.trim()));
  return rows;
}

// ---------- Context Menus ----------

async function setupContextMenus() {
  if (!chrome.contextMenus) return;
  await loadSettings();
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;
    const create = (props) => chrome.contextMenus.create(props, () => void chrome.runtime.lastError);

    // Always expose Argon Hub entries on the extension toolbar icon context menu.
    create({ id: 'argon-action-settings', title: 'Argon Settings', contexts: ['action'] });
    create({ id: 'argon-action-extensions', title: 'Extensions Manager', contexts: ['action'] });
    create({ id: 'argon-action-downloads', title: 'Downloads', contexts: ['action'] });
    create({ id: 'argon-action-history', title: 'History', contexts: ['action'] });
    create({ id: 'argon-action-sep', type: 'separator', contexts: ['action'] });
    create({ id: 'argon-action-chrome-settings', title: 'Browser Settings (chrome://settings)', contexts: ['action'] });
    create({ id: 'argon-action-chrome-extensions', title: 'Browser Extensions (chrome://extensions)', contexts: ['action'] });

    if (!settings.contextMenus) return;

    create({ id: 'argon-open-palette', title: 'Open Argon Palette', contexts: ['page', 'editable'] });
    create({ id: 'argon-search-argon', title: 'Search "%s" in Argon', contexts: ['selection'] });
    create({ id: 'argon-search-web', title: 'Search Web for "%s"', contexts: ['selection'] });

    create({ id: 'argon-link-new-tab', title: 'Open Link in New Tab', contexts: ['link'] });
    create({ id: 'argon-link-bg-tab', title: 'Open Link in Background Tab', contexts: ['link'] });
    create({ id: 'argon-link-copy', title: 'Copy Link Address', contexts: ['link'] });

    create({ id: 'argon-image-new-tab', title: 'Open Image in New Tab', contexts: ['image'] });
    create({ id: 'argon-image-save', title: 'Save Image As…', contexts: ['image'] });
    create({ id: 'argon-image-copy', title: 'Copy Image URL', contexts: ['image'] });

    create({ id: 'argon-page-sep', type: 'separator', contexts: ['page'] });
    create({ id: 'argon-page-pin', title: 'Pin / Unpin Tab', contexts: ['page'] });
    create({ id: 'argon-page-duplicate', title: 'Duplicate Tab', contexts: ['page'] });
    create({ id: 'argon-page-copy', title: 'Copy Page Link', contexts: ['page'] });
    create({ id: 'argon-page-copy-md', title: 'Copy as Markdown Link', contexts: ['page'] });

    create({ id: 'argon-hub', title: 'Argon', contexts: ['page'] });
    create({ id: 'argon-hub-settings', parentId: 'argon-hub', title: 'Argon Settings', contexts: ['page'] });
    create({ id: 'argon-hub-extensions', parentId: 'argon-hub', title: 'Extensions Manager', contexts: ['page'] });
    create({ id: 'argon-hub-downloads', parentId: 'argon-hub', title: 'Downloads', contexts: ['page'] });
    create({ id: 'argon-hub-history', parentId: 'argon-hub', title: 'History', contexts: ['page'] });
    create({ id: 'argon-hub-sep', parentId: 'argon-hub', type: 'separator', contexts: ['page'] });
    create({ id: 'argon-hub-chrome-settings', parentId: 'argon-hub', title: 'Browser Settings', contexts: ['page'] });
    create({ id: 'argon-hub-chrome-extensions', parentId: 'argon-hub', title: 'Browser Extensions', contexts: ['page'] });
  });
}

async function copyInTab(tab, text) {
  if (!tab?.id || !text || !/^(https?|file):/i.test(tab.url || '')) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (value) => {
        navigator.clipboard?.writeText(value).catch(() => {
          const box = document.createElement('textarea');
          box.value = value;
          box.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
          (document.body || document.documentElement).append(box);
          box.select();
          try { document.execCommand('copy'); } catch {}
          box.remove();
        });
      },
      args: [text]
    });
  } catch { /* restricted tab */ }
}

async function openPaletteWith(tab, seed = '') {
  if (!tab?.id) return;
  const reply = await chrome.tabs.sendMessage(tab.id, { type: 'open-with', seed }, { frameId: 0 }).catch(() => null);
  if (reply === 'ok') return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, files: [PALETTE_FILE] });
    if (seed) await chrome.tabs.sendMessage(tab.id, { type: 'open-with', seed }, { frameId: 0 }).catch(() => null);
  } catch { /* restricted page */ }
}

if (chrome.contextMenus) {
  setupContextMenus();
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    const id = info.menuItemId;
    if (id === 'argon-open-palette') return openPaletteWith(tab);
    if (id === 'argon-search-argon') return openPaletteWith(tab, (info.selectionText || '').trim());
    if (id === 'argon-search-web' && info.selectionText?.trim()) {
      await loadSettings();
      return open(googleUrl(info.selectionText.trim()), 'new', tab?.id);
    }
    if (id === 'argon-link-new-tab' && info.linkUrl) return open(info.linkUrl, 'new', tab?.id);
    if (id === 'argon-link-bg-tab' && info.linkUrl) return open(info.linkUrl, 'background', tab?.id);
    if (id === 'argon-link-copy' && info.linkUrl) return copyInTab(tab, info.linkUrl);
    if (id === 'argon-image-new-tab' && info.srcUrl) return open(info.srcUrl, 'new', tab?.id);
    if (id === 'argon-image-save' && info.srcUrl && /^(https?|data|blob):/i.test(info.srcUrl)) {
      return chrome.downloads.download({ url: info.srcUrl, saveAs: true }).catch(() => {});
    }
    if (id === 'argon-image-copy' && info.srcUrl) return copyInTab(tab, info.srcUrl);
    if (id === 'argon-page-pin' && tab?.id) return chrome.tabs.update(tab.id, { pinned: !tab.pinned });
    if (id === 'argon-page-duplicate' && tab?.id) return chrome.tabs.duplicate(tab.id);
    if (id === 'argon-page-copy' && tab?.url) return copyInTab(tab, tab.url);
    if (id === 'argon-page-copy-md' && tab?.url) {
      return copyInTab(tab, `[${(tab.title || tab.url).replace(/([[\]])/g, '\\$1')}](${tab.url})`);
    }
    if (id === 'argon-action-settings' || id === 'argon-hub-settings') return openManager('settings');
    if (id === 'argon-action-extensions' || id === 'argon-hub-extensions') return openManager('extensions');
    if (id === 'argon-action-downloads' || id === 'argon-hub-downloads') return openManager('downloads');
    if (id === 'argon-action-history' || id === 'argon-hub-history') return openManager('history');
    if (id === 'argon-action-chrome-settings' || id === 'argon-hub-chrome-settings') return open('chrome://settings', 'new', tab?.id);
    if (id === 'argon-action-chrome-extensions' || id === 'argon-hub-chrome-extensions') return open('chrome://extensions', 'new', tab?.id);
  });
}
