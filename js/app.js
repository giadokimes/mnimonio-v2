/* Μνημόνιο Τσέπης v2 — js/app.js
   Κύρια μηχανή δρομολόγησης & απόδοσης (Κανόνας των 2 Ματιών).
   Πραγματικό Hash Routing, lazy-loading ΦΕΚ verbatim, μηδέν MutationObserver hacks. */

(function () {
  "use strict";

  const S = window.MNIM_Settings;
  const Search = window.MNIM_Search;
  const META = window.MNIM_META;
  const SCENARIOS = window.MNIM_SCENARIOS || [];
  const COMPARISONS = window.MNIM_COMPARISONS || [];
  const FINES = window.MNIM_FINES || [];
  const POINES = window.MNIM_POINES || [];
  const OPEN_ITEMS = window.MNIM_OPEN || [];
  const LEGAL_INDEX = window.MNIM_LEGAL_INDEX || {};
  const QUICK = window.MNIM_QUICK || {};
  const GLOSSARY = window.MNIM_GLOSSARY || [];
  const REPORT_HINTS = window.MNIM_REPORT_HINTS || {};

  // Γρήγοροι χάρτες αναζήτησης (O(1))
  const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map(s => [s.id, s]));
  const COMPARE_MAP = Object.fromEntries(COMPARISONS.map(c => [c.id, c]));
  const FINE_MAP = Object.fromEntries(FINES.map(f => [f.id, f]));
  const POINE_MAP = Object.fromEntries(POINES.map(p => [p.id, p]));
  const PORTAL_MAP = Object.fromEntries((META.portals || []).map(p => [p.id, p]));

  // Cache για lazy-loaded verbatim chunks ΦΕΚ
  const chunkCache = {};

  // Βοηθητικά DOM
  const appEl = () => document.getElementById("appMain");
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  function money(val) {
    if (val == null || val === "") return "";
    if (typeof val === "number") return val.toLocaleString("el-GR") + " €";
    if (typeof val === "object") {
      const mn = val.min != null ? val.min.toLocaleString("el-GR") + " €" : "";
      const mx = val.max != null ? val.max.toLocaleString("el-GR") + " €" : "";
      if (mn && mx) return `${mn} – ${mx}`;
      if (mn) return `από ${mn}`;
      if (mx) return `έως ${mx}`;
      return "";
    }
    return String(val);
  }

  function formatDeadline(dl) {
    if (!dl) return "";
    if (typeof dl === "string") return dl;
    if (typeof dl === "object") {
      const parts = [];
      if (dl.n != null) parts.push(`${dl.n} ${dl.eidos || "ημέρες"}`);
      else if (dl.eidos) parts.push(dl.eidos);
      if (dl.from) parts.push(`από ${dl.from}`);
      return parts.join(" ").trim();
    }
    return String(dl).trim();
  }

  function formatXrimatiki(x) {
    if (x == null || x === "") return "";
    if (typeof x === "string") return x;
    if (typeof x === "object") {
      if (x.min != null && x.max != null) return `${money(x.min)} – ${money(x.max)}`;
      if (x.min != null) return `τουλάχιστον ${money(x.min)}`;
      if (x.max != null) return `έως ${money(x.max)}`;
      return "";
    }
    return String(x);
  }

  function formatMonades(im) {
    if (im == null || im === "") return "";
    if (typeof im === "string" || typeof im === "number") return String(im);
    if (typeof im === "object") {
      if (im.min != null && im.max != null) return `${im.min}–${im.max} ημ. μονάδες`;
      if (im.max != null) return `έως ${im.max} ημ. μονάδες`;
      if (im.min != null) return `τουλ. ${im.min} ημ. μονάδες`;
      return "";
    }
    return "";
  }

  function lawPillsHTML(legalField) {
    const ids = Array.isArray(legalField) ? legalField : (legalField ? [legalField] : []);
    if (!ids.length) return "";
    return ids.map(lid => {
      const l = LEGAL_INDEX[lid];
      const lbl = l ? `${l.art || l.law || lid}` : lid;
      const hasV = Boolean(l && (l.hasVerbatim || l.status === "verified"));
      return `<button type="button" class="law-pill ${hasV ? "is-ver" : ""}" data-law="${esc(lid)}">§ ${esc(lbl)}</button>`;
    }).join("");
  }

  function regimeTone(r) {
    if (r === "autep") return "tone-red";
    if (r === "egklisi") return "tone-amber";
    if (r === "prostimo") return "tone-teal";
    if (r === "mixed") return "tone-purple";
    return "tone-blue";
  }

  function arrestTone(a) {
    if (a === "yes") return "arr-red";
    if (a === "no") return "arr-slate";
    if (a === "special") return "arr-purple";
    return "arr-amber";
  }

  function verdictTone(v) {
    const u = String(v || "").toUpperCase();
    if (u.startsWith("ΟΧΙ") || u.includes("ΟΧΙ") || u.includes("ΑΠΑΓΟΡ")) return "v-no";
    if (u.startsWith("ΝΑΙ") || u.includes("ΥΠΟΧΡΕΩΤΙΚ") || u.includes("ΑΜΕΣ")) return "v-yes";
    return "v-dep";
  }

  function copyText(txt, btn) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(txt).then(() => {
      if (!btn) return;
      const old = btn.textContent;
      btn.textContent = "✓ Αντιγράφηκε";
      setTimeout(() => { btn.textContent = old; }, 1600);
    }).catch(() => {});
  }

  function showToast(msg) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ==================== LIVE QUIET HOURS INDICATOR ==================== */

  function updateLiveStatus() {
    const el = document.getElementById("liveStatus");
    if (!el || !window.MNIM_QUIET_HOURS) return;
    const qh = window.MNIM_QUIET_HOURS.compute(new Date());
    el.innerHTML =
      `<button type="button" class="qh-pill ${qh.inQuiet ? "qh-on" : "qh-off"}" data-nav="#/p/noise" title="Ώρες κοινής ησυχίας ${qh.season}">` +
        `<span class="qh-dot"></span>` +
        `<span>${qh.inQuiet ? "ΚΟΙΝΗ ΗΣΥΧΙΑ ΤΩΡΑ" : "ΕΚΤΟΣ ΗΣΥΧΙΑΣ"} · ${qh.hoursLabel}</span>` +
      `</button>` +
      `<button type="button" class="qh-pill ${qh.isNightSearch ? "qh-night-on" : "qh-night-off"}" data-nav="#/cmp/cmp-isyxia-ereyna" title="Ώρες νυχτερινής έρευνας κατοικίας (ΚΠΔ 256)">` +
        `<span>${qh.isNightSearch ? "ΝΥΧΤΕΡΙΝΗ ΕΡΕΥΝΑ (" + qh.nightLabel + ")" : "ΕΡΕΥΝΑ ΚΑΤΟΙΚΙΑΣ: " + qh.nightLabel}</span>` +
      `</button>`;
  }

  /* ==================== LAZY VERBATIM ΦΕΚ LOADER ==================== */

  async function openLawModal(lawId) {
    const info = LEGAL_INDEX[lawId];
    const modal = document.getElementById("lawModal");
    const body = document.getElementById("lawModalBody");
    const titleEl = document.getElementById("lawModalTitle");
    if (!modal || !body || !titleEl) return;

    titleEl.textContent = info ? `${info.law || ""} ${info.art || ""}`.trim() : lawId;
    if (!info) {
      body.innerHTML = `<p class="muted">Δεν βρέθηκε καταχώριση για <code>${esc(lawId)}</code>.</p>`;
      modal.classList.add("open");
      return;
    }

    const statusLabel = (info.hasVerbatim || info.status === "verified")
      ? '<span class="chip-ok">ΕΠΑΛΗΘΕΥΜΕΝΟ ΦΕΚ</span>'
      : info.status === "bridge"
        ? '<span class="chip-blue">ΓΕΦΥΡΑ / ΠΡΟΣ ΕΠΙΒΕΒΑΙΩΣΗ</span>'
        : info.status === "reference"
          ? '<span class="chip-blue">ΠΛΑΙΣΙΟ ΑΝΑΦΟΡΑΣ</span>'
          : '<span class="chip-warn">ΕΚΚΡΕΜΕΙ ΠΡΩΤΟΓΕΝΗΣ ΕΠΑΛΗΘΕΥΣΗ</span>';

    let html = `
      <div class="law-meta">
        ${statusLabel}
        ${info.title ? `<div class="law-title-sub">${esc(info.title)}</div>` : ""}
        ${info.source ? `<div><strong>Πηγή / ΦΕΚ:</strong> ${esc(info.source)}</div>` : ""}
        ${info.verified ? `<div><strong>Έλεγχος:</strong> ${esc(info.verified)}</div>` : ""}
        ${info.plain ? `<div class="law-topic">${esc(info.plain)}</div>` : ""}
        ${info.url ? `<div style="margin-top:8px"><a class="ext-chip" href="${esc(info.url)}" target="_blank" rel="noopener">Άνοιγμα πηγής (kodiko.gr)</a></div>` : ""}
      </div>
    `;

    if (info.chunk && info.hasVerbatim) {
      html += `<div class="law-verbatim" id="lawVerbatimBox"><div class="muted">Φόρτωση αυτούσιου κειμένου ΦΕΚ…</div></div>`;
    }

    body.innerHTML = html;
    modal.classList.add("open");

    if (info.chunk && info.hasVerbatim) {
      const vBox = document.getElementById("lawVerbatimBox");
      try {
        let data = chunkCache[info.chunk];
        if (!data) {
          const res = await fetch(`data/legal-chunks/${info.chunk}.json`);
          if (!res.ok) throw new Error("HTTP " + res.status);
          data = await res.json();
          chunkCache[info.chunk] = data;
        }
        const entry = data[lawId];
        if (!entry) {
          vBox.innerHTML = `<div class="muted">Δεν υπάρχει αυτούσιο απόσπασμα για αυτό το άρθρο.</div>`;
        } else {
          let paras = "";
          if (Array.isArray(entry.verbatim)) {
            paras = entry.verbatim.map(p => {
              if (typeof p === "string") return `<p>${esc(p)}</p>`;
              return `<p>${p.n ? `<strong>${esc(p.n)}</strong> ` : ""}${esc(p.t || "")}</p>`;
            }).join("");
          } else if (typeof entry.verbatim === "string") {
            paras = entry.verbatim.split(/\n+/).filter(Boolean).map(line => `<p>${esc(line)}</p>`).join("");
          }
          vBox.innerHTML = `
            <div class="verbatim-hdr">ΑΥΤΟΥΣΙΟ ΚΕΙΜΕΝΟ ΦΕΚ</div>
            ${entry.source ? `<div class="verbatim-src">${esc(entry.source)}</div>` : ""}
            ${entry.hl && entry.hl.length ? `<div class="verbatim-hl"><strong>Σημεία-κλειδιά:</strong><ul>${entry.hl.map(h => `<li>${esc(h)}</li>`).join("")}</ul></div>` : ""}
            <div class="verbatim-body">${paras}</div>
          `;
        }
      } catch (err) {
        vBox.innerHTML = `<div class="muted">Αδυναμία φόρτωσης ΦΕΚ (${esc(err.message)}). Ελέγξτε σύνδεση ή ξαναφορτώστε όταν είστε online.</div>`;
      }
    }
  }

  function closeLawModal() {
    const modal = document.getElementById("lawModal");
    if (modal) modal.classList.remove("open");
  }

  /* ==================== REUSABLE COMPONENTS ==================== */

  function scenarioRowHTML(s) {
    const pinned = S.isPinned(s.id);
    return `
      <div class="sc-row" data-nav="#/c/${esc(s.id)}">
        <div class="sc-row-main">
          <div class="sc-row-title">${esc(s.title)}</div>
          <div class="sc-row-badges">
            ${s.badge ? `<span class="bdg ${regimeTone(s.badge.regime)}">${esc(s.badge.label)}</span>` : ""}
            ${s.badge && s.badge.arrestLabel ? `<span class="bdg ${arrestTone(s.badge.arrest)}">${esc(s.badge.arrestLabel)}</span>` : ""}
          </div>
        </div>
        <button type="button" class="pin-btn ${pinned ? "is-pinned" : ""}" data-pin="${esc(s.id)}" aria-label="${pinned ? "Ξεκαρφίτσωμα" : "Καρφίτσωμα"}">${pinned ? "★" : "☆"}</button>
      </div>
    `;
  }

  function renderQuickStrip(activePortal) {
    // Συσχέτιση πύλης με προεπιλεγμένη σκηνή γρήγορων ελέγχων
    const map = { episodes: "episodes", dv: "dv", noise: "noise", shops: "shops", animals: "animals", planning: "planning" };
    const scene = map[activePortal] || "episodes";
    return `
      <div class="quick-strip">
        ${META.quickTabs.map(t =>
          `<button type="button" class="qs-btn" data-nav="#/q/${scene}/${t.key}"><strong>${esc(t.label)}</strong><span>${esc(t.sub)}</span></button>`
        ).join("")}
      </div>
    `;
  }

  /* ==================== 1. HOME VIEW (#/) ==================== */

  function renderHome() {
    const pins = S.getPins().map(id => SCENARIO_MAP[id]).filter(Boolean);
    const recent = S.getRecent().map(id => SCENARIO_MAP[id]).filter(Boolean);
    const primaryPortals = META.portals.filter(p => p.primary);
    const secondaryPortals = META.portals.filter(p => !p.primary);

    const quickChips = [
      { q: "308", label: "308 vs 309" },
      { q: "167", label: "ΠΚ 167 (21.12.26)" },
      { q: "φτυσιμο", label: "Φτύσιμο 361/315Α" },
      { q: "σφραγιση", label: "Σφράγιση 10 ημ." },
      { q: "ναυλον", label: "Νάιλον ΚΥΕ" },
      { q: "chip", label: "Chip / 10 εργάσιμες" },
      { q: "εντυπο δομων", label: "Έντυπο ΔΟΜΩΝ" },
      { q: "313", label: "Συμπλοκή 313" }
    ];

    return `
      <section class="home-wrap">
        <div class="search-hero">
          <div class="search-box">
            <span class="search-ico" aria-hidden="true">⌕</span>
            <input id="homeSearch" type="search" autocomplete="off" spellcheck="false"
              placeholder="Γράψε περιστατικό ή άρθρο (π.χ. φτύσιμο, 309, σφράγιση, chip)…"
              aria-label="Αναζήτηση σεναρίου ή άρθρου" />
            <button type="button" id="homeSearchClear" class="search-clear hidden" aria-label="Καθαρισμός">✕</button>
          </div>
          <div class="chip-scroll">
            ${quickChips.map(c => `<button type="button" class="qchip" data-q="${esc(c.q)}">${esc(c.label)}</button>`).join("")}
          </div>
          <div id="homeSearchResults" class="search-results hidden"></div>
        </div>

        ${pins.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>★ ΚΑΡΦΙΤΣΩΜΕΝΑ ΓΙΑ ΤΗ ΒΑΡΔΙΑ</span></div>
            <div class="sc-list">${pins.map(scenarioRowHTML).join("")}</div>
          </div>
        ` : ""}

        <div class="sec-block">
          <div class="sec-hdr"><span>ΠΥΛΕΣ ΠΕΔΙΟΥ — ΔΙΑΛΕΞΕ ΠΕΡΙΣΤΑΤΙΚΟ</span></div>
          <div class="portal-grid">
            ${primaryPortals.map(p => {
              const cnt = SCENARIOS.filter(s => s.portal === p.id).length;
              const isCross = p.id === "minors";
              return `
                <button type="button" class="portal-tile ${isCross ? "portal-cross" : ""}" data-nav="#/p/${p.id}" style="--pcol:${p.color}">
                  <span class="pt-top">
                    <span class="pt-title">${esc(p.label)}</span>
                    <span class="pt-cnt">${cnt}</span>
                  </span>
                  <span class="pt-sub">${esc(p.sub)}</span>
                </button>
              `;
            }).join("")}
          </div>
          <div class="portal-grid-2">
            ${secondaryPortals.map(p => {
              const cnt = SCENARIOS.filter(s => s.portal === p.id).length;
              return `
                <button type="button" class="portal-tile portal-mini" data-nav="#/p/${p.id}" style="--pcol:${p.color}">
                  <span class="pt-top">
                    <span class="pt-title">${esc(p.label)}</span>
                    <span class="pt-cnt">${cnt}</span>
                  </span>
                  <span class="pt-sub">${esc(p.sub)}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="sec-block">
          <div class="sec-hdr">
            <span>ΡΩΤΗΣΤΕ ΣΤΟΝ ΔΡΟΜΟ (1 ΔΕΥΤΕΡΟΛΕΠΤΟ)</span>
          </div>
          ${renderQuickStrip("episodes")}
        </div>

        <div class="sec-block">
          <div class="sec-hdr">
            <span>ΣΥΓΚΡΙΣΕΙΣ «ΑΥΤΟ Ή ΕΚΕΙΝΟ;» (12 ΠΑΓΙΔΕΣ)</span>
            <button type="button" class="link-btn" data-nav="#/cmp">Όλες (12) →</button>
          </div>
          <div class="cmp-preview-grid">
            ${COMPARISONS.slice(0, 4).map(c => `
              <button type="button" class="cmp-mini" data-nav="#/cmp/${c.id}">
                <span class="cmp-mini-tag">${esc(c.left.tag.split("·")[0].trim())} vs ${esc(c.right.tag.split("·")[0].trim())}</span>
                <span class="cmp-mini-t">${esc(c.title)}</span>
              </button>
            `).join("")}
          </div>
        </div>

        ${recent.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΠΡΟΣΦΑΤΑ ΑΝΟΙΓΜΕΝΑ</span></div>
            <div class="sc-list">${recent.slice(0, 4).map(scenarioRowHTML).join("")}</div>
          </div>
        ` : ""}

        <div class="sec-block">
          <div class="sec-hdr"><span>ΕΞΩΤΕΡΙΚΕΣ ΓΕΦΥΡΕΣ & ΒΙΒΛΙΟΘΗΚΗ</span></div>
          <div class="ext-grid">
            <a class="ext-btn" href="${META.links.kok}" target="_blank" rel="noopener">ΚΟΚ Τσέπης</a>
            <a class="ext-btn" href="${META.links.anafora}" target="_blank" rel="noopener">Αναφορά Τσέπης</a>
            <a class="ext-btn" href="${META.links.elasDV}" target="_blank" rel="noopener">ΕΛΑΣ Ενδοοικογ.</a>
            <button type="button" class="ext-btn ext-lib" data-nav="#/lib/fines">Βιβλιοθήκη & ΦΕΚ →</button>
          </div>
        </div>

        <footer class="home-foot">
          <div>Μνημόνιο Τσέπης v${esc(META.version)} · Δεδομένα ${esc(META.dataVersion)} · Offline PWA</div>
          <div>Επιχειρησιακό βοήθημα μνήμης — δεν υποκαθιστά τον νόμο, τις διαταγές ή την καθοδήγηση Αξ. Υπηρεσίας / Εισαγγελέα.</div>
        </footer>
      </section>
    `;
  }

  /* ==================== 2. PORTAL VIEW (#/p/:id) ==================== */

  function renderPortal(portalId, activeGroup) {
    const p = PORTAL_MAP[portalId];
    if (!p) return renderHome();
    const items = SCENARIOS.filter(s => s.portal === portalId);
    const groups = [];
    for (const s of items) {
      if (!groups.includes(s.group)) groups.push(s.group);
    }
    const filtered = activeGroup && groups.includes(activeGroup)
      ? items.filter(s => s.group === activeGroup)
      : items;

    const relatedQuick = { episodes: "episodes", dv: "dv", noise: "noise", shops: "shops", animals: "animals", planning: "planning" }[portalId];
    const relatedCmp = COMPARISONS.filter(c =>
      items.some(s => (s.compareIds || []).includes(c.id))
    );

    return `
      <section class="view-wrap">
        <div class="view-top">
          <button type="button" class="back-btn" data-nav="#/">← Αρχική</button>
          <div class="view-title" style="border-left:4px solid ${p.color};padding-left:10px">
            <h1>${esc(p.label)}</h1>
            <div class="view-sub">${esc(p.sub)} · ${items.length} κάρτες</div>
          </div>
        </div>

        ${portalId === "kok" ? `
          <a class="kok-banner" href="${META.links.kok}" target="_blank" rel="noopener">
            <strong>Άνοιγμα «ΚΟΚ Τσέπης» (ν.5209/2025)</strong>
            <span>Για ακριβή πρόστιμα, αφαιρέσεις διπλώματος & κωδικούς παραβάσεων</span>
          </a>
        ` : ""}

        ${groups.length > 1 ? `
          <div class="filter-bar">
            <button type="button" class="fchip ${!activeGroup ? "active" : ""}" data-pgroup="${portalId}|">Όλα (${items.length})</button>
            ${groups.map(g => {
              const cnt = items.filter(x => x.group === g).length;
              return `<button type="button" class="fchip ${activeGroup === g ? "active" : ""}" data-pgroup="${portalId}|${esc(g)}">${esc(g)} (${cnt})</button>`;
            }).join("")}
          </div>
        ` : ""}

        <div class="sc-list">
          ${filtered.map(scenarioRowHTML).join("")}
        </div>

        ${relatedCmp.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΣΥΓΚΡΙΣΕΙΣ «ΑΥΤΟ Ή ΕΚΕΙΝΟ;» ΓΙΑ ΑΥΤΗΝ ΤΗΝ ΠΥΛΗ</span></div>
            <div class="cmp-preview-grid">
              ${relatedCmp.map(c => `
                <button type="button" class="cmp-mini" data-nav="#/cmp/${c.id}">
                  <span class="cmp-mini-tag">${esc(c.left.tag.split("·")[0].trim())} vs ${esc(c.right.tag.split("·")[0].trim())}</span>
                  <span class="cmp-mini-t">${esc(c.title)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${relatedQuick ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΓΡΗΓΟΡΟΣ ΕΛΕΓΧΟΣ (ΠΙΑΝΩ / ΚΑΝΩ / ΕΙΔΟΠΟΙΩ / ΛΕΩ)</span></div>
            ${renderQuickStrip(relatedQuick)}
          </div>
        ` : ""}
      </section>
    `;
  }

  /* ==================== 3. 2-GLANCE DECISION CARD (#/c/:id) ==================== */

  function renderCard(id) {
    const c = SCENARIO_MAP[id];
    if (!c) return renderHome();
    S.addRecent(id);

    const portal = PORTAL_MAP[c.portal];
    const pinned = S.isPinned(c.id);
    const linkedPoines = (c.exactPoines || []).map(pid => POINE_MAP[pid]).filter(Boolean);
    const linkedFines = (c.exactFines || []).map(fid => FINE_MAP[fid]).filter(Boolean);
    const linkedCmp = (c.compareIds || []).map(cid => COMPARE_MAP[cid]).filter(Boolean);
    const linkedSee = (c.see || []).map(sid => SCENARIO_MAP[sid]).filter(Boolean);

    const copyPayload = [
      `ΠΕΡΙΣΤΑΤΙΚΟ: ${c.title}`,
      c.doNow ? `ΕΝΕΡΓΕΙΑ: ${c.doNow}` : "",
      c.redLine ? `ΟΡΙΟ/ΠΑΓΙΔΑ: ${c.redLine}` : "",
      "ΣΗΜΕΙΑ ΑΝΑΦΟΡΑΣ:",
      ...(c.report || []).map(r => "- " + r)
    ].filter(Boolean).join("\n");

    const bridgesHTML = (c.bridges || []).map(b => {
      if (b === "ana") return `<a class="ext-chip" href="${META.links.anafora}" target="_blank" rel="noopener">Αναφορά Τσέπης</a>`;
      if (b === "kok") return `<a class="ext-chip" href="${META.links.kok}" target="_blank" rel="noopener">ΚΟΚ Τσέπης</a>`;
      if (b === "dv") return `<a class="ext-chip" href="${META.links.elasDV}" target="_blank" rel="noopener">ΕΛΑΣ Ενδοοικογ.</a>`;
      return "";
    }).join("");

    return `
      <article class="card-wrap">
        <div class="card-nav">
          <button type="button" class="back-btn" data-nav="#/p/${esc(c.portal)}">← ${esc(portal ? portal.label : "Πίσω")}</button>
          <div class="card-nav-actions">
            <button type="button" class="act-btn" id="copyCardBtn" data-copy="${esc(copyPayload)}">Αντιγραφή</button>
            <button type="button" class="act-btn ${pinned ? "is-pinned" : ""}" data-pin="${esc(c.id)}" id="cardPinBtn">${pinned ? "★ Καρφιτσωμένο" : "☆ Καρφίτσωμα"}</button>
          </div>
        </div>

        <header class="card-hdr">
          <div class="card-grp">${esc(c.group)}</div>
          <h1>${esc(c.title)}</h1>
          ${c.badge ? `
            <div class="card-badges">
              <span class="bdg bdg-lg ${regimeTone(c.badge.regime)}">${esc(c.badge.label)}</span>
              <span class="bdg bdg-lg ${arrestTone(c.badge.arrest)}">${esc(c.badge.arrestLabel)}</span>
            </div>
          ` : ""}
        </header>

        <!-- ΜΑΤΙΑ 1: ΑΜΕΣΗ ΕΝΕΡΓΕΙΑ + ΚΟΚΚΙΝΗ ΓΡΑΜΜΗ -->
        <div class="g1-do">
          <div class="g1-lbl">ΚΑΝΕ ΤΩΡΑ</div>
          <div class="g1-txt">${esc(c.doNow)}</div>
        </div>

        <div class="g1-red">
          <div class="g1-lbl">ΚΟΚΚΙΝΗ ΓΡΑΜΜΗ / ΠΑΓΙΔΑ</div>
          <div class="g1-txt">${esc(c.redLine)}</div>
        </div>

        <!-- ΜΑΤΙΑ 2: ΔΙΑΔΙΚΑΣΙΑ ΠΕΔΙΟΥ -->
        <div class="g2-grid">
          <div class="g2-box">
            <div class="g2-lbl">ΣΥΛΛΗΨΗ / ΔΙΩΞΗ</div>
            <div class="g2-txt">${esc(c.arrestRule)}</div>
          </div>
          <div class="g2-box">
            <div class="g2-lbl">ΕΙΔΟΠΟΙΩ</div>
            <div class="g2-txt">${esc(c.notify)}</div>
          </div>
          <div class="g2-box">
            <div class="g2-lbl">ΕΓΓΡΑΦΑ & ΠΡΟΘΕΣΜΙΕΣ</div>
            <div class="g2-txt">${esc(c.docs)}</div>
          </div>
          <div class="g2-box g2-nums">
            <div class="g2-lbl">ΠΟΣΑ / ΟΡΙΑ / ΚΛΙΜΑΚΙΑ</div>
            <div class="g2-txt">${esc(c.keyNumbers)}</div>
          </div>
        </div>

        ${c.report && c.report.length ? `
          <div class="g2-report">
            <div class="g2-lbl">ΤΙ ΓΡΑΦΩ ΣΤΗΝ ΑΝΑΦΟΡΑ</div>
            <ul>${c.report.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
            ${REPORT_HINTS.monades && (c.portal === "episodes" || c.portal === "dv" || c.portal === "noise") ? `<div class="rep-hint">${esc(REPORT_HINTS.monades)}</div>` : ""}
          </div>
        ` : ""}

        ${c.safeOpen ? `
          <div class="safe-open">
            <div class="so-hdr">ΣΗΜΕΙΩΣΗ ΑΣΦΑΛΕΙΑΣ ΠΕΔΙΟΥ (ΕΚΚΡΕΜΟΝ ΝΟΜΙΚΟ ΣΗΜΕΙΟ)</div>
            <p>${esc(c.safeOpen)}</p>
          </div>
        ` : ""}

        ${(linkedPoines.length || linkedFines.length) ? `
          <div class="linked-sec">
            <div class="sec-hdr"><span>ΑΚΡΙΒΕΙΣ ΠΟΙΝΕΣ & ΠΡΟΣΤΙΜΑ ΓΙΑ ΑΥΤΟ ΤΟ ΠΕΡΙΣΤΑΤΙΚΟ</span></div>
            ${linkedPoines.map(p => `
              <div class="pen-card pen-poine">
                <div class="pen-top">
                  <span class="pen-tag">ΠΟΙΝΙΚΗ ΔΙΑΤΑΞΗ</span>
                  <strong>${esc(p.offense)}</strong>
                </div>
                <div class="pen-body">
                  <span><strong>Είδος:</strong> ${esc(p.eidos || "—")}</span>
                  ${p.filakisi ? `<span><strong>Στέρηση:</strong> ${esc(p.filakisi)}</span>` : ""}
                  ${formatXrimatiki(p.xrimatikiEuro) ? `<span><strong>Χρηματική:</strong> ${esc(formatXrimatiki(p.xrimatikiEuro))}</span>` : ""}
                  ${formatMonades(p.imerisiesMonades) ? `<span><strong>Μονάδες:</strong> ${esc(formatMonades(p.imerisiesMonades))}</span>` : ""}
                  ${p.dioxi ? `<span><strong>Δίωξη:</strong> ${esc(p.dioxi)}</span>` : ""}
                  ${p.adminMeasure ? `<span><strong>Μέτρο:</strong> ${esc(p.adminMeasure)}</span>` : ""}
                </div>
                ${p.note ? `<div class="pen-note">${esc(p.note)}</div>` : ""}
              </div>
            `).join("")}
            ${linkedFines.map(f => `
              <div class="pen-card pen-fine">
                <div class="pen-top">
                  <span class="pen-tag pen-tag-fine">${f.amountEuro != null ? esc(money(f.amountEuro)) : "ΠΡΟΣΤΙΜΟ"}</span>
                  <strong>${esc(f.case)}</strong>
                </div>
                <div class="pen-body">
                  ${f.per ? `<span><strong>Κλιμάκωση:</strong> ${esc(f.per)}</span>` : ""}
                  ${f.authority ? `<span><strong>Αρχή:</strong> ${esc(f.authority)}</span>` : ""}
                  ${formatDeadline(f.deadline) ? `<span><strong>Προθεσμία:</strong> ${esc(formatDeadline(f.deadline))}</span>` : ""}
                  ${f.remedy ? `<span><strong>Ένδικο:</strong> ${esc(f.remedy)}</span>` : ""}
                  ${f.adminMeasure ? `<span><strong>Διοικ. μέτρο:</strong> ${esc(f.adminMeasure)}</span>` : ""}
                </div>
                ${f.note ? `<div class="pen-note">${esc(f.note)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        ` : ""}

        ${linkedCmp.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΜΗΝ ΤΑ ΜΠΕΡΔΕΨΕΙΣ — ΣΥΓΚΡΙΣΗ «ΑΥΤΟ Ή ΕΚΕΙΝΟ;»</span></div>
            <div class="cmp-preview-grid">
              ${linkedCmp.map(cm => `
                <button type="button" class="cmp-mini" data-nav="#/cmp/${cm.id}">
                  <span class="cmp-mini-tag">${esc(cm.left.tag.split("·")[0].trim())} vs ${esc(cm.right.tag.split("·")[0].trim())}</span>
                  <span class="cmp-mini-t">${esc(cm.title)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="law-pills-wrap">
          <div class="sec-hdr"><span>ΕΠΑΛΗΘΕΥΜΕΝΕΣ ΔΙΑΤΑΞΕΙΣ (ΠΑΤΑ ΓΙΑ ΑΥΤΟΥΣΙΟ ΦΕΚ)</span></div>
          <div class="law-pills">${lawPillsHTML(c.legal)}</div>
        </div>

        ${bridgesHTML ? `<div class="bridge-row">${bridgesHTML}</div>` : ""}

        ${linkedSee.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΣΥΝΑΦΗ ΠΕΡΙΣΤΑΤΙΚΑ</span></div>
            <div class="sc-list">${linkedSee.map(scenarioRowHTML).join("")}</div>
          </div>
        ` : ""}
      </article>
    `;
  }

  /* ==================== 4. QUICK CHECK VIEW (#/q/:scene/:tab/:idx) ==================== */

  function renderQuickView(sceneKey, tabKey, optIdx) {
    const scenes = (QUICK.scenes || []).map(([id, label, sub]) => ({ id, label, sub }));
    const doubts = QUICK.doubts || [];
    const cells = QUICK.cells || {};
    const sc = scenes.some(s => s.id === sceneKey) ? sceneKey : (scenes[0] ? scenes[0].id : "episodes");
    const tb = doubts.some(d => d[0] === tabKey) ? tabKey : "piano";
    const tabObj = cells[`${sc}|${tb}`] || { q: "", opts: [] };
    const opts = tabObj.opts || [];
    const selIdx = typeof optIdx === "number" && optIdx >= 0 && optIdx < opts.length ? optIdx : 0;
    const opt = opts[selIdx];

    return `
      <section class="view-wrap">
        <div class="view-top">
          <button type="button" class="back-btn" data-nav="#/">← Αρχική</button>
          <div class="view-title">
            <h1>ΓΡΗΓΟΡΟΣ ΕΛΕΓΧΟΣ ΠΕΔΙΟΥ</h1>
            <div class="view-sub">1 πάτημα για ξεκάθαρο ΝΑΙ / ΟΧΙ / ΟΡΙΟ</div>
          </div>
        </div>

        <div class="scene-pills">
          ${scenes.map(s => `<button type="button" class="spill ${s.id === sc ? "active" : ""}" data-nav="#/q/${s.id}/${tb}">${esc(s.label)}</button>`).join("")}
        </div>

        <div class="tab-bar">
          ${doubts.map(([key, label]) => `<button type="button" class="tb-btn ${key === tb ? "active" : ""}" data-nav="#/q/${sc}/${key}">${esc(label)}</button>`).join("")}
        </div>

        <div class="q-question">${esc(tabObj.q)}</div>

        <div class="q-options">
          ${opts.map((o, i) => `
            <button type="button" class="q-opt ${i === selIdx ? "active" : ""}" data-nav="#/q/${sc}/${tb}/${i}">
              <span class="q-verdict ${verdictTone(o.v)}">${esc(o.v)}</span>
              <span class="q-opt-t">${esc(o.label)}</span>
            </button>
          `).join("")}
        </div>

        ${opt ? `
          <div class="q-answer">
            <div class="qa-head ${verdictTone(opt.v)}">${esc(opt.v)}</div>
            <div class="qa-line">${esc(opt.line)}</div>
            ${opt.limit ? `<div class="qa-row qa-limit"><strong>ΟΡΙΟ / ΠΑΓΙΔΑ:</strong> ${esc(opt.limit)}</div>` : ""}
            ${opt.notify ? `<div class="qa-row"><strong>ΕΙΔΟΠΟΙΩ:</strong> ${esc(opt.notify)}</div>` : ""}
            ${opt.disc ? `<div class="qa-row"><strong>ΔΙΑΦΟΡΑ / ΔΙΑΚΡΙΣΗ:</strong> ${esc(opt.disc)}</div>` : ""}
            ${opt.legal && opt.legal.length ? `
              <div class="law-pills" style="margin-top:10px">${lawPillsHTML(opt.legal)}</div>
            ` : ""}
          </div>
        ` : ""}
      </section>
    `;
  }

  /* ==================== 5. COMPARISONS VIEW (#/cmp & #/cmp/:id) ==================== */

  function renderComparisonCard(c) {
    return `
      <article class="cmp-card" id="cmp-${esc(c.id)}">
        <h2 class="cmp-title">${esc(c.title)}</h2>
        <div class="cmp-cols">
          <div class="cmp-col tone-box-${esc(c.left.tone)}">
            <div class="cmp-col-tag">${esc(c.left.tag)}</div>
            <ul>${c.left.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
          </div>
          <div class="cmp-col tone-box-${esc(c.right.tone)}">
            <div class="cmp-col-tag">${esc(c.right.tag)}</div>
            <ul>${c.right.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
          </div>
        </div>
        ${c.footer ? `<div class="cmp-foot">${esc(c.footer)}</div>` : ""}
      </article>
    `;
  }

  function renderComparisons(focusId) {
    const list = focusId && COMPARE_MAP[focusId]
      ? [COMPARE_MAP[focusId]].concat(COMPARISONS.filter(c => c.id !== focusId))
      : COMPARISONS;
    const dich = (QUICK && QUICK.dich) || [];
    return `
      <section class="view-wrap">
        <div class="view-top">
          <button type="button" class="back-btn" data-nav="#/">← Αρχική</button>
          <div class="view-title">
            <h1>ΣΥΓΚΡΙΣΕΙΣ «ΑΥΤΟ Ή ΕΚΕΙΝΟ;»</h1>
            <div class="view-sub">12 ζεύγη υψηλού ρίσκου + 10 διακρίσεις πεδίου</div>
          </div>
        </div>
        <div class="cmp-list">
          ${list.map(c => renderComparisonCard(c)).join("")}
        </div>
        ${dich.length ? `
          <div class="sec-block">
            <div class="sec-hdr"><span>ΕΠΙΠΛΕΟΝ 10 ΓΡΗΓΟΡΕΣ ΔΙΑΚΡΙΣΕΙΣ ΠΕΔΙΟΥ</span></div>
            <div class="cmp-list">
              ${dich.map(d => `
                <article class="cmp-card">
                  <h2 class="cmp-title">${esc(d.t)}</h2>
                  <div class="cmp-cols">
                    <div class="cmp-col tone-box-amber">
                      <div class="cmp-col-tag">${esc(d.a.when)}</div>
                      <p style="margin:0;font-size:0.92em;line-height:1.45">${esc(d.a.then)}</p>
                    </div>
                    <div class="cmp-col tone-box-red">
                      <div class="cmp-col-tag">${esc(d.b.when)}</div>
                      <p style="margin:0;font-size:0.92em;line-height:1.45">${esc(d.b.then)}</p>
                    </div>
                  </div>
                </article>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </section>
    `;
  }

  /* ==================== 6. REFERENCE LIBRARY (#/lib/:tab) ==================== */

  let libFilter = "";
  let libLawStatus = "all";

  function renderLibrary(tab) {
    const t = ["fines", "poines", "law", "open", "gloss"].includes(tab) ? tab : "fines";
    const nf = Search.norm(libFilter);

    let bodyHTML = "";
    if (t === "fines") {
      const list = FINES.filter(f => !nf || Search.norm(f.case + " " + f.source + " " + (f.note || "")).includes(nf));
      bodyHTML = `<div class="lib-list">${list.map(f => `
        <div class="pen-card pen-fine">
          <div class="pen-top">
            <span class="pen-tag pen-tag-fine">${f.amountEuro != null ? esc(money(f.amountEuro)) : "ΠΡΟΣΤΙΜΟ"}</span>
            <strong>${esc(f.case)}</strong>
          </div>
          <div class="pen-body">
            ${f.per ? `<span><strong>Κλιμάκωση:</strong> ${esc(f.per)}</span>` : ""}
            ${f.authority ? `<span><strong>Αρχή:</strong> ${esc(f.authority)}</span>` : ""}
            ${formatDeadline(f.deadline) ? `<span><strong>Προθεσμία:</strong> ${esc(formatDeadline(f.deadline))}</span>` : ""}
            ${f.remedy ? `<span><strong>Ένδικο:</strong> ${esc(f.remedy)}</span>` : ""}
            ${f.adminMeasure ? `<span><strong>Μέτρο:</strong> ${esc(f.adminMeasure)}</span>` : ""}
          </div>
          ${f.note ? `<div class="pen-note">${esc(f.note)}</div>` : ""}
          ${f.legal ? `<div class="law-pills" style="margin-top:6px">${lawPillsHTML(f.legal)}</div>` : ""}
        </div>
      `).join("") || '<div class="muted">Κανένα αποτέλεσμα.</div>'}</div>`;
    } else if (t === "poines") {
      const list = POINES.filter(p => !nf || Search.norm(p.offense + " " + (p.dioxi || "") + " " + (p.note || "")).includes(nf));
      bodyHTML = `<div class="lib-list">${list.map(p => `
        <div class="pen-card pen-poine">
          <div class="pen-top">
            <span class="pen-tag">${esc(p.eidos || "ΠΟΙΝΗ")}</span>
            <strong>${esc(p.offense)}</strong>
          </div>
          <div class="pen-body">
            ${p.filakisi ? `<span><strong>Στέρηση:</strong> ${esc(p.filakisi)}</span>` : ""}
            ${formatXrimatiki(p.xrimatikiEuro) ? `<span><strong>Χρηματική:</strong> ${esc(formatXrimatiki(p.xrimatikiEuro))}</span>` : ""}
            ${formatMonades(p.imerisiesMonades) ? `<span><strong>Μονάδες:</strong> ${esc(formatMonades(p.imerisiesMonades))}</span>` : ""}
            ${p.dioxi ? `<span><strong>Δίωξη:</strong> ${esc(p.dioxi)}</span>` : ""}
            ${p.adminMeasure ? `<span><strong>Μέτρο:</strong> ${esc(p.adminMeasure)}</span>` : ""}
          </div>
          ${p.note ? `<div class="pen-note">${esc(p.note)}</div>` : ""}
          ${p.legal ? `<div class="law-pills" style="margin-top:6px">${lawPillsHTML(p.legal)}</div>` : ""}
        </div>
      `).join("") || '<div class="muted">Κανένα αποτέλεσμα.</div>'}</div>`;
    } else if (t === "law") {
      const entries = Object.entries(LEGAL_INDEX).filter(([id, l]) => {
        if (libLawStatus === "verified" && !(l.hasVerbatim || l.status === "verified")) return false;
        if (!nf) return true;
        return Search.norm(`${id} ${l.law || ""} ${l.art || ""} ${l.title || ""} ${l.plain || ""} ${l.source || ""}`).includes(nf);
      });
      const verCount = Object.values(LEGAL_INDEX).filter(x => x.hasVerbatim || x.status === "verified").length;
      bodyHTML = `
        <div class="filter-bar" style="margin-bottom:10px">
          <button type="button" class="fchip ${libLawStatus === "all" ? "active" : ""}" data-lawstatus="all">Όλες (${Object.keys(LEGAL_INDEX).length})</button>
          <button type="button" class="fchip ${libLawStatus === "verified" ? "active" : ""}" data-lawstatus="verified">Μόνο με αυτούσιο ΦΕΚ (${verCount})</button>
        </div>
        <div class="sc-list">
          ${entries.map(([id, l]) => `
            <div class="sc-row" data-law="${esc(id)}">
              <div class="sc-row-main">
                <div class="sc-row-title">${esc(l.law || "")} ${esc(l.art || "")}${l.title ? ` — ${esc(l.title)}` : ""}</div>
                <div class="sc-row-sub">${esc(l.source || "")}</div>
              </div>
              <span class="bdg ${(l.hasVerbatim || l.status === "verified") ? "tone-teal" : "tone-slate"}">${(l.hasVerbatim || l.status === "verified") ? "ΦΕΚ ✓" : "Πλαίσιο"}</span>
            </div>
          `).join("") || '<div class="muted">Κανένα αποτέλεσμα.</div>'}
        </div>
      `;
    } else if (t === "open") {
      const list = OPEN_ITEMS.filter(o => !nf || Search.norm((o.case || "") + " " + (o.fieldRule || "") + " " + (o.why || "")).includes(nf));
      bodyHTML = `<div class="lib-list">${list.map(o => `
        <div class="safe-open" style="margin:0">
          <div class="so-hdr">${esc(o.case)}</div>
          <p>${esc(o.fieldRule)}</p>
          ${o.why ? `<p class="muted" style="margin-top:4px"><em>Σημείωση ελέγχου: ${esc(o.why)}</em></p>` : ""}
          ${o.legal ? `<div class="law-pills" style="margin-top:6px">${lawPillsHTML(o.legal)}</div>` : ""}
        </div>
      `).join("") || '<div class="muted">Κανένα αποτέλεσμα.</div>'}</div>`;
    } else if (t === "gloss") {
      const list = GLOSSARY.filter(g => !nf || Search.norm(g.term + " " + g.def).includes(nf));
      bodyHTML = `<div class="lib-list">${list.map(g => `
        <div class="gloss-card">
          <h3>${esc(g.term)}</h3>
          <p>${esc(g.def)}</p>
        </div>
      `).join("")}</div>`;
    }

    const tabs = [
      { id: "fines", label: `Πρόστιμα (${FINES.length})` },
      { id: "poines", label: `Ποινές (${POINES.length})` },
      { id: "law", label: `Νόμοι/ΦΕΚ (${Object.keys(LEGAL_INDEX).length})` },
      { id: "open", label: `Ανοιχτά (${OPEN_ITEMS.length})` },
      { id: "gloss", label: "Γλωσσάρι" }
    ];

    return `
      <section class="view-wrap">
        <div class="view-top">
          <button type="button" class="back-btn" data-nav="#/">← Αρχική</button>
          <div class="view-title">
            <h1>ΒΙΒΛΙΟΘΗΚΗ & ΦΕΚ</h1>
            <div class="view-sub">Δεδομένα ${esc(META.dataVersion)} · Αυτόματοι έλεγχοι ΦΕΚ</div>
          </div>
        </div>

        <div class="tab-bar tab-scroll">
          ${tabs.map(x => `<button type="button" class="tb-btn ${x.id === t ? "active" : ""}" data-nav="#/lib/${x.id}">${esc(x.label)}</button>`).join("")}
        </div>

        <div class="search-box" style="margin:10px 0">
          <span class="search-ico" aria-hidden="true">⌕</span>
          <input id="libSearch" type="search" value="${esc(libFilter)}" placeholder="Φίλτρο στη λίστα…" />
          ${libFilter ? `<button type="button" id="libSearchClear" class="search-clear" aria-label="Καθαρισμός">✕</button>` : ""}
        </div>

        ${bodyHTML}
      </section>
    `;
  }

  /* ==================== 7. SETTINGS VIEW (#/settings) ==================== */

  function renderSettings() {
    const p = S.get();
    const qh = window.MNIM_QUIET_HOURS ? window.MNIM_QUIET_HOURS.compute(new Date()) : null;

    return `
      <section class="view-wrap">
        <div class="view-top">
          <button type="button" class="back-btn" data-nav="#/">← Αρχική</button>
          <div class="view-title">
            <h1>ΡΥΘΜΙΣΕΙΣ ΒΑΡΔΙΑΣ</h1>
            <div class="view-sub">Προσαρμογή Α.Τ., τηλεφώνων & εμφάνισης</div>
          </div>
        </div>

        <form id="settingsForm" class="set-form">
          <div class="set-group">
            <h2>Εμφάνιση & Αναγνωσιμότητα</h2>
            <label class="set-lbl">Θέμα οθόνης</label>
            <div class="theme-btns">
              <button type="button" class="tbtn ${p.theme === "field" ? "active" : ""}" data-settheme="field">ΠΕΔΙΟ (Σκούρο Navy)</button>
              <button type="button" class="tbtn ${p.theme === "stealth" ? "active" : ""}" data-settheme="stealth">ΣΚΟΤΕΙΝΟ (OLED)</button>
              <button type="button" class="tbtn ${p.theme === "day" ? "active" : ""}" data-settheme="day">ΗΜΕΡΑ (Φως ημέρας)</button>
            </div>
            <label class="set-toggle">
              <input type="checkbox" id="setLargeText" ${p.largeText ? "checked" : ""} />
              <span>Μεγάλα γράμματα (A+) για ανάγνωση εν κινήσει</span>
            </label>
          </div>

          <div class="set-group">
            <h2>Τηλέφωνα Υπηρεσίας (κάτω μπάρα κλήσης)</h2>
            <label class="set-field"><span>Ονομασία Α.Τ.</span>
              <input id="setStation" type="text" value="${esc(p.station)}" />
            </label>
            <label class="set-field"><span>Αξιωματικός Υπηρεσίας</span>
              <input id="setAxyp" type="tel" value="${esc(p.phones.axyp)}" placeholder="π.χ. 2310029460" />
            </label>
            <label class="set-field"><span>Εισαγγελέας Υπηρεσίας (προαιρετικό)</span>
              <input id="setEis" type="tel" value="${esc(p.phones.eisaggeleas)}" placeholder="Κενό = κρύβεται από τη μπάρα" />
            </label>
            <label class="set-field"><span>ΕΚΑΒ</span>
              <input id="setEkab" type="tel" value="${esc(p.phones.ekab)}" />
            </label>
            <label class="set-field"><span>Άμεση Δράση</span>
              <input id="setAmesi" type="tel" value="${esc(p.phones.amesi)}" />
            </label>
            <div class="set-actions">
              <button type="submit" class="btn-primary">Αποθήκευση</button>
              <button type="button" class="btn-ghost" id="resetSettingsBtn">Επαναφορά προεπιλογών</button>
            </div>
          </div>

          <div class="set-group">
            <h2>Δεδομένα & Μνήμη</h2>
            ${qh ? `<div class="muted" style="margin-bottom:8px">Αυτή τη στιγμή: <strong>${esc(qh.season)}</strong> · Ησυχία ${qh.inQuiet ? "ΕΝΕΡΓΗ" : "ανενεργή"} (${qh.hoursLabel}) · Νυχτερινή έρευνα ${qh.nightLabel}</div>` : ""}
            <button type="button" class="btn-ghost" id="clearHistoryBtn">Καθαρισμός καρφιτσωμένων & προσφάτων</button>
          </div>

          <div class="set-group set-disclaimer">
            <h2>Αποποίηση ευθύνης</h2>
            <p>Το «Μνημόνιο Τσέπης» είναι προσωπικό επιχειρησιακό βοήθημα γρήγορης ανάκλησης για περιπολικό. Δεν αποτελεί επίσημη οδηγία της Ελληνικής Αστυνομίας και δεν υποκαθιστά τον νόμο, τις υπηρεσιακές διαταγές ή την καθοδήγηση Αξιωματικού Υπηρεσίας / Εισαγγελέα. Σε κάθε αμφιβολία επικοινωνείτε άμεσα με τον Αξιωματικό Υπηρεσίας.</p>
          </div>
        </form>
      </section>
    `;
  }

  /* ==================== INLINE SEARCH RENDERING ==================== */

  function renderSearchResults(raw) {
    const box = document.getElementById("homeSearchResults");
    const clr = document.getElementById("homeSearchClear");
    if (!box) return;
    if (clr) clr.classList.toggle("hidden", !raw.trim());

    if (!raw.trim()) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    const hits = Search.query(raw, 14);
    if (!hits.length) {
      box.innerHTML = `<div class="sr-empty">Δεν βρέθηκε ακριβής αντιστοιχία για «${esc(raw)}». Δοκίμασε λέξη-κλειδί (π.χ. <em>καυγάς, φτύσιμο, σφράγιση, κάπνισμα, chip, δάγκωμα, 309, 167</em>).</div>`;
      box.classList.remove("hidden");
      return;
    }

    const kindLabel = {
      scenario: "ΚΑΡΤΑ",
      compare: "ΣΥΓΚΡΙΣΗ",
      quick: "ΕΛΕΓΧΟΣ",
      fine: "ΠΡΟΣΤΙΜΟ",
      poine: "ΠΟΙΝΗ",
      law: "ΦΕΚ"
    };

    box.innerHTML = hits.map(h => {
      let nav = "";
      let extraAttr = "";
      if (h.kind === "scenario") nav = `#/c/${h.id}`;
      else if (h.kind === "compare") nav = `#/cmp/${h.id}`;
      else if (h.kind === "quick") nav = `#/q/${h.id}`;
      else if (h.kind === "fine") nav = `#/lib/fines`;
      else if (h.kind === "poine") nav = `#/lib/poines`;
      else if (h.kind === "law") { nav = `#/lib/law`; extraAttr = `data-law="${esc(h.id)}"`; }

      return `
        <button type="button" class="sr-item" ${extraAttr ? extraAttr : `data-nav="${esc(nav)}"`}>
          <span class="sr-kind sr-k-${h.kind}">${kindLabel[h.kind] || "ΕΓΓΡ"}</span>
          <span class="sr-main">
            <span class="sr-t">${esc(h.title)}</span>
            <span class="sr-s">${esc(h.sub || "")}</span>
          </span>
          <span class="sr-arr">›</span>
        </button>
      `;
    }).join("");
    box.classList.remove("hidden");
  }

  /* ==================== ROUTER ==================== */

  function parseHash() {
    const raw = (location.hash || "#/").replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean).map(decodeURIComponent);
    return parts;
  }

  function navigate(hash) {
    if (location.hash === hash) {
      render();
    } else {
      location.hash = hash;
    }
  }

  function render() {
    const parts = parseHash();
    const main = appEl();
    if (!main) return;

    let html = "";
    const route = parts[0] || "";

    if (!route) {
      html = renderHome();
    } else if (route === "p" && parts[1]) {
      html = renderPortal(parts[1], parts[2] || "");
    } else if (route === "c" && parts[1]) {
      html = renderCard(parts[1]);
    } else if (route === "q") {
      const optIdx = parts[3] != null ? parseInt(parts[3], 10) : 0;
      html = renderQuickView(parts[1] || "episodes", parts[2] || "piano", isNaN(optIdx) ? 0 : optIdx);
    } else if (route === "cmp") {
      html = renderComparisons(parts[1] || "");
    } else if (route === "lib") {
      html = renderLibrary(parts[1] || "fines");
    } else if (route === "settings") {
      html = renderSettings();
    } else {
      html = renderHome();
    }

    main.innerHTML = html;

    // highlight focused comparison smoothly
    if (route === "cmp" && parts[1]) {
      const target = document.getElementById("cmp-" + parts[1]);
      if (target) target.classList.add("cmp-focus");
    }

    // Scroll top on view change (except lib filter typing)
    if (!window._mnimPreserveScroll) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window._mnimPreserveScroll = false;

    // Wire view-specific inputs
    const hs = document.getElementById("homeSearch");
    if (hs) {
      hs.addEventListener("input", () => renderSearchResults(hs.value));
      const hc = document.getElementById("homeSearchClear");
      if (hc) hc.addEventListener("click", () => { hs.value = ""; renderSearchResults(""); hs.focus(); });
    }

    const ls = document.getElementById("libSearch");
    if (ls) {
      ls.addEventListener("input", () => {
        libFilter = ls.value;
        window._mnimPreserveScroll = true;
        render();
        const el = document.getElementById("libSearch");
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
      const lc = document.getElementById("libSearchClear");
      if (lc) lc.addEventListener("click", () => { libFilter = ""; window._mnimPreserveScroll = true; render(); });
    }

    const sf = document.getElementById("settingsForm");
    if (sf) {
      sf.addEventListener("submit", (e) => {
        e.preventDefault();
        S.update({
          station: document.getElementById("setStation").value,
          phones: {
            axyp: document.getElementById("setAxyp").value,
            eisaggeleas: document.getElementById("setEis").value,
            ekab: document.getElementById("setEkab").value,
            amesi: document.getElementById("setAmesi").value
          }
        });
        showToast("✓ Οι ρυθμίσεις αποθηκεύτηκαν");
      });
      const lt = document.getElementById("setLargeText");
      if (lt) lt.addEventListener("change", () => S.toggleLargeText());
      const rs = document.getElementById("resetSettingsBtn");
      if (rs) rs.addEventListener("click", () => { S.reset(); render(); showToast("Επαναφορά προεπιλογών"); });
      const ch = document.getElementById("clearHistoryBtn");
      if (ch) ch.addEventListener("click", () => { S.clearHistory(); showToast("Καθαρίστηκαν καρφιτσωμένα & πρόσφατα"); });
    }
  }

  /* ==================== GLOBAL DELEGATED EVENTS ==================== */

  function bindEvents() {
    document.addEventListener("click", (e) => {
      // Law modal trigger
      const lawBtn = e.target.closest("[data-law]");
      if (lawBtn) {
        e.stopPropagation();
        openLawModal(lawBtn.getAttribute("data-law"));
        return;
      }

      // Pin toggle
      const pinBtn = e.target.closest("[data-pin]");
      if (pinBtn) {
        e.stopPropagation();
        const id = pinBtn.getAttribute("data-pin");
        const nowPinned = S.togglePin(id);
        pinBtn.classList.toggle("is-pinned", nowPinned);
        if (pinBtn.classList.contains("pin-btn")) {
          pinBtn.textContent = nowPinned ? "★" : "☆";
        } else {
          pinBtn.textContent = nowPinned ? "★ Καρφιτσωμένο" : "☆ Καρφίτσωμα";
        }
        showToast(nowPinned ? "★ Καρφιτσωμένο στην αρχική" : "Αφαιρέθηκε από καρφιτσωμένα");
        if (!parseHash().length) render();
        return;
      }

      // Copy report points
      const copyBtn = e.target.closest("[data-copy]");
      if (copyBtn) {
        copyText(copyBtn.getAttribute("data-copy"), copyBtn);
        return;
      }

      // Quick search chip
      const qchip = e.target.closest("[data-q]");
      if (qchip) {
        const hs = document.getElementById("homeSearch");
        if (hs) {
          hs.value = qchip.getAttribute("data-q");
          renderSearchResults(hs.value);
          hs.focus();
        }
        return;
      }

      // Portal group filter
      const pg = e.target.closest("[data-pgroup]");
      if (pg) {
        const [pid, grp] = pg.getAttribute("data-pgroup").split("|");
        window._mnimPreserveScroll = true;
        navigate(grp ? `#/p/${pid}/${encodeURIComponent(grp)}` : `#/p/${pid}`);
        return;
      }

      // Law status filter
      const ls = e.target.closest("[data-lawstatus]");
      if (ls) {
        libLawStatus = ls.getAttribute("data-lawstatus");
        window._mnimPreserveScroll = true;
        render();
        return;
      }

      // Settings theme buttons
      const st = e.target.closest("[data-settheme]");
      if (st) {
        S.update({ theme: st.getAttribute("data-settheme") });
        window._mnimPreserveScroll = true;
        render();
        return;
      }

      // Navigation elements
      const navEl = e.target.closest("[data-nav]");
      if (navEl) {
        navigate(navEl.getAttribute("data-nav"));
        return;
      }
    });

    // Header controls
    const btnHome = document.getElementById("hdrBrandBtn");
    if (btnHome) btnHome.addEventListener("click", () => navigate("#/"));
    const btnTheme = document.getElementById("btnTheme");
    if (btnTheme) btnTheme.addEventListener("click", () => {
      const t = S.cycleTheme();
      const names = { field: "Θέμα ΠΕΔΙΟ", stealth: "Θέμα ΣΚΟΤΕΙΝΟ", day: "Θέμα ΗΜΕΡΑ" };
      showToast(names[t] || t);
      if (parseHash()[0] === "settings") render();
    });
    const btnSize = document.getElementById("btnSize");
    if (btnSize) btnSize.addEventListener("click", () => {
      const lg = S.toggleLargeText();
      showToast(lg ? "Μεγάλα γράμματα (A+)" : "Κανονικά γράμματα");
      if (parseHash()[0] === "settings") render();
    });
    const btnSet = document.getElementById("btnSettings");
    if (btnSet) btnSet.addEventListener("click", () => navigate("#/settings"));
    const btnHomeBar = document.getElementById("cbHomeBtn");
    if (btnHomeBar) btnHomeBar.addEventListener("click", () => navigate("#/"));

    // Law modal close
    const lmClose = document.getElementById("lawModalClose");
    if (lmClose) lmClose.addEventListener("click", closeLawModal);
    const lm = document.getElementById("lawModal");
    if (lm) lm.addEventListener("click", (e) => { if (e.target === lm) closeLawModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLawModal(); });

    window.addEventListener("hashchange", render);
  }

  /* ==================== SERVICE WORKER & INIT ==================== */

  function initSW() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      const showUpdate = (worker) => {
        const bar = document.getElementById("updBar");
        const btn = document.getElementById("updBtn");
        if (!bar || !btn) return;
        bar.classList.add("show");
        btn.onclick = () => {
          if (worker) worker.postMessage("SKIP_WAITING");
          bar.classList.remove("show");
        };
      };
      if (reg.waiting) showUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdate(nw);
        });
      });
    }).catch(() => {});

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      location.reload();
    });
  }

  function init() {
    S.applyToDOM();
    updateLiveStatus();
    setInterval(updateLiveStatus, 60000);
    bindEvents();
    render();
    initSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
