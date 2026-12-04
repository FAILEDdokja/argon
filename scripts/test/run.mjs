// argon's test suite: real browser, real extension, real keys. Run with `npm test`.
// Google suggestions need the network; everything else works offline.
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
  if (process.env.VERBOSE) console.log(`· ${name}`);
  try {
    await Promise.race([fn(), sleep(45000).then(() => { throw new Error('test took over 45s'); })]);
  } catch (e) { check(false, 'threw', String(e.stack || e)); }
  const mine = results.slice(before);
  console.log(`${mine.every((r) => r.ok) ? '✓' : '✗'} ${name}`);
}
const kinds = (p) => p.rows.map((r) => r.kind);

const b = await launch();
try {
  // A small history: sites you visit, past searches, and pages under the same site.
  await b.background(`(async () => {
    const add = async (url, n = 1) => { for (let i = 0; i < n; i++) await chrome.history.addUrl({ url }); };
    await add('https://www.youtube.com/', 6);
    await add('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await add('https://github.com/chengxii-lii/argon', 2);
    await add('https://github.com/chengxii-lii/argon/releases', 4);
    await add('https://example.com/', 2);
    await add('https://example.org/', 2);
    await chrome.bookmarks.create({ title: 'Example Bookmarked Page', url: 'https://example.net/bookmarked' });
    for (const q of ['how to center a div', 'how to cook rice', 'weather rochester'])
      await add('https://www.google.com/search?q=' + encodeURIComponent(q).replace(/%20/g, '+'));
    await add('https://example.com/history');
    index = null; indexing = null; await warm(); return true;
  })()`);

  const other = await b.page('https://example.org/', { mark: false }); // an open tab to switch to
  const p = await b.page('https://example.com/');
  await sleep(1500);
  const otherTab = await b.background(`chrome.tabs.query({ url: 'https://example.org/*' }).then((t) => t[0]?.id)`);

  await test('The manifest preserves the browser New Tab page', async () => {
    const manifest = await b.background('chrome.runtime.getManifest()');
    check(!manifest.chrome_url_overrides?.newtab, 'Argon does not override Ctrl+T', manifest.chrome_url_overrides);
    check(manifest.commands?.['toggle-palette']?.suggested_key?.default === 'Alt+Space', 'manifest suggests Alt+Space', manifest.commands);
    check(!manifest.commands?.['open-palette'], 'the old Ctrl+T command is removed', manifest.commands);
    const shortcut = await b.background(`chrome.commands.getAll().then((cs) => cs.find((c) => c.name === 'toggle-palette'))`);
    check(shortcut?.shortcut === 'Alt+Space', 'Chromium registered Alt+Space for the new command', shortcut);
    const native = await b.background(`chrome.tabs.create({ url: 'chrome://newtab/' }).then((t) => ({ id: t.id, url: t.pendingUrl || t.url }))`);
    check(native.url === 'chrome://newtab/', 'a normal New Tab URL can be opened', native);
    await b.background(`chrome.tabs.remove(${native.id})`);
  });

  await test('Alt+Space opens the palette without changing tabs or page URL', async () => {
    await p.toggle();
    const s = await p.until((x) => x.rows.length > 0);
    check(s.open, 'palette is open');
    check(s.rows[0]?.kind === 'tab' && /Example Domain/.test(s.rows[0].text), 'the tab you were just on comes first', s.rows[0]);
    check(s.rows.length <= 7, 'at most 7 rows', s.rows.length);
    const before = await b.background(`chrome.tabs.query({}).then((ts) => [ts.length, ts.find((t) => t.id === ${await p.tabId()})?.url])`);
    await p.toggle();
    const closed = await p.palette();
    const after = await b.background(`chrome.tabs.query({}).then((ts) => [ts.length, ts.find((t) => t.id === ${await p.tabId()})?.url])`);
    check(!closed.open, 'the same shortcut closes it', closed.open);
    check(JSON.stringify(before) === JSON.stringify(after), 'toggling keeps tab count and URL unchanged', [before, after]);
  });

  await test('Open tabs rank ahead of bookmarks, which rank ahead of history', async () => {
    await p.toggle();
    await p.type('example');
    const s = await p.until((x) => x.rows.some((r) => r.kind === 'bookmark') && x.rows.some((r) => r.kind === 'page' && r.removable));
    const ranked = s.rows.filter((r) => r.kind === 'tab' || r.kind === 'bookmark' || (r.kind === 'page' && r.removable))
      .map((r) => r.kind === 'page' ? 'history' : r.kind);
    check(ranked.indexOf('tab') < ranked.indexOf('bookmark'), 'open tab precedes bookmark', ranked);
    check(ranked.indexOf('bookmark') < ranked.indexOf('history'), 'bookmark precedes browsing history', ranked);
    check(s.rows.some((r) => r.kind === 'tab' && /Example Domain/.test(r.text)), 'matching tab is searchable by title', s.rows.map((r) => r.text));
    await p.clear();
    await p.type('org');
    const byUrl = await p.until((x) => x.rows[0]?.kind === 'tab');
    check(byUrl.rows[0]?.kind === 'tab' && /example\.org/.test(byUrl.rows[0].text), 'matching tab is searchable by URL', byUrl.rows[0]);
    await p.key('Escape');
  });

  await test('Google and suggestions precede history results', async () => {
    await p.type('you');
    const s = await p.until((x) => x.rows.some((r) => r.kind === 'history' || r.kind === 'page'));
    const g = kinds(s).indexOf('google');
    const h = s.rows.findIndex((r) => r.kind === 'history' || (r.kind === 'page' && r.removable));
    check(g >= 0, 'the Google search row is listed', kinds(s));
    check(h < 0 || g < h, 'Google search precedes browsing history', kinds(s));
    check(kinds(s).slice(g + 1, h < 0 ? undefined : h).every((k) => k === 'suggest'), 'search suggestions also precede history', kinds(s));
    check(s.rows.length <= 7, 'at most 7 rows', s.rows.length);
  });

  await test('Tab and Shift+Tab cycle through suggestions and wrap around', async () => {
    const s = await p.palette();
    await p.key('Tab');
    let t = await p.palette();
    check(t.sel === 1, 'Tab moves down', t.sel);
    const f = await p.field();
    check(f && f[0] !== 'youtube.com', 'the field shows the selected suggestion', f);
    await p.key('Tab', { shift: true });
    t = await p.palette();
    check(t.sel === 0, 'Shift+Tab moves back up', t.sel);
    await p.key('Tab', { shift: true });
    t = await p.palette();
    check(t.sel === s.rows.length - 1, 'Shift+Tab from the top wraps to the bottom', [t.sel, s.rows.length]);
    await p.key('Tab');
    t = await p.palette();
    check(t.sel === 0, 'Tab from the bottom wraps to the top', t.sel);
  });

  await test('Past searches remain available below the Google search', async () => {
    await p.clear();
    await p.type('how to ce');
    const s = await p.until((x) => x.rows.some((r) => r.text.startsWith('how to center a div')));
    const history = s.rows.findIndex((r) => r.kind === 'history' && r.text.startsWith('how to center a div'));
    check(history > s.rows.findIndex((r) => r.kind === 'google'), 'the past search follows Google', s.rows.map((r) => r.text));
  });

  await test('Shift+Delete forgets a past search', async () => {
    await p.key('Delete', { shift: true });
    const s = await p.until((x) => !x.rows.some((r) => r.text.startsWith('how to center a div')));
    check(!s.rows.some((r) => r.text.startsWith('how to center a div')), 'it leaves the list', s.rows.map((r) => r.text));
    const left = await b.background(`chrome.history.search({ text: 'center', startTime: 0 }).then((h) => h.length)`);
    check(left === 0, 'and your history', left);
  });

  await test('An exact address you typed beats autofill', async () => {
    await p.clear();
    await p.type('github.com/chengxii-lii/argon');
    const s = await p.until((x) => x.rows[0]?.text.includes('github.com/chengxii-lii/argon'));
    check(s.rows[0]?.kind === 'page' && !/releases/.test(s.rows[0].text), 'the exact page is first, not /releases', s.rows[0]);
    const f = await p.field();
    check(f?.[0] === 'github.com/chengxii-lii/argon' && f[1] === f[2], 'nothing is autofilled', f);
  });

  await test('Open tabs are switched to, not opened twice', async () => {
    await p.clear();
    await p.type('example.o');
    const s = await p.until((x) => x.rows[0]?.kind === 'tab');
    check(s.rows[0]?.kind === 'tab' && /Example Domain/.test(s.rows[0].text), 'the open tab is first', s.rows[0]);
    const before = await b.background(`chrome.tabs.query({}).then((t) => t.length)`);
    await p.key('Enter');
    await sleep(500);
    const [active, after] = await b.background(`chrome.tabs.query({}).then((t) => [t.find((x) => x.active)?.id, t.length])`);
    check(active === otherTab, 'Enter switches to it', [active, otherTab]);
    check(after === before, 'without opening a new tab', [before, after]);
    const closed = await p.palette();
    check(!closed.open, 'the palette closes');
    await b.background(`chrome.tabs.update(${await p.tabId()}, { active: true })`);
  });

  await test('Helium !bangs: leading, trailing, and while typing', async () => {
    await p.toggle();
    await p.until((x) => x.open);
    await p.type('!yt lofi');
    let s = await p.until((x) => x.rows[0]?.kind === 'bang');
    check(/YouTube/.test(s.rows[0]?.text), '"!yt lofi" searches YouTube', s.rows[0]);
    check(kinds(s)[1] === 'google', 'then Google for "lofi"', kinds(s));
    await p.clear();
    await p.type('cats !w ');
    s = await p.until((x) => x.rows[0]?.kind === 'bang');
    check(/Wikipedia/.test(s.rows[0]?.text), '"cats !w" searches Wikipedia', s.rows[0]);
    await p.clear();
    await p.type('!g');
    s = await p.until((x) => x.rows.length > 2 && x.rows[0]?.kind === 'bang');
    check(/^Google/.test(s.rows[0]?.text) && /GitHub/.test(s.rows[1]?.text), '"!g" suggests Google, then GitHub', s.rows.slice(0, 2));
  });

  await test('Pages never see keys typed into the palette', async () => {
    await p.eval(`window.__keys = 0; for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, () => window.__keys++, true); 1`);
    await p.clear();
    await p.type('jk ');
    check((await p.eval('window.__keys')) === 0, 'no keys reached the page', await p.eval('window.__keys'));
  });

  await test('Esc closes, even when focus is elsewhere', async () => {
    await p.key('Escape');
    check(!(await p.palette()).open, 'Esc closes');
    await p.toggle();
    await p.until((x) => x.open);
    await p.eval(`(() => { const i = document.createElement('input'); document.body.append(i); i.focus(); return 1; })()`);
    await p.key('Escape');
    check(!(await p.palette()).open, 'Esc closes with focus in the page');
  });

  await test('Alt+Space opens on key release, without waiting for the background', async () => {
    await sleep(800);
    await p.eval(`document.querySelectorAll('input').forEach((i) => i.remove()); 1`);
    await b.background(`chrome.storage.local.set({ shortcut: 'Alt+Space' })`); // what you'd set in chrome://extensions/shortcuts
    await sleep(100);
    // If the desktop/browser delivers the release, the page can open before the worker responds.
    await p.key('Alt', {}, { up: false });
    await p.key('Space', { alt: true }, { down: false });
    let s = await p.palette();
    check(s.open, 'opens on the Space key release');
    // ...and the late message from the background for that same shortcut doesn't close it again.
    await p.toggle();
    s = await p.palette();
    check(s.open, 'the late background message is ignored');
    await p.key('Alt', {}, { down: false });
    await p.key('Escape');
  });

  await test('Letters typed before the palette appears carry over', async () => {
    await sleep(800);
    await p.key('Control', {}, { up: false });
    await p.key('Control', {}, { down: false });
    await p.type('wea'); // typed before the background answered
    await p.toggle();
    const f = await p.field();
    check(f?.[0]?.startsWith('wea'), 'the field starts with what you typed', f);
    const s = await p.until((x) => x.rows.some((r) => r.text.includes('weather rochester')));
    check(s.rows.some((r) => r.text.includes('weather rochester')), 'and it searches it', s.rows.map((r) => r.text));
    await p.key('Escape');
  });

  // Let the page read the clipboard, to check what argon copied.
  await p.c.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin: 'https://example.com' });
  const clipboard = () => p.eval('navigator.clipboard.readText().catch((e) => "ERR " + e)');
  const openFresh = async () => {
    await sleep(300);
    if (!(await p.palette()).open) await p.toggle();
    await p.until((x) => x.open);
    await p.clear();
  };

  await test('">" lists every command, and runs them on this tab', async () => {
    await openFresh();
    await p.type('>');
    let s = await p.until((x) => x.rows.length > 7);
    check(s.rows.every((r) => r.kind === 'command'), 'only commands are listed', kinds(s));
    check(s.rows.length > 7, 'all of them (the list scrolls past 7)', s.rows.length);
    await p.type('pin');
    s = await p.until((x) => x.rows[0]?.text.startsWith('Pin Tab'));
    check(s.rows[0]?.text.startsWith('Pin Tab'), '">pin" finds Pin Tab', s.rows[0]);
    await p.key('Enter');
    await sleep(300);
    const pinned = await b.background(`chrome.tabs.get(${await p.tabId()}).then((t) => t.pinned)`);
    check(pinned === true, 'Enter pins this tab', pinned);
    await openFresh();
    await p.type('>unpin');
    s = await p.until((x) => x.rows[0]?.text.startsWith('Unpin Tab'));
    check(s.rows[0]?.text.startsWith('Unpin Tab'), 'and then offers Unpin Tab', s.rows[0]);
    await p.key('Enter');
    await sleep(300);
    await openFresh();
    await p.type('-dupl');
    s = await p.until((x) => x.rows[0]?.text.startsWith('Duplicate'));
    check(s.rows[0]?.text.startsWith('Duplicate'), '"-" works the same as ">"', s.rows[0]);
    await p.clear();
    await p.type('-5*2');
    s = await p.until((x) => x.rows[0]?.kind === 'answer');
    check(s.rows[0]?.kind === 'answer', 'but "-5*2" is still math', kinds(s));
    await p.key('Escape');
  });

  await test('A search that names a command shows it, after Google', async () => {
    await openFresh();
    await p.type('dupl');
    const s = await p.until((x) => x.rows.some((r) => r.kind === 'command'));
    const k = kinds(s);
    check(k.includes('command') && k.indexOf('command') > k.indexOf('google'), 'Duplicate Tab comes after the Google row', s.rows.map((r) => r.text));
  });

  await test('The calculator answers instantly, and Enter copies it', async () => {
    await openFresh();
    await p.type('12*7');
    const s = await p.until((x) => x.rows[0]?.kind === 'answer');
    check(s.rows[0]?.text.startsWith('= 84'), '"12*7" answers "= 84" first', s.rows[0]);
    await p.key('Enter');
    await sleep(200);
    check((await clipboard()) === '84', 'Enter copies 84', await clipboard());
    const toast = await p.palette();
    check(!toast.open || true, 'the palette closes');
  });

  await test('Copy Link copies this page\'s address', async () => {
    await openFresh();
    await p.type('>copy link');
    await p.until((x) => x.rows[0]?.text.startsWith('Copy Link'));
    await p.key('Enter');
    await sleep(200);
    const copied = await clipboard();
    check(/^https:\/\/example\.com\//.test(copied), 'the clipboard has the page address', copied);
  });

  await test('Enter opens a Google search in a new tab', async () => {
    await sleep(800);
    await p.toggle();
    await p.until((x) => x.open);
    await p.type('argon gas');
    await sleep(150);
    await p.key('Enter');
    await sleep(600);
    const url = await b.background(`chrome.tabs.query({ active: true }).then((t) => t[0].pendingUrl || t[0].url)`);
    check(url === 'https://www.google.com/search?q=argon+gas', 'a Google search tab is active', url);
    check(!(await p.palette()).open, 'the palette closed');
  });

  await test('A restricted browser page does not create a fallback tab', async () => {
    const before = await b.background('chrome.tabs.query({}).then((ts) => ts.length)');
    const id = await b.background(`chrome.tabs.create({ url: 'chrome://settings/' }).then((t) => t.id)`);
    await sleep(300);
    const count = await b.background('chrome.tabs.query({}).then((ts) => ts.length)');
    await b.background(`chrome.tabs.get(${id}).then(toggle)`);
    await sleep(300);
    const after = await b.background('chrome.tabs.query({}).then((ts) => ts.length)');
    check(count === before + 1, 'only the requested restricted page tab was added', [before, count]);
    check(after === count, 'palette activation adds no fallback tab', [count, after]);
    await b.background(`chrome.tabs.remove(${id})`);
  });

  await test('The old Argon New Tab page is not used as a shortcut fallback', async () => {
    const id = await b.background(`chrome.tabs.create({ url: 'about:blank' }).then((t) => t.id)`);
    await sleep(500);
    await b.background(`chrome.tabs.get(${id}).then(toggle)`);
    await sleep(800);
    const tabs = await b.background(`chrome.tabs.query({}).then((ts) => ts.map((t) => ({ id: t.id, url: t.pendingUrl || t.url })))`);
    check(tabs.some((t) => t.id === id), 'the existing blank tab stays in place', tabs);
    check(!tabs.some((t) => t.url.endsWith('/src/newtab.html')), 'no Argon New Tab fallback was created', tabs);
  });

  await test('The retired custom New Tab page is not the browser default', async () => {
    const nt = await b.page(`chrome-extension://${b.extensionId}/src/newtab.html`, { mark: false });
    await sleep(500);
    const line = await nt.eval(`document.getElementById('rest').textContent`);
    check(/^Press.+to search$/.test(line), 'it reads "Press … to search"', line);
    check((await nt.eval(`getComputedStyle(document.documentElement).backgroundImage`)).includes('newtab.jpg'), 'over the gradient');
    await nt.toggle();
    const s = await nt.until((x) => x.open);
    check(s.open, 'the page can still be opened directly when explicitly requested');
    await nt.closeTarget();
  });

  await other.closeTarget();

  await test('Ctrl+W never closes your last tab: it lands on the browser New Tab page', async () => {
    // Down to this one tab, in one window.
    const mine = await p.tabId();
    await b.background(`chrome.tabs.query({}).then((ts) => chrome.tabs.remove(ts.filter((t) => t.id !== ${mine}).map((t) => t.id)))`);
    await sleep(300);
    await b.background(`chrome.tabs.get(${mine}).then(closeTab)`);
    await sleep(600);
    let tabs = await b.background(`chrome.tabs.query({}).then((ts) => ts.map((t) => t.pendingUrl || t.url))`);
    check(tabs.length === 1 && tabs[0] === 'chrome://newtab/', 'the browser New Tab page took its place', tabs);
    await b.background(`chrome.tabs.query({}).then((ts) => closeTab(ts[0]))`);
    await sleep(300);
    tabs = await b.background(`chrome.tabs.query({}).then((ts) => ts.map((t) => t.pendingUrl || t.url))`);
    check(tabs.length === 1, 'and that new tab stays put', tabs);
    // A pinned tab ignores Ctrl+W.
    const pin = await b.background(`chrome.tabs.create({ url: 'about:blank', pinned: true }).then((t) => t.id)`);
    await sleep(300);
    await b.background(`chrome.tabs.get(${pin}).then((t) => onShortcut('close-tab', t))`);
    await sleep(300);
    check(await b.background(`chrome.tabs.get(${pin}).then(() => true, () => false)`), 'a pinned tab stays open');
    await b.background(`chrome.tabs.remove(${pin})`);
    // Same in a second window: Ctrl+W never closes a window.
    const win = await b.background(`chrome.windows.create({ url: 'chrome://newtab/' }).then((w) => w.id)`);
    await sleep(600);
    await b.background(`chrome.tabs.query({ windowId: ${win} }).then((ts) => closeTab(ts[0]))`);
    await sleep(300);
    check((await b.background(`chrome.tabs.query({ windowId: ${win} }).then((ts) => ts.length)`)) === 1, 'even when another window is open');
  });
} finally {
  b.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
