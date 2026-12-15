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
  "Backup & restore": "database",
  Privacy: "lock",
  "Base64 utility": "code-xml",
  "About FMHY Vault": "info",
};
let prefs = JSON.parse(localStorage.getItem("appearance") || "{}");
function apply() {
  document.body.className = [
    prefs.theme || "Vault",
    prefs.density || "",
    prefs.reduce ? "reduce" : "",
  ].join(" ");
  document.documentElement.style.fontSize = (prefs.size || 16) + "px";
  localStorage.setItem("appearance", JSON.stringify(prefs));
}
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
const mark = (item) =>
  `<b class="mark" style="--tint:${categories[item.categoryId]?.[2] || "#55dfe8"}">${h(item.title.slice(0, 1).toUpperCase())}</b>`;
let visible = [];
function card(item) {
  const index = visible.push(item) - 1;
  const saved = library.items.find((i) => i.url === item.url);
  const token = findBase64InText(String(item.desc || ""));
  return `<article class="panel"><div class="row">
 ${link(item, mark(item) + `<span>${h(item.title)}${item.starred ? '<strong aria-label="Recommended">★</strong>' : ""}<small>${h(item.desc || extractDomain(item.url))}</small></span>`)}
 ${button("save:" + index, icon("bookmark"), saved ? "filled" : "", saved ? "Manage bookmark" : "Save " + item.title)}
 ${button("menu:" + index, icon("ellipsis"), "", "More for " + item.title)}</div>
 ${item.mirrors?.length ? `<details><summary>${item.mirrors.length} more link${item.mirrors.length === 1 ? "" : "s"}</summary>${item.mirrors.map((m) => link(m, h(m.label || extractDomain(m.url)) + icon("external-link"))).join("")}</details>` : ""}
 ${token ? button("decode:" + index, "Decode Base64") : ""}</article>`;
}
const fresh = (page) => ({
  page,
  q: "",
  filter: page === "Recommended" ? "Recommended" : "All",
  sub: "",
  limit: 40,
  y: 0,
});
let view = history.state || fresh("Home");
function navigate(page, extra = {}) {
  history.replaceState({ ...view, token: undefined, y: scrollY }, "");
  view = { ...fresh(page), ...extra };
  history.pushState({ ...view, token: undefined }, "");
  render();
  scrollTo(0, 0);
  if (page === "Search") $("#query").focus();
  if (!prefs.reduce && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    main.animate(
      [
        { opacity: 0.65, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      160,
    );
}
onpopstate = (e) => {
  modal.close();
  view = e.state || fresh("Home");
  render();
  scrollTo(0, view.y);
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
  let list = saved ? library.items : resources;
  if (categories[page]) list = list.filter((i) => i.categoryId === page);
  const subs = [...new Set(list.map((i) => i.subcategory).filter(Boolean))];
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
  if (query)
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
      ? `<select aria-label="Subcategory"><option value="">All subcategories</option>${subs.map((s) => `<option ${s === sub ? "selected" : ""}>${h(s)}</option>`).join("")}</select>`
      : "") +
    (saved ? "" : chips("filter", ["All", "Recommended", "Saved"], filter)) +
    (page === "Home shortcuts"
      ? "<p>Open a bookmark to pin or unpin it.</p>"
      : "") +
    (page === "Collection" ? button("delete", "Delete collection") : "") +
    (list.length
      ? `<small>${list.length} results</small>` +
        body +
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
  const pins = library.items.filter((i) => i.pinned);
  return (
    search(true) +
    heading("Essentials", "Saved") +
    (pins.length
      ? `<div class="rail">${pins.map((i) => link(i, mark(i) + h(i.title))).join("")}</div>`
      : "<p>Save a resource and pin it here for quick access.</p>") +
    heading("Categories", "Browse") +
    tiles(true) +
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
      return (
        heading("Theme") +
        '<div class="themes">' +
        ["Vault", "Material"]
          .map((t) =>
            button(
              "theme:" + t,
              `<div class="preview ${t}">Browse <div>${Object.values(categories)
                .slice(0, 6)
                .map(([, s, c]) => `<i style="--tint:${c}">${icon(s)}</i>`)
                .join("")}</div></div>${t}`,
              (prefs.theme || "Vault") === t ? "active" : "",
            ),
          )
          .join("") +
        "</div>" +
        heading("List density") +
        chips(
          "density",
          ["Comfortable", "Compact"],
          prefs.density || "Comfortable",
        ) +
        heading("Text size") +
        `<input aria-label="Text size" type="range" min="14" max="21" value="${prefs.size || 16}"><label class="wide panel">Reduce motion<input type="checkbox" ${prefs.reduce ? "checked" : ""}></label>`
      );
    case "Sync & offline":
      return (
        `<p>${resources.length} resources · Last update ${h(localStorage.getItem(META_STORAGE_KEY) || "pending")}</p><p>The directory is available offline after sync. External sites need a connection.</p>` +
        button("sync", "Sync now", "wide active")
      );
    case "Privacy":
      return "<p>Bookmarks and preferences stay on this device. Sync requests the directory from GitHub. Opening a link connects to that website.</p>";
    case "Backup & restore":
      return (
        "<p>Export bookmarks, pins and collections. Import merges a Vault or Essentials backup with your library.</p>" +
        button("copyBackup", "Copy backup JSON", "wide panel") +
        button("export", "Export JSON", "wide panel") +
        button("import", "Import JSON", "wide panel")
      );
    case "About FMHY Vault":
      return '<p>Unofficial Android companion for <a href="https://fmhy.net" target="_blank">FMHY</a>.</p><a href="lucide-license.txt">Lucide icon license</a>';
    case "Base64 utility":
      return `<textarea id="raw" aria-label="Input" placeholder="Paste text or Base64">${h(view.token)}</textarea>${button("paste", "Paste")}${button("decodeText", "Decode")}${button("encode", "Encode")}<textarea id="output" readonly aria-label="Output"></textarea>${button("copyOutput", "Copy result")}`;
  }
}

function render() {
  const page = view.page;
  const tab = tabs[page]
    ? page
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
    "<h2>" +
    h(item.title) +
    "</h2>" +
    button("copy", icon("copy") + "Copy link", "wide") +
    button(
      "pin",
      icon("pin") + (row?.pinned ? "Unpin from Home" : "Pin to Home"),
      "wide",
    ) +
    (row
      ? button("remove", "Remove bookmark", "wide")
      : button("add", "Save bookmark", "wide")) +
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
    button("create", "+ New collection", "wide active");
  modal.showModal();
}
document.onclick = async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const [action, value] = btn.dataset.action.split(":");
  const item = visible[value];
  const saved = library.items.find((i) => i.url === (item || selected)?.url);
  const group = library.groups[value];
  modal.close();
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
};
main.oninput = ({ target }) => {
  if (target.id === "query") {
    view.q = target.value;
    view.limit = 40;
    $("section").innerHTML = results();
  }
  if (target.tagName === "SELECT") {
    view.sub = target.value;
    view.limit = 40;
    render();
  }
  if (target.type === "range") {
    prefs.size = target.value;
    apply();
  }
  if (target.type === "checkbox") {
    prefs.reduce = target.checked;
    apply();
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
