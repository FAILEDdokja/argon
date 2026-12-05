// Shared Internal Pages Registry: schema, defaults, migration, URL validation, CRUD, categories, and import/export.
((global) => {
  const SCHEMA_VERSION = 1;
  const STORAGE_KEY = 'internalPagesRegistry';
  const CATEGORIES_KEY = 'internalCategories';
  const FALLBACK_CATEGORY = 'Custom';

  const DEFAULT_CATEGORIES = ['Browser', 'Privacy', 'Developer', 'System', 'Productivity', 'Custom'];

  const ALLOWED_ICONS = [
    'compass', 'gear', 'puzzle', 'keyboard', 'history', 'download',
    'bookmark', 'shield', 'code', 'terminal', 'book-open', 'globe', 'star'
  ];

  const DEFAULT_ENTRIES = [
    {
      id: 'builtin-settings',
      name: 'Browser Settings',
      url: 'chrome://settings',
      description: 'Main Helium / Chromium settings',
      category: 'Browser',
      icon: 'gear',
      favorite: true,
      aliases: ['settings', 'preferences'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-extensions',
      name: 'Extensions',
      url: 'chrome://extensions',
      description: 'Install unpacked, update, and manage site access',
      category: 'Browser',
      icon: 'puzzle',
      favorite: true,
      aliases: ['extensions', 'addons'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-shortcuts',
      name: 'Extension Shortcuts',
      url: 'chrome://extensions/shortcuts',
      description: 'Configure global extension keyboard shortcuts',
      category: 'Browser',
      icon: 'keyboard',
      favorite: false,
      aliases: ['shortcuts', 'hotkeys'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-history',
      name: 'History',
      url: 'chrome://history',
      description: 'Native browser history page',
      category: 'Privacy',
      icon: 'history',
      favorite: false,
      aliases: ['chrome-history'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-downloads',
      name: 'Downloads',
      url: 'chrome://downloads',
      description: 'Native downloads manager',
      category: 'Browser',
      icon: 'download',
      favorite: false,
      aliases: ['chrome-downloads'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-bookmarks',
      name: 'Bookmarks',
      url: 'chrome://bookmarks',
      description: 'Native bookmark manager',
      category: 'Productivity',
      icon: 'bookmark',
      favorite: false,
      aliases: ['bookmarks'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-passwords',
      name: 'Password Manager',
      url: 'chrome://password-manager/passwords',
      description: 'Saved passwords and passkeys',
      category: 'Privacy',
      icon: 'shield',
      favorite: false,
      aliases: ['passwords', 'passkeys'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-flags',
      name: 'Flags',
      url: 'chrome://flags',
      description: 'Experimental Chromium & Helium features',
      category: 'Developer',
      icon: 'code',
      favorite: false,
      aliases: ['flags', 'experiments'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-version',
      name: 'Version',
      url: 'chrome://version',
      description: 'Browser version, build, and user agent',
      category: 'System',
      icon: 'compass',
      favorite: false,
      aliases: ['version', 'about'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-gpu',
      name: 'GPU Internals',
      url: 'chrome://gpu',
      description: 'Graphics & hardware acceleration diagnostics',
      category: 'System',
      icon: 'terminal',
      favorite: false,
      aliases: ['gpu'],
      isDefault: true,
      supported: true
    },
    {
      id: 'builtin-chrome-urls',
      name: 'About URLs',
      url: 'chrome://chrome-urls',
      description: 'List all internal browser URLs (some may vary in Helium)',
      category: 'Developer',
      icon: 'globe',
      favorite: false,
      aliases: ['chrome-urls', 'internals'],
      isDefault: true,
      supported: false
    }
  ];

  let writeQueue = Promise.resolve();
  function withLock(fn) {
    const next = writeQueue.then(fn, fn);
    writeQueue = next.catch(() => {});
    return next;
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'page';
  }

  function normalizeAliases(raw) {
    const arr = Array.isArray(raw) ? raw : String(raw || '').split(',');
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      const a = String(item || '').trim().toLowerCase().replace(/\s+/g, '-');
      if (!a || a.length > 40 || seen.has(a)) continue;
      seen.add(a);
      out.push(a);
    }
    return out;
  }

  function validateEntryUrl(rawUrl, allowHttp = false) {
    const raw = String(rawUrl || '').trim();
    if (!raw) return { ok: false, error: 'URL is required.' };
    if (/[\x00-\x1f\x7f\s]/.test(raw)) return { ok: false, error: 'URL cannot contain spaces or control characters.' };

    const schemeMatch = raw.match(/^([a-z][a-z0-9+.-]*):/i);
    if (!schemeMatch) return { ok: false, error: 'URL must include a scheme (e.g. chrome://, https://, or about:).' };
    const scheme = schemeMatch[1].toLowerCase();

    if (['javascript', 'data', 'vbscript', 'file', 'blob', 'filesystem'].includes(scheme)) {
      return { ok: false, error: `Scheme "${scheme}:" is not permitted for security reasons.` };
    }

    if (scheme === 'chrome' || scheme === 'helium') {
      if (!/^(chrome|helium):\/\/[a-z0-9-]+(\/[a-z0-9\-._~%!$&'()*+,;=:@/?#]*)?$/i.test(raw)) {
        return { ok: false, error: 'Invalid internal browser URL format.' };
      }
      return { ok: true, url: raw, isInternal: true };
    }

    if (scheme === 'about') {
      if (!/^about:[a-z0-9-]+$/i.test(raw)) {
        return { ok: false, error: 'Invalid about: URL format.' };
      }
      return { ok: true, url: raw.toLowerCase(), isInternal: true };
    }

    if (scheme === 'https' || scheme === 'http') {
      if (scheme === 'http' && !allowHttp) {
        return { ok: false, error: 'HTTP URLs require explicitly enabling "Allow HTTP". Prefer HTTPS.' };
      }
      try {
        const parsed = new URL(raw);
        if (!parsed.hostname) return { ok: false, error: 'URL must have a valid hostname.' };
        return { ok: true, url: parsed.toString(), isInternal: false };
      } catch {
        return { ok: false, error: 'Malformed web URL.' };
      }
    }

    return { ok: false, error: `Unsupported URL scheme "${scheme}:". Allowed: chrome://, helium://, about:, https://, or opted-in http://.` };
  }

  function sanitizeEntry(raw, categories, fallbackNow = Date.now()) {
    const name = String(raw?.name || '').trim();
    if (!name) return { ok: false, error: 'Name is required.' };
    if (name.length > 80) return { ok: false, error: 'Name must be 80 characters or fewer.' };

    const allowHttp = Boolean(raw?.allowHttp);
    const urlCheck = validateEntryUrl(raw?.url, allowHttp);
    if (!urlCheck.ok) return urlCheck;

    const category = categories.includes(raw?.category) ? raw.category : FALLBACK_CATEGORY;
    const icon = ALLOWED_ICONS.includes(raw?.icon) ? raw.icon : (urlCheck.isInternal ? 'compass' : 'globe');
    const description = String(raw?.description || '').trim().slice(0, 240);
    const aliases = normalizeAliases(raw?.aliases);
    const createdAt = Number.isFinite(raw?.createdAt) ? raw.createdAt : fallbackNow;
    const updatedAt = Number.isFinite(raw?.updatedAt) ? raw.updatedAt : fallbackNow;

    return {
      ok: true,
      entry: {
        id: String(raw?.id || '').trim() || `custom-${slugify(name)}`,
        name,
        url: urlCheck.url,
        allowHttp: urlCheck.url.startsWith('http://') ? true : undefined,
        description,
        category,
        icon,
        favorite: Boolean(raw?.favorite),
        aliases,
        isDefault: Boolean(raw?.isDefault),
        supported: raw?.supported !== false,
        createdAt,
        updatedAt
      }
    };
  }

  function makeUniqueId(base, existingIds) {
    let id = base;
    let n = 2;
    while (existingIds.has(id)) {
      id = `${base}-${n++}`;
    }
    return id;
  }

  function normalizeCategories(raw) {
    const arr = Array.isArray(raw) ? raw : DEFAULT_CATEGORIES;
    const out = [];
    const seen = new Set();
    for (const c of arr) {
      const name = String(c || '').trim().slice(0, 32);
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      out.push(name);
    }
    if (!seen.has(FALLBACK_CATEGORY.toLowerCase())) out.push(FALLBACK_CATEGORY);
    return out;
  }

  async function ensureRegistry() {
    return withLock(async () => {
      const data = await chrome.storage.local.get([STORAGE_KEY, CATEGORIES_KEY]);
      const now = Date.now();
      let categories = normalizeCategories(data[CATEGORIES_KEY]);
      let reg = data[STORAGE_KEY];
      let dirty = false;

      if (!Array.isArray(data[CATEGORIES_KEY])) {
        categories = [...DEFAULT_CATEGORIES];
        await chrome.storage.local.set({ [CATEGORIES_KEY]: categories });
      }

      if (!reg || typeof reg !== 'object' || !Array.isArray(reg.entries)) {
        reg = {
          schemaVersion: SCHEMA_VERSION,
          migratedAt: now,
          entries: DEFAULT_ENTRIES.map((e) => ({ ...e, createdAt: now, updatedAt: now }))
        };
        dirty = true;
      } else if ((reg.schemaVersion || 0) < SCHEMA_VERSION) {
        const existingIds = new Set(reg.entries.map((e) => e.id));
        const merged = [...reg.entries];
        for (const def of DEFAULT_ENTRIES) {
          if (!existingIds.has(def.id)) {
            merged.push({ ...def, createdAt: now, updatedAt: now });
          }
        }
        reg = { schemaVersion: SCHEMA_VERSION, migratedAt: now, entries: merged };
        dirty = true;
      }

      if (dirty) {
        await chrome.storage.local.set({ [STORAGE_KEY]: reg });
      }
      return { registry: reg, categories };
    });
  }

  async function addEntry(input) {
    return withLock(async () => {
      const { registry, categories } = await ensureRegistryUnlocked();
      const now = Date.now();
      const res = sanitizeEntry({ ...input, isDefault: false, createdAt: now, updatedAt: now }, categories, now);
      if (!res.ok) return res;

      const existingIds = new Set(registry.entries.map((e) => e.id));
      const baseId = input.id ? slugify(input.id) : `custom-${slugify(res.entry.name)}`;
      res.entry.id = makeUniqueId(baseId, existingIds);

      const usedAliases = new Set(registry.entries.flatMap((e) => e.aliases || []));
      const conflict = res.entry.aliases.find((a) => usedAliases.has(a));
      if (conflict) {
        return { ok: false, error: `Alias "${conflict}" is already used by another entry.` };
      }

      const next = { ...registry, entries: [...registry.entries, res.entry] };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return { ok: true, entry: res.entry, registry: next };
    });
  }

  async function updateEntry(id, patch) {
    return withLock(async () => {
      const { registry, categories } = await ensureRegistryUnlocked();
      const idx = registry.entries.findIndex((e) => e.id === id);
      if (idx < 0) return { ok: false, error: 'Entry not found.' };
      const cur = registry.entries[idx];
      const now = Date.now();

      const candidate = {
        ...cur,
        ...patch,
        id: cur.id,
        isDefault: cur.isDefault,
        createdAt: cur.createdAt,
        updatedAt: now
      };
      const res = sanitizeEntry(candidate, categories, cur.createdAt);
      if (!res.ok) return res;

      const usedAliases = new Set(registry.entries.filter((e) => e.id !== id).flatMap((e) => e.aliases || []));
      const conflict = res.entry.aliases.find((a) => usedAliases.has(a));
      if (conflict) {
        return { ok: false, error: `Alias "${conflict}" is already used by another entry.` };
      }

      const entries = [...registry.entries];
      entries[idx] = res.entry;
      const next = { ...registry, entries };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return { ok: true, entry: res.entry, registry: next };
    });
  }

  async function deleteEntry(id) {
    return withLock(async () => {
      const { registry } = await ensureRegistryUnlocked();
      const cur = registry.entries.find((e) => e.id === id);
      if (!cur) return { ok: false, error: 'Entry not found.' };
      if (cur.isDefault) return { ok: false, error: 'Protected system default entries cannot be deleted.' };

      const next = { ...registry, entries: registry.entries.filter((e) => e.id !== id) };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return { ok: true, registry: next };
    });
  }

  async function duplicateEntry(id) {
    return withLock(async () => {
      const { registry } = await ensureRegistryUnlocked();
      const cur = registry.entries.find((e) => e.id === id);
      if (!cur) return { ok: false, error: 'Entry not found.' };

      const now = Date.now();
      const existingIds = new Set(registry.entries.map((e) => e.id));
      const newId = makeUniqueId(`${cur.id.replace(/^builtin-/, 'custom-')}-copy`, existingIds);
      const copy = {
        ...cur,
        id: newId,
        name: `${cur.name} (Copy)`,
        aliases: [], // Avoid ambiguous alias collisions
        isDefault: false,
        favorite: false,
        createdAt: now,
        updatedAt: now
      };
      const next = { ...registry, entries: [...registry.entries, copy] };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return { ok: true, entry: copy, registry: next };
    });
  }

  async function resetDefaultEntry(id) {
    return withLock(async () => {
      const def = DEFAULT_ENTRIES.find((d) => d.id === id);
      if (!def) return { ok: false, error: 'No default template for this entry.' };
      const { registry } = await ensureRegistryUnlocked();
      const idx = registry.entries.findIndex((e) => e.id === id);
      const now = Date.now();
      const restored = { ...def, createdAt: idx >= 0 ? registry.entries[idx].createdAt : now, updatedAt: now };
      const entries = [...registry.entries];
      if (idx >= 0) entries[idx] = restored;
      else entries.push(restored);
      const next = { ...registry, entries };
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
      return { ok: true, entry: restored, registry: next };
    });
  }

  async function addCategory(name) {
    return withLock(async () => {
      const clean = String(name || '').trim().slice(0, 32);
      if (!clean) return { ok: false, error: 'Category name is required.' };
      const { categories } = await ensureRegistryUnlocked();
      if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `Category "${clean}" already exists.` };
      }
      const next = [...categories, clean];
      await chrome.storage.local.set({ [CATEGORIES_KEY]: next });
      return { ok: true, categories: next };
    });
  }

  async function renameCategory(oldName, newName) {
    return withLock(async () => {
      const clean = String(newName || '').trim().slice(0, 32);
      if (!clean) return { ok: false, error: 'New category name is required.' };
      if (oldName === FALLBACK_CATEGORY) return { ok: false, error: `Cannot rename fallback category "${FALLBACK_CATEGORY}".` };
      const { registry, categories } = await ensureRegistryUnlocked();
      if (!categories.includes(oldName)) return { ok: false, error: 'Category not found.' };
      if (categories.some((c) => c !== oldName && c.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `Category "${clean}" already exists.` };
      }

      const nextCats = categories.map((c) => (c === oldName ? clean : c));
      const now = Date.now();
      const nextEntries = registry.entries.map((e) => (e.category === oldName ? { ...e, category: clean, updatedAt: now } : e));
      const nextReg = { ...registry, entries: nextEntries };
      await chrome.storage.local.set({ [CATEGORIES_KEY]: nextCats, [STORAGE_KEY]: nextReg });
      return { ok: true, categories: nextCats, registry: nextReg };
    });
  }

  async function deleteCategory(name) {
    return withLock(async () => {
      if (name === FALLBACK_CATEGORY) return { ok: false, error: `Cannot delete fallback category "${FALLBACK_CATEGORY}".` };
      const { registry, categories } = await ensureRegistryUnlocked();
      if (!categories.includes(name)) return { ok: false, error: 'Category not found.' };

      const nextCats = categories.filter((c) => c !== name);
      const now = Date.now();
      const nextEntries = registry.entries.map((e) => (e.category === name ? { ...e, category: FALLBACK_CATEGORY, updatedAt: now } : e));
      const nextReg = { ...registry, entries: nextEntries };
      await chrome.storage.local.set({ [CATEGORIES_KEY]: nextCats, [STORAGE_KEY]: nextReg });
      return { ok: true, categories: nextCats, registry: nextReg };
    });
  }

  async function exportConfig() {
    const { registry, categories } = await ensureRegistry();
    return {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      categories,
      entries: registry.entries.filter((e) => !e.isDefault)
    };
  }

  function inspectImport(jsonText, currentRegistry, currentCategories) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, error: 'Invalid JSON file.' };
    }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.entries)) {
      return { ok: false, error: 'Invalid configuration format: expected an "entries" array.' };
    }
    if (parsed.schemaVersion !== undefined && (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SCHEMA_VERSION)) {
      return { ok: false, error: `Unsupported schemaVersion: ${parsed.schemaVersion}` };
    }

    const importedCategories = Array.isArray(parsed.categories)
      ? parsed.categories.map((c) => String(c || '').trim().slice(0, 32)).filter(Boolean)
      : [];
    const allCats = normalizeCategories([...currentCategories, ...importedCategories]);

    const existingIds = new Set(currentRegistry.entries.map((e) => e.id));
    const existingAliases = new Set(currentRegistry.entries.flatMap((e) => e.aliases || []));

    const valid = [];
    const rejected = [];
    const duplicateIds = [];
    const aliasConflicts = [];

    for (const raw of parsed.entries) {
      const res = sanitizeEntry({ ...raw, isDefault: false }, allCats);
      if (!res.ok) {
        rejected.push({ name: raw?.name || raw?.url || '(unnamed)', reason: res.error });
        continue;
      }
      const hasDupId = existingIds.has(res.entry.id);
      const conflictingAliases = res.entry.aliases.filter((a) => existingAliases.has(a));
      if (hasDupId) duplicateIds.push(res.entry.id);
      if (conflictingAliases.length) aliasConflicts.push({ id: res.entry.id, aliases: conflictingAliases });
      valid.push({ entry: res.entry, hasDupId, conflictingAliases });
    }

    return {
      ok: true,
      newCategories: importedCategories.filter((c) => !currentCategories.includes(c)),
      valid,
      rejected,
      duplicateIds,
      aliasConflicts
    };
  }

  async function applyImport(preview, mode = 'merge-rename') {
    // mode: 'skip' | 'merge-rename' | 'overwrite-user'
    return withLock(async () => {
      const { registry, categories } = await ensureRegistryUnlocked();
      const nextCats = normalizeCategories([...categories, ...(preview.newCategories || [])]);
      const entries = [...registry.entries];
      const existingIds = new Set(entries.map((e) => e.id));
      const existingAliases = new Set(entries.flatMap((e) => e.aliases || []));
      let added = 0;
      let updated = 0;
      let skipped = 0;

      for (const item of preview.valid) {
        const entry = { ...item.entry, isDefault: false };
        const existingIdx = entries.findIndex((e) => e.id === entry.id);

        if (existingIdx >= 0) {
          if (mode === 'skip') {
            skipped++;
            continue;
          }
          if (mode === 'overwrite-user' && !entries[existingIdx].isDefault) {
            const otherAliases = new Set(entries.filter((_, i) => i !== existingIdx).flatMap((e) => e.aliases || []));
            entry.aliases = entry.aliases.filter((a) => !otherAliases.has(a));
            entry.createdAt = entries[existingIdx].createdAt;
            entry.updatedAt = Date.now();
            entries[existingIdx] = entry;
            updated++;
            continue;
          }
          entry.id = makeUniqueId(entry.id, existingIds);
        }

        existingIds.add(entry.id);
        entry.aliases = entry.aliases.filter((a) => !existingAliases.has(a));
        entry.aliases.forEach((a) => existingAliases.add(a));
        entries.push(entry);
        added++;
      }

      const nextReg = { ...registry, entries };
      await chrome.storage.local.set({ [CATEGORIES_KEY]: nextCats, [STORAGE_KEY]: nextReg });
      return { ok: true, added, updated, skipped, registry: nextReg, categories: nextCats };
    });
  }

  // Unlocked helper for inside withLock()
  async function ensureRegistryUnlocked() {
    const data = await chrome.storage.local.get([STORAGE_KEY, CATEGORIES_KEY]);
    const now = Date.now();
    const categories = normalizeCategories(data[CATEGORIES_KEY]);
    let reg = data[STORAGE_KEY];
    if (!reg || typeof reg !== 'object' || !Array.isArray(reg.entries)) {
      reg = {
        schemaVersion: SCHEMA_VERSION,
        migratedAt: now,
        entries: DEFAULT_ENTRIES.map((e) => ({ ...e, createdAt: now, updatedAt: now }))
      };
    }
    return { registry: reg, categories };
  }

  global.ArgonRegistry = {
    SCHEMA_VERSION,
    STORAGE_KEY,
    CATEGORIES_KEY,
    FALLBACK_CATEGORY,
    DEFAULT_CATEGORIES,
    ALLOWED_ICONS,
    DEFAULT_ENTRIES,
    validateEntryUrl,
    normalizeAliases,
    ensureRegistry,
    addEntry,
    updateEntry,
    deleteEntry,
    duplicateEntry,
    resetDefaultEntry,
    addCategory,
    renameCategory,
    deleteCategory,
    exportConfig,
    inspectImport,
    applyImport
  };
})(typeof self !== 'undefined' ? self : window);
