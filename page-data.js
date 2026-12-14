/* ============================================================
   Lezza MT Intelligence 2026 — Data Management
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  function localOf(state) {
    return state.local || { uploads: [], events: [], eventUploads: [] };
  }

  function issueList(issues) {
    if (!issues || !issues.length) return "";
    return '<div class="check-list" style="margin-top:10px">' + issues.map(function (i) {
      var icon = i.level === "bad" ? "✗" : i.level === "ok" ? "✓" : "!";
      var cls = i.level === "bad" ? "bad" : i.level === "ok" ? "ok" : "warn";
      return '<div class="check-item"><span class="' + cls + '">' + icon + "</span><span>" + esc(i.text) + "</span></div>";
    }).join("") + "</div>";
  }

  function monthOptions(current) {
    return CORE.config.months.map(function (m, i) {
      return '<option value="' + i + '"' + (Number(current) === i ? " selected" : "") + ">" + m + " 2026</option>";
    }).join("");
  }

  function mappingRows(validation) {
    if (!validation) return "";
    var map = validation.mapping || {};
    var rows = [
      ["Customer Code", map.code],
      ["Customer Group", map.group],
      ["Customer Name", map.name],
      ["Month", map.month],
      ["Sales / Omzet", map.sales]
    ];
    return '<table class="table detail-table" style="margin-top:10px"><thead><tr><th>Field</th><th>Detected column</th><th>Status</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var idx = r[1];
        var header = idx >= 0 && validation.headers ? validation.headers[idx] : "";
        var required = r[0] === "Customer Code" || r[0] === "Sales / Omzet";
        var status = idx >= 0 ? '<span class="badge green">Mapped</span>' :
          required ? '<span class="badge red">Required</span>' : '<span class="badge grey">Optional</span>';
        return "<tr><td>" + esc(r[0]) + "</td><td>" + esc(idx >= 0 ? header : "—") + "</td><td>" + status + "</td></tr>";
      }).join("") + "</tbody></table>";
  }

  function previewTable(validation) {
    if (!validation || !validation.records || !validation.records.length) return "";
    var rows = validation.records.slice(0, 8).map(function (r) {
      return "<tr><td>" + esc(r.code) + "</td><td>" + esc(r.name || "—") + "</td><td>" + esc(r.group || "—") + "</td>" +
        "<td>" + esc(CORE.config.months[r.month]) + " 2026</td><td class=\"num\">" + esc(U.money(r.sales, { full: true })) + "</td></tr>";
    }).join("");
    return '<div class="table-wrap" style="margin-top:10px"><table class="table detail-table"><thead><tr><th>Code</th><th>Name</th><th>Group</th><th>Month</th><th class="num">Sales</th></tr></thead><tbody>' +
      rows + "</tbody></table></div>" +
      (validation.records.length > 8 ? '<div class="sub" style="margin-top:4px">Showing 8 of ' + validation.records.length + " valid records.</div>" : "");
  }

  P.dataPage = function (data, state) {
    var m = data.meta;
    var local = localOf(state);
    var raw = state.raw || null;
    var tableRows = raw && raw.tables ? Object.keys(raw.tables).map(function (key) {
      var count = raw.tables[key] && raw.tables[key].rows ? raw.tables[key].rows.length : 0;
      var label = CORE.config.sheets[key] ? CORE.config.sheets[key].sheet : key;
      return { key: key, label: label, count: count };
    }) : [];

    var headActions = '<button class="btn sm" data-action="refresh-source"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>Refresh source</button>' +
      '<button class="btn sm" data-action="download-backup"><svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>Download backup</button>';

    var sourceKpis = '<div class="kpi-grid kpi-4">' +
      ui.kpi({ label: "Active source", tone: m.source === "live" ? "green" : "blue", value: m.source === "live" ? "Live Google Sheets" : "Cached snapshot", sub: m.source === "live" ? "Read directly from the public workbooks" : "Verified offline snapshot", foot: m.warning ? "Fallback reason: " + esc(m.warning) : "Source loaded successfully." }) +
      ui.kpi({ label: "Cut-off", tone: "red", value: CORE.config.cutoffLabel, sub: "Report period end", foot: "December is partial at this date." }) +
      ui.kpi({ label: "Generated", value: esc(U.dateText(m.generatedAt)), sub: m.source === "live" ? "Live fetch" : "Snapshot build", foot: state.raw && state.raw.meta && state.raw.meta.note ? esc(state.raw.meta.note) : "" }) +
      ui.kpi({ label: "Local uploads", tone: "amber", value: String((local.uploads || []).length), sub: (local.events || []).length + " event rows", foot: "Stored in this browser only." }) +
      "</div>";

    var uploads = (local.uploads || []).slice().sort(function (a, b) { return String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || "")); });
    var historyRows = uploads.map(function (up) {
      var months = (up.months || []).map(function (i) { return CORE.config.months[i]; }).join(", ");
      return "<tr><td>" + esc(U.dateText(up.uploadedAt)) + "</td>" +
        "<td><span class=\"cell-strong\">" + esc(up.fileName || "upload") + '</span><div class="sub">' + esc(up.id || "") + "</div></td>" +
        "<td>" + esc((up.mode || "append") === "replace" ? "Replace" : "Append") + "</td>" +
        "<td>" + esc(months || "—") + "</td>" +
        '<td class="num">' + (up.rowCount || (up.rows || []).length) + "</td>" +
        '<td class="num">' + esc(U.money(up.totalSales || U.sum((up.rows || []).map(function (r) { return r.sales; })))) + "</td>" +
        '<td><button class="btn sm" data-action="delete-upload" data-id="' + esc(up.id) + '">Revert</button></td></tr>';
    }).join("");

    var uploadDraft = state.uploadDraft;
    var sourceTable = tableRows.length ?
      '<div class="table-wrap"><table class="table detail-table"><thead><tr><th>Source table</th><th>Rows loaded</th><th>Status</th></tr></thead><tbody>' +
        tableRows.map(function (t) {
          return "<tr><td>" + esc(t.label) + " <span class=\"mono tiny muted\">" + esc(t.key) + "</span></td>" +
            '<td class="num">' + t.count + "</td><td>" + (t.count ? '<span class="badge green">Loaded</span>' : '<span class="badge grey">Empty</span>') + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : ui.emptyState("No source tables loaded", "Refresh the source to inspect the available tables.");

    var dataCoverage = [
      { label: "Customer outlets", value: m.outletCount, note: "De-duplicated Customer Code rows" },
      { label: "Customer groups", value: m.groupCount, note: "Derived from outlets; totals reconcile" },
      { label: "Jan–Nov 2026 sales", value: U.money(m.totalJanNov), note: "Sheet2, complete months" },
      { label: "Dec MTD 2026", value: U.money(m.totalDec), note: m.decReported + " outlets reported · de-duplicated; raw rows " + U.money(m.decRawRowSum) },
      { label: "MTD source", value: "Monitoring MT", note: "December column H · only source for MTD" },
      { label: "Matched 2025 codes", value: m.matchedCodes2025 + " / " + m.matchedCodes2026, note: "Like-for-like coverage " + U.pctPlain(m.matchedCoverage, 0) },
      { label: "Budget accounts", value: m.budgetAccountsMatched + " / " + m.budgetAccountsTotal, note: "Matched to an MT customer group" },
      { label: "Promo names mapped", value: m.promoMappedNames + " / " + (m.promoMappedNames + m.promoUnmatchedNames), note: "Mapped to customer or group" },
      { label: "SPG outlets", value: m.spgOutletCount, note: m.spgNameCount + " SPG personnel" },
      { label: "Event source", value: m.eventCount ? m.eventCount + " events" : "No Event Data", note: m.eventCount ? "Uploaded locally" : "No event sheet in the workbook" }
    ];

    var sourceNotes = [
      ["Monitoring MT", "Outlet master, region, L3M average, December MTD", "815 rows · 796 unique codes · sole MTD source (column H) · 18 duplicate rows de-duplicated"],
      ["Sheet2", "2026 monthly sales", "Jan–Nov 2026 used as complete months; December column is empty in the source"],
      ["Data 2025", "FY 2025 and matched like-for-like baseline", "636 unique codes · FY total " + U.money(m.fy2025Source)],
      ["Budget", "Group-level budget, claims, estimates, source sisa", "59 accounts · no outlet-level budget exists"],
      ["Promo", "Promotion programme log", "935 rows · 516 programme names · mapping only"],
      ["Performa SPG", "Current SPG roster", "224 unique customer codes · 47 SPG names"],
      ["Copy of Performa SPG Nov", "Prior-month roster", "Used only to infer inactive and new assignments"],
      ["By SKU / Input Data", "Excluded from MT KPIs", "1,960-code broader universe · would double count Modern Trade"]
    ];

    return ui.pageHead("Data Management", "Source status, monthly upload validation, history, backup, and the data rules used across the dashboard.", headActions) +
      sourceKpis +
      '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "Source status",
        sub: "Tables loaded into this session",
        tight: true,
        tools: '<button class="btn sm" data-action="refresh-source">Refresh</button>',
        body: sourceTable
      }) +
      ui.card({
        title: "Coverage snapshot",
        sub: "What the current source covers",
        body: '<div class="metric-list">' + dataCoverage.map(function (r) {
          return '<div class="metric-row"><span class="label">' + esc(r.label) + '<div class="tiny muted">' + esc(r.note) + "</div></span><span class=\"value\">" + esc(String(r.value)) + "</span></div>";
        }).join("") + "</div>"
      }) +
      "</div>" +

      /* ---------------- Monthly upload ---------------- */
      ui.card({
        title: "Monthly sales upload",
        sub: "Validate a monthly sales file before applying it. Uploads are stored locally and never written back to Google Sheets.",
        body: '<div class="row" style="margin-bottom:10px;align-items:flex-end">' +
          '<div class="field"><label>Upload month</label><select class="select" id="uploadMonth">' + monthOptions(uploadDraft ? uploadDraft.month : "") + "</select></div>" +
          '<div class="field"><label>Apply mode</label><select class="select" id="uploadMode">' +
            '<option value="append"' + (!uploadDraft || uploadDraft.mode !== "replace" ? " selected" : "") + ">Append to existing values</option>" +
            '<option value="replace"' + (uploadDraft && uploadDraft.mode === "replace" ? " selected" : "") + ">Replace the month for uploaded codes</option>" +
          "</select></div>" +
          '<div class="field grow"><label>Required format</label><div class="small muted" style="padding:8px 0">Customer Code, Customer Name, Customer Group, Month, Sales. Month may be a name, number, or supplied by the selector above.</div></div>' +
          '<button class="btn sm" data-action="download-template">Download CSV template</button>' +
          "</div>" +
          '<label class="dropzone" id="monthlyDrop" for="monthlyFile">' +
            '<svg viewBox="0 0 24 24"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
            "<h4>" + (uploadDraft ? esc(uploadDraft.fileName) : "Drop a monthly CSV here or click to choose") + "</h4>" +
            "<p>" + (uploadDraft ? "Validated in this browser. Review the result below before applying." : "CSV, TSV, or semicolon-delimited text. Maximum practical size is limited by browser storage.") + "</p>" +
            '<input type="file" id="monthlyFile" accept=".csv,.txt,.tsv" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden">' +
          "</label>" +
          (uploadDraft ? P.uploadPreview(uploadDraft) : "") +
          (uploadDraft ? '<div class="row" style="margin-top:10px">' +
            '<button class="btn sm primary" data-action="apply-upload"' + (uploadDraft.validation && uploadDraft.validation.ok ? "" : " disabled") + ">Apply validated upload</button>" +
            '<button class="btn sm" data-action="clear-upload">Discard</button>' +
            '<span class="spacer"></span><span class="badge ' + (uploadDraft.validation && uploadDraft.validation.ok ? "green" : "red") + '">' +
              (uploadDraft.validation && uploadDraft.validation.ok ? "Ready to apply" : "Validation blocked") + "</span></div>" : "") +
          '<div class="divider"></div>' +
          '<div class="notes">' +
            '<div class="note"><strong>Validation</strong> checks the customer code, month, and sales value. Invalid rows are reported and skipped, never coerced to zero.</div>' +
            '<div class="note"><strong>Duplicates</strong> of the same Customer Code and month inside one file are aggregated. They are reported before apply.</div>' +
            '<div class="note"><strong>Unknown codes</strong> not in the current MT master are skipped and counted. They cannot be mapped silently.</div>' +
            '<div class="note"><strong>Append</strong> adds to the existing month value. <strong>Replace</strong> overwrites the month value for each uploaded code only.</div>' +
            '<div class="note"><strong>December</strong> becomes a full month only when a December file is applied. Until then it remains Dec MTD and is labelled partial.</div>' +
            '<div class="note"><strong>History</strong> records every applied upload. Reverting an upload recalculates all metrics from the remaining source and uploads.</div>' +
          "</div>"
      }) +
      '<div style="height:14px"></div>' +

      /* ---------------- Upload history ---------------- */
      ui.card({
        title: "Upload history",
        sub: "Applied monthly files, newest first. Reverting recalculates the dashboard.",
        tight: true,
        tools: '<span class="badge grey">' + uploads.length + " uploads</span>",
        body: '<div class="table-wrap"><table class="table"><thead><tr><th>Applied</th><th>File</th><th>Mode</th><th>Months</th><th class="num">Rows</th><th class="num">Total sales</th><th>Action</th></tr></thead><tbody>' +
          (historyRows || "<tr><td colspan=\"7\">" + ui.emptyState("No uploads applied", "Monthly files validated through this page will appear here.") + "</td></tr>") +
          "</tbody></table></div>" +
          '<div class="table-footer"><span>Uploads are stored in this browser only. Use Download backup before clearing browser data or moving to another device.</span></div>'
      }) +
      '<div style="height:14px"></div>' +

      /* ---------------- Event upload ---------------- */
      ui.card({
        title: "Event calendar upload",
        sub: "There is no event sheet in the workbook. Upload a calendar to activate Running, Upcoming, and Completed monitoring.",
        body: '<div class="row" style="margin-bottom:10px;align-items:flex-end">' +
          '<div class="field grow"><label>Required fields</label><div class="small muted" style="padding:8px 0">Customer Code, Event Name, Start Date. Optional: End Date, Customer Name, Group, Notes. Dates must be parseable by the browser.</div></div>' +
          '<button class="btn sm" data-action="download-event-template">Download event template</button>' +
          '<button class="btn sm" data-action="clear-events"' + ((local.events || []).length ? "" : " disabled") + ">Clear all events</button>" +
          "</div>" +
          '<label class="dropzone" id="eventDrop" for="eventFile">' +
            '<svg viewBox="0 0 24 24"><path d="M4 7h16v14H4z"/><path d="M8 3v6M16 3v6M4 11h16"/></svg>' +
            "<h4>" + (state.eventDraft ? esc(state.eventDraft.fileName) : "Drop an event CSV here or click to choose") + "</h4>" +
            "<p>" + ((local.events || []).length + " event rows currently stored. ") + "Validated rows are appended to the local event calendar.</p>" +
            '<input type="file" id="eventFile" accept=".csv,.txt,.tsv" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden">' +
          "</label>" +
          (state.eventDraft ? P.eventPreview(state.eventDraft) : "") +
          (state.eventDraft ? '<div class="row" style="margin-top:10px">' +
            '<button class="btn sm primary" data-action="apply-events"' + (state.eventDraft.validation && state.eventDraft.validation.ok ? "" : " disabled") + ">Append validated events</button>" +
            '<button class="btn sm" data-action="clear-events-draft">Discard</button></div>' : "") +
          '<div class="divider"></div>' +
          ui.notice("Event status is derived from the start and end dates relative to the " + esc(CORE.config.cutoffLabel) + " cut-off. An event without a start date is rejected rather than guessed.", "info")
      }) +
      '<div style="height:14px"></div>' +

      /* ---------------- Backup / restore ---------------- */
      '<div class="grid grid-2">' +
      ui.card({
        title: "Backup and restore",
        sub: "Thresholds, uploads, events, and local settings",
        body: '<p class="small muted" style="margin-top:0">A backup is a JSON file containing the browser-local configuration and upload records. It does not contain the Google Sheets source, which is always read from the live source or the bundled snapshot.</p>' +
          '<div class="row" style="margin-top:10px">' +
            '<button class="btn sm primary" data-action="download-backup">Download backup JSON</button>' +
            '<label class="btn sm" for="restoreFile">Restore from backup</label>' +
            '<input type="file" id="restoreFile" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden">' +
          "</div>" +
          '<div class="divider"></div>' +
          '<div class="metric-list">' +
            '<div class="metric-row"><span class="label">Threshold settings</span><span class="value">' + (state.local ? "Configured" : "Defaults") + "</span></div>" +
            '<div class="metric-row"><span class="label">Monthly uploads</span><span class="value">' + (local.uploads || []).length + "</span></div>" +
            '<div class="metric-row"><span class="label">Event rows</span><span class="value">' + (local.events || []).length + "</span></div>" +
            '<div class="metric-row"><span class="label">Storage key</span><span class="value mono tiny">' + esc(CORE.config.storageKey) + "</span></div>" +
          "</div>"
      }) +
      ui.card({
        title: "Reset local changes",
        sub: "Return thresholds, uploads, and events to source defaults",
        body: '<p class="small muted" style="margin-top:0">This removes every browser-local upload and event row and restores the default thresholds. The Google Sheets source is unaffected. Download a backup first if the uploads must be retained.</p>' +
          ui.notice("This action cannot be undone in the browser. The dashboard recalculates from the source immediately.", "warn") +
          '<button class="btn sm accent" data-action="reset-local" style="margin-top:10px">Reset all local data</button>'
      }) +
      "</div>" +
      '<div style="height:14px"></div>' +

      /* ---------------- Data notes ---------------- */
      ui.card({
        title: "Source discipline and calculation rules",
        sub: "Why the dashboard shows what it shows",
        body: '<div class="table-wrap"><table class="table detail-table"><thead><tr><th>Source</th><th>Used for</th><th>Notes</th></tr></thead><tbody>' +
          sourceNotes.map(function (r) {
            return "<tr><td><span class=\"cell-strong\">" + esc(r[0]) + "</span></td><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>";
          }).join("") + "</tbody></table></div>" +
          '<div class="divider"></div>' +
          '<div class="notes">' +
            '<div class="note"><strong>De-duplication.</strong> Customer outlets are unique by Customer Code. Group totals are summed from those rows, so group and outlet totals reconcile by construction.</div>' +
            '<div class="note"><strong>Missing is not zero.</strong> A blank monthly cell is excluded from averages and standard deviation. A true zero reported in the source remains zero.</div>' +
            '<div class="note"><strong>December.</strong> Dec MTD is the 1–10 December value from Monitoring MT. It is partial, is not annualised, and is not compared like-for-like with a full month. Monitoring MT repeats ' + m.mtDuplicateCodes + " Customer Codes (" + m.mtDuplicateExtraRows + " extra rows). Summing the raw column double counts " + esc(U.money(m.decDuplicateDelta)) + '; the dashboard de-duplicates by Customer Code and reports ' + esc(U.money(m.totalDec)) + '.</div>' +
            '<div class="note"><strong>Like-for-like growth.</strong> Only 2025 customer codes present in the 2026 master are compared. Low coverage and extreme YoY are flagged as master-data risk.</div>' +
            '<div class="note"><strong>Budget.</strong> Budget and claims are Customer Group / budget-account level only. No outlet-level budget exists in the source.</div>' +
            '<div class="note"><strong>Promotion effectiveness.</strong> ROI, before/during/after uplift, and spend efficiency are not measurable because the source lacks promo-level spend, dates, participating outlets, baseline, and gross margin.</div>' +
            '<div class="note"><strong>SPG.</strong> Recommendation uses November 2026, the latest complete month, and the configured threshold. December is shown only as a provisional reading.</div>' +
            '<div class="note"><strong>Classification.</strong> High Performer, Growth Opportunity, Improvement Required, and Critical/Declining follow the configurable thresholds in the settings modal. Insufficient data is never forced into a performance class.</div>' +
          "</div>" +
          (m.mtDuplicateList && m.mtDuplicateList.length ?
            '<div class="divider"></div>' +
            '<details><summary class="small bold" style="cursor:pointer">Duplicate Customer Codes in Monitoring MT — ' + m.mtDuplicateCodes + " codes · " + m.mtDuplicateExtraRows + " extra rows</summary>" +
            '<div class="table-wrap" style="margin-top:10px"><table class="table detail-table"><thead><tr><th>Customer Code</th><th>Customer Name</th><th class="num">Rows</th><th>Group mapping</th><th class="num">Dec MTD value</th><th class="num">Double-counted</th></tr></thead><tbody>' +
            m.mtDuplicateList.map(function (d) {
              return '<tr><td class="mono">' + esc(d.code) + "</td>" +
                '<td><span class="cell-strong">' + esc(d.name) + "</span></td>" +
                '<td class="num">' + d.rows + "</td>" +
                "<td>" + (d.groups.length > 1 ? '<span class="badge amber">Group conflict</span><div class="sub">' + esc(d.group) + "</div>" : esc(d.group || "—")) + "</td>" +
                '<td class="num">' + (d.dec === null ? "—" : esc(U.money(d.dec))) + "</td>" +
                '<td class="num">' + (d.decExtra ? '<span class="red bold">' + esc(U.money(d.decExtra)) + "</span>" : "—") + "</td></tr>";
            }).join("") +
            "</tbody></table></div></details>" : "")
      });
  };

  /* ---------------- Upload previews ---------------- */
  P.uploadPreview = function (draft) {
    var v = draft.validation;
    if (!v) return "";
    var total = v.totalSales || 0;
    return '<div style="margin-top:12px">' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
        '<span class="badge ' + (v.ok ? "green" : "red") + '">' + (v.ok ? "Validation passed" : "Validation blocked") + "</span>" +
        '<span class="badge grey">' + v.records.length + " valid records</span>" +
        '<span class="badge blue">' + v.months.length + " month(s)</span>" +
        '<span class="badge ' + (v.unknownCodes.length ? "amber" : "green") + '">' + v.unknownCodes.length + " unknown codes</span>" +
        '<span class="badge ' + (v.duplicates.length ? "amber" : "grey") + '">' + v.duplicates.length + " duplicates</span>" +
        '<span class="badge ' + (v.invalidRows.length ? "red" : "grey") + '">' + v.invalidRows.length + " invalid rows</span>" +
      "</div>" +
      '<div class="sub" style="margin-top:6px">Detected delimiter: <strong>' + esc(v.delimiter === "\t" ? "tab" : v.delimiter === ";" ? "semicolon" : "comma") + "</strong> · total valid sales " + esc(U.money(total, { full: true })) + "</div>" +
      mappingRows(v) +
      issueList(v.issues) +
      (v.invalidRows.length ? '<details style="margin-top:8px"><summary class="small muted">Invalid rows (' + v.invalidRows.length + ")</summary>" +
        '<div class="table-wrap" style="max-height:160px"><table class="table detail-table"><thead><tr><th>Line</th><th>Reason</th></tr></thead><tbody>' +
        v.invalidRows.slice(0, 25).map(function (r) { return "<tr><td>" + r.line + "</td><td>" + esc(r.reason) + "</td></tr>"; }).join("") +
        "</tbody></table></div></details>" : "") +
      (v.unknownCodes.length ? '<details style="margin-top:8px"><summary class="small muted">Unknown codes (' + v.unknownCodes.length + ")</summary><div class=\"small mono\" style=\"margin-top:4px\">" + esc(v.unknownCodes.slice(0, 30).join(", ")) + "</div></details>" : "") +
      previewTable(v) +
      "</div>";
  };

  P.eventPreview = function (draft) {
    var v = draft.validation;
    if (!v) return "";
    var rows = v.events.slice(0, 8).map(function (e) {
      return "<tr><td>" + esc(e.code) + "</td><td>" + esc(e.name || "—") + "</td><td>" + esc(e.eventName) + "</td>" +
        "<td>" + esc(e.start) + "</td><td>" + esc(e.end || "—") + "</td></tr>";
    }).join("");
    return '<div style="margin-top:12px">' +
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
        '<span class="badge ' + (v.ok ? "green" : "red") + '">' + (v.ok ? "Validation passed" : "Validation blocked") + "</span>" +
        '<span class="badge grey">' + v.events.length + " valid events</span>" +
      "</div>" +
      issueList(v.issues) +
      (v.events.length ? '<div class="table-wrap" style="margin-top:10px"><table class="table detail-table"><thead><tr><th>Code</th><th>Outlet</th><th>Event</th><th>Start</th><th>End</th></tr></thead><tbody>' +
        rows + "</tbody></table></div>" : "") +
      "</div>";
  };
})();
