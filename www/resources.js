// Bundled artwork stays available offline. Only the optional remote mode
// sends hostnames to the icon service, never paths or search parameters.
const brands = new Map(Object.entries({
  "music.youtube.com": "youtubemusic",
  "music.apple.com": "applemusic",
  "youtu.be": "youtube",
  "t.me": "telegram",
  "discord.gg": "discord",
  "gitlab.com": "gitlab",
  "wikipedia.org": "wikipedia",
  "archive.org": "internetarchive",
  "twitch.tv": "twitch",
  "proton.me": "proton",
  "firefox.com": "firefox",
  "itch.io": "itchdotio",
  "steampowered.com": "steam",
  "steamcommunity.com": "steam",
  ...Object.fromEntries(["spotify", "youtube", "github", "soundcloud", "google",
    "reddit", "discord", "telegram", "bandcamp"].map(name => [name + ".com", name])),
}));

function mark(item) {
  if (prefs.icons === "Hidden") return "";
  const [, symbol, tint] = categories[item.categoryId] || [, "globe", "#55dfe8"];
  let host = "";
  try {
    host = new URL(item.url).hostname;
  } catch {
    // Keep the category glyph for malformed cached entries.
  }
  const section = /(^|\.)fmhy\.(net|org)$/i.test(host) ||
    (/(^|\.)reddit\.com$/.test(host) && /\/r\/freemediaheckyeah\/wiki\//i.test(item.url));
  let src = "";
  if (section && prefs.icons !== "Themed") {
    // These are topic guides. Keep the actual destination visible below the title.
    if (/^Spotify\b/i.test(item.title)) src = "brands/spotify.svg";
    if (/^YouTube Music\b/i.test(item.title)) src = "brands/youtubemusic.svg";
  } else if (prefs.icons !== "Themed") {
    let domain = host;
    while (domain.includes(".") && !brands.has(domain)) {
      domain = domain.slice(domain.indexOf(".") + 1);
    }
    if (brands.has(domain)) src = "brands/" + brands.get(domain) + ".svg";
    else if (prefs.icons === "Online" && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host))
      src = "https://icons.duckduckgo.com/ip3/" + host + ".ico";
  }
  const image = src ? `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${src}">` : "";
  return `<b class="mark" aria-hidden="true" style="--tint:${tint}">${icon(section ? "folder" : symbol)}${image}</b>`;
}

document.addEventListener("load", ({target}) => {
  if (target.matches?.(".mark img")) target.parentElement.classList.add("loaded");
}, true);
document.addEventListener("error", ({target}) => {
  if (target.matches?.(".mark img")) target.remove();
}, true);
