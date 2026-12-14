/* ============================================================
   Lezza MT Intelligence 2026 — core runtime
   Config · state · formatting · source loading · UI primitives
   ============================================================ */
(function () {
  "use strict";

  var CORE = {};

  CORE.config = {
    cutoff: "2026-12-10",
    cutoffLabel: "10 Dec 2026",
    reportYear: 2026,
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    monthsId: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
    mainSheetId: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo",
    spgSheetId: "18fTd6PLLoRcOcRHrJGUKDBEap8xdbebqZFL95GoNO1I",
    sheets: {
      mt: { id: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo", sheet: "Monitoring MT", range: "A3:I" },
      sheet2: { id: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo", sheet: "Sheet2", range: "B2:S" },
      data2025: { id: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo", sheet: "Data 2025", range: "A2:O" },
      budget: { id: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo", sheet: "Budget", range: "B2:AD" },
      promo: { id: "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo", sheet: "Promo", range: "B1:C" },
      spgCurrent: { id: "18fTd6PLLoRcOcRHrJGUKDBEap8xdbebqZFL95GoNO1I", sheet: "Performa SPG", range: "A3:K" },
      spgNov: { id: "18fTd6PLLoRcOcRHrJGUKDBEap8xdbebqZFL95GoNO1I", sheet: "Copy of Performa SPG Nov", range: "A3:K" }
    },
    routes: {
      overview: { title: "Executive Overview", sub: "Modern Trade performance, promotion investment, and management priorities at a glance" },
      groups: { title: "Customer Group Performance", sub: "Group-level sales, growth, promotion activation, budget absorption, and SPG coverage" },
      outlets: { title: "Customer Outlet Performance", sub: "Outlet-level drilldown with like-for-like growth, trend consistency, and service coverage" },
      monthly: { title: "Monthly Sales Analytics", sub: "2026 monthly trajectory versus prior periods and matched 2025 baseline" },
      promotions: { title: "Trade Promotion & Budget Effectiveness", sub: "Allocation, claims, utilisation, and the limits of measurable promotion ROI" },
      spg: { title: "Event & SPG Monitoring", sub: "SPG deployment, coverage, allocation priorities, and event activity" },
      action: { title: "Management Action Plan", sub: "Prioritised interventions with customer, period, numerical evidence, and recommended action" },
      data: { title: "Data Management", sub: "Source status, monthly uploads, validation, history, and backup / restore" }
    },
    storageKey: "lezza.mt2026.v1",
    spgThresholdDefault: 20000000,
    thresholdsDefault: {
      highGrowth: 5,
      lowGrowth: 0,
      critical: -20,
      materialSales: 50000000,
      minCoverage: 40
    },
    palette: {
      navy: "#122b4d",
      navy2: "#2b4f7d",
      red: "#c8102e",
      green: "#0f7a4f",
      amber: "#a16207",
      blue: "#1d4ed8",
      grey: "#64748b",
      line: "#e3e8ef"
    }
  };

  CORE.state = {
    route: "overview",
    source: "loading",
    sourceNote: "",
    generatedAt: null,
    raw: null,
    data: null,
    loading: true,
    error: null,
    filters: {
      search: "",
      group: "",
      region: "",
      classification: "",
      spg: "",
      account: "",
      budgetRegion: "",
      budgetStatus: ""
    },
    sort: {
      groups: { key: "janNov", dir: "desc" },
      outlets: { key: "janNov", dir: "desc" },
      monthly: { key: "janNov", dir: "desc" },
      consistency: { key: "cv", dir: "desc" },
      promotion: { key: "budget", dir: "desc" },
      spg: { key: "priority", dir: "asc" },
      spgRoster: { key: "mtSales", dir: "desc" },
      events: { key: "start", dir: "desc" },
      action: { key: "priority", dir: "asc" }
    },
    expandedGroups: {},
    outletPage: 1,
    outletPageSize: 50,
    monthlyView: "values",
    consistencyScope: "material",
    spgTab: "recommendations",
    spgScope: "eligible",
    actionPriority: "all",
    actionScope: "all",
    thresholds: null,
    spgThreshold: null,
    local: null,
    uploadDraft: null,
    eventDraft: null,
    lastExport: {},
    toastSeq: 0
  };

  /* ---------------- Utilities ---------------- */
  var U = {};

  U.esc = function (value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  U.norm = function (value) {
    return String(value === null || value === undefined ? "" : value)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  };

  U.clean = function (value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/\s+/g, " ").trim();
  };

  U.num = function (value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return isFinite(value) ? value : null;
    var raw = String(value).trim();
    if (!raw || /^(#n\/a|#ref!|#value!|n\/a|na|-|–|—|\s*)$/i.test(raw)) return null;
    var negative = /^\(.*\)$/.test(raw);
    var cleaned = raw.replace(/[^0-9.,\-]/g, "");
    if (!cleaned) return null;
    if (cleaned.indexOf(",") > -1 && cleaned.indexOf(".") > -1) {
      cleaned = cleaned.replace(/,/g, "");
    } else if (cleaned.indexOf(",") > -1) {
      var parts = cleaned.split(",");
      cleaned = parts.length === 2 && parts[1].length !== 3 ? parts.join(".") : parts.join("");
    }
    var n = Number(cleaned);
    if (!isFinite(n)) return null;
    return negative ? -Math.abs(n) : n;
  };

  U.sum = function (list) {
    return list.reduce(function (acc, v) { return acc + (typeof v === "number" && isFinite(v) ? v : 0); }, 0);
  };

  U.avg = function (list) {
    var vals = list.filter(function (v) { return typeof v === "number" && isFinite(v); });
    return vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null;
  };

  U.pct = function (part, whole) {
    if (part === null || part === undefined || !whole) return null;
    return (part / whole) * 100;
  };

  U.delta = function (current, base) {
    if (current === null || current === undefined || base === null || base === undefined || !base) return null;
    return ((current - base) / Math.abs(base)) * 100;
  };

  U.round = function (value, digits) {
    if (value === null || value === undefined || !isFinite(value)) return null;
    var f = Math.pow(10, digits === undefined ? 1 : digits);
    return Math.round(value * f) / f;
  };

  U.money = function (value, opts) {
    opts = opts || {};
    if (value === null || value === undefined || value === "" || !isFinite(value)) return "—";
    var sign = value < 0 ? "−" : "";
    var abs = Math.abs(value);
    if (opts.full) {
      return sign + "IDR " + abs.toLocaleString("en-US", { maximumFractionDigits: 0 });
    }
    if (abs >= 1000000000000) return sign + "IDR " + (abs / 1000000000000).toFixed(2) + "T";
    if (abs >= 1000000000) return sign + "IDR " + (abs / 1000000000).toFixed(2) + "B";
    if (abs >= 1000000) return sign + "IDR " + (abs / 1000000).toFixed(1) + "M";
    if (abs >= 1000) return sign + "IDR " + (abs / 1000).toFixed(0) + "K";
    return sign + "IDR " + abs.toFixed(0);
  };

  U.moneyShort = function (value) {
    if (value === null || value === undefined || !isFinite(value)) return "—";
    var sign = value < 0 ? "−" : "";
    var abs = Math.abs(value);
    if (abs >= 1000000000) return sign + (abs / 1000000000).toFixed(2) + "B";
    if (abs >= 1000000) return sign + (abs / 1000000).toFixed(1) + "M";
    if (abs >= 1000) return sign + (abs / 1000).toFixed(0) + "K";
    return sign + abs.toFixed(0);
  };

  U.int = function (value) {
    if (value === null || value === undefined || !isFinite(value)) return "—";
    return Math.round(value).toLocaleString("en-US");
  };

  U.pctText = function (value, digits) {
    if (value === null || value === undefined || !isFinite(value)) return "—";
    return (value > 0 ? "+" : "") + value.toFixed(digits === undefined ? 1 : digits) + "%";
  };

  U.pctPlain = function (value, digits) {
    if (value === null || value === undefined || !isFinite(value)) return "—";
    return value.toFixed(digits === undefined ? 1 : digits) + "%";
  };

  U.trendClass = function (value, invert) {
    if (value === null || value === undefined || !isFinite(value) || Math.abs(value) < 0.05) return "flat";
    var positive = invert ? value < 0 : value > 0;
    return positive ? "up" : "down";
  };

  U.trend = function (value, digits) {
    if (value === null || value === undefined || !isFinite(value)) return '<span class="trend flat">—</span>';
    var cls = value > 0.05 ? "up" : value < -0.05 ? "down" : "flat";
    var arrow = cls === "up" ? "▲" : cls === "down" ? "▼" : "■";
    return '<span class="trend ' + cls + '">' + arrow + " " + U.pctText(value, digits) + "</span>";
  };

  U.dateText = function (iso) {
    if (!iso) return "—";
    var d = iso instanceof Date ? iso : new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  };

  U.parseDate = function (value) {
    if (!value) return null;
    var d = value instanceof Date ? value : new Date(value);
    return isNaN(d.getTime()) ? null : d;
  };

  U.todayISO = function () {
    return new Date().toISOString().slice(0, 10);
  };

  U.uid = function (prefix) {
    return (prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  };

  U.debounce = function (fn, wait) {
    var t = null;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 180);
    };
  };

  U.download = function (filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 200);
  };

  U.csvCell = function (value) {
    if (value === null || value === undefined) return "";
    var s = String(value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };

  U.toCSV = function (headers, rows) {
    var lines = [];
    lines.push(headers.map(U.csvCell).join(","));
    rows.forEach(function (row) { lines.push(row.map(U.csvCell).join(",")); });
    return "\uFEFF" + lines.join("\r\n");
  };

  U.toExcelHTML = function (title, headers, rows, meta) {
    var head = headers.map(function (h) { return "<th>" + U.esc(h) + "</th>"; }).join("");
    var body = rows.map(function (row) {
      return "<tr>" + row.map(function (cell) {
        var text = cell === null || cell === undefined ? "" : String(cell);
        var numeric = /^-?[\d.,%−]+$/.test(text) && text !== "";
        return "<td" + (numeric ? ' style="mso-number-format:\\@"' : "") + ">" + U.esc(text) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
      "<head><meta charset=\"utf-8\"><title>" + U.esc(title) + "</title></head><body>" +
      (meta ? "<p>" + U.esc(meta) + "</p>" : "") +
      '<table border="1" cellspacing="0" cellpadding="4"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table>" +
      "</body></html>";
  };

  U.nowStamp = function () {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes());
  };

  U.groupBy = function (list, keyFn) {
    var map = new Map();
    list.forEach(function (item) {
      var key = keyFn(item);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return map;
  };

  U.unique = function (list) {
    return Array.from(new Set(list.filter(Boolean)));
  };

  CORE.utils = U;

  /* ---------------- Local persistence ---------------- */
  var S = {};

  S.defaults = function () {
    return {
      version: 1,
      thresholds: Object.assign({}, CORE.config.thresholdsDefault),
      spgThreshold: CORE.config.spgThresholdDefault,
      uploads: [],
      events: [],
      eventUploads: [],
      settings: { lastRoute: "overview" }
    };
  };

  S.load = function () {
    try {
      var raw = localStorage.getItem(CORE.config.storageKey);
      if (!raw) return S.defaults();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return S.defaults();
      var base = S.defaults();
      return {
        version: 1,
        thresholds: Object.assign(base.thresholds, parsed.thresholds || {}),
        spgThreshold: typeof parsed.spgThreshold === "number" ? parsed.spgThreshold : base.spgThreshold,
        uploads: Array.isArray(parsed.uploads) ? parsed.uploads : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        eventUploads: Array.isArray(parsed.eventUploads) ? parsed.eventUploads : [],
        settings: Object.assign(base.settings, parsed.settings || {})
      };
    } catch (err) {
      return S.defaults();
    }
  };

  S.save = function (local) {
    try {
      localStorage.setItem(CORE.config.storageKey, JSON.stringify(local));
      return true;
    } catch (err) {
      CORE.toast("Local storage is full or unavailable. Remove older uploads before adding more.", "error");
      return false;
    }
  };

  CORE.storage = S;

  /* ---------------- Source loading ---------------- */
  function gvizRows(payload) {
    if (!payload || !payload.table) throw new Error("Invalid gviz payload");
    return (payload.table.rows || []).map(function (row) {
      return (row.c || []).map(function (cell) {
        if (!cell) return null;
        if (cell.v === undefined) return null;
        return cell.v;
      });
    });
  }

  function fetchSheet(spec) {
    return new Promise(function (resolve, reject) {
      var cb = "lzcb_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      var script = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { finish(new Error("Timeout while reading " + spec.sheet)); }, 22000);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      function finish(err, rows) {
        if (done) return;
        done = true;
        cleanup();
        if (err) reject(err); else resolve(rows);
      }
      window[cb] = function (payload) {
        try { finish(null, gvizRows(payload)); } catch (err) { finish(err); }
      };
      script.onerror = function () { finish(new Error("Network error while reading " + spec.sheet)); };
      var url = "https://docs.google.com/spreadsheets/d/" + spec.id + "/gviz/tq?tqx=responseHandler:" + cb +
        "&sheet=" + encodeURIComponent(spec.sheet) + "&range=" + encodeURIComponent(spec.range);
      script.src = url;
      script.async = true;
      document.head.appendChild(script);
    });
  }

  CORE.loadSnapshot = function () {
    if (window.__LEZZA_SNAPSHOT__ && window.__LEZZA_SNAPSHOT__.tables) {
      return Promise.resolve(window.__LEZZA_SNAPSHOT__);
    }
    var candidates = ["data/snapshot.json", "snapshot.json"];
    function attempt(i) {
      return fetch(candidates[i], { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("Snapshot HTTP " + r.status);
        return r.json();
      }).catch(function (err) {
        if (i + 1 < candidates.length) return attempt(i + 1);
        throw err;
      });
    }
    return attempt(0);
  };

  CORE.loadLive = function () {
    var keys = Object.keys(CORE.config.sheets);
    var pending = keys.map(function (key) {
      return fetchSheet(CORE.config.sheets[key]).then(function (rows) {
        return { key: key, rows: rows };
      });
    });
    return Promise.all(pending).then(function (results) {
      var tables = {};
      results.forEach(function (res) {
        tables[res.key] = { rows: res.rows, labels: [] };
      });
      return {
        meta: {
          generatedAt: new Date().toISOString(),
          cutoff: CORE.config.cutoff,
          note: "Live Google Sheets gviz data"
        },
        tables: tables
      };
    });
  };

  CORE.loadSource = function (forceLive) {
    var params = new URLSearchParams(window.location.search);
    var preferSnapshot = !forceLive && params.get("source") === "snapshot";
    CORE.setLoadingMessage("Connecting to the live Google Sheets source…");
    if (!preferSnapshot) {
      return CORE.loadLive().then(function (payload) {
        payload.source = "live";
        return payload;
      }).catch(function (err) {
        CORE.setLoadingMessage("Live source unavailable. Loading the verified cached snapshot…");
        return CORE.loadSnapshot().then(function (payload) {
          payload.source = "snapshot";
          payload.warning = err && err.message ? err.message : "Live source unavailable";
          return payload;
        });
      });
    }
    CORE.setLoadingMessage("Loading the verified cached snapshot…");
    return CORE.loadSnapshot().then(function (payload) {
      payload.source = "snapshot";
      return payload;
    });
  };

  CORE.setLoadingMessage = function (text) {
    var el = document.getElementById("loadingMsg");
    if (el) el.textContent = text;
  };

  CORE.hideLoading = function () {
    var el = document.getElementById("loading");
    if (el) el.classList.add("hidden");
  };

  CORE.showLoading = function () {
    var el = document.getElementById("loading");
    if (el) el.classList.remove("hidden");
  };

  /* ---------------- UI primitives ---------------- */
  CORE.toast = function (message, kind, timeout) {
    var root = document.getElementById("toast");
    if (!root) return;
    var node = document.createElement("div");
    node.className = "toast" + (kind ? " " + kind : "");
    node.textContent = message;
    root.appendChild(node);
    setTimeout(function () {
      node.style.opacity = "0";
      node.style.transform = "translateY(6px)";
      node.style.transition = "opacity .2s, transform .2s";
      setTimeout(function () { node.remove(); }, 220);
    }, timeout || 3800);
  };

  CORE.openDrawer = function (html) {
    var root = document.getElementById("drawerRoot");
    if (!root) return;
    root.innerHTML = '<div class="overlay" data-action="close-drawer">' +
      '<aside class="drawer" role="dialog" aria-modal="true" onclick="event.stopPropagation()">' + html + "</aside></div>";
    document.body.style.overflow = "hidden";
  };

  CORE.closeDrawer = function () {
    var root = document.getElementById("drawerRoot");
    if (root) root.innerHTML = "";
    document.body.style.overflow = "";
  };

  CORE.openModal = function (html) {
    var root = document.getElementById("drawerRoot");
    if (!root) return;
    root.innerHTML = '<div class="modal-overlay" data-action="close-modal">' +
      '<div class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">' + html + "</div></div>";
    document.body.style.overflow = "hidden";
  };

  CORE.closeModal = function () {
    CORE.closeDrawer();
  };

  CORE.navigate = function (route) {
    if (!CORE.config.routes[route]) route = "overview";
    if (window.location.hash !== "#/" + route) {
      window.location.hash = "#/" + route;
    } else {
      CORE.state.route = route;
      if (window.LezzaApp && window.LezzaApp.render) window.LezzaApp.render();
    }
  };

  CORE.routeFromHash = function () {
    var hash = (window.location.hash || "").replace(/^#\/?/, "");
    return CORE.config.routes[hash] ? hash : "overview";
  };

  CORE.updateChrome = function (data) {
    var route = CORE.state.route;
    var meta = CORE.config.routes[route] || CORE.config.routes.overview;
    var t = document.getElementById("topTitle");
    var s = document.getElementById("topSubtitle");
    if (t) t.textContent = meta.title;
    if (s) s.textContent = meta.sub;

    var navs = document.querySelectorAll("[data-nav]");
    navs.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === route);
    });

    if (data) {
      var gc = document.getElementById("navGroupCount");
      var oc = document.getElementById("navOutletCount");
      var sc = document.getElementById("navSpgCount");
      var ac = document.getElementById("navActionCount");
      if (gc) gc.textContent = data.meta.groupCount;
      if (oc) oc.textContent = data.meta.outletCount;
      if (sc) sc.textContent = data.meta.spgOutletCount;
      if (ac) ac.textContent = data.insights.length;
    }

    var chip = document.getElementById("sourceChip");
    if (chip && CORE.state.source !== "loading") {
      var live = CORE.state.source === "live";
      chip.innerHTML = '<span class="' + (live ? "live-dot" : "snap-dot") + '"></span><strong>' +
        (live ? "Live source" : "Cached snapshot") + "</strong>" +
        '<span class="muted">· ' + U.esc(CORE.state.generatedAt ? U.dateText(CORE.state.generatedAt) : "verified") + "</span>";
      chip.title = live
        ? "Live data from the public Google Sheets workbooks."
        : "Live source unavailable. Using the verified cached snapshot bundled with this dashboard.";
    }

    var stamp = document.getElementById("sidebarStamp");
    if (stamp) stamp.textContent = "Cut-off " + CORE.config.cutoffLabel + " · " + (CORE.state.source === "live" ? "Live" : "Snapshot");
  };

  CORE.setSourceBadge = function () {
    CORE.updateChrome(CORE.state.data);
  };

  CORE.mobileNav = function (open) {
    var sidebar = document.getElementById("sidebar");
    if (!sidebar) return;
    sidebar.classList.toggle("open", !!open);
  };

  CORE.toggleMobileNav = function () {
    var sidebar = document.getElementById("sidebar");
    if (!sidebar) return;
    if (window.innerWidth <= 1024) sidebar.classList.toggle("open");
  };

  CORE.fmt = U;

  window.CORE = CORE;
  window.LezzaCore = CORE;
})();
