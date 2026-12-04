// Legacy Argon page, no longer registered as the browser's New Tab page.
(async () => {
  const line = document.getElementById('rest');
  const key = (await chrome.commands.getAll()).find((c) => c.name === 'toggle-palette')?.shortcut;
  if (!key) {
    line.textContent = 'Click argon’s icon to search';
    return;
  }
  line.append('Press');
  for (const k of key.split(/\+(?!$)/)) line.append(Object.assign(document.createElement('kbd'), { textContent: k }));
  line.append('to search');
})();
