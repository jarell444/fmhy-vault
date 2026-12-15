const DB_NAME = "fmhy_vault_db";
const DB_VERSION = 2;
const STORE_NAME = "resources_cache_v2";
const PINS_STORAGE_KEY = "fmhy_pinned_essentials_v1";
const META_STORAGE_KEY = "fmhy_last_sync_meta_v2";

// Official fmhy/edit GitHub raw endpoints (with automatic fallback slugs)
const FMHY_SOURCES = [
  {
    id: "privacy",
    label: "🛡️ Adblock & Privacy",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/privacy.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/adblockvpnguide.md",
    ],
  },
  {
    id: "mobile",
    label: "📱 Android / Mobile",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/mobile.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/android-iosguide.md",
    ],
  },
  {
    id: "video",
    label: "📺 Video & Streams",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/video.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/videopiracyguide.md",
    ],
  },
  {
    id: "gaming",
    label: "🎮 Gaming & Emulation",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/gaming.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/gamingpiracyguide.md",
    ],
  },
  {
    id: "audio",
    label: "🎵 Audio & Music",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/audio.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/audiopiracyguide.md",
    ],
  },
  {
    id: "reading",
    label: "📗 Reading & Books",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/reading.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/readingpiracyguide.md",
    ],
  },
  {
    id: "downloading",
    label: "💾 Downloading",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/downloading.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/downloadpiracyguide.md",
    ],
  },
  {
    id: "torrenting",
    label: "🌀 Torrenting",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/torrenting.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/torrentpiracyguide.md",
    ],
  },
  {
    id: "ai",
    label: "🤖 AI & Tools",
    urls: [
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/ai.md",
      "https://raw.githubusercontent.com/fmhy/edit/main/docs/system-tools.md",
    ],
  },
];

function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveDatasetToCache(items) {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(items, "all_resources");
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB fallback to localStorage:", err);
    localStorage.setItem(
      "fmhy_fallback_cache_v2",
      JSON.stringify(items.slice(0, 1500)),
    );
  }
}

async function loadDatasetFromCache() {
  try {
    const db = await openDatabase();
    const cached = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get("all_resources");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    return cached || JSON.parse(localStorage.getItem("fmhy_fallback_cache_v2"));
  } catch (err) {
    const raw = localStorage.getItem("fmhy_fallback_cache_v2");
    return raw ? JSON.parse(raw) : null;
  }
}

// ============================================================================
// 2. Base64 Decoder / Encoder Engine & Auto-Detection
// ============================================================================

function decodeSingleB64Token(token) {
  let clean = token.trim().replace(/-/g, "+").replace(/_/g, "/");
  while (clean.length % 4 !== 0) {
    clean += "=";
  }
  const binary = atob(clean);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function decodeBase64Input(rawInput) {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) return "";

  // Support multi-line or space-separated Base64 strings
  const lines = trimmed.split(/\r?\n/);
  const decodedLines = lines.map((line) => {
    const part = line.trim();
    if (!part) return "";
    try {
      return decodeSingleB64Token(part);
    } catch (e) {
      return `[Invalid Base64]: ${part}`;
    }
  });
  return decodedLines.join("\n");
}

