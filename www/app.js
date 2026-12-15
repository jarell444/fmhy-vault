const $ = (s) => document.querySelector(s),
  h = escapeHtml;
const main = $("main"),
  modal = $("dialog");
const tabs = {
  Home: "house",
  Browse: "layout-grid",
  Saved: "bookmark",
  Settings: "settings",
};
const categories = {
  video: ["Video", "play", "#4bdcff"],
  audio: ["Music", "music", "#ef85ff"],
  gaming: ["Gaming", "gamepad-2", "#56f7a2"],
  reading: ["Reading", "book-open", "#bc91ff"],
  mobile: ["Mobile", "smartphone", "#b7eb65"],
  privacy: ["Privacy", "shield", "#ff81b8"],
  downloading: ["Downloads", "download", "#ffcd67"],
  torrenting: ["Torrents", "orbit", "#70cbff"],
  ai: ["AI & Tools", "sparkles", "#ff9973"],
};
const settings = {
  Appearance: "palette",
  "Home shortcuts": "layout-grid",
  "Sync & offline": "cloud",
  "What’s new": "sparkles",
  "Backup & restore": "database",
  Privacy: "lock",
  "Base64 utility": "code-xml",
  "About FMHY Vault": "info",
};
let prefs = JSON.parse(localStorage.getItem("appearance") || "{}");
apply();
let timer;
function showToast(text) {
  clearTimeout(timer);
  $("#toast").textContent = text;
  timer = setTimeout(() => ($("#toast").textContent = ""), 3000);
}
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
}
function button(action, label, cls = "", title = "") {
  return `<button data-action="${h(action)}" class="${cls}" ${title ? 'aria-label="' + h(title) + '"' : ""}>${label}</button>`;
}
const go = (page, label = page) => button("go:" + page, h(label));
function heading(label, page) {
  return `<h2>${label}${page ? go(page, "See all") : ""}</h2>`;
}
function chips(key, values, current) {
  return `<div class="chips">${values.map((v) => button(key + ":" + v, h(v), current === v ? "active" : "")).join("")}</div>`;
}
function link(item, body) {
  return `<a href="${h(item.url)}" target="_blank" rel="noopener noreferrer">${body}</a>`;
}
function tiles(home) {
  return `<div class="tiles ${home ? "short" : ""}">${Object.entries(categories)
    .slice(0, home ? 6 : 9)
    .map(([id, [name, symbol, color]]) => {
      const count = resources.filter((i) => i.categoryId === id).length;
      return `<button class="tile panel" style="--tint:${color}" data-action="go:${id}">${icon(symbol)}<span>${name}${home ? "" : "<small>" + count + " resources</small>"}</span></button>`;
    })
    .join("")}</div>`;
}
let visible = [];
function card(item) {
  const index = visible.push(item) - 1;
  const saved = library.items.find((i) => i.url === item.url);
  const token = findBase64InText(String(item.desc || ""));
  return `<article class="panel"><div class="row">
 ${link(item, mark(item) + `<span>${h(cleanTitle(item.title))}${item.starred ? `<strong aria-label="Recommended">${icon("star")}</strong>` : ""}<small>${h(cleanSummary(item.desc) || extractDomain(item.url))}</small></span>`)}
 ${button("save:" + index, icon("bookmark"), saved ? "filled" : "", saved ? "Manage bookmark" : "Save " + cleanTitle(item.title))}
 ${button("menu:" + index, icon("ellipsis"), "", "More for " + cleanTitle(item.title))}</div>
 ${item.mirrors?.length ? `<details><summary>${icon("chevron-down")}${item.mirrors.length} more link${item.mirrors.length === 1 ? "" : "s"}</summary>${item.mirrors.map((m) => link(m, h(m.label || extractDomain(m.url)) + icon("external-link"))).join("")}</details>` : ""}
 ${token ? button("decode:" + index, "Decode Base64") : ""}</article>`;
}
const fresh = (page) => ({
  page,
  q: "",
  filter: page === "Recommended" ? "Recommended" : "All",
  sub: "",
  order: "Default",
  limit: 40,
  y: 0,
});
let view = history.state || fresh("Home");
if (view.sheet) {
  view = { ...view, sheet: false };
  history.replaceState(view, "");
}
function navigate(page, extra = {}) {
  history.replaceState({ ...view, token: undefined, y: scrollY }, "");
  view = { ...fresh(page), ...extra };
  history.pushState({ ...view, token: undefined }, "");
  render();
  scrollTo(0, 0);
  if (page === "Search") $("#query").focus();
  enterPage();
}
onpopstate = (e) => {
  if (sheet.open) {
    sheet.close();
    history.replaceState({ ...view, y: scrollY }, "");
    render();
    $(".sub-trigger")?.focus({ preventScroll: true });
    return;
  }
  if (e.state?.sheet) {
    return openSubcategories(true);
  }
  modal.close();
  view = e.state || fresh("Home");
  render();
  scrollTo(0, view.y);
  enterPage(true);
};
history.scrollRestoration = "manual";
function search(home = false) {
  const text = home
    ? "Search " +
      (resources.length ? resources.length.toLocaleString() + " " : "") +
      "resources"
    : view.page === "Saved"
      ? "Search saved"
      : "Search all resources";
  return home || view.page === "Browse"
    ? button("go:Search", icon("search") + text, "search")
    : `<label class="search">${icon("search")}<input type="search" id="query" aria-label="${text}" placeholder="${text}" value="${h(view.q)}"></label>`;
}
function results() {
  visible = [];
  const { page, q, filter, sub, limit, group } = view;
  const query = q.trim().toLowerCase();
  const saved =
    page === "Saved" || page === "Collection" || page === "Home shortcuts";
  let list = page === "Recently visited" ? recentItems() : saved ? library.items : resources;
  if (categories[page]) list = list.filter((i) => i.categoryId === page);
  const urls = new Set(library.items.map((i) => i.url));
  list = list.filter(
    (i) =>
      (group === undefined || i.groups.includes(group)) &&
      (!sub || i.subcategory === sub) &&
      (filter === "All" ||
        (filter === "Saved" ? urls.has(i.url) : i.starred)) &&
      (!query ||
        [i.title, i.desc, i.url, i.categoryLabel, i.subcategory]
          .join(" ")
          .toLowerCase()
          .includes(query)),
  );
  if (view.order === "A–Z" || view.order === "Z–A") {
    const direction = view.order === "A–Z" ? 1 : -1;
    list.sort((a, b) => direction * a.title.localeCompare(b.title));
  } else if (query)
    list.sort(
      (a, b) =>
        Number(b.title.toLowerCase().includes(query)) -
        Number(a.title.toLowerCase().includes(query)),
    );
  if (view.folders) {
    return (
      button("new", icon("plus") + " New collection", "wide active") +
      library.groups
        .map((g, j) =>
          g.toLowerCase().includes(query)
            ? button(
                "folder:" + j,
                icon("folder") +
                  `<span>${h(g)}<small>${library.items.filter((i) => i.groups.includes(g)).length} items</small></span>` +
                  icon("chevron-right"),
                "wide panel folder",
              )
            : "",
        )
        .join("")
    );
  }
  if (!saved) list = uniqueByUrl(list);
  if (page === "Saved")
    list.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const limited = list.slice(0, limit);
  let body = page === "Saved" ? "" : limited.map(card).join("");
  if (page === "Saved" && list.length) {
    visible = [];
    body = [true, false]
      .map((p) => {
        const rows = limited.filter((i) => i.pinned === p);
        return rows.length
          ? heading(p ? "Pinned to Home" : "Recently saved") +
              rows.map(card).join("")
          : "";
      })
      .join("");
  }
  return (
    (categories[page]
      ? `<button class="search sub-trigger" aria-haspopup="dialog" aria-controls="subcategories" data-action="subcategories">${icon("folder")}<span>${h(sub || "All subcategories")}</span>${icon("chevron-down")}</button>`
      : "") +
    (saved ? "" : chips("filter", ["All", "Recommended", "Saved"], filter)) +
    (page === "Home shortcuts"
      ? "<p>Open a bookmark to pin or unpin it.</p>"
      : "") +
    (page === "Collection" ? button("delete", "Delete collection") : "") +
    (categories[page] || page === "Search"
      ? `<div class="result-bar"><small>${list.length} results</small>${button("sort", icon("sort") + (view.order === "Default" || !view.order ? "Sort" : view.order), "panel")}</div>`
      : list.length ? `<small>${list.length} results</small>` : "") +
    (list.length
      ? body +
        (list.length > limit ? button("more", "Show more", "wide active") : "")
      : `<p>${saved && !library.items.length ? "Tap a bookmark to save a resource here." : syncing ? "Loading resources…" : "No matches. Try another search or filter."}</p>`)
  );
}
function uniqueByUrl(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}
function home() {
  const recent = recentItems();
  const changes = latestChanges();
  const pins = library.items.filter((i) => i.pinned);
  return (
    search(true) +
    (changes && (changes.added || changes.updated || changes.removed)
      ? button("go:What’s new", icon("sparkles") +
        `<span>What’s new<small>${changes.added} new · ${changes.updated} updated · ${changes.removed} removed</small></span>` +
        icon("chevron-right"), "wide panel") : "") +
    heading("Essentials", "Saved") +
    (pins.length
      ? `<div class="rail">${pins.map((i) => link(i, mark(i) + h(i.title))).join("")}</div>`
      : "<p>Save a resource and pin it here for quick access.</p>") +
    heading("Categories", "Browse") +
    tiles(true) +
    (recent.length
      ? heading("Recently visited", "Recently visited") +
        recent.slice(0, 3).map(card).join("")
      : "") +
    heading("Recommended", "Recommended") +
    uniqueByUrl(resources.filter((i) => i.starred))
      .slice(0, 6)
      .map(card)
      .join("")
  );
}
function settingsPage(page) {
  switch (page) {
    case "Settings":
      return Object.entries(settings)
        .map(([k, v]) =>
          button(
            "go:" + k,
            icon(v) +
              "<span>" +
              k +
              (k === "Appearance"
                ? "<small>" + (prefs.theme || "Vault") + "</small>"
                : "") +
              "</span>" +
              icon("chevron-right"),
            "wide panel",
          ),
        )
        .join("");
    case "Appearance":
      return appearancePage();
    case "What’s new": {
      const release = `<div class="about panel">
        <div class="identity">${icon("zap")}<div><b>FMHY Vault 2.0</b><small>App highlights</small></div></div>
        <p>Choose a theme, accent and motion speed. Long-press a resource to share it or organise it into collections. Search inside categories and see what changed after each sync.</p>
        ${button("go:Appearance", icon("palette") + "Customise appearance", "wide active")}
      </div>` + heading("Directory changes");
      const changes = latestChanges();
      if (!changes) return release + "<p>Sync again to compare your directory with the previous download.</p>" +
        button("go:Sync & offline", "Sync & offline", "wide panel");
      const urls = new Set(changes.examples);
      const examples = uniqueByUrl(resources.filter(row => urls.has(row.url)));
      return release + `<div class="about panel"><b>Latest sync</b>
        <p>${h(localStorage.getItem(META_STORAGE_KEY))}</p>
        <div class="stats"><div>${changes.added}<small>New</small></div><div>${changes.updated}<small>Updated</small></div><div>${changes.removed}<small>Removed</small></div></div></div>` +
        (examples.length ? heading("New and updated highlights") + examples.map(card).join("") : "") +
        "<p>Counts compare unique links with the previous sync. Removed links stay in your bookmarks.</p>";
    }
    case "Sync & offline":
      return (
        `<p>${resources.length} resources · Last update ${h(localStorage.getItem(META_STORAGE_KEY) || "pending")}</p><p>The directory is available offline after sync. External sites need a connection.</p>` +
        button("sync", "Sync now", "wide active")
      );
    case "Privacy":
      return `<label class="wide panel"><span>Recently visited<small>Show the last 30 resources you open on this device. Turning this off clears the list.</small></span><input id="remember" type="checkbox" ${prefs.remember ? "checked" : ""}></label>
        ${button("clearRecent", "Clear visit history", "wide panel")}
        <p>Bookmarks and preferences stay on this device. History is excluded from backups. Sync requests the directory from GitHub. Opening a link connects to that website. Online icons share site domains with DuckDuckGo.</p>`;
    case "Backup & restore":
      return (
        "<p>Export bookmarks, pins and collections. Import merges a Vault or Essentials backup with your library.</p>" +
        button("copyBackup", "Copy backup JSON", "wide panel") +
        button("export", "Export JSON", "wide panel") +
        button("import", "Import JSON", "wide panel")
      );
    case "About FMHY Vault":
      return `<div class="about panel">
        <div class="identity">${icon("zap")}<div><b>FMHY Vault 2.0.0</b><small>Unofficial Android companion</small></div></div>
        <p>Browse Free Media Heck Yeah (FMHY), a community directory of online resources. Vault is an independent app and is not affiliated with FMHY.</p>
        <div class="stats"><div>${resources.length.toLocaleString()}<small>Resources</small></div><div>${Object.keys(categories).length}<small>Categories</small></div><div>${library.items.length}<small>Saved</small></div></div>
      </div>
      ${heading("Your directory")}
      <p>Sync downloads the directory from GitHub for offline browsing. Opening websites requires a connection. Long-press a resource to save it, share it or add it to a collection.</p>
      ${button("go:Sync & offline", icon("refresh-cw") + "<span>Sync & offline<small>Last sync · " + h(localStorage.getItem(META_STORAGE_KEY) || "Pending") + "</small></span>" + icon("chevron-right"), "panel wide")}
      ${heading("Project & credits")}
      ${[
        ["FMHY directory", "https://fmhy.net", "globe"],
        ["Vault on GitHub", "https://github.com/jarell444/fmhy-vault", "code-xml"],
        ["Lucide icon license", "lucide-license.txt", "book-open"],
        ["Simple Icons license", "brands/LICENSE.md", "book-open"],
      ].map(([name, url, glyph]) =>
        `<a class="wide panel" href="${url}" ${url.startsWith("https") ? 'target="_blank" rel="noopener noreferrer"' : ""}>${icon(glyph)}<span>${name}</span>${icon(url.startsWith("https") ? "external-link" : "chevron-right")}</a>`
      ).join("")}`;
    case "Base64 utility":
      return `<div class="utility">
        <div class="field-head"><label for="raw">Input</label>${button("paste", icon("clipboard") + "Paste", "panel")}</div>
        <textarea id="raw" placeholder="Paste text or Base64" spellcheck="false">${h(view.token)}</textarea>
        <div class="convert-actions">${button("decodeText", icon("code-xml") + "Decode", "active")}${button("encode", icon("code-xml") + "Encode", "panel")}</div>
        <label for="output">Output</label>
        <textarea id="output" readonly placeholder="Your result will appear here"></textarea>
        ${button("copyOutput", icon("copy") + "Copy result", "wide panel")}
        <p>Conversion happens on this device. Base64 does not encrypt your text.</p>
      </div>`;
  }
}

