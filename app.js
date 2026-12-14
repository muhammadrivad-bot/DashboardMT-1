/* ============================================================
   Lezza MT Intelligence 2026 — application controller
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var state = CORE.state;
  var app = {};

  var TEXT_SORT_KEYS = {
    name: 1, group: 1, region: 1, classification: 1, status: 1, account: 1, priority: 1,
    scope: 1, currentSpg: 1, tag: 1, spgStatus: 1, period: 1, start: 1, end: 1,
    eventName: 1, computedStatus: 1, basisMonth: 1, priorityLabel: 1, label: 1
  };

  function safeName(text) {
    return String(text || "export").replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 70);
  }

  /* ---------------- Boot / source ---------------- */
  function boot() {
    state.local = CORE.storage.load();
    state.thresholds = state.local.thresholds;
    state.spgThreshold = state.local.spgThreshold;
    state.route = CORE.routeFromHash();

    bindEvents();
    load(false);
  }

  function load(forceLive) {
    state.loading = true;
    state.error = null;
    CORE.showLoading();
    CORE.setLoadingMessage("Connecting to the Modern Trade source…");

    CORE.loadSource(forceLive).then(function (raw) {
      state.raw = raw;
      state.source = raw.source || "snapshot";
      state.generatedAt = raw.meta && raw.meta.generatedAt ? raw.meta.generatedAt : new Date().toISOString();
      CORE.setLoadingMessage("Normalising outlets, monthly sales, budget, promotion, and SPG data…");
      return new Promise(function (resolve) { setTimeout(resolve, 40); });
    }).then(function () {
      state.data = DATA.build(state.raw, state.local);
      state.loading = false;
      CORE.hideLoading();
      CORE.updateChrome(state.data);
      render();
      if (state.source === "snapshot") {
        CORE.toast("Live source unavailable. Using the verified cached snapshot.", "warn", 4200);
      }
    }).catch(function (err) {
      state.loading = false;
      state.error = err && err.message ? err.message : String(err);
      CORE.hideLoading();
      var root = document.getElementById("pageRoot");
      if (root) {
        root.innerHTML = '<div class="page-head"><div><h2>Unable to load the dashboard</h2><p>' +
          U.esc(state.error) + "</p></div></div>" +
          '<div class="card"><div class="card-body"><p class="muted">Check the network connection to the public Google Sheets, or retry using the bundled snapshot.</p>' +
          '<div class="row" style="margin-top:10px"><button class="btn sm primary" data-action="refresh-source">Retry live source</button>' +
          '<button class="btn sm" data-action="load-snapshot">Use cached snapshot</button></div></div></div>';
      }
    });
  }

  function rebuild() {
    if (!state.raw) return;
    state.data = DATA.build(state.raw, state.local);
    state.thresholds = state.local.thresholds;
    state.spgThreshold = state.local.spgThreshold;
    CORE.updateChrome(state.data);
  }

  /* ---------------- Render ---------------- */
  function render() {
    var root = document.getElementById("pageRoot");
    if (!root) return;
    if (!state.data) return;

    var active = document.activeElement;
    var focusFilter = null, focusId = null, focusPos = null;
    if (active && active.closest && active.closest("#pageRoot")) {
      focusFilter = active.getAttribute("data-filter");
      focusId = active.id || null;
      try { focusPos = active.selectionStart; } catch (e) { focusPos = null; }
    }

    var html;
    try {
      html = PAGES.render(state.route, state.data, state);
    } catch (err) {
      html = '<div class="notice danger"><div><strong>Page render error.</strong> ' + U.esc(err && err.message ? err.message : String(err)) +
        "</div></div>";
      if (window.console && console.error) console.error(err);
    }
    root.innerHTML = html;
    CORE.updateChrome(state.data);

    if (focusFilter) {
      var el = root.querySelector('[data-filter="' + focusFilter + '"]');
      if (el && el.focus) {
        el.focus();
        if (focusPos !== null && el.setSelectionRange) {
          try { el.setSelectionRange(focusPos, focusPos); } catch (e) { /* not a text input */ }
        }
      }
    } else if (focusId) {
      var byId = document.getElementById(focusId);
      if (byId && byId.focus) byId.focus();
    }
  }

  app.render = render;
  app.boot = boot;

  var debouncedRender = U.debounce(function () { render(); }, 220);

  /* ---------------- Export helpers ---------------- */
  function exportTable(key, format) {
    var ex = PAGES.getExport(key);
    if (!ex) {
      CORE.toast("Nothing to export yet. Open the table first.", "warn");
      return;
    }
    var base = safeName(ex.title) + "-" + CORE.config.cutoff;
    if (format === "xlsx") {
      U.download(base + ".xls", U.toExcelHTML(ex.title, ex.headers, ex.rows, ex.meta), "application/vnd.ms-excel");
      CORE.toast("Excel-compatible file downloaded.", "success");
    } else {
      U.download(base + ".csv", U.toCSV(ex.headers, ex.rows), "text/csv;charset=utf-8");
      CORE.toast("CSV file downloaded.", "success");
    }
  }

  function openManagementReport() {
    if (!state.data) return;
    var html = PAGES.managementReportHTML(state.data);
    var win = null;
    try { win = window.open("", "_blank"); } catch (e) { win = null; }
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      setTimeout(function () {
        try { win.focus(); win.print(); } catch (e) { /* printing is optional */ }
      }, 450);
      CORE.toast("Management report opened in a new tab. Use Print or Save as PDF.", "success", 5000);
    } else {
      U.download("Lezza-MT-Management-Report-" + CORE.config.cutoff + ".html", html, "text/html;charset=utf-8");
      CORE.toast("Pop-up blocked. The management report was downloaded as HTML.", "warn", 5000);
    }
  }

  /* ---------------- Settings ---------------- */
  function numberFrom(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    var n = parseFloat(el.value);
    return isFinite(n) ? n : fallback;
  }

  function saveSettings() {
    var base = CORE.config.thresholdsDefault;
    var t = {
      highGrowth: numberFrom("setHighGrowth", base.highGrowth),
      lowGrowth: numberFrom("setLowGrowth", base.lowGrowth),
      critical: numberFrom("setCritical", base.critical),
      materialSales: numberFrom("setMaterialSales", base.materialSales),
      minCoverage: numberFrom("setMinCoverage", base.minCoverage)
    };
    var spg = numberFrom("setSpgThreshold", CORE.config.spgThresholdDefault);

    if (t.highGrowth <= t.lowGrowth) {
      CORE.toast("High-performer growth must be greater than the growth-opportunity floor.", "error");
      return;
    }
    if (t.critical >= t.lowGrowth) {
      CORE.toast("Critical decline must be below the growth-opportunity floor.", "error");
      return;
    }
    if (t.minCoverage < 0 || t.minCoverage > 100) {
      CORE.toast("Minimum coverage must be between 0 and 100.", "error");
      return;
    }
    if (spg <= 0) {
      CORE.toast("SPG threshold must be greater than zero.", "error");
      return;
    }

    state.local.thresholds = t;
    state.local.spgThreshold = spg;
    CORE.storage.save(state.local);
    rebuild();
    CORE.closeModal();
    render();
    CORE.toast("Thresholds saved. Classification and SPG priorities recalculated.", "success");
  }

  function resetSettings() {
    if (!window.confirm("Reset all performance and SPG thresholds to their defaults? Uploads and events will be kept.")) return;
    state.local.thresholds = Object.assign({}, CORE.config.thresholdsDefault);
    state.local.spgThreshold = CORE.config.spgThresholdDefault;
    CORE.storage.save(state.local);
    rebuild();
    CORE.closeModal();
    render();
    CORE.toast("Thresholds reset to defaults.", "success");
  }

  /* ---------------- Uploads ---------------- */
  function readFile(file, done) {
    var reader = new FileReader();
    reader.onload = function () { done(String(reader.result || "")); };
    reader.onerror = function () { CORE.toast("The file could not be read.", "error"); };
    reader.readAsText(file);
  }

  function handleMonthlyFile(file) {
    if (!file) return;
    var monthEl = document.getElementById("uploadMonth");
    var modeEl = document.getElementById("uploadMode");
    var month = monthEl ? monthEl.value : "";
    var mode = modeEl ? modeEl.value : "append";

    readFile(file, function (text) {
      var validation = DATA.validateMonthlyUpload(text, { fileName: file.name, month: month }, state.data);
      state.uploadDraft = {
        fileName: file.name,
        text: text,
        validation: validation,
        month: month,
        mode: mode,
        size: file.size
      };
      render();
      CORE.toast(validation.ok ? "File validated. Review the result before applying." :
        "Validation found blocking issues. Review the errors below.", validation.ok ? "success" : "error", 4200);
    });
  }

  function applyUpload() {
    var draft = state.uploadDraft;
    if (!draft || !draft.validation || !draft.validation.ok) {
      CORE.toast("No valid upload is ready to apply.", "warn");
      return;
    }
    var records = draft.validation.records.map(function (r) {
      return { code: r.code, month: r.month, sales: r.sales };
    });
    var months = U.unique(records.map(function (r) { return r.month; })).sort(function (a, b) { return a - b; });
    var upload = {
      id: U.uid("upl"),
      uploadedAt: new Date().toISOString(),
      fileName: draft.fileName,
      mode: draft.mode || "append",
      months: months,
      rowCount: records.length,
      totalSales: draft.validation.totalSales,
      rows: records
    };
    state.local.uploads = (state.local.uploads || []).concat(upload);
    if (!CORE.storage.save(state.local)) return;
    state.uploadDraft = null;
    rebuild();
    render();
    CORE.toast("Upload applied. Recalculated " + state.data.meta.outletCount + " outlets and " + state.data.meta.groupCount + " groups.", "success", 4600);
  }

  function deleteUpload(id) {
    var upload = (state.local.uploads || []).find(function (u) { return u.id === id; });
    if (!upload) return;
    if (!window.confirm("Revert the upload from " + U.dateText(upload.uploadedAt) + " (" + (upload.fileName || "file") + ")? The dashboard will recalculate from the remaining source and uploads.")) return;
    state.local.uploads = (state.local.uploads || []).filter(function (u) { return u.id !== id; });
    CORE.storage.save(state.local);
    rebuild();
    render();
    CORE.toast("Upload reverted and metrics recalculated.", "success");
  }

  function handleEventFile(file) {
    if (!file) return;
    readFile(file, function (text) {
      var validation = DATA.validateEventUpload(text, { fileName: file.name });
      state.eventDraft = { fileName: file.name, text: text, validation: validation };
      render();
      CORE.toast(validation.ok ? "Event file validated. Review before appending." : "Event validation found blocking issues.",
        validation.ok ? "success" : "error", 4200);
    });
  }

  function applyEvents() {
    var draft = state.eventDraft;
    if (!draft || !draft.validation || !draft.validation.ok) {
      CORE.toast("No valid event file is ready to apply.", "warn");
      return;
    }
    state.local.events = (state.local.events || []).concat(draft.validation.events);
    state.local.eventUploads = (state.local.eventUploads || []).concat({
      id: U.uid("evu"),
      uploadedAt: new Date().toISOString(),
      fileName: draft.fileName,
      count: draft.validation.events.length
    });
    CORE.storage.save(state.local);
    state.eventDraft = null;
    rebuild();
    render();
    CORE.toast(draft.validation.events.length + " events appended to the local calendar.", "success");
  }

  function clearEvents() {
    if (!(state.local.events || []).length) return;
    if (!window.confirm("Remove all locally uploaded events? Event status will return to No Event Data.")) return;
    state.local.events = [];
    state.local.eventUploads = [];
    CORE.storage.save(state.local);
    rebuild();
    render();
    CORE.toast("Local event calendar cleared.", "success");
  }

  /* ---------------- Backup / restore ---------------- */
  function downloadBackup() {
    var payload = {
      app: "Lezza MT Intelligence 2026",
      version: 1,
      exportedAt: new Date().toISOString(),
      cutoff: CORE.config.cutoff,
      source: state.source,
      local: state.local
    };
    U.download("lezza-mt-backup-" + U.nowStamp() + ".json", JSON.stringify(payload, null, 2), "application/json");
    CORE.toast("Backup downloaded.", "success");
  }

  function normalizeLocal(obj) {
    if (!obj || typeof obj !== "object") return null;
    var base = CORE.storage.defaults();
    return {
      version: 1,
      thresholds: Object.assign(base.thresholds, obj.thresholds || {}),
      spgThreshold: typeof obj.spgThreshold === "number" ? obj.spgThreshold : base.spgThreshold,
      uploads: Array.isArray(obj.uploads) ? obj.uploads : [],
      events: Array.isArray(obj.events) ? obj.events : [],
      eventUploads: Array.isArray(obj.eventUploads) ? obj.eventUploads : [],
      settings: Object.assign(base.settings, obj.settings || {})
    };
  }

  function restoreBackup(file) {
    if (!file) return;
    readFile(file, function (text) {
      var parsed;
      try { parsed = JSON.parse(text); } catch (e) {
        CORE.toast("The backup file is not valid JSON.", "error");
        return;
      }
      var local = normalizeLocal(parsed.local || parsed);
      if (!local) {
        CORE.toast("The backup file does not contain a valid local data object.", "error");
        return;
      }
      state.local = local;
      CORE.storage.save(local);
      state.uploadDraft = null;
      state.eventDraft = null;
      rebuild();
      render();
      CORE.toast("Backup restored. Uploads, events, and thresholds recalculated.", "success", 4600);
    });
  }

  function resetLocal() {
    if (!window.confirm("Reset all local thresholds, monthly uploads, and events? The Google Sheets source is not affected. This cannot be undone in the browser.")) return;
    state.local = CORE.storage.defaults();
    CORE.storage.save(state.local);
    state.uploadDraft = null;
    state.eventDraft = null;
    rebuild();
    render();
    CORE.toast("Local data reset to source defaults.", "success");
  }

  function downloadTemplate() {
    U.download("lezza-monthly-sales-template.csv",
      U.toCSV(["Customer Code", "Customer Name", "Customer Group", "Month", "Sales"], []),
      "text/csv;charset=utf-8");
    CORE.toast("Monthly sales template downloaded.", "success");
  }

  function downloadEventTemplate() {
    U.download("lezza-event-calendar-template.csv",
      U.toCSV(["Customer Code", "Customer Name", "Customer Group", "Event Name", "Start Date", "End Date", "Notes"], []),
      "text/csv;charset=utf-8");
    CORE.toast("Event calendar template downloaded.", "success");
  }

  /* ---------------- Event binding ---------------- */
  function bindEvents() {
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("drop", onDrop);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        CORE.closeModal();
        CORE.mobileNav(false);
      }
    });

    var hashHandler = function () {
      state.route = CORE.routeFromHash();
      render();
      CORE.mobileNav(false);
    };
    window.addEventListener("hashchange", hashHandler);

    var refresh = document.getElementById("refreshBtn");
    if (refresh) refresh.addEventListener("click", function () { load(true); });

    var report = document.getElementById("exportReportBtn");
    if (report) report.addEventListener("click", openManagementReport);

    var mobile = document.getElementById("mobileNavToggle");
    if (mobile) mobile.addEventListener("click", function () { CORE.toggleMobileNav(); });
  }

  function onClick(e) {
    var nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      CORE.navigate(nav.getAttribute("data-nav"));
      CORE.mobileNav(false);
      return;
    }

    var node = e.target.closest("[data-action]");
    if (!node) return;
    var action = node.getAttribute("data-action");

    switch (action) {
      case "nav":
        CORE.navigate(node.getAttribute("data-route"));
        CORE.mobileNav(false);
        break;
      case "toggle-group": {
        e.stopPropagation();
        var gname = node.getAttribute("data-group");
        state.expandedGroups[gname] = !state.expandedGroups[gname];
        render();
        break;
      }
      case "open-group":
        e.stopPropagation();
        CORE.openDrawer(PAGES.groupDrawer(state.data, node.getAttribute("data-group")));
        break;
      case "open-customer":
        CORE.openDrawer(PAGES.customerDrawer(state.data, node.getAttribute("data-code")));
        break;
      case "open-budget":
        CORE.openDrawer(PAGES.budgetDrawer(state.data, node.getAttribute("data-account")));
        break;
      case "view-group-outlets":
        state.filters.group = node.getAttribute("data-group");
        state.filters.search = "";
        state.outletPage = 1;
        CORE.closeDrawer();
        CORE.navigate("outlets");
        break;
      case "open-settings":
        CORE.openModal(PAGES.settingsModal(state.data));
        break;
      case "close-drawer":
      case "close-modal":
        CORE.closeModal();
        break;
      case "sort": {
        var page = node.getAttribute("data-page");
        var key = node.getAttribute("data-key");
        var current = state.sort[page] || { key: key, dir: "desc" };
        if (current.key === key) {
          current.dir = current.dir === "asc" ? "desc" : "asc";
        } else {
          current = { key: key, dir: TEXT_SORT_KEYS[key] ? "asc" : "desc" };
        }
        state.sort[page] = current;
        if (page === "outlets") state.outletPage = 1;
        render();
        break;
      }
      case "outlet-page": {
        var no = parseInt(node.getAttribute("data-page-no"), 10);
        if (isFinite(no)) { state.outletPage = Math.max(1, no); render(); }
        break;
      }
      case "monthly-view":
        state.monthlyView = node.getAttribute("data-view");
        render();
        break;
      case "consistency-scope":
        state.consistencyScope = node.getAttribute("data-scope");
        render();
        break;
      case "spg-tab":
        state.spgTab = node.getAttribute("data-tab");
        render();
        break;
      case "spg-scope":
        state.spgScope = node.getAttribute("data-scope");
        render();
        break;
      case "export":
        exportTable(node.getAttribute("data-table"), node.getAttribute("data-format"));
        break;
      case "export-report":
        openManagementReport();
        break;
      case "download-template":
        downloadTemplate();
        break;
      case "download-event-template":
        downloadEventTemplate();
        break;
      case "download-backup":
        downloadBackup();
        break;
      case "apply-upload":
        applyUpload();
        break;
      case "clear-upload":
        state.uploadDraft = null;
        render();
        break;
      case "delete-upload":
        deleteUpload(node.getAttribute("data-id"));
        break;
      case "apply-events":
        applyEvents();
        break;
      case "clear-events":
        clearEvents();
        break;
      case "clear-events-draft":
        state.eventDraft = null;
        render();
        break;
      case "save-settings":
        saveSettings();
        break;
      case "reset-settings":
        resetSettings();
        break;
      case "reset-local":
        resetLocal();
        break;
      case "refresh-source":
        load(true);
        break;
      case "load-snapshot":
        load(false);
        break;
      default:
        break;
    }
  }

  function onChange(e) {
    var el = e.target;
    if (el.matches("[data-filter]")) {
      var name = el.getAttribute("data-filter");
      state.filters[name] = el.value;
      if (name !== "search") state.outletPage = 1;
      render();
      return;
    }

    if (el.id === "uploadMonth" || el.id === "uploadMode") {
      if (state.uploadDraft) {
        if (el.id === "uploadMonth") state.uploadDraft.month = el.value;
        if (el.id === "uploadMode") state.uploadDraft.mode = el.value;
        if (state.uploadDraft.text) {
          state.uploadDraft.validation = DATA.validateMonthlyUpload(
            state.uploadDraft.text,
            { fileName: state.uploadDraft.fileName, month: state.uploadDraft.month },
            state.data
          );
        }
        render();
      }
      return;
    }

    if (el.id === "monthlyFile") {
      handleMonthlyFile(el.files && el.files[0]);
      el.value = "";
      return;
    }

    if (el.id === "eventFile") {
      handleEventFile(el.files && el.files[0]);
      el.value = "";
      return;
    }

    if (el.id === "restoreFile") {
      restoreBackup(el.files && el.files[0]);
      el.value = "";
      return;
    }

    if (el.matches('[data-page-size]')) {
      state.outletPageSize = parseInt(el.value, 10) || 50;
      state.outletPage = 1;
      render();
      return;
    }

    if (el.matches('[data-action="action-priority"]')) {
      state.actionPriority = el.value;
      render();
      return;
    }

    if (el.matches('[data-action="action-scope"]')) {
      state.actionScope = el.value;
      render();
      return;
    }
  }

  function onInput(e) {
    if (e.target.matches('[data-filter="search"]')) {
      state.filters.search = e.target.value;
      state.outletPage = 1;
      debouncedRender();
    }
  }

  function dropTarget(node) {
    if (!node || !node.closest) return null;
    return node.closest("#monthlyDrop, #eventDrop");
  }

  function onDragOver(e) {
    var zone = dropTarget(e.target);
    if (!zone) return;
    e.preventDefault();
    zone.classList.add("drag");
  }

  function onDragLeave(e) {
    var zone = dropTarget(e.target);
    if (!zone) return;
    if (!zone.contains(e.relatedTarget)) zone.classList.remove("drag");
  }

  function onDrop(e) {
    var zone = dropTarget(e.target);
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove("drag");
    var file = e.dataTransfer && e.dataTransfer.files ? e.dataTransfer.files[0] : null;
    if (!file) return;
    if (zone.id === "monthlyDrop") handleMonthlyFile(file);
    else if (zone.id === "eventDrop") handleEventFile(file);
  }

  window.LezzaApp = app;
  document.addEventListener("DOMContentLoaded", boot);
})();
