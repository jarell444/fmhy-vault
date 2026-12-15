const libraryKey = "fmhy_library_v2";
function unpack(data) {
  const legacy = data?.version !== 2;
  const rows = legacy ? Object.values(data) : data.items;
  if (!Array.isArray(rows) || (!rows.length && legacy))
    throw Error("Empty backup");
  const items = rows.map((item) => {
    if (
      typeof item.title !== "string" ||
      !validUrl(item.url) ||
      !Array.isArray(item.mirrors ?? []) ||
      (!legacy &&
        (!Array.isArray(item.groups) ||
          item.groups.some((g) => !data.groups.includes(g))))
    )
      throw Error("Invalid bookmark");
    return {
      ...item,
      mirrors: (item.mirrors || []).filter((m) => validUrl(m?.url)),
      groups: legacy ? [] : item.groups,
      pinned: legacy || !!item.pinned,
    };
  });
  if (
    !legacy &&
    (!Array.isArray(data.groups) ||
      data.groups.some((g) => typeof g !== "string"))
  )
    throw Error("Invalid collections");
  return { version: 2, items, groups: legacy ? [] : data.groups };
}
function validUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url) && isWebUrl(url);
}
function isWebUrl(url) {
  try {
    return !!new URL(url).hostname;
  } catch {
    return false;
  }
}
function readLibrary() {
  const raw =
    localStorage.getItem(libraryKey) || localStorage.getItem(PINS_STORAGE_KEY);
  if (raw && raw !== "{}") return unpack(JSON.parse(raw));
  return { version: 2, items: [], groups: [] };
}
let library = readLibrary();
function persist() {
  try {
    localStorage.setItem(libraryKey, JSON.stringify(library));
  } catch {
    library = readLibrary();
    showToast("Storage full. Changes could not be saved.");
  }
  render();
}
document.querySelector("#backup").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    const incoming = unpack(JSON.parse(await file.text()));
    const map = new Map(library.items.map((i) => [i.url, i]));
    for (const item of incoming.items) {
      const old = map.get(item.url);
      if (old) {
        old.pinned ||= item.pinned;
        old.groups = [...new Set([...old.groups, ...item.groups])];
      } else map.set(item.url, item);
    }
    library.items = [...map.values()];
    library.groups = [...new Set([...library.groups, ...incoming.groups])];
    showToast("Backup merged");
    persist();
  } catch {
    showToast("Could not read this backup");
  }
};
function exportLibrary() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(library)], { type: "application/json" }),
  );
  a.download = "FMHY-Vault.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
let resources = [],
  syncing = false,
  progress = "";
async function sync() {
  if (syncing) return;
  syncing = true;
  let done = 0,
    failed = 0;
  progress = "Starting sync…";
  render();
  try {
    const parts = await Promise.all(
      FMHY_SOURCES.map(async (source) => {
        const rows = await fetchCategorySource(source);
        progress = "Syncing " + ++done + " of " + FMHY_SOURCES.length;
        document
          .querySelectorAll(".progress")
          .forEach((el) => (el.textContent = progress));
        if (rows.length) return rows;
        failed++;
        return resources.filter((i) => i.categoryId === source.id);
      }),
    );
    if (failed === parts.length) {
      showToast("Sync failed. Check your connection.");
      return;
    }
    const previous = resources;
    resources = [...new Map(parts.flat().map((i) => [i.id, i])).values()];
    await saveDatasetToCache(resources);
    localStorage.setItem(
      META_STORAGE_KEY,
      new Date().toLocaleString() + (failed ? " · Partial sync" : ""),
    );
    try {
      if (previous.length)
        localStorage.setItem(changesKey, JSON.stringify(directoryChanges(previous, resources)));
      else localStorage.removeItem(changesKey);
    } catch {
      localStorage.removeItem(changesKey);
    }
    showToast(failed ? "Some categories could not refresh" : "Library updated");
  } catch {
    showToast("Could not cache this update");
  } finally {
    syncing = false;
    progress = "";
    if (view.page === "Base64 utility") {
      $(".progress").textContent = "";
      return;
    }
    const focus = document.activeElement?.id === "query";
    render();
    if (focus) $("#query").focus();
  }
}

// A resource may appear in multiple categories. Count each URL once and
// compare its full set of listings without depending on their order.
function directoryChanges(previous, next) {
  function index(rows) {
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.url)) groups.set(row.url, []);
      groups.get(row.url).push(JSON.stringify([row.categoryId, row.title,
        row.desc, row.subcategory, row.starred, row.mirrors]));
    }
    return groups;
  }
  const before = index(previous);
  const after = index(next);
  const changes = { added: 0, updated: 0, removed: 0, examples: [] };
  for (const [url, rows] of after) {
    const old = before.get(url);
    if (!old) changes.added++;
    else if (old.sort().join("\n") !== rows.sort().join("\n")) changes.updated++;
    else continue;
    if (changes.examples.length < 12) changes.examples.push(url);
  }
  for (const url of before.keys()) if (!after.has(url)) changes.removed++;
  return changes;
}
const changesKey = "fmhy_latest_changes";
function latestChanges() {
  try {
    return JSON.parse(localStorage.getItem(changesKey));
  } catch {
    return null;
  }
}
