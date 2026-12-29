/* Μνημόνιο Τσέπης v2 — js/settings.js
   Διαχείριση ρυθμίσεων χρήστη (θέμα, μέγεθος γραμματοσειράς, τηλέφωνα Α.Τ., καρφιτσωμένα, πρόσφατα). */

window.MNIM_Settings = (function () {
  const KEY_PREFS = "mnim2_prefs_v1";
  const KEY_PINS = "mnim2_pins_v1";
  const KEY_RECENT = "mnim2_recent_v1";

  const DEFAULT_PREFS = {
    theme: "field", // field | stealth | day
    largeText: false,
    station: (window.MNIM_META && window.MNIM_META.defaultStation) || "Α.Τ. Καλαμαριάς",
    phones: Object.assign({}, (window.MNIM_META && window.MNIM_META.defaultPhones) || {
      axyp: "2310029460",
      eisaggeleas: "",
      ekab: "166",
      amesi: "100"
    })
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  let prefs = (function loadPrefs() {
    const saved = readJSON(KEY_PREFS, null);
    if (!saved || typeof saved !== "object") return JSON.parse(JSON.stringify(DEFAULT_PREFS));
    return {
      theme: ["field", "stealth", "day"].includes(saved.theme) ? saved.theme : DEFAULT_PREFS.theme,
      largeText: Boolean(saved.largeText),
      station: typeof saved.station === "string" && saved.station.trim() ? saved.station.trim() : DEFAULT_PREFS.station,
      phones: Object.assign({}, DEFAULT_PREFS.phones, saved.phones || {})
    };
  })();

  let pins = readJSON(KEY_PINS, []);
  if (!Array.isArray(pins)) pins = [];

  let recent = readJSON(KEY_RECENT, []);
  if (!Array.isArray(recent)) recent = [];

  function applyToDOM() {
    const root = document.documentElement;
    root.setAttribute("data-theme", prefs.theme);
    root.setAttribute("data-size", prefs.largeText ? "lg" : "md");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", prefs.theme === "day" ? "#f1f5f9" : prefs.theme === "stealth" ? "#000000" : "#0b1220");
    }
    renderCallBar();
    const stEl = document.getElementById("hdrStation");
    if (stEl) stEl.textContent = prefs.station;
  }

  function formatTel(num) {
    return String(num || "").replace(/[^0-9+]/g, "");
  }

  function renderCallBar() {
    const bar = document.getElementById("callBar");
    if (!bar) return;
    const p = prefs.phones;
    const items = [];
    if (p.axyp && formatTel(p.axyp)) {
      items.push({ cls: "cb-axyp", label: "Αξ. Υπηρεσίας", num: p.axyp, href: "tel:" + formatTel(p.axyp) });
    }
    if (p.eisaggeleas && formatTel(p.eisaggeleas)) {
      items.push({ cls: "cb-eis", label: "Εισαγγελέας", num: p.eisaggeleas, href: "tel:" + formatTel(p.eisaggeleas) });
    }
    if (p.ekab && formatTel(p.ekab)) {
      items.push({ cls: "cb-ekab", label: "ΕΚΑΒ", num: p.ekab, href: "tel:" + formatTel(p.ekab) });
    }
    if (p.amesi && formatTel(p.amesi)) {
      items.push({ cls: "cb-amesi", label: "Άμεση", num: p.amesi, href: "tel:" + formatTel(p.amesi) });
    }
    bar.innerHTML = items.map(it =>
      `<a class="cb-btn ${it.cls}" href="${it.href}"><span class="cb-lbl">${it.label}</span><span class="cb-num">${it.num}</span></a>`
    ).join("");
  }

  function get() { return prefs; }

  function update(patch) {
    if (patch.phones) {
      prefs.phones = Object.assign({}, prefs.phones, patch.phones);
    }
    if (typeof patch.theme === "string") prefs.theme = patch.theme;
    if (typeof patch.largeText === "boolean") prefs.largeText = patch.largeText;
    if (typeof patch.station === "string") prefs.station = patch.station.trim() || DEFAULT_PREFS.station;
    writeJSON(KEY_PREFS, prefs);
    applyToDOM();
  }

  function reset() {
    prefs = JSON.parse(JSON.stringify(DEFAULT_PREFS));
    writeJSON(KEY_PREFS, prefs);
    applyToDOM();
  }

  function cycleTheme() {
    const order = ["field", "stealth", "day"];
    const next = order[(order.indexOf(prefs.theme) + 1) % order.length];
    update({ theme: next });
    return next;
  }

  function toggleLargeText() {
    update({ largeText: !prefs.largeText });
    return prefs.largeText;
  }

  function isPinned(id) { return pins.includes(id); }

  function togglePin(id) {
    if (pins.includes(id)) pins = pins.filter(x => x !== id);
    else pins = [id].concat(pins).slice(0, 12);
    writeJSON(KEY_PINS, pins);
    return pins.includes(id);
  }

  function getPins() { return pins.slice(); }

  function addRecent(id) {
    recent = [id].concat(recent.filter(x => x !== id)).slice(0, 8);
    writeJSON(KEY_RECENT, recent);
  }

  function getRecent() { return recent.slice(); }

  function clearHistory() {
    recent = [];
    pins = [];
    writeJSON(KEY_RECENT, recent);
    writeJSON(KEY_PINS, pins);
  }

  return {
    applyToDOM,
    renderCallBar,
    get,
    update,
    reset,
    cycleTheme,
    toggleLargeText,
    isPinned,
    togglePin,
    getPins,
    addRecent,
    getRecent,
    clearHistory
  };
})();
