// Argon Hold-to-Switch Tab Cycler: standalone, keyboard-driven tab switcher overlay matching Argon's palette look & feel.
(() => {
  if (window.__argonCycler) return;

  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (msg) => new Promise((resolve) => {
    if (!alive()) return resolve(null);
    try {
      chrome.runtime.sendMessage(msg, (r) => {
        void chrome.runtime.lastError;
        resolve(r ?? null);
      });
    } catch { resolve(null); }
  });

  const GLOBE_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="6.75"/><path d="M3.25 10h13.5M10 3.25c2.1 2.3 2.1 11.2 0 13.5M10 3.25c-2.1 2.3-2.1 11.2 0 13.5"/></svg>';
  const ENTER_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 4.5v5.25a2 2 0 0 1-2 2H5"/><path d="m7.75 8.5-3 3.25 3 3.25"/></svg>';

  const host = document.createElement('argon-cycler');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:none;pointer-events:auto;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>
    :host { all: initial; }
    * { box-sizing: border-box; }
    .root {
      --accent: #3450d1; --on-accent: #fff;
      --panel: rgba(250, 250, 251, 0.84); --panel-solid: #f6f6f7;
      --text: #1d1d1f; --muted: #6e6e73; --faint: #a1a1a6;
      --line: rgba(0, 0, 0, 0.08); --hover: rgba(0, 0, 0, 0.045); --tile: rgba(0, 0, 0, 0.05);
      --dim: rgba(15, 18, 20, 0.16);
      --shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.12), 0 24px 70px -12px rgba(0, 0, 0, 0.35), 0 10px 24px -10px rgba(0, 0, 0, 0.18);
      font: 400 14px/1.35 system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, sans-serif;
      color: var(--text); -webkit-font-smoothing: antialiased; letter-spacing: -0.005em;
      color-scheme: light;
    }
    @media (prefers-color-scheme: dark) {
      .root {
        --accent: #3a57dc; --on-accent: #fff;
        --panel: rgba(30, 31, 34, 0.8); --panel-solid: #1f2023;
        --text: #f2f2f4; --muted: #9b9ba1; --faint: #6c6c72;
        --line: rgba(255, 255, 255, 0.09); --hover: rgba(255, 255, 255, 0.06); --tile: rgba(255, 255, 255, 0.07);
        --dim: rgba(0, 0, 0, 0.34);
        --shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.13), 0 28px 80px -12px rgba(0, 0, 0, 0.7), 0 12px 28px -10px rgba(0, 0, 0, 0.5);
        color-scheme: dark;
      }
    }
    .backdrop {
      position: fixed; inset: 0; background: var(--dim);
      backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px);
    }
    .root.no-blur .backdrop { backdrop-filter: none; -webkit-backdrop-filter: none; }
    .panel {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      width: min(680px, calc(100vw - 32px)); max-height: min(calc(73px + 7 * 42px), calc(100vh - 32px));
      display: flex; flex-direction: column;
      background: var(--panel); border-radius: 16px; box-shadow: var(--shadow); overflow: hidden;
      backdrop-filter: blur(36px) saturate(1.8); -webkit-backdrop-filter: blur(36px) saturate(1.8);
    }
    .head {
      display: flex; align-items: center; justify-content: space-between;
      height: 44px; flex: none; padding: 0 18px;
      border-bottom: 1px solid var(--line);
      font-size: 13px; font-weight: 550; color: var(--muted);
    }
    .head .shortcut { font-size: 12px; color: var(--faint); font-weight: 450; }
    .list {
      list-style: none; margin: 0; padding: 6px; flex: 1; min-height: 0;
      overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
    }
    .row {
      display: flex; align-items: center; gap: 12px; height: 42px; padding: 0 12px 0 10px;
      border-radius: 10px; cursor: default; user-select: none; white-space: nowrap;
    }
    .row.hover { background: var(--hover); }
    .row.sel { background: var(--accent); color: var(--on-accent); }
    .icon {
      width: 26px; height: 26px; flex: none; display: grid; place-items: center;
      border-radius: 7px; background: var(--tile); color: var(--muted); overflow: hidden;
    }
    .icon svg { width: 16px; height: 16px; }
    .icon img { width: 16px; height: 16px; }
    .row.sel .icon { background: rgba(255, 255, 255, 0.18); color: var(--on-accent); }
    .text { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; overflow: hidden; }
    .title { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; font-weight: 450; }
    .sub { overflow: hidden; text-overflow: ellipsis; flex: 0 10000 auto; min-width: 0; color: var(--muted); font-size: 12.5px; }
    .row.sel .sub { color: rgba(255, 255, 255, 0.78); }
    .action { flex: none; display: none; align-items: center; gap: 6px; font-size: 12px; color: rgba(255, 255, 255, 0.85); }
    .action svg { width: 14px; height: 14px; }
    .row.sel .action { display: flex; }
    .badge { flex: none; font-size: 11px; font-weight: 500; color: var(--muted); padding: 2px 7px; border-radius: 6px; background: var(--tile); }
    .row.sel .badge { display: none; }
    .foot {
      flex: none; padding: 7px 18px; border-top: 1px solid var(--line);
      font-size: 12px; color: var(--muted); display: flex; justify-content: space-between;
    }
  </style>
  <div class="root">
    <div class="backdrop"></div>
    <div class="panel" role="dialog" aria-label="Switch Tab">
      <div class="head">
        <span>Open Tabs</span>
        <span class="shortcut"></span>
      </div>
      <ul class="list" role="listbox"></ul>
      <div class="foot">
        <span class="hint">Release to switch · Esc to cancel</span>
        <span class="count"></span>
      </div>
    </div>
  </div>`;

  const rootEl = shadow.querySelector('.root');
  const listEl = shadow.querySelector('.list');
  const countEl = shadow.querySelector('.count');
  const shortcutEl = shadow.querySelector('.shortcut');

  let cyclerShortcut = '';
  let parsedShortcut = null;
  let isOpen = false;
  let isHolding = false;
  let sessionSeq = 0;
  let pendingSteps = 0;
  let tabs = [];
  let sel = 0;
  let hoverIdx = -1;
  let initialActiveTabId = null;
  let port = null;

  function parseCombo(combo) {
    if (typeof combo !== 'string' || !combo.trim()) return null;
    const parts = combo.split('+').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const key = parts[parts.length - 1];
    const mods = {
      ctrl: parts.some((p, i) => i < parts.length - 1 && /^(Ctrl|MacCtrl|Control)$/i.test(p)),
      alt: parts.some((p, i) => i < parts.length - 1 && /^(Alt|Option)$/i.test(p)),
      shift: parts.some((p, i) => i < parts.length - 1 && /^Shift$/i.test(p)),
      meta: parts.some((p, i) => i < parts.length - 1 && /^(Command|Meta|⌘)$/i.test(p))
    };
    if (!mods.ctrl && !mods.alt && !mods.meta) return null;
    return { mods, key: key.length === 1 ? key.toUpperCase() : key };
  }

  function eventKeyName(e) {
    const code = e.code || '';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code === 'Space' || e.key === ' ') return 'Space';
    if (code === 'Comma' || e.key === ',') return 'Comma';
    if (code === 'Period' || e.key === '.') return 'Period';
    if (e.key?.length === 1) return e.key.toUpperCase();
    return e.key || '';
  }

  function matchesTriggerKey(e, parsed) {
    return Boolean(parsed && eventKeyName(e) === parsed.key);
  }

  function primaryModsHeld(e, parsed) {
    if (!parsed) return false;
    if (parsed.mods.ctrl && !e.ctrlKey) return false;
    if (parsed.mods.alt && !e.altKey) return false;
    if (parsed.mods.meta && !e.metaKey) return false;
    return true;
  }

  function matchesOpenCombo(e, parsed) {
    if (!parsed || !primaryModsHeld(e, parsed)) return false;
    if (Boolean(e.shiftKey) !== parsed.mods.shift) return false;
    return matchesTriggerKey(e, parsed);
  }

  function faviconUrl(url) {
    try { return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`); } catch { return ''; }
  }

  function render() {
    countEl.textContent = `${tabs.length} tab${tabs.length === 1 ? '' : 's'}`;
    shortcutEl.textContent = cyclerShortcut;
    const frag = document.createDocumentFragment();
    tabs.forEach((t, i) => {
      const li = document.createElement('li');
      li.className = 'row' + (i === sel ? ' sel' : '');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', i === sel ? 'true' : 'false');

      const ico = document.createElement('span');
      ico.className = 'icon';
      if (t.url && !/^(chrome|about):/i.test(t.url)) {
        const img = document.createElement('img');
        img.alt = '';
        img.src = faviconUrl(t.url);
        img.onerror = () => { ico.innerHTML = GLOBE_SVG; };
        ico.append(img);
      } else {
        ico.innerHTML = GLOBE_SVG;
      }

      const text = document.createElement('span');
      text.className = 'text';
      text.append(Object.assign(document.createElement('span'), { className: 'title', textContent: t.title || 'Tab' }));
      if (t.host) text.append(Object.assign(document.createElement('span'), { className: 'sub', textContent: t.host }));

      const action = document.createElement('span');
      action.className = 'action';
      action.innerHTML = ENTER_SVG;
      action.prepend('Switch to Tab');

      li.append(ico, text, action);
      if (t.tabId === initialActiveTabId) {
        li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'Current' }));
      } else if (t.pinned) {
        li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'Pinned' }));
      } else {
        li.append(Object.assign(document.createElement('span'), { className: 'badge', textContent: 'Tab' }));
      }
      frag.append(li);
    });
    listEl.replaceChildren(frag);
    hoverIdx = -1;
    listEl.children[sel]?.scrollIntoView({ block: 'nearest' });
  }

  function attachAndShow() {
    if (!host.isConnected) (document.documentElement || document).appendChild(host);
    host.style.setProperty('display', 'block', 'important');
    try { host.popover = 'manual'; host.showPopover(); } catch { /* fallback to z-index */ }
  }

  function closeOverlay() {
    isOpen = false;
    isHolding = false;
    pendingSteps = 0;
    sessionSeq++;
    if (port) {
      try { port.disconnect(); } catch { /* already closed */ }
      port = null;
    }
    try { host.hidePopover(); } catch { /* not a popover */ }
    host.style.setProperty('display', 'none', 'important');
    listEl.replaceChildren();
    tabs = [];
    sel = 0;
    initialActiveTabId = null;
  }

  function cancelSession() {
    if (!isOpen && !isHolding) return;
    closeOverlay();
  }

  async function commitSession() {
    if (!isOpen) {
      isHolding = false;
      return;
    }
    const target = tabs[sel];
    const origId = initialActiveTabId;
    closeOverlay();
    if (target && target.tabId != null && target.tabId !== origId) {
      await send({ type: 'activate-tab', tabId: target.tabId });
    }
  }

  function step(delta) {
    if (!tabs.length) return;
    sel = (sel + delta + tabs.length) % tabs.length;
    const items = listEl.children;
    for (let i = 0; i < items.length; i++) {
      items[i].classList.toggle('sel', i === sel);
      items[i].setAttribute('aria-selected', i === sel ? 'true' : 'false');
    }
    items[sel]?.scrollIntoView({ block: 'nearest' });
  }

  function updateTabsFromEvent(nextTabs) {
    if (!isOpen || !Array.isArray(nextTabs) || !nextTabs.length) return;
    const prevSelectedId = tabs[sel]?.tabId ?? null;
    tabs = nextTabs;
    if (prevSelectedId != null) {
      const idx = tabs.findIndex((t) => t.tabId === prevSelectedId);
      sel = idx >= 0 ? idx : Math.min(sel, tabs.length - 1);
    } else {
      sel = Math.min(sel, tabs.length - 1);
    }
    render();
  }

  async function startSession() {
    const seq = ++sessionSeq;
    isHolding = true;
    isOpen = true;
    tabs = [];
    sel = 0;
    initialActiveTabId = null;

    try {
      port = chrome.runtime.connect({ name: 'argon-cycler' });
      port.onMessage.addListener((msg) => {
        if (msg?.type === 'tabs-updated' && isOpen) updateTabsFromEvent(msg.tabs);
      });
    } catch { port = null; }

    const list = await send({ type: 'cycler-tabs' });
    if (seq !== sessionSeq || !isHolding || !Array.isArray(list) || !list.length) {
      if (seq === sessionSeq) cancelSession();
      return;
    }
    tabs = list;
    const activeIdx = tabs.findIndex((t) => t.active);
    sel = activeIdx >= 0 ? activeIdx : 0;
    initialActiveTabId = tabs[sel]?.tabId ?? null;
    if (pendingSteps > 0 && tabs.length) {
      sel = (sel + pendingSteps) % tabs.length;
      pendingSteps = 0;
    }
    attachAndShow();
    render();
  }

  function onKeyDown(e) {
    if (!e.isTrusted || e.isComposing || window.__argonCyclerRecording) return;

    if (!isOpen) {
      if (parsedShortcut && !e.repeat && document.hasFocus() && matchesOpenCombo(e, parsedShortcut)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        startSession();
      }
      return;
    }

    e.preventDefault();
    e.stopImmediatePropagation();

    if (e.key === 'Escape') {
      cancelSession();
      return;
    }
    if (e.key === 'Enter') {
      commitSession();
      return;
    }
    if (parsedShortcut && !primaryModsHeld(e, parsedShortcut)) {
      commitSession();
      return;
    }
    if (e.repeat) return;

    if (parsedShortcut && matchesTriggerKey(e, parsedShortcut)) {
      step(e.shiftKey ? -1 : 1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
      step(1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      step(-1);
    }
  }

  function onKeyUp(e) {
    if (!isHolding && !isOpen) return;
    if (!parsedShortcut) return;
    if (!primaryModsHeld(e, parsedShortcut)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      commitSession();
    }
  }

  listEl.addEventListener('mousemove', (e) => {
    const li = e.target.closest?.('.row');
    const i = li ? [...listEl.children].indexOf(li) : -1;
    if (i === hoverIdx) return;
    listEl.children[hoverIdx]?.classList.remove('hover');
    hoverIdx = i;
    if (i >= 0 && i !== sel) li.classList.add('hover');
  });
  listEl.addEventListener('mouseleave', () => { listEl.children[hoverIdx]?.classList.remove('hover'); hoverIdx = -1; });
  listEl.addEventListener('mouseup', (e) => {
    if (e.button > 1) return;
    const li = e.target.closest?.('.row');
    const i = li ? [...listEl.children].indexOf(li) : -1;
    if (i < 0) return;
    sel = i;
    commitSession();
  });

  function applyShortcut(raw) {
    cyclerShortcut = typeof raw === 'string' ? raw : '';
    parsedShortcut = parseCombo(cyclerShortcut);
  }

  function applyArgonSettings(s) {
    if (!s || typeof s !== 'object') return;
    rootEl.classList.toggle('no-blur', s.backdropBlur === false);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type !== 'cycler-command') return;
    if (typeof msg.shortcut === 'string' && msg.shortcut) applyShortcut(msg.shortcut);
    if (!isOpen) startSession();
    else if (!tabs.length) pendingSteps++;
    else step(1);
    reply('ok');
  });

  addEventListener('keydown', onKeyDown, true);
  addEventListener('keyup', onKeyUp, true);
  addEventListener('blur', cancelSession);
  addEventListener('pagehide', cancelSession);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelSession(); });

  try {
    chrome.storage.local.get(['cyclerCommandShortcut', 'argonSettings'], (r) => {
      void chrome.runtime.lastError;
      applyShortcut(r?.cyclerCommandShortcut);
      applyArgonSettings(r?.argonSettings);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.cyclerCommandShortcut) applyShortcut(changes.cyclerCommandShortcut.newValue);
      if (area === 'local' && changes.argonSettings) applyArgonSettings(changes.argonSettings.newValue);
    });
  } catch { /* disconnected */ }

  window.__argonCycler = {
    isOpen: () => isOpen,
    cancel: cancelSession
  };
})();
