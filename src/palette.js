// argon's floating command palette. Loaded into every page as it starts and injected into
// pages that were open before argon was installed.
(() => {
  const old = window.__argon;
  if (old) {
    const wasAlive = old.alive();
    console.debug('[argon:diag] palette.init.existing_instance', { url: location.href, wasAlive });
    if (wasAlive) return old.toggle();
    old.destroy(); // a copy left over from before argon was reloaded can't reach argon anymore
  }
  const SURFACE = document.documentElement?.dataset?.argonSurface || 'overlay';
  console.debug('[argon:diag] palette.init.create', { surface: SURFACE, url: location.href, readyState: document.readyState });
  const isPopup = SURFACE === 'popup';
  const isPage = SURFACE === 'page';

  // ">" or "-" starts command mode (but "-5*2" is still math).
  const COMMAND_MODE = /^(>|-(?![\d.(]))/;
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };

  let targetTabId = null;
  let targetTabReady = Promise.resolve();
  if (isPopup && chrome.tabs?.query) {
    targetTabReady = chrome.tabs.query({ active: true, currentWindow: true })
      .then((tabs) => { targetTabId = tabs?.[0]?.id ?? null; })
      .catch(() => {});
  } else if (isPage && location.hash.startsWith('#tab=')) {
    const parsed = Number(location.hash.slice(5));
    if (Number.isInteger(parsed) && parsed >= 0) targetTabId = parsed;
    history.replaceState(null, '', location.pathname);
  }

  const send = (msg) => new Promise((resolve) => {
    if (!alive()) return resolve(null);
    const useTargetTab = targetTabId != null && msg && msg.tabId == null
      && (isPopup || (isPage && (msg.type === 'query' || (msg.type === 'open' && msg.row?.kind === 'command'))));
    const payload = useTargetTab ? { ...msg, tabId: targetTabId } : msg;
    try {
      chrome.runtime.sendMessage(payload, (r) => {
        void chrome.runtime.lastError;
        resolve(r ?? null);
      });
    } catch { resolve(null); }
  });

  const svg = (body) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    search: svg('<circle cx="8.75" cy="8.75" r="5.25"/><path d="m12.75 12.75 3.75 3.75"/>'),
    history: svg('<path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6"/><path d="M3.5 3.75V6.5h2.75"/><path d="M10 6.75V10l2.25 1.5"/>'),
    globe: svg('<circle cx="10" cy="10" r="6.75"/><path d="M3.25 10h13.5M10 3.25c2.1 2.3 2.1 11.2 0 13.5M10 3.25c-2.1 2.3-2.1 11.2 0 13.5"/>'),
    answer: svg('<rect x="4.25" y="3.25" width="11.5" height="13.5" rx="2.25"/><path d="M7 6.5h6M7.25 10h.01M10 10h.01M12.75 10h.01M7.25 13h.01M10 13h.01M12.75 13h.01"/>'),
    enter: svg('<path d="M15.5 4.5v5.25a2 2 0 0 1-2 2H5"/><path d="m7.75 8.5-3 3.25 3 3.25"/>'),
    // Commands
    command: svg('<path d="m6 6.5 3.5 3.5L6 13.5M11 14h4"/>'),
    pin: svg('<path d="M12 3.5 16.5 8M13 4.5 9.5 8l-3.5.5 5.5 5.5.5-3.5L15.5 7M8.25 11.75 4 16"/>'),
    duplicate: svg('<rect x="3.5" y="6" width="9.5" height="10.5" rx="2"/><path d="M7 3.5h7.5a2 2 0 0 1 2 2V13"/>'),
    sound: svg('<path d="M4 8v4h3l4 3.5v-11L7 8H4z"/><path d="M14 7.5a3.5 3.5 0 0 1 0 5M15.75 5.5a6 6 0 0 1 0 9"/>'),
    reload: svg('<path d="M15.75 10a5.75 5.75 0 1 1-1.7-4.1"/><path d="M14.5 3v3.5H11"/>'),
    close: svg('<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>'),
    copy: svg('<path d="M8.5 11.5 11.5 8.5M7 9.5 5.5 11a2.5 2.5 0 0 0 3.5 3.5l1.5-1.5M13 10.5 14.5 9A2.5 2.5 0 0 0 11 5.5L9.5 7"/>'),
    pip: svg('<rect x="3" y="4.5" width="14" height="11" rx="2"/><rect x="10" y="10" width="5" height="3.5" rx="1"/>'),
    window: svg('<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 7.5h14"/>'),
    restore: svg('<path d="M4.25 10a5.75 5.75 0 1 0 1.7-4.1"/><path d="M5.5 3v3.5H9"/>'),
    sleep: svg('<path d="M15.5 12.25A6.25 6.25 0 0 1 7.75 4.5a6.25 6.25 0 1 0 7.75 7.75z"/>'),
    zoom: svg('<circle cx="8.75" cy="8.75" r="5.25"/><path d="m12.75 12.75 3.75 3.75M6.75 8.75h4M8.75 6.75v4"/>'),
    incognito: svg('<path d="M3 10h14M5.5 10l1.5-5.5h6L14.5 10"/><circle cx="6.75" cy="13.5" r="2"/><circle cx="13.25" cy="13.5" r="2"/><path d="M8.75 13.5h2.5"/>'),
    download: svg('<path d="M10 3.5v9M6.25 8.75 10 12.5l3.75-3.75M4 16h12"/>'),
    bookmark: svg('<path d="M5.5 3.75h9a1 1 0 0 1 1 1v11.5L10 13l-5.5 3.25V4.75a1 1 0 0 1 1-1z"/>'),
    puzzle: svg('<path d="M8 4.5a1.75 1.75 0 0 1 3.5 0V6H15v3.5h-1.5a1.75 1.75 0 0 0 0 3.5H15v3.5H4.5V13H6a1.75 1.75 0 0 0 0-3.5H4.5V6H8z"/>'),
    keyboard: svg('<rect x="2.75" y="5" width="14.5" height="10" rx="2"/><path d="M6 8.25h.01M9 8.25h.01M12 8.25h.01M14.25 8.25h.01M6.5 11.75h7"/>'),
    gear: svg('<circle cx="10" cy="10" r="2.5"/><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5.05 5.05l1.4 1.4M13.55 13.55l1.4 1.4M5.05 14.95l1.4-1.4M13.55 6.45l1.4-1.4"/>'),
    compass: svg('<circle cx="10" cy="10" r="6.75"/><path d="m12.75 7.25-1.5 4.25-4.25 1.5 1.5-4.25z"/>'),
    shield: svg('<path d="M10 3.25 15.5 5.5v4.25c0 3.5-2.3 5.9-5.5 7-3.2-1.1-5.5-3.5-5.5-7V5.5L10 3.25z"/>'),
    code: svg('<path d="m7.25 6.5-3.5 3.5 3.5 3.5M12.75 6.5l3.5 3.5-3.5 3.5M11 4.5 9 15.5"/>'),
    terminal: svg('<rect x="3" y="4" width="14" height="12" rx="2"/><path d="m6.5 8 2.5 2-2.5 2M10.5 12h3"/>'),
    'book-open': svg('<path d="M10 5.5c-1.8-1.2-4-1.5-6.25-1.25v10.5c2.25-.25 4.45.05 6.25 1.25 1.8-1.2 4-1.5 6.25-1.25V4.25C14 4 11.8 4.3 10 5.5z"/><path d="M10 5.5V16"/>'),
    star: svg('<path d="m10 3.25 2.05 4.15 4.6.67-3.32 3.24.78 4.58L10 13.73l-4.11 2.16.78-4.58-3.32-3.24 4.6-.67L10 3.25z"/>')
  };
  const MAX_ROWS = 7; // the palette is exactly this many rows tall
  const ACTION = { google: 'Search Google', suggest: 'Search', history: 'Search', page: 'Open', url: 'Open', internal: 'Open', answer: 'Search Google', tab: 'Switch to Tab', command: 'Run', scope: 'Select', closed: 'Restore' };

  const CSS = `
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
.backdrop { position: fixed; inset: 0; background: var(--dim); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.root.no-blur .backdrop { backdrop-filter: none; -webkit-backdrop-filter: none; }
/* Dead center, at a fixed height, so the field never moves as results come and go. */
.panel {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: min(680px, calc(100vw - 32px)); height: min(calc(73px + var(--rows, 7) * 42px), calc(100vh - 32px)); /* the field + configured rows */
  display: flex; flex-direction: column;
  background: var(--panel); border-radius: 16px; box-shadow: var(--shadow); overflow: hidden;
  backdrop-filter: blur(36px) saturate(1.8); -webkit-backdrop-filter: blur(36px) saturate(1.8);
}

.field { display: flex; align-items: center; gap: 12px; height: 60px; flex: none; padding: 0 20px; }
.field > svg { width: 20px; height: 20px; flex: none; color: var(--muted); }
input {
  all: unset; flex: 1; min-width: 0; height: 100%;
  font-family: inherit; font-size: 19px; font-weight: 400; line-height: normal; color: var(--text); letter-spacing: -0.012em;
  caret-color: var(--accent);
}
input::placeholder { color: var(--faint); }
input::selection { background: color-mix(in srgb, var(--accent) 38%, transparent); color: var(--text); }

.list { list-style: none; margin: 0; padding: 6px; border-top: 1px solid var(--line); flex: 1; min-height: 0;
  overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.row {
  display: flex; align-items: center; gap: 12px; height: 42px; padding: 0 12px 0 10px;
  border-radius: 10px; cursor: default; user-select: none; white-space: nowrap;
}
.row.hover { background: var(--hover); }
.row.sel { background: var(--accent); color: var(--on-accent); }
.icon { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 7px; background: var(--tile); color: var(--muted); }
.icon svg { width: 16px; height: 16px; }
.icon img { width: 16px; height: 16px; }
.row.sel .icon { background: rgba(255, 255, 255, 0.18); color: var(--on-accent); }
.text { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; overflow: hidden; }
.title { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; font-weight: 450; }
.title b { font-weight: 640; }
.kind-suggest .title, .kind-google .title, .kind-history .title { font-weight: 400; }
.kind-answer .title { font-weight: 600; font-variant-numeric: tabular-nums; }
.sub { overflow: hidden; text-overflow: ellipsis; flex: 0 10000 auto; min-width: 0; color: var(--muted); font-size: 12.5px; }
.row.sel .sub { color: rgba(255, 255, 255, 0.78); }
.action { flex: none; display: none; align-items: center; gap: 6px; font-size: 12px; color: rgba(255, 255, 255, 0.85); }
.action svg { width: 14px; height: 14px; }
.row.sel .action { display: flex; }
/* Open tabs say so, until selected (then the action says "Switch to Tab"). */
.badge { flex: none; font-size: 11px; font-weight: 500; color: var(--muted); padding: 2px 7px; border-radius: 6px; background: var(--tile); }
.row.sel .badge { display: none; }
.scope-pill {
  flex: none; font-size: 11px; font-weight: 600; color: var(--accent);
  padding: 3px 8px; border-radius: 6px; background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.scope-pill[hidden] { display: none; }
.tab-close {
  all: unset; flex: none; width: 22px; height: 22px; display: none; place-items: center;
  border-radius: 6px; color: var(--muted); cursor: pointer; opacity: 0.78;
}
.row.kind-tab.hover .tab-close, .row.kind-tab.sel .tab-close { display: grid; }
.tab-close svg { width: 13px; height: 13px; }
.row.sel .tab-close { color: rgba(255, 255, 255, 0.9); }
.tab-close:hover { opacity: 1; background: rgba(128, 128, 128, 0.2); }
.notice {
  flex: none; padding: 6px 14px; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--muted); background: var(--tile);
}
.notice[hidden] { display: none; }

/* After a copy: a small note at the bottom of the page, gone by itself. */
.toast { display: none; position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%);
  padding: 9px 16px; border-radius: 10px; background: var(--panel); box-shadow: var(--shadow);
  backdrop-filter: blur(36px) saturate(1.8); -webkit-backdrop-filter: blur(36px) saturate(1.8);
  font-size: 13px; font-weight: 500; white-space: nowrap; }
.root.toasting .backdrop, .root.toasting .panel { display: none; }
.root.toasting .toast { display: block; }
:host([data-surface="popup"]) .root { width: 100%; height: 100%; }
:host([data-surface="popup"]) .backdrop { display: none; }
:host([data-surface="popup"]) .panel {
  position: static; transform: none; width: 100%; height: 100%;
  border-radius: 0; box-shadow: none; background: var(--panel);
  backdrop-filter: blur(36px) saturate(1.8); -webkit-backdrop-filter: blur(36px) saturate(1.8);
}
:host([data-surface="popup"]) .toast { bottom: 20px; }
`;

  // ---------- DOM ----------

  const host = document.createElement('argon-palette');
  host.dataset.surface = SURFACE;
  // Pages can't restyle the host: inline !important wins over anything a page's stylesheet says.
  host.setAttribute('style', [
    'all: initial', 'position: fixed', 'inset: 0',
    isPopup ? 'width: 100%' : 'width: 100vw',
    isPopup ? 'height: 100%' : 'height: 100vh',
    'max-width: none', 'max-height: none',
    'margin: 0', 'padding: 0', 'border: 0', 'background: transparent', 'overflow: visible', 'z-index: 2147483647',
    'display: none', 'opacity: 1', 'visibility: visible', 'transform: none', 'filter: none', 'pointer-events: auto',
    'color-scheme: normal', 'contain: none'
  ].map((d) => d + ' !important').join(';'));
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = document.createElement('style');
  sheet.textContent = CSS;
  const root = document.createElement('div');
  root.className = 'root';
  root.innerHTML = `
    <div class="backdrop"></div>
    <div class="panel" role="dialog" aria-label="Search">
      <label class="field">${ICON.search}<input type="text" spellcheck="false" autocomplete="off" autocapitalize="off"
        placeholder="Search, @ for scopes, > for commands" aria-autocomplete="both" aria-controls="argon-list" role="combobox" aria-expanded="true"><span class="scope-pill" hidden></span></label>
      <ul class="list" id="argon-list" role="listbox"></ul>
      <div class="notice" role="status" aria-live="polite" hidden></div>
    </div>
    <div class="toast" role="status"></div>`;
  shadow.append(sheet, root);
  const input = root.querySelector('input');
  const list = root.querySelector('.list');
  const backdrop = root.querySelector('.backdrop');
  const toastEl = root.querySelector('.toast');
  const scopePill = root.querySelector('.scope-pill');
  const noticeEl = root.querySelector('.notice');
  let toastTimer = 0;
  let noticeTimer = 0;

  // ---------- State ----------

  let isOpen = false;
  let typed = '';        // what you typed (the field can also show an autofill or a suggestion you Tabbed to)
  let rows = [];         // what's listed
  let rowsFor = null;    // the text `rows` were made for
  let local = [];        // history rows + Google row for `typed`
  let remote = [];       // Google suggestions for `typed`
  let sel = 0;
  let seq = 0;
  let allowFill = true;  // no autofill right after you delete
  let lastFocus = null;
  let maxRows = MAX_ROWS;
  let closeTabShortcut = '';

  const SCOPE_LABELS = { tabs: 'Tabs', bookmarks: 'Bookmarks', history: 'History', closed: 'Closed', actions: 'Actions' };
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
  function showNotice(msg) {
    clearTimeout(noticeTimer);
    noticeEl.textContent = msg;
    noticeEl.hidden = false;
    noticeTimer = setTimeout(() => { noticeEl.hidden = true; }, 1800);
  }

  const faviconUrl = (url) => {
    try { return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`); } catch { return ''; }
  };

  // ---------- Rendering ----------

  // Bold the parts of the title that match what you typed.
  function highlight(el, text, kind) {
    const sc = parseScope(typed);
    const queryText = sc ? sc.query : typed;
    const terms = queryText.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length || kind === 'answer') return void (el.textContent = text);
    const lower = text.toLowerCase();
    // Search suggestions read like Google's: what you typed stays plain, the rest is bold.
    if (kind === 'suggest' || kind === 'history') {
      const t = queryText.trim().toLowerCase();
      if (lower.startsWith(t) && text.length > t.length) {
        el.append(text.slice(0, t.length), Object.assign(document.createElement('b'), { textContent: text.slice(t.length) }));
        return;
      }
      return void (el.textContent = text);
    }
    if (kind === 'google') return void (el.textContent = text);
    const marks = new Array(text.length).fill(false);
    for (const term of terms) {
      for (let i = lower.indexOf(term); i >= 0; i = lower.indexOf(term, i + 1)) {
        if (i === 0 || /[\s\W_]/.test(lower[i - 1])) { marks.fill(true, i, i + term.length); break; }
      }
    }
    let i = 0;
    while (i < text.length) {
      let j = i;
      while (j < text.length && marks[j] === marks[i]) j++;
      const part = text.slice(i, j);
      el.append(marks[i] ? Object.assign(document.createElement('b'), { textContent: part }) : part);
      i = j;
    }
  }

  function iconFor(r) {
    const box = document.createElement('span');
    box.className = 'icon';
    const glyph = r.kind === 'google' || r.kind === 'suggest' ? ICON.search
      : r.kind === 'history' ? ICON.history : r.kind === 'answer' ? ICON.answer
      : r.kind === 'command' || r.kind === 'scope' ? ICON[r.icon] || ICON.command
      : r.kind === 'internal' ? ICON[r.icon] || ICON.compass
      : r.kind === 'closed' && (r.internal || !r.url) ? ICON.restore
      : r.kind === 'tab' && (r.internal || !r.url) ? (r.url?.includes('settings') ? ICON.gear : r.url?.includes('extensions') ? ICON.puzzle : ICON.compass)
      : null;
    if (glyph) box.innerHTML = glyph;
    else {
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.src = faviconUrl(r.icon || r.url);
      img.onerror = () => { box.innerHTML = ICON.globe; };
      box.append(img);
    }
    return box;
  }

  function render() {
    const frag = document.createDocumentFragment();
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = `row kind-${r.kind}` + (i === sel ? ' sel' : '');
      li.setAttribute('role', 'option');
      li.id = 'argon-row-' + i;
      const text = document.createElement('span');
      text.className = 'text';
      const title = document.createElement('span');
      title.className = 'title';
      highlight(title, r.title, r.kind);
      text.append(title);
      if (r.subtitle) text.append(Object.assign(document.createElement('span'), { className: 'sub', textContent: r.subtitle }));
      const action = document.createElement('span');
      action.className = 'action';
      action.innerHTML = ICON.enter;
      action.prepend(r.action || ACTION[r.kind] || 'Open');
      li.append(iconFor(r), text, action);
      if (r.kind === 'tab' || r.kind === 'bookmark' || r.kind === 'internal' || r.kind === 'history' || r.kind === 'scope' || r.kind === 'closed' || (r.kind === 'page' && r.removable)) li.append(Object.assign(document.createElement('span'), {
        className: 'badge', textContent: r.kind === 'tab' ? 'Tab' : r.kind === 'bookmark' ? 'Bookmark' : r.kind === 'internal' ? (r.badge || 'Internal') : r.kind === 'scope' ? (r.badge || 'Scope') : r.kind === 'closed' ? 'Closed' : 'History'
      }));
      if (r.kind === 'tab') {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'tab-close';
        closeBtn.setAttribute('aria-label', 'Close tab');
        closeBtn.title = closeTabShortcut ? `Close tab (${closeTabShortcut})` : 'Close tab';
        closeBtn.innerHTML = ICON.close;
        li.append(closeBtn);
      }
      frag.append(li);
    });
    list.replaceChildren(frag);
    hoverIdx = -1;
    markSelected(false);
  }

  function markSelected(scroll = true) {
    const els = list.children;
    for (let i = 0; i < els.length; i++) els[i].classList.toggle('sel', i === sel);
    input.setAttribute('aria-activedescendant', rows[sel] ? 'argon-row-' + sel : '');
    if (scroll) els[sel]?.scrollIntoView({ block: 'nearest' });
  }

  // Keep open tabs and bookmarks first, search suggestions next, and browsing history last.
  function merge() {
    // Picture-in-picture only where there's a video to float.
    const usable = local.filter((r) => r.id !== 'pip' || document.querySelector('video'));
    // Command mode and @ scope mode list their own results; the list scrolls.
    if (COMMAND_MODE.test(typed.trim()) || typed.trim().startsWith('@')) return usable;
    const seen = new Set(usable.map((r) => (['url', 'page', 'tab', 'bookmark', 'internal'].includes(r.kind) ? 'u:' + r.url.replace(/\/$/, '')
      : r.kind === 'answer' ? 'a' : 's:' + r.title.toLowerCase())));
    const extra = remote.filter((r) => {
      const key = r.kind === 'url' ? 'u:' + r.url.replace(/\/$/, '') : r.kind === 'answer' ? 'a' : 's:' + r.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // A calculator answer goes right under the Google search.
    const answer = extra.filter((r) => r.kind === 'answer');
    const rest = extra.filter((r) => r.kind !== 'answer');
    const history = usable.filter((r) => !r.priority && (r.kind === 'history' || (r.kind === 'page' && r.removable)));
    const primary = usable.filter((r) => !history.includes(r));
    // Preserve all primary rows (including all matching open tabs) even when they exceed maxRows;
    // the list container scrolls within its fixed panel height.
    return [...primary, ...answer, ...rest, ...history].slice(0, Math.max(maxRows, primary.length));
  }

  function show(keepSel, restoreSel = null) {
    const prev = rows[sel];
    rows = merge();
    rowsFor = typed;
    if (restoreSel != null) {
      sel = rows.length ? Math.min(restoreSel, rows.length - 1) : 0;
    } else if (keepSel && prev) {
      const i = rows.findIndex((r) => r.url === prev.url && r.kind === prev.kind);
      sel = i >= 0 ? i : 0;
    } else sel = 0;
    render();
  }

  // ---------- Searching ----------

  async function update(restoreSel = null) {
    syncScopePill();
    const id = ++seq;
    const q = typed;
    remote = [];
    const trimmed = q.trim();
    const suggestions = trimmed && !trimmed.startsWith('@') && !COMMAND_MODE.test(trimmed) ? send({ type: 'suggest', q }) : null;
    let result = await send({ type: 'query', q });
    if (id !== seq || !isOpen) return;
    if (!Array.isArray(result)) {
      // Retry once if the background service worker was still waking up.
      await new Promise((r) => requestAnimationFrame(r));
      if (id !== seq || !isOpen) return;
      result = await send({ type: 'query', q });
      if (id !== seq || !Array.isArray(result)) return;
    }
    local = result;
    show(false, restoreSel);
    autofill();
    if (!suggestions) return;
    const more = await suggestions;
    if (id !== seq || !Array.isArray(more) || !more.length) return;
    remote = more;
    // Suggestions arrive a moment later: add them below without moving your selection.
    show(true);
  }

  // Complete the top row inline, selected, so typing on replaces it and Backspace removes it.
  function autofill() {
    const top = rows[0];
    if (!allowFill || sel !== 0 || !top?.complete || input.value !== typed) return;
    if (input.selectionStart !== typed.length || input.selectionEnd !== typed.length) return;
    if (!top.complete.toLowerCase().startsWith(typed.toLowerCase())) return;
    input.value = typed + top.complete.slice(typed.length);
    input.setSelectionRange(typed.length, input.value.length, 'backward');
  }

  // Show the selected row's text in the field, like Google does as you move through suggestions.
  function fillField() {
    const r = rows[sel];
    if (!r) return;
    if (typed.trim().startsWith('@') || r.kind === 'scope') {
      input.value = typed;
      input.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    if (r.kind === 'tab') {
      input.value = '';
      input.setSelectionRange(0, 0);
      return;
    }
    if (sel === 0 && r.complete && rowsFor === typed) {
      input.value = typed + r.complete.slice(typed.length);
      input.setSelectionRange(typed.length, input.value.length, 'backward');
      return;
    }
    input.value = r.fill ?? typed;
    input.setSelectionRange(input.value.length, input.value.length);
  }

  function move(d) {
    if (!rows.length) return;
    sel = (sel + d + rows.length) % rows.length;
    markSelected();
    fillField();
  }

  function onInput(e) {
    typed = input.value;
    allowFill = !(e.inputType || '').startsWith('delete') && !e.isComposing;
    update();
  }

  // ---------- Opening ----------

  function modeFor(e) {
    if (e.shiftKey) return 'here';
    if (e.ctrlKey || e.metaKey || e.button === 1) return 'background';
    return 'new';
  }

  function go(e, row) {
    if (row && rowsFor === typed && !e.altKey) {
      if (row.kind === 'scope') {
        typed = `@${row.scope} `;
        input.value = typed;
        allowFill = false;
        input.focus({ preventScroll: true });
        input.setSelectionRange(typed.length, typed.length);
        return update();
      }
      // The calculator's answer: copy it.
      if (row.kind === 'answer' && row.copy) {
        copyText(row.copy);
        return close(false, `Copied ${row.copy}`);
      }
      if (row.kind === 'command') return runCommand(row);
    }
    const mode = modeFor(e);
    // Alt+Enter: search Google for exactly what you typed, whatever is selected.
    if (e.altKey && typed.trim()) send({ type: 'open', url: 'https://www.google.com/search?q=' + encodeURIComponent(typed.trim()).replace(/%20/g, '+'), mode });
    else if (row && rowsFor === typed) send({ type: 'open', row, mode });
    // Enter pressed before the results for the last letters came back: let argon rank what you typed.
    else if (typed.trim()) send({ type: 'go', q: typed, mode });
    else return;
    close(mode === 'here' || mode === 'new');
  }

  // ---------- Commands ----------

  // Copying and picture-in-picture happen right here in the page: they need the keypress that asked for them.
  // Everything else is done by argon's background.
  function runCommand(row) {
    if (row.id === 'copy' || row.id === 'copy-md') {
      copyText(row.id === 'copy' ? row.url : `[${(row.pageTitle || row.url).replace(/([[\]])/g, '\\$1')}](${row.url})`);
      return close(false, row.id === 'copy' ? 'Link copied' : 'Markdown link copied');
    }
    if (row.id === 'pip') {
      close(false);
      if (document.pictureInPictureElement) return void document.exitPictureInPicture().catch(() => {});
      // The biggest video on the page, playing ones first.
      const videos = [...document.querySelectorAll('video')].sort((a, b) =>
        (b.paused ? 0 : 1) - (a.paused ? 0 : 1) || b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
      const v = videos[0];
      if (v) {
        v.disablePictureInPicture = false;
        v.requestPictureInPicture().catch(() => {});
      }
      return;
    }
    send({ type: 'open', row });
    close(isPage ? false : row.id !== 'close');
  }

  function copyText(text) {
    navigator.clipboard?.writeText(text).catch(fallbackCopy) ?? fallbackCopy();
    function fallbackCopy() {
      // Pages without clipboard access (plain http): the old way, through a hidden text box.
      const box = document.createElement('textarea');
      box.value = text;
      box.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      (document.body || document.documentElement).append(box);
      box.select();
      try { document.execCommand('copy'); } catch { /* nothing more to try */ }
      box.remove();
    }
  }

  // Shift+Delete: forget the selected past search or page, like the address bar.
  async function forget() {
    const row = rows[sel];
    const at = sel;
    input.value = typed; // drop an autofill or a suggestion you Tabbed to
    allowFill = false;
    await send({ type: 'remove', row });
    await update();
    sel = Math.min(at, rows.length - 1);
    markSelected(false);
  }

  // ---------- Opening before the background is awake ----------

  // The browser swallows your shortcut's key press, but letting go of the key still reaches the page. A key let
  // go that the page never saw go down, while its modifier was held, means the shortcut was just used: open right
  // away instead of waiting for argon's background worker, which may first have to wake up.
  let shortcut = null;      // e.g. { mods: { ctrl: true, alt: false, shift: false, meta: false }, code: 'KeyT' }
  let modDownAt = -1e9;     // when the shortcut's modifier last went down
  let armed = false;        // the modifier went down and the shortcut's key hasn't been seen
  let seenMods = { ctrl: false, alt: false, shift: false, meta: false };
  let pressed = new Set();  // keys the page saw go down since then
  let early = [];           // letters typed after the shortcut, before the palette appeared
  let lastToggle = -1e9;
  let selfOpened = -1e9;

  const MODS = {
    Ctrl: 'ctrl', MacCtrl: 'ctrl', Control: 'ctrl',
    Alt: 'alt', Option: 'alt',
    Shift: 'shift',
    Command: 'meta', Meta: 'meta'
  };
  const KEY_TO_MOD = { Control: 'ctrl', Alt: 'alt', Shift: 'shift', Meta: 'meta' };

  function parseShortcut(s) {
    const parts = (s || '').split('+').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const key = parts[parts.length - 1];
    const code = /^[A-Z]$/i.test(key) ? 'Key' + key.toUpperCase()
      : /^[0-9]$/.test(key) ? 'Digit' + key
      : { Comma: 'Comma', Period: 'Period', Space: 'Space' }[key];
    if (!code) return null;
    const mods = { ctrl: false, alt: false, shift: false, meta: false };
    for (let i = 0; i < parts.length - 1; i++) {
      const m = MODS[parts[i]];
      if (!m) return null;
      mods[m] = true;
    }
    if (!mods.ctrl && !mods.alt && !mods.meta) return null;
    return { mods, code };
  }

  function hasForbiddenMod(mods, e, pressedMod) {
    if ((e.ctrlKey || pressedMod === 'ctrl') && !mods.ctrl) return true;
    if ((e.altKey || pressedMod === 'alt') && !mods.alt) return true;
    if ((e.shiftKey || pressedMod === 'shift') && !mods.shift) return true;
    if ((e.metaKey || pressedMod === 'meta') && !mods.meta) return true;
    return false;
  }

  function allRequiredModsSeen(mods) {
    return (!mods.ctrl || seenMods.ctrl)
      && (!mods.alt || seenMods.alt)
      && (!mods.shift || seenMods.shift)
      && (!mods.meta || seenMods.meta);
  }

  function watchShortcut(e) {
    const flags = { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
    if (!shortcut || !e.isTrusted) {
      if (e.type === 'keydown' || e.type === 'keyup') {
        console.debug('[argon:diag] watchShortcut', {
          type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false,
          reason: !shortcut ? 'no-configured-shortcut' : 'untrusted-event'
        });
      }
      return;
    }
    const now = performance.now();
    const pressedMod = KEY_TO_MOD[e.key];
    if (e.type === 'keydown') {
      if (pressedMod) {
        if (hasForbiddenMod(shortcut.mods, e, pressedMod)) {
          armed = false;
          console.debug('[argon:diag] watchShortcut', {
            type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false, reason: 'forbidden-modifier-keydown'
          });
          return;
        }
        if (!e.repeat) {
          if (!armed || now - modDownAt >= 1500) {
            modDownAt = now;
            armed = true;
            pressed = new Set();
            early = [];
            seenMods = { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
          }
          seenMods[pressedMod] = true;
          console.debug('[argon:diag] watchShortcut', {
            type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false, reason: 'armed-modifier', seenMods: { ...seenMods }
          });
        }
      } else {
        pressed.add(e.code);
        if (hasForbiddenMod(shortcut.mods, e, null)) {
          armed = false;
          console.debug('[argon:diag] watchShortcut', {
            type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false, reason: 'forbidden-modifier-nonmod'
          });
          return;
        }
        console.debug('[argon:diag] watchShortcut', {
          type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false, reason: 'recorded-keydown'
        });
        // Letters typed straight after the shortcut (the modifier already let go) are meant for the palette.
        if (!isOpen && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && now - modDownAt < 1500) early.push(e.key);
      }
    } else if (e.type === 'keyup') {
      const codeMatch = e.code === shortcut.code;
      const notPressed = !pressed.has(e.code);
      const withinWindow = now - modDownAt < 1500;
      const reqModsOk = allRequiredModsSeen(shortcut.mods);
      const noForbidden = !hasForbiddenMod(shortcut.mods, e, null);
      const matched = codeMatch && armed && notPressed && withinWindow && reqModsOk && noForbidden;
      if (matched) {
        armed = false;
        const canOpen = !isOpen && now - lastToggle > 700 && document.hasFocus();
        console.debug('[argon:diag] watchShortcut', {
          type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: true,
          reason: canOpen ? 'accepted-open' : 'accepted-suppressed', isOpen, hasFocus: document.hasFocus()
        });
        if (canOpen) {
          selfOpened = now;
          lastToggle = now;
          open();
        }
      } else if (codeMatch || armed) {
        console.debug('[argon:diag] watchShortcut', {
          type: e.type, key: e.key, code: e.code, ...flags, shortcut, matched: false,
          reason: !codeMatch ? 'code-mismatch' : !armed ? 'not-armed' : !notPressed ? 'keydown-was-seen' : !withinWindow ? 'window-expired' : !reqModsOk ? 'missing-required-mod' : 'forbidden-mod-keyup'
        });
      }
    }
  }

  // ---------- Keyboard ----------

  async function closeSelectedTab(row, at) {
    if (!row || row.kind !== 'tab' || row.tabId == null) return;
    const res = await send({ type: 'close-tab-result', targetTabId: row.tabId });
    if (!isOpen) return;
    if (res?.ok) {
      await update(at);
    } else if (res?.message) {
      showNotice(res.message);
    }
  }

  function matchesShortcut(e, combo) {
    if (!combo) return false;
    const parts = combo.split('+');
    const key = parts[parts.length - 1];
    const want = {
      Ctrl: parts.includes('Ctrl'),
      Alt: parts.includes('Alt'),
      Shift: parts.includes('Shift'),
      Meta: parts.includes('Meta')
    };
    if (e.ctrlKey !== want.Ctrl || e.altKey !== want.Alt || e.shiftKey !== want.Shift || e.metaKey !== want.Meta) return false;
    const evKey = e.key?.length === 1 ? e.key.toUpperCase() : e.key === ' ' ? 'Space' : e.key;
    if (evKey === key) return true;
    const code = e.code || '';
    const codeKey = code.startsWith('Key') ? code.slice(3)
      : code.startsWith('Digit') ? code.slice(5)
      : code;
    return codeKey === key;
  }

  // Registered on the window before the page's own listeners (argon loads as the page starts), so pages with
  // single-key shortcuts (YouTube, GitHub, Gmail) never see what you type into the palette.
  function onKey(e) {
    watchShortcut(e);
    if (!isOpen) return;
    // Esc always closes (or exits active @ scope first), even if the page managed to pull focus away from the palette.
    if (e.key === 'Escape' && e.type === 'keydown' && !e.isComposing) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (parseScope(typed)) {
        typed = '';
        input.value = '';
        allowFill = false;
        return update();
      }
      return close(false);
    }
    if (!e.composedPath().includes(host)) {
      if (e.type === 'keydown' && document.hasFocus() && !['Alt', 'Control', 'Shift', 'Meta'].includes(e.key)) {
        input.focus({ preventScroll: true });
        handleKey(e);
        e.stopImmediatePropagation();
      }
      return;
    }
    if (e.type === 'keydown') handleKey(e);
    e.stopImmediatePropagation();
  }

  function handleKey(e) {
    if (e.isComposing) return;
    if (!e.repeat && closeTabShortcut && rows[sel]?.kind === 'tab' && matchesShortcut(e, closeTabShortcut)) {
      console.debug('[argon:diag] handleKey', { branch: 'close-tab-shortcut', key: e.key, code: e.code, targetTabId: rows[sel].tabId });
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return closeSelectedTab(rows[sel], sel);
    }
    const k = e.key;
    if (k === 'Escape') {
      const inScope = Boolean(parseScope(typed));
      console.debug('[argon:diag] handleKey', { branch: inScope ? 'escape-exit-scope' : 'escape-close', key: e.key, code: e.code });
      e.preventDefault();
      if (inScope) {
        typed = '';
        input.value = '';
        allowFill = false;
        return update();
      }
      return close(false);
    }
    if (k === 'Tab') { console.debug('[argon:diag] handleKey', { branch: 'tab-nav', key: e.key, code: e.code }); e.preventDefault(); return move(e.shiftKey ? -1 : 1); }
    if (k === 'ArrowDown') { console.debug('[argon:diag] handleKey', { branch: 'arrow-down', key: e.key, code: e.code }); e.preventDefault(); return move(1); }
    if (k === 'ArrowUp') { console.debug('[argon:diag] handleKey', { branch: 'arrow-up', key: e.key, code: e.code }); e.preventDefault(); return move(-1); }
    if (k === 'Enter') { console.debug('[argon:diag] handleKey', { branch: 'enter', key: e.key, code: e.code, rowKind: rows[sel]?.kind ?? null }); e.preventDefault(); return go(e, rows[sel]); }
    if (k === 'Delete' && e.shiftKey && rows[sel]?.removable) { console.debug('[argon:diag] handleKey', { branch: 'shift-delete-forget', key: e.key, code: e.code }); e.preventDefault(); return forget(); }
    // Right arrow or End at the end of an autofill accepts it.
    if ((k === 'ArrowRight' || k === 'End') && input.selectionEnd === input.value.length && input.selectionStart < input.selectionEnd) {
      console.debug('[argon:diag] handleKey', { branch: 'autofill-accept', key: e.key, code: e.code });
      typed = input.value;
      allowFill = false;
      update();
      return;
    }
    console.debug('[argon:diag] handleKey', { branch: 'unhandled', key: e.key, code: e.code, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey });
  }

  // ---------- Mouse ----------

  let hoverIdx = -1;
  list.addEventListener('mousemove', (e) => {
    const li = e.target.closest?.('.row');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i === hoverIdx) return;
    list.children[hoverIdx]?.classList.remove('hover');
    hoverIdx = i;
    if (i >= 0 && i !== sel) li.classList.add('hover');
  });
  list.addEventListener('mouseleave', () => { list.children[hoverIdx]?.classList.remove('hover'); hoverIdx = -1; });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the field
  list.addEventListener('auxclick', (e) => e.button === 1 && e.preventDefault());
  list.addEventListener('mouseup', (e) => {
    if (e.button > 1) return;
    const li = e.target.closest?.('.row');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i < 0) return;
    if (e.target.closest?.('.tab-close')) {
      e.preventDefault();
      return closeSelectedTab(rows[i], i);
    }
    go(e, rows[i]);
  });
  backdrop?.addEventListener('mousedown', (e) => { e.preventDefault(); close(false); });
  // Scrolling over the backdrop shouldn't scroll the page underneath.
  backdrop?.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

  input.addEventListener('input', onInput);
  // Some pages pull focus back to themselves; keep it in the palette while it's open.
  input.addEventListener('blur', () => {
    if (isOpen && document.hasFocus()) requestAnimationFrame(() => isOpen && input.focus({ preventScroll: true }));
  });

  // ---------- Open / close ----------

  function attach() {
    if (!host.isConnected) (document.documentElement || document).appendChild(host);
  }

  function focusInput() {
    input.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (isOpen && document.hasFocus() && shadow.activeElement !== input) {
        input.focus({ preventScroll: true });
      }
    });
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    hide(); // a note from the last copy goes away
    lastFocus = document.activeElement;
    attach();
    host.style.setProperty('display', 'block', 'important');
    // The top layer puts the palette above everything, even fullscreen videos and the page's own dialogs.
    if (!isPopup) {
      try { host.popover = 'manual'; host.showPopover(); } catch { /* still on top via z-index */ }
    }
    // Anything you already typed after the shortcut carries over into the field.
    const seed = performance.now() - modDownAt < 1500 ? early.join('') : '';
    early = [];
    armed = false;
    pressed.clear();
    typed = seed;
    input.value = seed;
    allowFill = true;
    local = [];
    remote = [];
    rows = [];
    rowsFor = null;
    sel = 0;
    hoverIdx = -1;
    list.replaceChildren();
    focusInput();
    update();
  }

  function closeSurface() {
    if (isPopup) {
      console.debug('[argon:diag] fallback.close_popup', { targetTabId, url: location.href });
      window.close();
      return;
    }
    if (isPage) {
      if (chrome.tabs?.getCurrent) {
        chrome.tabs.getCurrent((t) => {
          console.debug('[argon:diag] fallback.close_page', { fallbackTabId: t?.id ?? null, url: location.href });
          if (t?.id != null) chrome.tabs.remove(t.id).catch(() => window.close());
          else window.close();
        });
      } else window.close();
    }
  }

  // `note`: a short message (like "Link copied") left on screen for a moment after the palette closes.
  function close(navigating, note) {
    if (!isOpen) return;
    isOpen = false;
    seq++;
    armed = false;
    pressed.clear();
    early = [];
    if (note) {
      root.classList.add('toasting');
      toastEl.textContent = note;
      host.style.setProperty('pointer-events', 'none', 'important'); // the page stays clickable underneath
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        hide();
        if (isPopup || (isPage && !navigating)) closeSurface();
      }, isPopup ? 900 : 1400);
    } else {
      hide();
      if (isPopup || (isPage && !navigating)) {
        closeSurface();
        return;
      }
    }
    // Put focus back where you were, unless you're leaving for another page.
    if (!navigating && lastFocus?.isConnected && lastFocus !== document.body) {
      try { lastFocus.focus({ preventScroll: true }); } catch { /* fine */ }
    }
    lastFocus = null;
  }

  function hide() {
    clearTimeout(toastTimer);
    root.classList.remove('toasting');
    host.style.setProperty('pointer-events', 'auto', 'important');
    if (isOpen) return;
    try { host.hidePopover(); } catch { /* not a popover */ }
    host.style.setProperty('display', 'none', 'important');
  }

  // Returns false when the page doesn't have keyboard focus (the browser toolbar has focus): no page can
  // take focus from the browser's toolbar, so the address bar keeps it.
  function toggle() {
    lastToggle = performance.now();
    console.debug('[argon:diag] palette.toggle', { surface: SURFACE, url: location.href, targetTabId, isOpen, hasFocus: document.hasFocus() });
    if (isOpen) { close(false); return true; }
    if (!document.hasFocus()) return false;
    open();
    return true;
  }

  // ---------- Wiring ----------

  for (const type of ['keydown', 'keyup', 'keypress']) addEventListener(type, onKey, true);

  function onMessage(msg, _sender, reply) {
    if (msg?.type === 'open-with') {
      console.debug('[argon:diag] palette.onMessage.open-with', { surface: SURFACE, url: location.href, isOpen });
      if (!isOpen) open();
      typed = (msg.seed || '').trim();
      input.value = typed;
      allowFill = false;
      update();
      return void reply('ok');
    }
    if (msg?.type !== 'toggle') return;
    console.debug('[argon:diag] palette.onMessage.toggle', { surface: SURFACE, url: location.href, isOpen, sinceSelfOpened: performance.now() - selfOpened });
    // Already opened when the shortcut's key was let go: this is the same shortcut arriving late.
    if (performance.now() - selfOpened < 1000) {
      selfOpened = -1e9;
      return void reply('ok');
    }
    reply(toggle() ? 'ok' : 'nofocus');
  }
  chrome.runtime.onMessage.addListener(onMessage);

  function applyArgonSettings(s) {
    if (!s || typeof s !== 'object') return;
    root.classList.toggle('no-blur', s.backdropBlur === false);
    const n = Number(s.maxRows);
    maxRows = Number.isFinite(n) ? Math.min(12, Math.max(5, Math.round(n))) : MAX_ROWS;
    root.style.setProperty('--rows', String(maxRows));
    if (isPopup) document.documentElement.style.setProperty('--rows', String(maxRows));
    closeTabShortcut = typeof s.closeTabShortcut === 'string' ? s.closeTabShortcut : '';
  }

  // Which shortcut to watch for (argon's background keeps it in storage).
  function onStorage(changes, area) {
    if (area === 'local' && changes.shortcut) shortcut = parseShortcut(changes.shortcut.newValue);
    if (area === 'local' && changes.argonSettings) applyArgonSettings(changes.argonSettings.newValue);
  }
  try {
    chrome.storage.local.get(['shortcut', 'argonSettings'], (r) => {
      void chrome.runtime.lastError;
      shortcut = parseShortcut(r?.shortcut);
      applyArgonSettings(r?.argonSettings);
    });
    chrome.storage.onChanged.addListener(onStorage);
  } catch { /* disconnected */ }

  // Keep argon's background awake while you're using this tab, so palette activation is responsive.
  // Only the tab you're looking at does this: one tiny message every 20 seconds.
  function ping() {
    if (document.visibilityState === 'visible' && document.hasFocus()) send({ type: 'ping' });
  }
  function onWindowFocus() {
    ping();
    if (isOpen) focusInput();
  }
  const pinger = setInterval(ping, 20e3);
  addEventListener('focus', onWindowFocus);
  ping();

  // Going back to a page from the back/forward cache shouldn't bring the palette back with it.
  addEventListener('pagehide', () => close(true));

  function destroy() {
    close(true);
    for (const type of ['keydown', 'keyup', 'keypress']) removeEventListener(type, onKey, true);
    clearInterval(pinger);
    removeEventListener('focus', onWindowFocus);
    try {
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onStorage);
    } catch { /* disconnected */ }
    host.remove();
  }

  window.__argon = { alive, destroy, toggle };
  document.querySelectorAll?.('argon-palette').forEach((el) => el !== host && el.remove());

  if (isPopup || isPage) {
    targetTabReady.then(() => open());
    return true;
  }

  // Legacy direct-link support for the retired custom New Tab page.
  if (location.protocol === 'chrome-extension:' && location.hash === '#palette') {
    history.replaceState(null, '', location.pathname);
    open();
    return true;
  }
  // Loaded with the page (as it starts loading): wait for the configured shortcut. Injected later by that
  // shortcut on a page that was open before argon was installed: open right away, in the same step.
  return document.readyState === 'loading' ? true : toggle();
})();