function render() {
  const page = view.page;
  const tab = tabs[page]
    ? page
    : page === "Recently visited" ? "Home"
    : page === "Collection"
      ? "Saved"
      : settings[page]
        ? "Settings"
        : "Browse";
  $("nav").innerHTML = Object.entries(tabs)
    .map(([t, s]) => button("go:" + t, icon(s) + t, t === tab ? "active" : ""))
    .join("");
  visible = [];
  const title =
    page === "Home"
      ? icon("zap") + "FMHY Vault"
      : h(view.group || categories[page]?.[0] || page);
  const header = `<header>${tabs[page] ? "" : button("back", icon("arrow-left"), "", "Back")}<h1>${title}</h1>${page === "Home" ? button("sync", icon("refresh-cw"), "", "Sync") : ""}</header>`;
  const status =
    `<div class="progress" role="status">${progress || (!navigator.onLine ? "Offline" : "")}</div>` +
    (!resources.length && !syncing && tab !== "Settings" && tab !== "Saved"
      ? button("sync", "Sync directory", "wide active")
      : "");
  let body;
  if (page === "Home") body = home();
  else if (page === "Browse") body = search() + tiles(false);
  else if (tab === "Settings" && page !== "Home shortcuts")
    body = settingsPage(page);
  else
    body =
      (page === "Home shortcuts" ? "" : search()) +
      (page === "Saved"
        ? chips(
            "mode",
            ["All saved", "Collections"],
            view.folders ? "Collections" : "All saved",
          )
        : "") +
      "<section>" +
      results() +
      "</section>";
  main.innerHTML = header + status + body;
  if (syncing) main.querySelector('[data-action="sync"]')?.setAttribute("aria-busy", "true");
  if (view.token) convert(false);
}
function convert(encode) {
  try {
    $("#output").value = (encode ? encodeBase64Input : decodeBase64Input)(
      $("#raw").value,
    );
  } catch {
    $("#output").value = "";
    showToast("Invalid input");
  }
}
function add(item) {
  const row = { ...item, pinned: false, groups: [] };
  library.items.unshift(row);
  return row;
}
let selected;
function menu(item) {
  selected = item;
  const row = library.items.find((i) => i.url === item.url);
  modal.innerHTML =
    button("close", icon("x"), "close", "Close") +
    '<h2 id="menu-title">' + h(cleanTitle(item.title)) + "</h2>" +
    "<small>" + h(extractDomain(item.url)) + "</small>" +
    `<a class="wide" href="${h(item.url)}" target="_blank" rel="noopener noreferrer">${icon("external-link")}Open website</a>` +
    (nativeShare || navigator.share ? button("share", icon("share") + "Share", "wide") : "") +
    button("copy", icon("copy") + "Copy link", "wide") +
    button(
      "pin",
      icon("pin") + (row?.pinned ? "Unpin from Home" : "Pin to Home"),
      "wide",
    ) +
    (row
      ? button("remove", icon("bookmark") + "Remove bookmark", "wide")
      : button("add", icon("bookmark") + "Save bookmark", "wide")) +
    heading("Collections") +
    library.groups
      .map((g, j) =>
        button(
          "toggle:" + j,
          icon(row?.groups.includes(g) ? "check" : "folder") + h(g),
          "wide panel",
        ),
      )
      .join("") +
    button("create", icon("plus") + "New collection", "wide active");
  modal.showModal();
  modal.scrollTop = 0;
}
document.onclick = async (e) => {
  const resource = e.target.closest(".row > a, .rail a, dialog > a");
  if (resource) {
    if (modal.open && !modal.contains(resource)) {
      e.preventDefault();
      return;
    }
    if (prefs.remember) recordVisit(resource.getAttribute("href"));
    if (modal.open) modal.close();
    return;
  }
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const [action, value] = btn.dataset.action.split(":");
  const item = visible[value];
  const saved = library.items.find((i) => i.url === (item || selected)?.url);
  const group = library.groups[value];
  modal.close();
  if (["go", "save", "pin", "toggle", "filter", "theme", "accent", "motion", "header"].includes(action)) tick();
  switch (action) {
    case "go":
      if (value === view.page) {
        scrollTo(0, 0);
        return;
      }
      return navigate(value);
    case "back":
      return history.back();
    case "sync":
      return sync();
    case "save":
      if (saved) return menu(item);
      add(item);
      showToast("Saved");
      break;
    case "menu":
      return menu(item);
    case "close":
      return;
    case "clearRecent":
      localStorage.removeItem(historyKey);
      return showToast("Visit history cleared");
    case "sort":
      modal.innerHTML = button("close", icon("x"), "close", "Close") +
        '<h2 id="menu-title">Sort resources</h2>' +
        ["Default", "A–Z", "Z–A"].map(order =>
          button("order:" + order, (order === "Default" ? "Default order" : order) +
            (order === (view.order || "Default") ? icon("check") : ""), "wide panel")
        ).join("");
      return modal.showModal();
    case "order":
      view.order = value;
      view.limit = 40;
      return render();
    case "share":
      try {
        const data = { title: selected.title, url: selected.url };
        if (nativeShare) await nativeShare.share(data);
        else await navigator.share(data);
      } catch (error) {
        if (error.name !== "AbortError") showToast("Unable to share link");
      }
      return;
    case "copy":
      return copyUrlToClipboard(selected.url, selected.title);
    case "add":
      add(selected);
      break;
    case "remove":
      library.items = library.items.filter((i) => i !== saved);
      break;
    case "pin":
      (saved || add(selected)).pinned = !saved?.pinned;
      break;
    case "create":
    case "new": {
      const name = prompt("Collection name")?.trim();
      if (!name) return;
      if (library.groups.includes(name))
        return showToast("Collection already exists");
      library.groups.push(name);
      if (action === "create") (saved || add(selected)).groups.push(name);
      else view.q = "";
      break;
    }
    case "toggle": {
      const row = saved || add(selected);
      row.groups = row.groups.includes(group)
        ? row.groups.filter((g) => g !== group)
        : [...row.groups, group];
      break;
    }
    case "folder":
      return navigate("Collection", { group });
    case "delete":
      if (!confirm("Delete collection? Bookmarks will stay saved.")) return;
      library.groups = library.groups.filter((g) => g !== view.group);
      library.items.forEach(
        (i) => (i.groups = i.groups.filter((g) => g !== view.group)),
      );
      persist();
      return history.back();
    case "mode":
      view.folders = value === "Collections";
      view.q = "";
      return render();
    case "more":
      view.limit += 40;
      return render();
    case "filter":
      view.filter = value;
      view.limit = 40;
      return render();
    case "subcategories":
      return openSubcategories();
    case "resetStyle":
      prefs = { remember: prefs.remember };
      apply();
      return render();
    case "motion":
      prefs.reduce = value === "Off";
      prefs.speed = prefs.reduce ? "Smooth" : value;
      apply();
      render();
      return enterPage();
    case "accent":
    case "header":
    case "icons":
    case "theme":
    case "density":
      prefs[action] = value;
      apply();
      return render();
    case "copyBackup":
      return copyUrlToClipboard(JSON.stringify(library), "backup");
    case "export":
      return exportLibrary();
    case "import":
      return $("#backup").click();
    case "decode":
      return navigate("Base64 utility", { token: findBase64InText(item.desc) });
    case "encode":
    case "decodeText":
      return convert(action === "encode");
    case "copyOutput":
      return copyUrlToClipboard($("#output").value, "result");
    case "paste":
      try {
        $("#raw").value = await navigator.clipboard.readText();
        convert(false);
      } catch {
        showToast("Paste directly into the input");
      }
      return;
    default:
      return;
  }
  persist();
  if (action === "save" && !motionOff()) {
    main.querySelector(`[data-action="save:${value}"].filled svg`)?.animate(
      [{ transform: "scale(.7)" }, { transform: "scale(1.2)" }, { transform: "none" }],
      prefs.speed === "Quick" ? 140 : 270,
    );
  }
};
main.oninput = ({ target }) => {
  if (target.id === "query") {
    view.q = target.value;
    view.limit = 40;
    $("section").innerHTML = results();
  }
  if (target.type === "range") {
    prefs.size = target.value;
    $("output").textContent = target.value + " px";
    apply();
  }
  if (target.id === "remember") {
    prefs.remember = target.checked;
    if (!prefs.remember) localStorage.removeItem(historyKey);
    return apply();
  }
  if (target.id === "haptics") {
    prefs.haptics = target.checked;
    apply();
    tick();
  }
  if (target.id === "raw") {
    try {
      $("#output").value = decodeBase64Input(target.value);
    } catch {
      $("#output").value = "";
    }
  }
};
onoffline = ononline = () =>
  ($(".progress").textContent =
    progress || (navigator.onLine ? "" : "Offline"));
