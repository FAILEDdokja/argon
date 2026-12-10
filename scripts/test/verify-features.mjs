// Comprehensive verification suite for Argon feature changes & refactoring.
import { launch, sleep } from './cdp.mjs';

const results = [];
let current = '';
function check(ok, what, detail) {
  results.push({ test: current, ok: !!ok, what, detail });
  if (!ok) console.log(`    ✗ ${what}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ''}`);
}
async function test(name, fn) {
  current = name;
  const before = results.length;
  try {
    await Promise.race([fn(), sleep(45000).then(() => { throw new Error('test took over 45s'); })]);
  } catch (e) { check(false, 'threw', String(e.stack || e)); }
  const mine = results.slice(before);
  console.log(`${mine.every((r) => r.ok) ? '✓' : '✗'} ${name}`);
}

const b = await launch();
try {
  const extBase = `chrome-extension://${b.extensionId}`;
  const p = await b.page('https://example.com/');
  await sleep(600);

  await test('1. Tab-closing functionality is completely removed', async () => {
    const hasCloseFns = await b.background(`({
      closeTab: typeof closeTab,
      closeTabResult: typeof closeTabResult,
      closeCmds: COMMANDS.filter(c => c.id === 'close' || c.id === 'close-others' || c.id === 'close-right').map(c => c.id)
    })`);
    check(hasCloseFns.closeTab === 'undefined', 'closeTab removed from background', hasCloseFns);
    check(hasCloseFns.closeTabResult === 'undefined', 'closeTabResult removed from background', hasCloseFns);
    check(hasCloseFns.closeCmds.length === 0, 'close commands removed from COMMANDS', hasCloseFns);

    const other = await b.page('https://example.org/', { mark: false });
    await sleep(400);
    await p.toggle();
    const s = await p.until((x) => x.rows.some((r) => r.kind === 'tab'));
    const hasCloseBtn = await p.eval(`!!document.querySelector('argon-palette')?.shadowRoot?.querySelector('.tab-close')`);
    check(!hasCloseBtn, 'no .tab-close button in palette tab rows', hasCloseBtn);

    const beforeCount = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
    await p.key('x', { alt: true });
    await sleep(300);
    const afterCount = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
    check(beforeCount === afterCount, 'Alt+X does not close any tab', [beforeCount, afterCount]);

    await p.clear();
    await p.type('>close');
    await sleep(250);
    const cmdRows = await p.palette();
    check(!cmdRows.rows.some((r) => /^Close\b/i.test(r.text)), 'no Close commands appear in > command mode', cmdRows.rows);
    await p.key('Escape');
    await other.closeTarget();
    await sleep(300);
  });

  await test('2. Configurable launch shortcut (default, custom, invalid, reset)', async () => {
    const def = await b.background(`loadSettings().then(s => s.launchShortcut)`);
    check(def === 'Alt+Space', 'default launchShortcut is Alt+Space', def);

    const invalid = await b.background(`({
      nav: normalizeShortcut('Alt+Enter'),
      shiftOnly: normalizeShortcut('Shift+A'),
      reserved: normalizeShortcut('Ctrl+W'),
      valid: normalizeShortcut('Alt+K')
    })`);
    check(invalid.nav === '', 'rejects navigation key Alt+Enter', invalid);
    check(invalid.shiftOnly === '', 'rejects Shift-only shortcut', invalid);
    check(invalid.reserved === '', 'rejects reserved Ctrl+W', invalid);
    check(invalid.valid === 'Alt+K', 'normalizes valid Alt+K', invalid);

    // Configure via Browser Hub UI
    const hub = await b.page(`${extBase}/src/manager.html#settings`, { mark: false });
    await sleep(500);
    const hasShortcutsSection = await hub.eval(`document.body.textContent.includes('Keyboard Shortcuts') && document.body.textContent.includes('Launch Argon')`);
    check(hasShortcutsSection, 'Browser Hub has Keyboard Shortcuts -> Launch Argon section');

    // Save custom shortcut Alt+K and verify it opens palette on example.com
    await hub.eval(`document.querySelector('[aria-label="Record launch Argon shortcut"]').click()`);
    await hub.key('k', { alt: true });
    await sleep(400);
    const btnText = await hub.eval(`document.querySelector('[aria-label="Record launch Argon shortcut"]').textContent`);
    check(btnText === 'Alt+K', 'recorded Alt+K is displayed in Browser Hub', btnText);

    // Reload example.com to verify persistence across page loads
    await p.eval(`location.reload()`);
    await sleep(700);
    await p.key('k', { alt: true });
    const opened = await p.until((x) => x.open);
    check(opened.open, 'custom shortcut Alt+K opens palette on web page');
    await p.key('Escape');

    // Reset to default in Browser Hub
    await hub.eval(`
      const row = [...document.querySelectorAll('.setting-row')].find(r => r.textContent.includes('Launch Argon'));
      row.querySelector('button:last-child').click();
    `);
    await sleep(400);
    const resetText = await hub.eval(`document.querySelector('[aria-label="Record launch Argon shortcut"]').textContent`);
    check(resetText === 'Alt+Space', 'Reset restores Alt+Space', resetText);
    await hub.closeTarget();
  });

  await test('3. Open-tab discovery includes websites, Browser Hub, pinned, and other-window tabs', async () => {
    const hubTab = await b.background(`chrome.tabs.create({ url: '${extBase}/src/manager.html#settings', active: false }).then(t => t.id)`);
    const pinnedTab = await b.background(`chrome.tabs.create({ url: 'https://example.org/', pinned: true, active: false }).then(t => t.id)`);
    const win2 = await b.background(`chrome.windows.create({ url: 'https://example.net/', focused: false }).then(w => ({ id: w.id, tabId: w.tabs[0].id }))`);
    await sleep(900);

    const curId = await p.tabId();
    const tabs = await b.background(`openTabs(${curId})`);
    const urls = tabs.map((t) => t.url);
    check(urls.some((u) => u.includes('/src/manager.html')), 'includes Argon Browser Hub tab', urls);
    check(urls.some((u) => u.startsWith('https://example.org/')), 'includes pinned background tab', urls);
    check(urls.some((u) => u.startsWith('https://example.net/')), 'includes tab from another window', urls);

    // Check no duplicate tabIds
    const tabIds = tabs.map((t) => t.tabId);
    check(new Set(tabIds).size === tabIds.length, 'no duplicate tab entries', tabIds);

    // Search for Argon Hub in palette and switch to it
    await p.toggle();
    await p.until((x) => x.open);
    await p.type('Argon');
    const s = await p.until((x) => x.rows.some((r) => r.kind === 'tab' && /Argon/i.test(r.text)));
    check(s.rows.some((r) => r.kind === 'tab' && /Argon/i.test(r.text)), 'Argon Browser Hub appears as a tab result', s.rows);
    await p.key('Escape');

    await b.background(`chrome.tabs.remove([${hubTab}, ${pinnedTab}, ${win2.tabId}])`);
    await sleep(300);
  });

  await test('4. New Tab page: empty-browser experience vs existing browsing tabs', async () => {
    const manifest = await b.background(`chrome.runtime.getManifest()`);
    check(manifest.chrome_url_overrides?.newtab === 'src/newtab.html', 'manifest overrides newtab with src/newtab.html', manifest.chrome_url_overrides);

    // Case A: Empty-browser window (dedicated browser with only newtab.html)
    const b2 = await launch();
    try {
      const extBase2 = `chrome-extension://${b2.extensionId}`;
      await sleep(600); // let onInstalled welcome tab settle
      const emptyWin = await b2.background(`chrome.windows.create({ url: '${extBase2}/src/newtab.html' }).then(w => w.id)`);
      await sleep(900);
      const emptyTabs = await b2.background(`chrome.tabs.query({ windowId: ${emptyWin} }).then(ts => ts.map(t => ({ id: t.id, url: t.pendingUrl || t.url })))`);
      check(emptyTabs.length === 1 && emptyTabs[0].url.endsWith('/src/newtab.html'), 'empty-browser window keeps newtab.html open', emptyTabs);

      const initCheck = await b2.background(`handleNewTabInit({ id: ${emptyTabs[0].id}, windowId: ${emptyWin} })`);
      check(initCheck.mode === 'empty', 'handleNewTabInit reports empty mode when no regular tabs exist', initCheck);
    } finally {
      b2.close();
    }

    // Case B: the real browser New Tab URL, with other tabs open. It must stay, not redirect or pop anything up.
    const beforeCount = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
    const created = await b.background(`chrome.tabs.create({ url: 'chrome://newtab/', openerTabId: ${await p.tabId()} }).then(t => ({ id: t.id, url: t.pendingUrl || t.url }))`);
    check(created.url === 'chrome://newtab/', 'a native New Tab URL is opened (it resolves to the override)', created);
    await sleep(1200);
    const afterTabs = await b.background(`chrome.tabs.query({}).then(t => t.map(x => ({ id: x.id, url: x.pendingUrl || x.url })))`);
    check(afterTabs.length === beforeCount + 1, 'the New Tab is still open next to the other tabs', [beforeCount, afterTabs]);
    check(afterTabs.some((t) => t.id === created.id), 'the very tab that was opened is the one that stayed', afterTabs);
    const { targetInfos } = await b.c.send('Target.getTargets');
    const ntTarget = targetInfos.find((t) => t.type === 'page' && (t.url.endsWith('/src/newtab.html') || t.url === 'chrome://newtab/'));
    check(!!ntTarget, 'a New Tab page target is present', targetInfos.map((t) => t.url));
    if (ntTarget) {
      const { sessionId: ntS } = await b.c.send('Target.attachToTarget', { targetId: ntTarget.targetId, flatten: true });
      const loadedHref = (await b.c.send('Runtime.evaluate', { expression: 'location.href', returnByValue: true }, ntS)).result.value;
      check(loadedHref.endsWith('/src/newtab.html'), 'argon New Tab page is what actually loaded', loadedHref);
    }
    await b.background(`chrome.tabs.remove(${created.id})`);
  });

  await test('5. New Tab background customization & popup isolation', async () => {
    const emptyWin = await b.background(`chrome.windows.create({ url: '${extBase}/src/newtab.html' }).then(w => w.id)`);
    await sleep(700);

    const s0 = await b.background(`loadSettings()`);
    check(s0.newTabMode === 'blurred-black', 'default New Tab mode is blurred-black', s0.newTabMode);

    // Update to solid color, gradient, and custom image in settings
    await b.background(`chrome.storage.local.set({ argonSettings: { ...settings, newTabMode: 'solid', newTabColor: '#123456', newTabBlur: 10, newTabDarkness: 20, newTabOpacity: 80 } })`);
    await sleep(300);
    const s1 = await b.background(`loadSettings()`);
    check(s1.newTabMode === 'solid' && s1.newTabColor === '#123456', 'solid color setting persisted', s1);

    await b.background(`chrome.storage.local.set({ argonSettings: { ...settings, newTabMode: 'gradient', newTabGradientStart: '#112233', newTabGradientEnd: '#445566', newTabGradientAngle: 90 } })`);
    await sleep(300);
    const s2 = await b.background(`loadSettings()`);
    check(s2.newTabMode === 'gradient' && s2.newTabGradientAngle === 90, 'gradient setting persisted', s2);

    // Verify popup palette is unaffected by New Tab appearance
    const popupPage = await b.page(`${extBase}/src/popup.html`, { mark: false });
    await sleep(400);
    const popupBg = await popupPage.eval(`getComputedStyle(document.documentElement).backgroundColor`);
    check(popupBg !== 'rgb(18, 52, 86)', 'popup appearance is isolated from New Tab settings', popupBg);
    await popupPage.closeTarget();

    // Reset to defaults
    await b.background(`chrome.storage.local.set({ argonSettings: { ...DEFAULT_SETTINGS } })`);
    await b.background(`chrome.windows.remove(${emptyWin})`);
  });

  await test('6. Regression: calculator, bangs, commands, and Browser Hub views', async () => {
    await p.toggle();
    await p.until((x) => x.open);
    await p.type('12*7');
    const calc = await p.until((x) => x.rows[0]?.kind === 'answer');
    check(calc.rows[0]?.text.includes('84'), 'calculator still works', calc.rows[0]);

    await p.clear();
    await p.type('!yt lofi');
    const bang = await p.until((x) => x.rows[0]?.kind === 'bang');
    check(/YouTube/i.test(bang.rows[0]?.text), 'Helium !bangs still work', bang.rows[0]);

    await p.clear();
    await p.type('>duplicate');
    const cmd = await p.until((x) => x.rows[0]?.kind === 'command');
    check(/Duplicate Tab/.test(cmd.rows[0]?.text), 'commands still work', cmd.rows[0]);
    await p.key('Escape');
  });

  await test('7. New Tab inline palette & empty/non-stale search input', async () => {
    // Seed history with a visited URL to ensure it never leaks into the input
    await b.background(`(async () => {
      await chrome.history.addUrl({ url: 'https://github.com/yuliskov/SmartTube' });
      index = null; indexing = null; await warm();
    })()`);

    // A) Palette input on regular webpage starts empty and stays empty on Tab/ArrowDown
    await p.toggle();
    const s = await p.until((x) => x.open && x.rows.length > 0);
    let field = await p.field();
    check(field?.[0] === '', 'palette input starts empty', field);
    await p.key('ArrowDown');
    await sleep(100);
    field = await p.field();
    check(field?.[0] === '', 'ArrowDown on empty-input suggestions does not copy URL into input', field);
    await p.key('Tab');
    await sleep(100);
    field = await p.field();
    check(field?.[0] === '', 'Tab on empty-input suggestions does not copy URL into input', field);
    await p.key('Escape');

    // Reopen palette and press Enter immediately with empty input -> must not navigate
    const urlBefore = await p.eval(`location.href`);
    const countBefore = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
    await p.toggle();
    await p.until((x) => x.open && x.rows.length > 0);
    await p.key('Enter');
    await sleep(250);
    const urlAfter = await p.eval(`location.href`);
    const countAfter = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
    check(urlBefore === urlAfter && countBefore === countAfter, 'Enter with empty input does not navigate or open tab', { urlBefore, urlAfter, countBefore, countAfter });
    await p.key('Escape');

    // B) New Tab context: Alt+Space opens inline palette without creating popup/extra tab
    const b3 = await launch();
    try {
      const extBase3 = `chrome-extension://${b3.extensionId}`;
      await b3.background(`(async () => {
        await chrome.history.addUrl({ url: 'https://github.com/yuliskov/SmartTube' });
        index = null; indexing = null; await warm();
      })()`);
      await sleep(600);
      const ntWin = await b3.background(`chrome.windows.create({ url: 'chrome://newtab/' }).then(w => w.id)`);
      await sleep(800);
      const ntTabId = await b3.background(`chrome.tabs.query({ windowId: ${ntWin} }).then(ts => ts[0]?.id)`);

      // Attach CDP to the New Tab page target
      const { targetInfos } = await b3.c.send('Target.getTargets');
      const ntTarget = targetInfos.find((t) => t.type === 'page' && (t.url.endsWith('/src/newtab.html') || t.url === 'chrome://newtab/'));
      const { sessionId: ntSess } = await b3.c.send('Target.attachToTarget', { targetId: ntTarget.targetId, flatten: true });
      await b3.c.send('Target.activateTarget', { targetId: ntTarget.targetId });
      await sleep(200);
      const ntEval = async (expr) => (await b3.c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, ntSess)).result.value;

      const beforeRect = await ntEval(`document.querySelector('.search-card').getBoundingClientRect().toJSON()`);
      const initialVal = await ntEval(`window.__ntInputRef = document.getElementById('search-input'); window.__ntInputRef.value`);
      check(initialVal === '', 'New Tab search input starts empty', initialVal);

      // Invoke toggle via background (same path as Alt+Space command)
      const tabCountBefore = await b3.background(`chrome.tabs.query({}).then(t => t.length)`);
      await b3.background(`chrome.tabs.get(${ntTabId}).then(t => toggle(t))`);
      await sleep(350);

      const expanded = await ntEval(`document.querySelector('.search-card').classList.contains('expanded')`);
      const afterRect = await ntEval(`document.querySelector('.search-card').getBoundingClientRect().toJSON()`);
      const resultsRect = await ntEval(`document.getElementById('results').getBoundingClientRect().toJSON()`);
      const sameInputNode = await ntEval(`window.__ntInputRef === document.getElementById('search-input')`);
      const rowCount = await ntEval(`document.querySelectorAll('#results .row').length`);
      const valAfterToggle = await ntEval(`document.getElementById('search-input').value`);
      const activeIsInput = await ntEval(`document.activeElement?.id === 'search-input'`);
      const tabCountAfter = await b3.background(`chrome.tabs.query({}).then(t => t.length)`);
      const hasPopupHost = await ntEval(`!!document.querySelector('argon-palette')`);

      check(expanded, 'Alt+Space on New Tab expands inline palette');
      check(afterRect.width >= beforeRect.width + 200 && afterRect.height > beforeRect.height + 80, 'search card expands substantially in width and height', { beforeRect, afterRect });
      check(Math.abs(afterRect.y - beforeRect.y) <= 2, 'search bar stays vertically anchored during expansion', { beforeY: beforeRect.y, afterY: afterRect.y });
      check(resultsRect.left >= afterRect.left && resultsRect.right <= afterRect.right && resultsRect.bottom <= afterRect.bottom, 'results are visually contained within the same search card', { afterRect, resultsRect });
      check(sameInputNode, 'search input remains the exact same DOM element');
      check(rowCount > 0, 'empty-input suggestions appear in New Tab inline palette', rowCount);
      check(valAfterToggle === '', 'New Tab input remains empty after opening inline palette', valAfterToggle);
      check(activeIsInput, 'focus moves into New Tab search input');
      check(tabCountBefore === tabCountAfter && !hasPopupHost, 'no toolbar popup or extra tab created on New Tab', { tabCountBefore, tabCountAfter, hasPopupHost });

      // Navigate with ArrowDown in New Tab inline palette -> input stays empty
      await b3.c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }, ntSess);
      await b3.c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }, ntSess);
      await sleep(100);
      const valAfterNav = await ntEval(`document.getElementById('search-input').value`);
      check(valAfterNav === '', 'ArrowDown in New Tab inline palette does not copy URL into input', valAfterNav);

      // Close inline palette with Escape -> collapses cleanly and keeps focus on input
      await b3.c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, ntSess);
      await b3.c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, ntSess);
      await sleep(300);
      const collapsedEsc = await ntEval(`!document.querySelector('.search-card').classList.contains('expanded') && !document.getElementById('results-wrap').classList.contains('has-rows')`);
      const focusAfterEsc = await ntEval(`document.activeElement?.id === 'search-input'`);
      check(collapsedEsc, 'Escape collapses inline palette cleanly');
      check(focusAfterEsc, 'focus remains on New Tab search input after Escape');

      // Reopen via toggle, then collapse via outside click
      await b3.background(`chrome.tabs.get(${ntTabId}).then(t => toggle(t))`);
      await sleep(300);
      await ntEval(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`);
      await sleep(300);
      const collapsedClick = await ntEval(`!document.querySelector('.search-card').classList.contains('expanded')`);
      check(collapsedClick, 'outside click collapses inline palette');

      // Custom shortcut Alt+K on New Tab toggles inline palette
      await b3.background(`chrome.storage.local.set({ argonSettings: { ...settings, launchShortcut: 'Alt+K' } })`);
      await sleep(200);
      await b3.c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 1 }, ntSess);
      await b3.c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 1 }, ntSess);
      await sleep(300);
      const openedByCustom = await ntEval(`document.querySelector('.search-card').classList.contains('expanded')`);
      check(openedByCustom, 'custom shortcut Alt+K expands New Tab inline palette');
    } finally {
      b3.close();
    }
  });
} finally {
  b.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
