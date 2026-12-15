const accents = {
  Cyan: "#19f3f4", Azure: "#80baff", Amethyst: "#d5a2ff",
  Emerald: "#60efb6", Sunset: "#ffac72", Rose: "#ff92ba", Pearl: "#f4f5fa",
};
const themes = { Vault: "Cyan", Midnight: "Azure", Material: "Amethyst" };
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionOff = () => prefs.reduce || systemMotion.matches;
const currentAccent = () => prefs.accent || themes[prefs.theme || "Vault"];

function apply() {
  const body = document.body;
  const theme = prefs.theme || "Vault";
  body.className = [theme, prefs.density, motionOff() ? "reduce" : "",
    prefs.speed === "Quick" ? "quick" : ""].filter(Boolean).join(" ");
  body.dataset.header = prefs.header || (theme === "Vault" ? "Wave" : "Glow");
  body.style.setProperty("--accent", accents[currentAccent()]);
  document.documentElement.style.fontSize = (prefs.size || 16) + "px";
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(body).getPropertyValue("--bg").trim();
  localStorage.setItem("appearance", JSON.stringify(prefs));
}
systemMotion.addEventListener("change", () => {
  apply();
  if (motionOff()) document.getAnimations().forEach(animation => animation.cancel());
  if (view.page === "Appearance") render();
});

function enterPage(back = false) {
  if (motionOff()) return;
  const timing = { duration: prefs.speed === "Quick" ? 135 : 255, easing: "cubic-bezier(.2,.8,.2,1)" };
  main.animate([
    { opacity: .45, transform: back ? "translateX(-12px)" : "translateY(10px)" },
    { opacity: 1, transform: "none" },
  ], timing);
  document.querySelector("nav .active svg")?.animate([
    { transform: "scale(.85)" }, { transform: "scale(1.12)" }, { transform: "none" },
  ], timing);
}

function tick() {
  if (prefs.haptics && window.Capacitor?.isPluginAvailable("Haptics"))
    window.Capacitor.Plugins.Haptics.impact({ style: "LIGHT" }).catch(() => {});
}

function appearancePage() {
  const theme = prefs.theme || "Vault";
  const accent = currentAccent();
  const motion = prefs.reduce ? "Off" : prefs.speed || "Smooth";
  return `<div class="appearance">
    <h2>Theme</h2>
    <div class="theme-grid">${Object.keys(themes).map(name =>
      `<button data-action="theme:${name}" aria-pressed="${theme === name}">
        <span class="mini ${name}" style="--accent:${accents[prefs.accent || themes[name]]}">
          <i></i><i></i><i></i><i></i>
        </span>${name}
      </button>`).join("")}</div>
    <h2>Accent <small>${accent}</small></h2>
    <div class="swatches">${Object.entries(accents).map(([name, color]) =>
      `<button aria-label="${name}" aria-pressed="${name === accent}" data-action="accent:${name}" style="--swatch:${color}">
        <span>${name === accent ? icon("check") : ""}</span>
      </button>`).join("")}</div>
    <h2>Header</h2>
    ${chips("header", ["Wave", "Glow", "Plain"], document.body.dataset.header)}
    <h2>Motion</h2>
    ${chips("motion", ["Smooth", "Quick", "Off"], motion)}
    ${systemMotion.matches ? "<small>Device settings have turned off animations.</small>" : ""}
    <label class="wide panel">${icon("smartphone")}<span>Haptic feedback<small>Light taps on supported Android devices</small></span>
      <input id="haptics" type="checkbox" ${prefs.haptics ? "checked" : ""}></label>
    <h2>List density</h2>
    ${chips("density", ["Comfortable", "Compact"], prefs.density || "Comfortable")}
    <h2>Text size <output for="size">${prefs.size || 16} px</output></h2>
    <input id="size" aria-label="Text size" type="range" min="14" max="21" value="${prefs.size || 16}">
    <div class="panel sample row">${mark({categoryId:"audio",url:"https://spotify.com"})}
      <span>Music<small>Resource preview</small></span>${icon("bookmark")}</div>
    <h2>Website icons</h2>
    ${chips("icons", ["Local", "Online", "Themed", "Hidden"], prefs.icons || "Local")}
    <small>Local uses built-in logos. Online also sends other site domains to DuckDuckGo for icons.</small>
    ${button("resetStyle", icon("refresh-cw") + "Restore appearance defaults", "panel wide")}
  </div>`;
}