loadDatasetFromCache()
  .then((rows) => {
    resources = rows || [];
    if (resources.length || !navigator.onLine) render();
    else sync();
  })
  .catch(() => sync());

// Capacitor App routes hardware Back through WebView history, including
// the temporary subcategory entry. Keep resource menus on the same page.
const nativeShare = window.Capacitor?.Plugins?.Share;
const nativeApp = window.Capacitor?.Plugins?.App;
if (window.Capacitor?.getPlatform() === "android" && nativeApp) {
  nativeApp.addListener("backButton", ({ canGoBack }) => {
    if (modal.open) modal.close();
    else if (sheet.open || canGoBack) history.back();
    else nativeApp.minimizeApp();
  });
}

const sheet = $("#subcategories");
const options = sheet.querySelector(".options");
const subSearch = sheet.querySelector("input");
sheet.querySelector(".close").innerHTML = icon("x");
subSearch.insertAdjacentHTML("beforebegin", icon("search"));
let subRows = [];

function openSubcategories(restored = false) {
  const counts = new Map([["", 0]]);
  for (const item of resources) {
    if (item.categoryId !== view.page) continue;
    counts.set("", counts.get("") + 1);
    if (item.subcategory)
      counts.set(item.subcategory, (counts.get(item.subcategory) || 0) + 1);
  }
  subRows = Array.from(counts);
  sheet.querySelector("small").textContent = categories[view.page][0];
  subSearch.value = "";
  renderOptions();
  // Give Android WebView Back a same-page entry to dismiss.
  if (!restored) {
    history.replaceState({ ...view, y: scrollY }, "");
    history.pushState({ ...view, sheet: true }, "");
  }
  sheet.showModal();
  options.querySelector(".active")?.scrollIntoView({ block: "nearest" });
}

