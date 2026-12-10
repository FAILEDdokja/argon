// Real-browser check of the New Tab interaction, with screenshots you can look at.
//   HEADFUL on purpose: browser shortcuts (Alt+Space is a chrome.commands binding) only fire for real OS key events.
//   Usage:  BROWSER=/path/to/helium node scripts/test/newtab-visual.mjs
//   Key sender (OS-level, optional):  KEYSENDER='xdotool key alt+space'   (Linux)
//   Without KEYSENDER the shortcut is simulated through the background worker and the report says so.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { launch, sleep, ROOT } from './cdp.mjs';

const out = path.join(ROOT, 'scripts', 'test', 'out');
fs.mkdirSync(out, { recursive: true });
const b = await launch({ headless: false });
const log = (ok, msg, extra) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`, ok || extra === undefined ? '' : JSON.stringify(extra));
let failed = 0;
const check = (ok, msg, extra) => { if (!ok) failed++; log(ok, msg, extra); };

try {
  await sleep(1200);
  const other = await b.page('https://example.com/', { mark: false });
  await sleep(800);
  const before = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
  const nt = await b.background(`chrome.tabs.create({ url: 'chrome://newtab/', active: true }).then(t => t.id)`);
  await sleep(1500);

  const tabs = await b.background(`chrome.tabs.query({}).then(ts => ts.map(t => ({ id: t.id, url: t.pendingUrl || t.url, active: t.active })))`);
  check(tabs.length === before + 1 && tabs.some((t) => t.id === nt), 'New Tab stays open next to existing tabs', tabs);
  console.log('INFO  tab.url reported for the New Tab:', tabs.find((t) => t.id === nt)?.url);

  const { targetInfos } = await b.c.send('Target.getTargets');
  const target = targetInfos.find((t) => t.type === 'page' && (t.url.endsWith('/src/newtab.html') || t.url === 'chrome://newtab/'));
  check(!!target, 'New Tab target exists', targetInfos.map((t) => t.url));
  const { sessionId: s } = await b.c.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
  const ev = async (e) => (await b.c.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }, s)).result.value;
  check((await ev('location.href')).endsWith('/src/newtab.html'), 'argon New Tab page is the loaded document', await ev('location.href'));
  const shot = async (name) => {
    const { data } = await b.c.send('Page.captureScreenshot', { format: 'png' }, s);
    fs.writeFileSync(path.join(out, name), Buffer.from(data, 'base64'));
    console.log('SHOT  ' + path.join('scripts/test/out', name));
  };
  const state = () => ev(`(() => { const c = document.querySelector('.search-card').getBoundingClientRect(); return { expanded: document.querySelector('.search-card').classList.contains('expanded'), w: Math.round(c.width), h: Math.round(c.height), rows: document.querySelectorAll('#results .row').length, hasFocus: document.hasFocus(), activeIsInput: document.activeElement?.id === 'search-input', popup: !!document.querySelector('argon-palette') }; })()`);

  const preFocus = await ev(`({ hasFocus: document.hasFocus(), activeIsInput: document.activeElement?.id === 'search-input' })`);
  console.log('INFO  page focused before activateTarget:', JSON.stringify(preFocus));
  await b.c.send('Target.activateTarget', { targetId: target.targetId });
  await sleep(500);
  await ev(`window.__input = document.getElementById('search-input'); 1`);
  const s1 = await state();
  await shot('1-compact.png');
  check(!s1.expanded && s1.rows === 0, 'initial state is compact', s1);
  console.log('INFO  page focused after load (false means the address bar kept focus):', s1.hasFocus);

  const press = async () => {
    if (process.env.KEYSENDER) { execSync(process.env.KEYSENDER); return 'os-level'; }
    await b.background(`chrome.tabs.get(${nt}).then(t => toggle(t))`);
    return 'simulated via background toggle()';
  };
  const how = await press();
  console.log('INFO  shortcut delivered:', how);
  await sleep(700);
  const s2 = await state();
  await shot('2-expanded.png');
  check(s2.expanded && s2.w > s1.w + 150 && s2.h > s1.h + 60, 'shortcut expands the same bar into the palette', { s1, s2 });
  check(await ev(`window.__input === document.getElementById('search-input')`), 'same input element');
  check(s2.rows > 0, 'suggestions are inside the expanded card', s2);
  check(!s2.popup, 'no overlay palette injected');
  const after = await b.background(`chrome.tabs.query({}).then(t => t.length)`);
  check(after === before + 1, 'no extra tab or window', { before, after });

  await press();
  await sleep(600);
  const s3 = await state();
  await shot('3-collapsed.png');
  check(!s3.expanded && s3.w === s1.w, 'shortcut again returns to the compact bar', s3);
} finally {
  b.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed (now open the screenshots and look at them)');
process.exit(failed ? 1 : 0);
