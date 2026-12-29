/* Μνημόνιο Τσέπης v2 — js/search.js
   Μηχανή αναζήτησης «γλώσσας δρόμου» — χωρίς τόνους, ανθεκτική σε λατινικά/ελληνικά & συνώνυμα πεδίου. */

window.MNIM_Search = (function () {
  function norm(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ς/g, "σ")
      .replace(/[·•\-–—_/.,;:()«»"']/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const SYNONYMS = {
    "308": ["απλη σωματικη βλαβη", "καυγας", "μωλωπες"],
    "309": ["επικινδυνη σωματικη βλαβη", "καυγας"],
    "310": ["βαρια σωματικη βλαβη", "καθειρξη"],
    "311": ["θανατηφορα", "θανατος"],
    "312": ["ανηλικος", "αδυναμων"],
    "313": ["συμπλοκη"],
    "314": ["αμελεια", "τροχαιο"],
    "315": ["315α", "υπαλληλος", "αστυνομικος"],
    "315a": ["315α", "φτυσιμο", "αστυνομικος"],
    "330": ["παρανομη βια", "γαμος"],
    "333": ["απειλη", "stalking"],
    "361": ["εξυβριση", "φτυσιμο"],
    "363": ["συκοφαντικη", "δυσφημηση"],
    "167": ["βια κατα αστυνομικου", "αντισταση"],
    "168": ["νοσοκομειο", "εκαβ", "σχολειο"],
    "169": ["απειθεια"],
    "169a": ["169α", "περιοριστικοι οροι"],
    "189": ["διαταραξη", "πληθος"],
    "242": ["αυτοφωρο"],
    "256": ["νυχτερινη ερευνα", "κατοικια"],
    "275": ["εγκληση", "συλληψη"],
    "99b": ["99β", "γονεας", "ανηλικος"],
    "1532": ["απομακρυνση παιδιου", "εισαγγελεας"],
    "stalking": ["καταδιωξη", "παρενοχληση", "μηνυματα"],
    "hit and run": ["εγκαταλειψη", "τροχαιο"],
    "airbnb": ["τουριστικο καταλυμα", "παρτι", "θορυβος"],
    "db": ["ντεσιμπελ", "ηχοσταθμη", "100", "80", "30"],
    "chip": ["σημανση", "εμζσ"],
    "τσιπ": ["chip", "σημανση"],
    "φολες": ["δηλητηρια", "κακοποιηση", "φονος"],
    "panic": ["panic button", "ενδοοικογενειακη"],
    "opi": ["οπυ", "οπ ι", "οπi", "πνευματικη ιδιοκτησια"],
    "ope": ["οπυ", "οπ ι", "οπi", "πνευματικη ιδιοκτησια"],
    "οππ": ["οπυ", "οπ ι", "οπi", "πνευματικη ιδιοκτησια"],
    "οπι": ["οπυ", "οπ ι", "οπi", "πνευματικη ιδιοκτησια"],
    "οπε": ["οπυ", "οπ ι", "οπi", "πνευματικη ιδιοκτησια"]
  };

  let cache = null;

  function buildIndex() {
    if (cache) return cache;
    const items = [];
    const scenarios = window.MNIM_SCENARIOS || [];
    const comparisons = window.MNIM_COMPARISONS || [];
    const fines = window.MNIM_FINES || [];
    const poines = window.MNIM_POINES || [];
    const legal = window.MNIM_LEGAL_INDEX || {};
    const quick = window.MNIM_QUICK || {};
    const quickCells = quick.cells || {};

    for (const s of scenarios) {
      items.push({
        kind: "scenario",
        id: s.id,
        portal: s.portal,
        group: s.group,
        title: s.title,
        sub: s.badge ? `${s.badge.label} · ${s.badge.arrestLabel}` : s.group,
        badge: s.badge,
        titleN: norm(s.title),
        aliasN: norm((s.aliases || []).join(" ") + " " + (s.group || "") + " " + s.id),
        bodyN: norm([s.doNow, s.redLine, s.keyNumbers, s.arrestRule, s.notify].filter(Boolean).join(" "))
      });
    }

    for (const c of comparisons) {
      items.push({
        kind: "compare",
        id: c.id,
        title: c.title,
        sub: "Σύγκριση «Αυτό ή Εκείνο;»",
        titleN: norm(c.title),
        aliasN: norm((c.aliases || []).join(" ") + " " + c.id),
        bodyN: norm(c.footer + " " + c.left.points.join(" ") + " " + c.right.points.join(" "))
      });
    }

    for (const cellKey of Object.keys(quickCells)) {
      const [sceneKey, tabKey] = cellKey.split("|");
      const t = quickCells[cellKey];
      const opts = (t && t.opts) || [];
      for (let i = 0; i < opts.length; i++) {
        const o = opts[i];
        items.push({
          kind: "quick",
          id: `${sceneKey}/${tabKey}/${i}`,
          sceneKey,
          tabKey,
          optIdx: i,
          title: `${o.label} (${t.q})`,
          sub: `Γρήγορος έλεγχος · ${o.v}`,
          titleN: norm(o.label + " " + t.q),
          aliasN: norm(sceneKey + " " + tabKey + " " + o.v),
          bodyN: norm([o.line, o.limit, o.notify, o.disc].filter(Boolean).join(" "))
        });
      }
    }

    for (const f of fines) {
      const dlStr = f.deadline && typeof f.deadline === "object"
        ? (f.deadline.n != null ? `${f.deadline.n} ${f.deadline.eidos || "ημέρες"}` : (f.deadline.eidos || ""))
        : String(f.deadline || "");
      const amtStr = f.amountEuro == null
        ? "Πρόστιμο"
        : typeof f.amountEuro === "object"
          ? `${f.amountEuro.min != null ? f.amountEuro.min.toLocaleString("el-GR") : ""}–${f.amountEuro.max != null ? f.amountEuro.max.toLocaleString("el-GR") + " €" : ""}`
          : f.amountEuro.toLocaleString("el-GR") + " €";
      items.push({
        kind: "fine",
        id: f.id,
        title: f.case,
        sub: `${amtStr}${dlStr ? " · " + dlStr : ""}`,
        titleN: norm(f.case),
        aliasN: norm(f.id + " " + (f.source || "") + " " + (f.authority || "")),
        bodyN: norm([f.note, f.remedy, f.adminMeasure, f.per].filter(Boolean).join(" "))
      });
    }

    for (const p of poines) {
      const xr = p.xrimatikiEuro && typeof p.xrimatikiEuro === "object"
        ? [p.xrimatikiEuro.min, p.xrimatikiEuro.max].filter(x => x != null).join(" ")
        : String(p.xrimatikiEuro || "");
      items.push({
        kind: "poine",
        id: p.id,
        title: p.offense,
        sub: `${p.eidos || "Ποινή"} · ${p.filakisi || ""}`,
        titleN: norm(p.offense),
        aliasN: norm(p.id + " " + (p.dioxi || "") + " " + (p.adminMeasure || "")),
        bodyN: norm([xr, p.adminMeasure, p.note].filter(Boolean).join(" "))
      });
    }

    for (const [lid, l] of Object.entries(legal)) {
      items.push({
        kind: "law",
        id: lid,
        title: `${l.law || ""} ${l.art || ""} ${l.title || ""}`.trim(),
        sub: `${l.title || ""}${l.hasVerbatim ? " · Αυτόσιο ΦΕΚ" : ""}`,
        titleN: norm(`${l.law || ""} ${l.art || ""} ${l.title || ""} ${lid}`),
        aliasN: norm(lid + " " + (l.chunk || "") + " " + (l.source || "")),
        bodyN: norm((l.title || "") + " " + (l.plain || ""))
      });
    }

    cache = items;
    return cache;
  }

  function expandQuery(raw) {
    const q = norm(raw);
    if (!q) return { q: "", tokens: [], extras: [] };
    const tokens = q.split(" ").filter(Boolean);
    const extras = [];
    if (SYNONYMS[q]) extras.push(...SYNONYMS[q]);
    for (const tk of tokens) {
      if (SYNONYMS[tk]) extras.push(...SYNONYMS[tk]);
    }
    return { q, tokens, extras: extras.map(norm) };
  }

  function scoreItem(it, parsed) {
    const { q, tokens, extras } = parsed;
    let score = 0;

    if (it.titleN === q) score += 120;
    else if (it.titleN.startsWith(q)) score += 85;
    else if (it.titleN.includes(q)) score += 65;

    if (it.aliasN.includes(q)) score += 70;
    if (it.bodyN.includes(q)) score += 30;

    for (const ex of extras) {
      if (ex && (it.titleN.includes(ex) || it.aliasN.includes(ex))) score += 45;
    }

    if (tokens.length > 1) {
      let matched = 0;
      for (const tk of tokens) {
        if (it.titleN.includes(tk)) { score += 28; matched++; }
        else if (it.aliasN.includes(tk)) { score += 24; matched++; }
        else if (it.bodyN.includes(tk)) { score += 10; matched++; }
      }
      if (matched === tokens.length) score += 25;
    }

    if (score > 0) {
      if (it.kind === "scenario") score *= 1.35;
      else if (it.kind === "compare") score *= 1.25;
      else if (it.kind === "quick") score *= 1.05;
    }
    return score;
  }

  function query(raw, limit) {
    const parsed = expandQuery(raw);
    if (!parsed.q) return [];
    const idx = buildIndex();
    const scored = [];
    for (const it of idx) {
      const sc = scoreItem(it, parsed);
      if (sc >= 20) scored.push({ it, sc });
    }
    scored.sort((a, b) => b.sc - a.sc);
    return scored.slice(0, limit || 18).map(x => x.it);
  }

  return { norm, query };
})();