function renderOptions() {
  const query = subSearch.value.toLowerCase().trim();
  options.innerHTML = subRows.map(([name, count], index) => {
    const label = name || "All subcategories";
    if (!label.toLowerCase().includes(query)) return "";
    const active = name === view.sub;
    return `<button class="wide ${active ? "active" : ""}" aria-pressed="${active}" data-index="${index}">
      ${icon(index ? categories[view.page][1] : "layout-grid")}
      <span>${h(label)}</span><small>${count}</small>${active ? icon("check") : ""}
    </button>`;
  }).join("") || '<p role="status">No matching subcategories</p>';
  options.scrollTop = 0;
}
subSearch.oninput = renderOptions;
sheet.oncancel = e => {
  e.preventDefault();
  history.back();
};
sheet.onclick = e => {
  const choice = e.target.closest("[data-index]");
  if (choice) {
    tick();
    view.sub = subRows[choice.dataset.index][0];
    view.limit = 40;
  } else if (!e.target.closest(".close")) {
    const rect = sheet.getBoundingClientRect();
    if (e.target !== sheet || (e.clientY >= rect.top &&
        e.clientX >= rect.left && e.clientX <= rect.right)) return;
  }
  history.back();
};
const sheetHead = sheet.querySelector(".sheet-head");
let dragStart;
sheetHead.onpointerdown = e => {
  if (e.target.closest("button")) return;
  dragStart = e.clientY;
  sheetHead.setPointerCapture(e.pointerId);
};
sheetHead.onpointerup = e => {
  if (dragStart != null && e.clientY - dragStart > 55) history.back();
  dragStart = null;
};
sheetHead.onpointercancel = () => { dragStart = null; };

