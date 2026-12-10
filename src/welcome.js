// Shows whether the palette launch shortcut is configured.
const isPaletteKey = (shortcut) => /^(Alt|Option)\+Space$/i.test((shortcut || '').replace(/\s/g, ''));

function show(id, ok, text, optional = false) {
  const el = document.getElementById(id);
  el.classList.toggle('ok', ok);
  el.classList.toggle('optional', optional);
  document.getElementById(`${id}-text`).textContent = text;
}

async function check() {
  const commands = await chrome.commands.getAll();
  const open = commands.find((c) => c.name === 'toggle-palette')?.shortcut || '';
  chrome.storage.local.set({ shortcut: open }); // pages watch for this shortcut (see palette.js)

  show('status', isPaletteKey(open),
    isPaletteKey(open) ? 'Alt+Space toggles the floating palette.'
      : open ? `Right now argon opens with ${open}. Set it to Alt+Space if available.` : 'No browser-level shortcut set.');
}

document.getElementById('shortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
document.getElementById('hub').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('src/manager.html#settings') }));
addEventListener('focus', check);
document.addEventListener('visibilitychange', () => !document.hidden && check());
check();
