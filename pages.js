/* ============================================================
   Lezza MT Intelligence 2026 — shared page UI and dispatcher
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var P = {};
  P.exportCache = {};
  P.ui = {};

  var TONE = {
    "High Performer": "green",
    "Growth Opportunity": "blue",
    "Improvement Required": "amber",
    "Critical/Declining": "red",
    "Insufficient Data": "grey"
  };
  var BUDGET_TONE = {
    "On Track": "green",
    "At Risk": "amber",
    "Over Budget": "red",
    "Underutilised": "blue",
    "Critically Low": "amber",
    "No Budget": "grey"
  };
  var SPG_TONE = {
    "Assigned": "green",
    "Upcoming": "blue",
    "Inactive": "amber",
    "Not Assigned": "grey"
  };
  var PRIORITY_TONE = { 1: "red", 2: "amber", 3: "blue", 4: "grey" };
  var PRIORITY_LABEL = { 1: "Priority 1", 2: "Priority 2", 3: "Priority 3", 4: "Priority 4" };

  function esc(v) { return U.esc(v); }

  function badge(text, tone, dot, extra) {
    return '<span class="badge ' + (tone || "grey") + (extra ? " " + extra : "") + '">' +
      (dot === false ? "" : '<span class="dot"></span>') + esc(text) + "</span>";
  }

  function classBadge(cls) {
    return badge(cls || "Insufficient Data", TONE[cls] || "grey");
  }

  function spgBadge(status) {
    return badge(status || "Not Assigned", SPG_TONE[status] || "grey");
  }

  function budgetBadge(status) {
    return badge(status || "No Budget", BUDGET_TONE[status] || "grey");
  }

  function priorityBadge(p) {
    if (!p) return badge("Not Eligible", "grey");
    return badge(PRIORITY_LABEL[p] || "Priority " + p, PRIORITY_TONE[p] || "grey");
  }

  function notice(html, tone) {
    return '<div class="notice ' + (tone || "info") + '">' +
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg>' +
      "<div>" + html + "</div></div>";
  }

  function kpi(o) {
    return '<div class="kpi ' + (o.tone ? "kpi-" + o.tone : "") + '">' +
      '<div class="kpi-label">' + esc(o.label) + "</div>" +
      '<div class="kpi-value ' + (o.sm ? "sm" : "") + '">' + o.value + "</div>" +
      (o.sub ? '<div class="kpi-sub">' + o.sub + "</div>" : "") +
      (o.foot ? '<div class="kpi-foot">' + o.foot + "</div>" : "") +
      "</div>";
  }

  function card(o) {
    return '<section class="card ' + (o.cls || "") + '">' +
      (o.title ? '<div class="card-head"><div><h3>' + o.title + "</h3>" +
        (o.sub ? "<p>" + o.sub + "</p>" : "") + "</div>" +
        (o.tools ? '<div class="head-tools">' + o.tools + "</div>" : "") + "</div>" : "") +
      '<div class="card-body ' + (o.tight ? "tight" : o.padSm ? "pad-sm" : "") + '">' + o.body + "</div></section>";
  }

  function pageHead(title, sub, actions) {
    return '<div class="page-head no-print"><div><h2>' + esc(title) + "</h2><p>" + esc(sub) + "</p></div>" +
      (actions ? '<div class="head-actions">' + actions + "</div>" : "") + "</div>";
  }

  function searchField(value, placeholder) {
    return '<div class="field grow"><label>Search</label><div class="search-wrap">' +
      '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input class="input" type="search" data-filter="search" value="' + esc(value || "") +
      '" placeholder="' + esc(placeholder || "Search customer, code, or group…") + '"></div></div>';
  }

  function selectField(name, label, options, current, allLabel, extraAttrs) {
    var opts = ['<option value="">' + esc(allLabel || "All") + "</option>"];
    (options || []).forEach(function (opt) {
      var value = typeof opt === "string" ? opt : opt.value;
      var text = typeof opt === "string" ? opt : opt.label;
      opts.push('<option value="' + esc(value) + '"' + (String(current) === String(value) ? " selected" : "") + ">" + esc(text) + "</option>");
    });
    return '<div class="field"><label>' + esc(label) + "</label>" +
      '<select class="select" data-filter="' + esc(name) + '" ' + (extraAttrs || "") + ">" + opts.join("") + "</select></div>";
  }

  function groupOptions(data) {
    return data.groups.slice().sort(function (a, b) { return a.name.localeCompare(b.name); })
      .map(function (g) { return { value: g.name, label: g.name }; });
  }

  function regionOptions(data) {
    return (data.regions || []).map(function (r) { return { value: r, label: r }; });
  }

  function classificationOptions() {
    return ["High Performer", "Growth Opportunity", "Improvement Required", "Critical/Declining", "Insufficient Data"];
  }

  function spgOptions() {
    return ["Assigned", "Upcoming", "Inactive", "Not Assigned"];
  }

  function filteredCustomers(data, filters) {
    var q = U.norm(filters.search);
    return data.customers.filter(function (c) {
      if (filters.group && c.group !== filters.group) return false;
      if (filters.region && c.region !== filters.region) return false;
      if (filters.classification && c.classification !== filters.classification) return false;
      if (filters.spg && c.spgStatus !== filters.spg) return false;
      if (q) {
        var hay = U.norm(c.name + " " + c.code + " " + c.group);
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function filteredGroups(data, filters) {
    var q = U.norm(filters.search);
    return data.groups.filter(function (g) {
      if (filters.group && g.name !== filters.group) return false;
      if (filters.region && (g.regionList || []).indexOf(filters.region) === -1) return false;
      if (filters.classification && g.classification !== filters.classification) return false;
      if (q) {
        var hay = U.norm(g.name + " " + (g.codes || []).join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function sortList(list, sort) {
    var key = sort.key;
    var dir = sort.dir === "asc" ? 1 : -1;
    return list.slice().sort(function (a, b) {
      var av = a[key];
      var bv = b[key];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === "string" || typeof bv === "string") {
        return String(av).localeCompare(String(bv)) * dir;
      }
      return (av - bv) * dir;
    });
  }

  function th(label, key, page, opts) {
    opts = opts || {};
    var sort = CORE.state.sort[page] || { key: "", dir: "desc" };
    var active = sort.key === key;
    var ind = active ? (sort.dir === "asc" ? "▲" : "▼") : "";
    return '<th class="' + (opts.num ? "num " : "") + 'sortable" data-action="sort" data-page="' + esc(page) +
      '" data-key="' + esc(key) + '" title="Sort by ' + esc(label) + '">' + esc(label) +
      ' <span class="sort-ind">' + ind + "</span></th>";
  }

  function thPlain(label, opts) {
    opts = opts || {};
    return '<th class="' + (opts.num ? "num " : "") + '">' + esc(label) + "</th>";
  }

  function moneyCell(value, sub) {
    if (value === null || value === undefined || !isFinite(value)) return '<span class="cell-muted">—</span>';
    return '<span class="cell-strong" title="' + esc(U.money(value, { full: true })) + '">' + esc(U.money(value)) + "</span>" +
      (sub ? '<div class="sub">' + sub + "</div>" : "");
  }

  function deltaCell(value, sub, digits) {
    if (value === null || value === undefined || !isFinite(value)) {
      return '<span class="cell-muted">No baseline</span>' + (sub ? '<div class="sub">' + sub + "</div>" : "");
    }
    return U.trend(value, digits === undefined ? 1 : digits) + (sub ? '<div class="sub">' + sub + "</div>" : "");
  }

  function utilBar(util) {
    if (util === null || util === undefined || !isFinite(util)) return '<span class="cell-muted">—</span>';
    var tone = util > 100 ? "red" : util >= 90 ? "amber" : util >= 60 ? "green" : "blue";
    return '<span class="row" style="gap:6px;flex-wrap:nowrap"><span class="cell-bar ' + tone + '"><span style="width:' +
      Math.min(100, Math.max(2, util)).toFixed(1) + '%"></span></span><span class="mono tiny">' + util.toFixed(0) + "%</span></span>";
  }

  function emptyState(title, text, icon) {
    return '<div class="empty"><svg viewBox="0 0 24 24">' + (icon || '<path d="M4 7h16v12H4z"/><path d="M4 7l3-3h10l3 3"/>') +
      "</svg><h4>" + esc(title) + "</h4><p>" + esc(text) + "</p></div>";
  }

  function exportButtons(tableKey) {
    return '<button class="btn sm" type="button" data-action="export" data-format="csv" data-table="' + esc(tableKey) + '">' +
      '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>CSV</button>' +
      '<button class="btn sm" type="button" data-action="export" data-format="xlsx" data-table="' + esc(tableKey) + '">' +
      '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>Excel</button>';
  }

  function setExport(key, title, headers, rows, meta) {
    P.exportCache[key] = { title: title, headers: headers, rows: rows, meta: meta || "" };
  }

  function getExport(key) {
    return P.exportCache[key] || null;
  }

  function settingsButton(label) {
    return '<button class="btn sm" type="button" data-action="open-settings">' +
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>' + esc(label || "Thresholds") + "</button>";
  }

  P.render = function (route, data, state) {
    switch (route) {
      case "groups": return P.performanceGroups(data, state);
      case "outlets": return P.outlets(data, state);
      case "monthly": return P.monthly(data, state);
      case "promotions": return P.promotions(data, state);
      case "spg": return P.spg(data, state);
      case "action": return P.action(data, state);
      case "data": return P.dataPage(data, state);
      default: return P.overview(data, state);
    }
  };

  P.ui = {
    esc: esc,
    badge: badge,
    classBadge: classBadge,
    spgBadge: spgBadge,
    budgetBadge: budgetBadge,
    priorityBadge: priorityBadge,
    priorityLabel: PRIORITY_LABEL,
    priorityTone: PRIORITY_TONE,
    notice: notice,
    kpi: kpi,
    card: card,
    pageHead: pageHead,
    searchField: searchField,
    selectField: selectField,
    groupOptions: groupOptions,
    regionOptions: regionOptions,
    classificationOptions: classificationOptions,
    spgOptions: spgOptions,
    filteredCustomers: filteredCustomers,
    filteredGroups: filteredGroups,
    sortList: sortList,
    th: th,
    thPlain: thPlain,
    moneyCell: moneyCell,
    deltaCell: deltaCell,
    utilBar: utilBar,
    emptyState: emptyState,
    exportButtons: exportButtons,
    setExport: setExport,
    getExport: getExport,
    settingsButton: settingsButton,
    tone: TONE,
    budgetTone: BUDGET_TONE,
    spgTone: SPG_TONE
  };

  window.PAGES = P;
  window.LezzaPages = P;
})();