function encodeBase64Input(rawInput) {
  const text = rawInput || "";
  if (!text) return "";
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

// Detect potential Base64 strings inside a card description (e.g. aHR0cHM6Ly9...)
function findBase64InText(text) {
  if (!text) return null;
  const tokens = text.split(/[\s,;|()[\]"'`]+/);
  for (const tok of tokens) {
    if (
      tok.length >= 16 &&
      /^[A-Za-z0-9+/_-]+={0,2}$/.test(tok) &&
      !/^https?:\/\//i.test(tok)
    ) {
      try {
        const decoded = decodeSingleB64Token(tok);
        // Verify it decodes to printable ASCII / UTF-8 text (especially URLs)
        if (
          decoded &&
          /^[\x20-\x7E\r\n\t]+$/.test(decoded) &&
          (decoded.includes("http") ||
            decoded.includes(".") ||
            decoded.includes("/"))
        ) {
          return tok;
        }
      } catch (e) {
        // Ignore non-Base64 words
      }
    }
  }
  return null;
}

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch (e) {
    return "";
  }
}

function formatMirrorLabel(rawLabel, url, index) {
  const cleaned = (rawLabel || "").replace(/[*_~`]/g, "").trim();
  const domain = extractDomain(url);

  if (!cleaned || /^\d+$/.test(cleaned)) {
    const num = cleaned || index + 2;
    return domain ? `Mirror ${num} (${domain})` : `Mirror ${num}`;
  }
  return cleaned;
}

function cleanTitle(title) {
  return title.trim().replace(/^\/(.+)\/$/, (_, name) =>
    name.replace(/\b[a-z]/g, c => c.toUpperCase()));
}

// Also used when displaying previously synced cards and saved bookmarks.
function cleanSummary(text) {
  return String(text || "")
    .replace(/^(?:(?:🌐|↪|➡|🔗|⭐|🌟)\ufe0f?\s*)+/u, "")
    .replace(/^(?:or\b\s*)+(?:\([^)]*\)\s*-\s*|[-–—:|,/]\s*)?/i, "")
    .replace(/^[-–—:|,/]\s+/, "")
    .trim();
}

function cleanDescriptionText(rawLine) {
  const desc = rawLine
    .replace(/^[-*+▷]\s+/, "")
    .replace(/⭐|🌟|:star:|\{\.star\}/g, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "")
    .replace(/[*_`~]/g, "")
    .replace(/\([\s,;/|:-]*\)/g, "")
    .replace(/\[[\s,;/|:-]*\]/g, "")
    .replace(/(\s*[,/|•–—-]\s*){2,}/g, " - ")
    .replace(/^[\s,;/|•–—:-]+/, "")
    .replace(/[\s,;/|•–—:-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return cleanSummary(desc);
}

function parseFMHYMarkdown(markdownText, categoryId, categoryLabel) {
  const lines = markdownText.split(/\r?\n/);
  const items = [];
  let currentSubcategory = "General";

  const headingRegex = /^(#{1,4})\s+(.+)$/;
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    const headingMatch = rawLine.match(headingRegex);
    if (headingMatch) {
      const cleanHeading = headingMatch[2]
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`~]/g, "")
        .replace(/\{#[^}]+\}/g, "")
        .replace(/^[►▶▷]\s*/, "")
        .trim();
      if (cleanHeading) {
        currentSubcategory = cleanHeading;
      }
      continue;
    }

    if (!/^[-*+]\s+/.test(rawLine) && !/^▷\s+/.test(rawLine)) continue;
    if (!rawLine.includes("http")) continue;

    const matches = [...rawLine.matchAll(linkRegex)];
    if (matches.length === 0) continue;

    const externalLinks = matches
      .map((m) => ({
        rawLabel: m[1].trim(),
        url: m[2].trim(),
      }))
      .filter((l) => /^https?:\/\//i.test(l.url));

    if (externalLinks.length === 0) continue;

    const isStarred =
      rawLine.includes("⭐") ||
      rawLine.includes("🌟") ||
      rawLine.includes(":star:") ||
      rawLine.includes("{.star}") ||
      /^[-*+]\s+(?:⭐\s*)?\*\*\[/.test(rawLine);

    const primary = externalLinks[0];
    const primaryTitle =
      primary.rawLabel.replace(/[*_~`]/g, "").trim() ||
      extractDomain(primary.url);

    const mirrors = externalLinks.slice(1).map((m, idx) => ({
      label: formatMirrorLabel(m.rawLabel, m.url, idx),
      url: m.url,
    }));

    const desc = cleanDescriptionText(rawLine);

    items.push({
      id: `${categoryId}_${primary.url}`,
      title: cleanTitle(primaryTitle),
      url: primary.url,
      mirrors: mirrors,
      desc,
      starred: isStarred,
      categoryId: categoryId,
      categoryLabel: categoryLabel,
      subcategory: currentSubcategory,
    });
  }

  return items;
}

// ============================================================================
// 4. GitHub Fetcher
// ============================================================================

async function fetchCategorySource(source) {
  for (const url of source.urls) {
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout?.(15000),
      });
      if (response.ok) {
        const md = await response.text();
        const rows = parseFMHYMarkdown(md, source.id, source.label);
        if (rows.length) return rows;
      }
    } catch (err) {
      console.warn(`Failed fetching ${url}:`, err);
    }
  }
  return [];
}

async function copyUrlToClipboard(url, labelText, btnEl) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    if (btnEl) {
      const prev = btnEl.textContent;
      btnEl.textContent = "✓";
      btnEl.classList.add("copied");
      setTimeout(() => {
        btnEl.textContent = prev;
        btnEl.classList.remove("copied");
      }, 1200);
    }
    showToast(`Copied "${labelText}"`);
  } catch (err) {
    showToast("Failed to copy to clipboard");
  }
}
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
