// Verification suite for Argon Hold-to-Switch Tab Cycler in Helium.
import fs from 'node:fs';
import path from 'node:path';
import { launch, sleep, ROOT } from './cdp.mjs';

const out = path.join(ROOT, 'scripts', 'test', 'out');
fs.mkdirSync(out, { recursive: true });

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

const b = await launch({ headless: false });
try {
  await sleep(1000);
  const extBase = `chrome-extension://${b.extensionId}`;
  const t1 = await b.page('https://example.com/');
  const t2 = await b.page('https://example.org/');
  const t3 = await b.page('https://example.net/');
  await sleep(600);

  async function cyclerState(pg) {
    const { root } = await pg.send('DOM.getDocument', { depth: -1, pierce: true });
    const out = { open: false, sel: -1, rows: [] };
    const text = (n) => (n.nodeValue || '') + (n.children || []).map(text).join('');
    const walk = (n, inCyc) => {
      const attrs = n.attributes || [];
      const cls = attrs[attrs.indexOf('class') + 1] || '';
      if (n.nodeName === 'ARGON-CYCLER') {
        inCyc = true;
        out.open = !/display:\s*none/.test(attrs[attrs.indexOf('style') + 1] || '');
      }
      if (inCyc && n.nodeName === 'LI') {
        if (/\bsel\b/.test(cls)) out.sel = out.rows.length;
        out.rows.push({ title: text(n).trim(), sel: /\bsel\b/.test(cls) });
      }
      (n.children || []).forEach((m) => walk(m, inCyc));
      (n.shadowRoots || []).forEach((m) => walk(m, inCyc));
    };
    walk(root, false);
    return out;
  }

  await test('1. Tab Cycler command is registered in manifest (extension shortcuts) and absent from Argon settings', async () => {
    const manifest = await b.background(`chrome.runtime.getManifest()`);
    check(Boolean(manifest.commands?.['cycle-tabs']), 'cycle-tabs command registered in manifest.json', manifest.commands);
    check(Boolean(manifest.commands?.['toggle-palette']), 'toggle-palette command registered in manifest.json', manifest.commands);

    const hub = await b.page(`${extBase}/src/manager.html#settings`, { mark: false });
    await sleep(500);
    const hasCustomRecorders = await hub.eval(`!!document.querySelector('.shortcut-capture')`);
    const hasExtShortcutsCard = await hub.eval(`document.body.textContent.includes('Extension Shortcuts')`);
    check(!hasCustomRecorders, 'Argon settings has no custom shortcut recorders', hasCustomRecorders);
    check(hasExtShortcutsCard, 'Browser Hub links to native Extension Shortcuts');
    await hub.closeTarget();

    // Simulate user binding Alt+Q in chrome://extensions/shortcuts
    await b.background(`chrome.storage.local.set({ cyclerCommandShortcut: 'Alt+Q' })`);
    await sleep(200);
  });

  await test('2. Hold Alt+Q opens cycler, highlights active tab, cycles without switching, and commits on release', async () => {
    const t1Id = await t1.tabId();
    await b.background(`chrome.tabs.update(${t1Id}, { active: true })`);
    await b.c.send('Target.activateTarget', { targetId: t1.targetId });
    await sleep(400);

    // Hold Alt + press Q (no keyup on Alt!)
    await t1.key('Alt', { alt: true }, { down: true, up: false });
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(400);

    const s1 = await cyclerState(t1);
    check(s1.open, 'Alt+Q opens cycler overlay', s1);
    check(s1.rows.length >= 3, 'lists open tabs in current window', s1.rows);
    check(s1.sel >= 0 && /Current/.test(s1.rows[s1.sel]?.title || ''), 'active tab is initially highlighted', s1);

    // Capture visual screenshot
    const { data } = await t1.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(out, 'cycler-open.png'), Buffer.from(data, 'base64'));

    // Cycle forward twice (press Q while still holding Alt)
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(100);
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(150);

    const s2 = await cyclerState(t1);
    const activeDuringPreview = await b.background(`chrome.tabs.query({ active: true, currentWindow: true }).then(ts => ts[0].id)`);
    check(s2.sel === (s1.sel + 2) % s2.rows.length, 'cycling advances selection', { s1Sel: s1.sel, s2Sel: s2.sel });
    check(activeDuringPreview === t1Id, 'browser active tab does not change during preview', { activeDuringPreview, t1Id });

    // Release Alt -> should commit and activate the highlighted tab
    await t1.key('Alt', {}, { down: false, up: true });
    await sleep(400);

    const sAfter = await cyclerState(t1);
    const activeAfterRelease = await b.background(`chrome.tabs.query({ active: true, currentWindow: true }).then(ts => ts[0].id)`);
    check(!sAfter.open, 'overlay closes after release', sAfter);
    check(activeAfterRelease !== t1Id, 'releasing activates the highlighted tab', { activeAfterRelease, t1Id });
  });

  await test('3. Wraparound, release without cycling, Escape cancel, and blur safety', async () => {
    const t1Id = await t1.tabId();
    await b.background(`chrome.tabs.update(${t1Id}, { active: true })`);
    await b.c.send('Target.activateTarget', { targetId: t1.targetId });
    await sleep(400);

    // Release without cycling -> stays on t1Id
    await t1.key('Alt', { alt: true }, { down: true, up: false });
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(300);
    await t1.key('Alt', {}, { down: false, up: true });
    await sleep(250);
    const activeNoCycle = await b.background(`chrome.tabs.query({ active: true, currentWindow: true }).then(ts => ts[0].id)`);
    check(activeNoCycle === t1Id, 'releasing without cycling keeps current tab active', { activeNoCycle, t1Id });

    // Wraparound full cycle and Escape cancel
    await t1.key('Alt', { alt: true }, { down: true, up: false });
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(300);
    const sInit = await cyclerState(t1);
    for (let i = 0; i < sInit.rows.length; i++) {
      await t1.key('q', { alt: true }, { down: true, up: true });
      await sleep(40);
    }
    const sWrapped = await cyclerState(t1);
    check(sWrapped.sel === sInit.sel, 'cycling full length wraps back to start', { init: sInit.sel, wrapped: sWrapped.sel });

    await t1.key('Escape', { alt: true }, { down: true, up: true });
    await sleep(150);
    await t1.key('Alt', {}, { down: false, up: true });
    await sleep(200);
    const sEsc = await cyclerState(t1);
    const activeAfterEsc = await b.background(`chrome.tabs.query({ active: true, currentWindow: true }).then(ts => ts[0].id)`);
    check(!sEsc.open && activeAfterEsc === t1Id, 'Escape cancels without switching tabs', { sEsc, activeAfterEsc });

    // Blur safety: open, then dispatch blur -> closes without switching
    await t1.key('Alt', { alt: true }, { down: true, up: false });
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(300);
    await t1.eval(`window.dispatchEvent(new Event('blur'))`);
    await sleep(150);
    await t1.key('Alt', {}, { down: false, up: true });
    const sBlur = await cyclerState(t1);
    check(!sBlur.open, 'blur cancels session so switcher never gets stuck');
  });

  await test('4. Live tab closure while open & existing palette shortcut unaffected', async () => {
    const extraId = await b.background(`chrome.tabs.create({ url: 'about:blank', active: false }).then(t => t.id)`);
    await sleep(300);
    await t1.key('Alt', { alt: true }, { down: true, up: false });
    await t1.key('q', { alt: true }, { down: true, up: true });
    await sleep(300);
    const beforeLen = (await cyclerState(t1)).rows.length;
    await b.background(`chrome.tabs.remove(${extraId})`);
    await sleep(300);
    const afterState = await cyclerState(t1);
    check(afterState.open && afterState.rows.length === beforeLen - 1, 'tab closure updates list safely while open', { beforeLen, afterLen: afterState.rows.length });
    await t1.key('Escape', { alt: true }, { down: true, up: true });
    await t1.key('Alt', {}, { down: false, up: true });

    // chrome.commands (handleCycleTabsCommand) path on a normal webpage: open -> cycle -> Enter commits
    const t1Id = await t1.tabId();
    await b.background(`chrome.tabs.update(${t1Id}, { active: true })`);
    await b.c.send('Target.activateTarget', { targetId: t1.targetId });
    await sleep(300);
    await b.background(`chrome.tabs.get(${t1Id}).then(t => handleCycleTabsCommand(t))`);
    await sleep(300);
    const cmdOpen = await cyclerState(t1);
    check(cmdOpen.open, 'handleCycleTabsCommand opens cycler on normal webpage');
    await b.background(`chrome.tabs.get(${t1Id}).then(t => handleCycleTabsCommand(t))`);
    await sleep(200);
    const cmdCycled = await cyclerState(t1);
    check(cmdCycled.sel === (cmdOpen.sel + 1) % cmdOpen.rows.length, 'second handleCycleTabsCommand advances selection', { s1: cmdOpen.sel, s2: cmdCycled.sel });
    await t1.key('Enter', {}, { down: true, up: true });
    await sleep(350);
    const activeAfterEnter = await b.background(`chrome.tabs.query({ active: true, currentWindow: true }).then(ts => ts[0].id)`);
    check(activeAfterEnter !== t1Id, 'Enter on normal webpage commits and switches tab', { activeAfterEnter, t1Id });
    await b.background(`chrome.tabs.update(${t1Id}, { active: true })`);
    await b.c.send('Target.activateTarget', { targetId: t1.targetId });
    await sleep(300);

    // Existing Argon palette toggle still works
    await t1.toggle();
    const pal = await t1.until((x) => x.open);
    check(pal.open, 'existing Argon palette still opens normally');
    await t1.key('Escape');

    // Restricted browser page (chrome://settings/): handleCycleTabsCommand is a clean no-op (no popup/tab created)
    const beforeRestricted = await b.background(`chrome.tabs.query({}).then(ts => ts.length)`);
    const settingsId = await b.background(`chrome.tabs.create({ url: 'chrome://settings/' }).then(t => t.id)`);
    await sleep(400);
    await b.background(`chrome.tabs.get(${settingsId}).then(t => handleCycleTabsCommand(t))`);
    await sleep(300);
    const duringRestricted = await b.background(`chrome.tabs.query({}).then(ts => ts.length)`);
    await b.background(`chrome.tabs.remove(${settingsId})`);
    check(duringRestricted === beforeRestricted + 1, 'handleCycleTabsCommand on chrome://settings creates no fallback tab', { beforeRestricted, duringRestricted });
  });
} finally {
  b.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