const historyKey = "fmhy_recent_urls";
function visitUrls() {
  if (!prefs.remember) return [];
  try {
    const urls = JSON.parse(localStorage.getItem(historyKey));
    return Array.isArray(urls) ? urls : [];
  } catch {
    return [];
  }
}
function recentItems() {
  const urls = visitUrls();
  if (!urls.length) return [];
  const directory = new Map([...library.items, ...resources].map(i => [i.url, i]));
  return urls.map(url => directory.get(url)).filter(Boolean);
}
function recordVisit(url) {
  const urls = [url, ...visitUrls().filter(previous => previous !== url)];
  try {
    localStorage.setItem(historyKey, JSON.stringify(urls.slice(0, 30)));
  } catch {
    showToast("Visit history could not be saved");
  }
}

// Keep normal taps and vertical scrolling on the card's primary link.
let holdTimer, press;
function cancelHold() {
  clearTimeout(holdTimer);
  press = null;
}
function showCardMenu(link) {
  cancelHold();
  const action = link.closest(".row").querySelector('[data-action^="menu:"]');
  const item = visible[action.dataset.action.split(":")[1]];
  if (item && !modal.open) menu(item);
}
main.addEventListener("pointerdown", e => {
  cancelHold();
  const link = e.target.closest(".row > a");
  if (!link || !e.isPrimary || e.button !== 0) return;
  press = { x: e.clientX, y: e.clientY };
  holdTimer = setTimeout(() => {
    if (link.isConnected) showCardMenu(link);
  }, 500);
});
main.addEventListener("pointermove", e => {
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelHold();
});
for (const event of ["pointerup", "pointercancel", "scroll", "blur"])
  window.addEventListener(event, cancelHold);
main.addEventListener("contextmenu", e => {
  const link = e.target.closest(".row > a");
  if (!link || e.pointerType === "mouse") return;
  e.preventDefault();
  showCardMenu(link);
});
modal.addEventListener("click", e => {
  if (e.target !== modal) return;
  const rect = modal.getBoundingClientRect();
  if (e.clientY < rect.top || e.clientX < rect.left || e.clientX > rect.right)
    modal.close();
});
