/* ============================================================
   Lezza MT Intelligence 2026 — Management Action Plan
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  var PRIORITY_TITLE = {
    1: "Priority 1 · Act now",
    2: "Priority 2 · Resolve this cycle",
    3: "Priority 3 · Protect and monitor",
    4: "Priority 4 · Data and measurement"
  };

  /* Shared insight card — also used on the Executive Overview */
  P.insightCard = function (ins, compact) {
    var p = ins.priority || 3;
    return '<article class="insight p' + p + '">' +
      '<div class="insight-head">' +
        '<div class="insight-title">' + esc(ins.name) +
          (ins.code ? ' <span class="mono tiny muted">' + esc(ins.code) + "</span>" : "") + "</div>" +
        '<div class="insight-meta">' +
          ui.badge(ins.scope || "Portfolio", "navy") +
          (ins.tag ? ui.badge(ins.tag, "grey") : "") +
          ui.priorityBadge(p) +
        "</div>" +
      "</div>" +
      '<div class="insight-evidence"><strong>Period:</strong> ' + esc(ins.period || "—") +
        ' · <strong>Evidence:</strong> ' + esc(ins.evidence || "—") + "</div>" +
      (compact ? "" : '<div class="insight-implication"><strong>Implication:</strong> ' + esc(ins.implication || "—") + "</div>") +
      '<div class="insight-action"><span class="label">Action</span><span>' + esc(ins.action || "—") + "</span></div>" +
      "</article>";
  };

  P.action = function (data, state) {
    var m = data.meta;
    var q = U.norm(state.filters.search);
    var priority = state.actionPriority || "all";
    var scope = state.actionScope || "all";

    var insights = data.insights.filter(function (ins) {
      if (priority !== "all" && String(ins.priority) !== String(priority)) return false;
      if (scope === "group" && ins.scope !== "Customer Group") return false;
      if (scope === "outlet" && ins.scope !== "Customer Outlet") return false;
      if (scope === "portfolio" && ins.scope !== "Portfolio") return false;
      if (q) {
        var hay = U.norm([ins.name, ins.code, ins.scope, ins.tag, ins.period, ins.evidence, ins.implication, ins.action].join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    data.insights.forEach(function (ins) { counts[ins.priority || 3] = (counts[ins.priority || 3] || 0) + 1; });
    var groupCount = data.insights.filter(function (i) { return i.scope === "Customer Group"; }).length;
    var outletCount = data.insights.filter(function (i) { return i.scope === "Customer Outlet"; }).length;
    var portfolioCount = data.insights.filter(function (i) { return i.scope === "Portfolio"; }).length;

    var headActions = '<button class="btn sm" data-action="export" data-format="csv" data-table="action">' +
      '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>CSV</button>' +
      '<button class="btn sm" data-action="export" data-format="xlsx" data-table="action">' +
      '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>Excel</button>' +
      '<button class="btn sm primary" data-action="export-report">' +
      '<svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Management report</button>';

    var filterBar = '<div class="toolbar">' +
      ui.searchField(state.filters.search, "Search customer, evidence, or action…") +
      '<div class="field"><label>Priority</label><select class="select" data-action="action-priority">' +
        '<option value="all"' + (priority === "all" ? " selected" : "") + ">All priorities</option>" +
        '<option value="1"' + (String(priority) === "1" ? " selected" : "") + ">Priority 1</option>" +
        '<option value="2"' + (String(priority) === "2" ? " selected" : "") + ">Priority 2</option>" +
        '<option value="3"' + (String(priority) === "3" ? " selected" : "") + ">Priority 3</option>" +
        '<option value="4"' + (String(priority) === "4" ? " selected" : "") + ">Priority 4</option>" +
      "</select></div>" +
      '<div class="field"><label>Scope</label><select class="select" data-action="action-scope">' +
        '<option value="all"' + (scope === "all" ? " selected" : "") + ">All scopes</option>" +
        '<option value="group"' + (scope === "group" ? " selected" : "") + ">Customer Group</option>" +
        '<option value="outlet"' + (scope === "outlet" ? " selected" : "") + ">Customer Outlet</option>" +
        '<option value="portfolio"' + (scope === "portfolio" ? " selected" : "") + ">Portfolio</option>" +
      "</select></div>" +
      '<div class="toolbar-end"><span class="badge grey">' + insights.length + " actions in view</span></div></div>";

    var kpis = '<div class="kpi-grid kpi-5">' +
      ui.kpi({ label: "Management actions", tone: "navy", value: String(data.insights.length), sub: "Generated from numerical evidence", foot: "No action is created without a measured data point." }) +
      ui.kpi({ label: "Priority 1", tone: "red", value: String(counts[1] || 0), sub: "Act now", foot: "Critical decline or budget overrun." }) +
      ui.kpi({ label: "Priority 2", tone: "amber", value: String(counts[2] || 0), sub: "Resolve this cycle", foot: "Material slowdown, data risk, or budget under-use." }) +
      ui.kpi({ label: "Priority 3", tone: "blue", value: String(counts[3] || 0), sub: "Protect and monitor", foot: "High performers and baseline-coverage actions." }) +
      ui.kpi({ label: "Coverage", tone: "grey", value: groupCount + " / " + outletCount, sub: "group / outlet actions", foot: portfolioCount + " portfolio-level measurement actions." }) +
      "</div>";

    var sections = [1, 2, 3, 4].map(function (p) {
      var list = insights.filter(function (ins) { return (ins.priority || 3) === p; });
      if (!list.length) return "";
      return ui.card({
        title: PRIORITY_TITLE[p],
        sub: list.length + (list.length === 1 ? " action" : " actions") + " in the current filter",
        body: '<div class="insight-list">' + list.map(function (ins) { return P.insightCard(ins, false); }).join("") + "</div>"
      });
    }).join('<div style="height:14px"></div>');

    var tableRows = insights.map(function (ins) {
      return "<tr>" +
        "<td>" + ui.priorityBadge(ins.priority || 3) + "</td>" +
        "<td>" + esc(ins.scope || "Portfolio") + "</td>" +
        "<td><span class=\"cell-strong\">" + esc(ins.name) + "</span>" + (ins.code ? '<div class="sub mono">' + esc(ins.code) + "</div>" : "") + "</td>" +
        "<td>" + esc(ins.period || "—") + "</td>" +
        "<td>" + esc(ins.evidence || "—") + "</td>" +
        "<td>" + esc(ins.implication || "—") + "</td>" +
        "<td>" + esc(ins.action || "—") + "</td></tr>";
    }).join("");

    ui.setExport("action", "Management Action Plan 2026",
      ["Priority", "Scope", "Customer", "Customer Code", "Period", "Numerical evidence", "Implication", "Suggested action"],
      insights.map(function (ins) {
        return ["Priority " + (ins.priority || 3), ins.scope, ins.name, ins.code || "", ins.period, ins.evidence, ins.implication, ins.action];
      }),
      "Cut-off " + CORE.config.cutoffLabel + " · generated from measured data only");

    return ui.pageHead("Management Action Plan", "A prioritised action register built from measured performance, budget, SPG, promotion, and data-quality evidence. Each action names the customer, period, evidence, implication, and required response.", headActions) +
      filterBar + kpis +
      ui.notice("<strong>How priorities work.</strong> Priority 1 is immediate commercial risk, Priority 2 requires resolution in the current cycle, Priority 3 protects a strength or resolves a baseline gap, and Priority 4 addresses measurement coverage. Priorities are generated from the rules documented in Data Management, not from subjective judgement.", "info") +
      '<div style="height:14px"></div>' +
      (sections || ui.card({ title: "No actions match", body: ui.emptyState("No actions in this filter", "Clear the search or select a different priority or scope.") })) +
      '<div style="height:14px"></div>' +
      ui.card({
        title: "Action register",
        sub: "Complete evidence table for export and management review",
        tight: true,
        tools: '<span class="badge grey">' + insights.length + " rows</span>",
        body: '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          '<th>Priority</th><th>Scope</th><th>Customer</th><th>Period</th><th>Numerical evidence</th><th>Implication</th><th>Suggested action</th>' +
          "</tr></thead><tbody>" +
          (tableRows || "<tr><td colspan=\"7\">" + ui.emptyState("No actions match", "Adjust the filters above.") + "</td></tr>") +
          "</tbody></table></div>" +
          '<div class="table-footer"><span>Every row contains a customer or portfolio object, a period, numerical evidence, a business implication, and a recommended action. Export preserves the same fields.</span></div>'
      });
  };

  /* ---------------- Printable management report ---------------- */
  P.managementReportHTML = function (data) {
    var m = data.meta;
    var generated = new Date();
    var p1 = data.insights.filter(function (i) { return (i.priority || 3) === 1; });
    var p2 = data.insights.filter(function (i) { return (i.priority || 3) === 2; });
    var p3 = data.insights.filter(function (i) { return (i.priority || 3) === 3; });
    var p4 = data.insights.filter(function (i) { return (i.priority || 3) === 4; });

    var kpiRows = [
      ["FY 2025 sales (Data 2025)", U.money(m.fy2025Source, { full: true }), "Full 12-month source total"],
      ["Matched-code FY 2025 baseline", U.money(m.fy2025Matched, { full: true }), m.matchedCodes2025 + " customer codes matched to the 2026 master"],
      ["Jan–Nov 2026 sales", U.money(m.totalJanNov, { full: true }), "Complete eleven-month 2026 total from Sheet2"],
      ["Jan–Nov 2025 matched baseline", U.money(m.jn2025Matched, { full: true }), "Same matched codes only"],
      ["Like-for-like YoY", U.pctText(m.yoyLikeForLike), "Matched codes; coverage " + U.pctPlain(m.matchedCoverage, 1) + " of 2026 sales"],
      ["Dec MTD 2026", U.money(m.totalDec, { full: true }), m.decReported + " of " + m.outletCount + " outlets reported (1–10 Dec, partial)"],
      ["YTD 2026", U.money(m.totalYtd, { full: true }), "Jan–Nov 2026 plus Dec MTD; not a full year"],
      ["Active groups / outlets", m.activeGroups + " / " + m.activeOutlets, m.groupCount + " groups and " + m.outletCount + " outlets in the master"],
      ["Total promotion budget 2026", U.money(m.budgetTotal, { full: true }), "Alokasi " + U.money(m.alokasiTotal, { full: true }) + " + DUP " + U.money(m.dupTotal, { full: true })],
      ["Claims to date", U.money(m.claimTotal, { full: true }), U.pctPlain(m.budgetUtilization, 1) + " of budget; group level only"],
      ["Remaining budget (actual claims)", U.money(m.budgetRemainingActual, { full: true }), "Source sisa on estimate basis is " + U.money(m.sisaTotal, { full: true })],
      ["Customers with SPG", m.spgOutletCount + " of " + m.outletCount, U.pctPlain(m.spgCoverage, 1) + " coverage across " + m.spgNameCount + " SPG personnel"],
      ["Eligible unassigned SPG outlets", String(m.eligibleNoSpg), "Above " + U.money(m.spgThreshold, { full: true }) + " in November 2026 with no SPG"],
      ["Event source", m.eventCount ? m.eventCount + " events" : "No Event Data", m.eventCount ? "Uploaded locally" : "No event sheet exists in the workbook"]
    ];

    function insightBlock(ins) {
      return '<div class="insight p' + (ins.priority || 3) + '">' +
        '<div class="ih"><strong>' + esc(ins.name) + "</strong>" +
        '<span class="tag">' + esc(ins.scope) + "</span>" +
        '<span class="tag">Priority ' + (ins.priority || 3) + "</span></div>" +
        '<p><strong>Period:</strong> ' + esc(ins.period) + "</p>" +
        '<p><strong>Evidence:</strong> ' + esc(ins.evidence) + "</p>" +
        '<p><strong>Implication:</strong> ' + esc(ins.implication) + "</p>" +
        '<p><strong>Action:</strong> ' + esc(ins.action) + "</p>" +
        "</div>";
    }

    function groupBlock(title, list) {
      if (!list.length) return "";
      return "<h3>" + esc(title) + " (" + list.length + ")</h3>" + list.map(insightBlock).join("");
    }

    var classRows = ["High Performer", "Growth Opportunity", "Improvement Required", "Critical/Declining", "Insufficient Data"].map(function (k) {
      return "<tr><td>" + esc(k) + "</td><td class=\"r\">" + (m.classCounts[k] || 0) + "</td></tr>";
    }).join("");

    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lezza MT Management Report · ' + esc(CORE.config.cutoffLabel) + '</title>' +
      "<style>" +
      "body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#122b4d;margin:32px;font-size:11px;line-height:1.5}" +
      "h1{font-size:22px;margin:0 0 4px;letter-spacing:-.02em}h2{font-size:14px;margin:24px 0 8px;border-bottom:2px solid #c8102e;padding-bottom:4px}" +
      "h3{font-size:12px;margin:16px 0 6px;color:#0b1f3a}.sub{color:#64748b;font-size:10.5px}" +
      "table{width:100%;border-collapse:collapse;margin:8px 0 14px}th,td{border:1px solid #d9e0e9;padding:4px 6px;vertical-align:top;text-align:left}" +
      "th{background:#f1f5fa;font-size:9.5px;text-transform:uppercase;letter-spacing:.04em;color:#475569}.r{text-align:right}" +
      ".insight{border-left:3px solid #1d4ed8;background:#f8fafc;padding:7px 10px;margin:7px 0;page-break-inside:avoid}" +
      ".insight.p1{border-left-color:#c8102e}.insight.p2{border-left-color:#a16207}.insight.p3{border-left-color:#1d4ed8}.insight.p4{border-left-color:#64748b}" +
      ".insight p{margin:2px 0}.ih{margin-bottom:3px}.tag{display:inline-block;background:#e9eef6;color:#2b4f7d;border-radius:8px;padding:1px 6px;margin-left:5px;font-size:9px}" +
      ".note{background:#fff7f8;border:1px solid #f4c9d2;padding:7px 9px;margin:8px 0;color:#8c1227}.ok{background:#f2fbf6;border:1px solid #c9ebda;padding:7px 9px;margin:8px 0;color:#0b5d3d}" +
      "@media print{body{margin:14mm}h2{page-break-after:avoid}.insight{page-break-inside:avoid}}" +
      "</style></head><body>" +
      "<h1>Lezza Modern Trade — Management Report</h1>" +
      '<div class="sub">Cut-off ' + esc(CORE.config.cutoffLabel) + " · Generated " + esc(U.dateText(generated)) +
      " · " + esc(m.source === "live" ? "Live Google Sheets source" : "Verified cached snapshot") + "</div>" +
      '<div class="sub">Customer Group performance, outlet drilldown, monthly trend, trade promotion budget, SPG coverage, and management actions.</div>' +

      "<h2>1. Executive summary</h2>" +
      "<p>Modern Trade delivered <strong>" + esc(U.money(m.totalJanNov, { full: true })) + "</strong> in January–November 2026 across " +
      m.activeOutlets + " active outlets and " + m.activeGroups + " active customer groups. On the " + m.matchedCodes2025 +
      " customer codes with a matched 2025 baseline, sales moved <strong>" + esc(U.pctText(m.yoyLikeForLike)) + "</strong> against the same period last year. " +
      "The matched baseline covers " + esc(U.pctPlain(m.matchedCoverage, 1)) + " of current sales, so the growth rate is a like-for-like view rather than a comparison of the full 2025 universe.</p>" +
      "<p>December is reported only to the 10 December cut-off: <strong>" + esc(U.money(m.totalDec, { full: true })) + "</strong> from " +
      m.decReported + " of " + m.outletCount + " outlets (" + esc(U.pctPlain(m.decCoverage, 1)) + " coverage). This is a partial period and is not annualised. " +
      "YTD 2026 of <strong>" + esc(U.money(m.totalYtd, { full: true })) + "</strong> combines eleven complete months with that partial December reading.</p>" +
      "<p>Trade promotion budget for 2026 is <strong>" + esc(U.money(m.budgetTotal, { full: true })) + "</strong> at Customer Group level. Claims to date are " +
      esc(U.money(m.claimTotal, { full: true })) + " (" + esc(U.pctPlain(m.budgetUtilization, 1)) + " utilisation), leaving " +
      esc(U.money(m.budgetRemainingActual, { full: true })) + " on an actual-claim basis. The workbook's source sisa of " +
      esc(U.money(m.sisaTotal, { full: true })) + " is based on estimated claims and is not the same measure.</p>" +

      "<h2>2. Key figures</h2>" +
      '<table><thead><tr><th>Measure</th><th>Value</th><th>Basis</th></tr></thead><tbody>' +
      kpiRows.map(function (r) { return "<tr><td>" + esc(r[0]) + "</td><td class=\"r\">" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>"; }).join("") +
      "</tbody></table>" +

      "<h2>3. Group classification</h2>" +
      '<table><thead><tr><th>Classification</th><th class="r">Groups</th></tr></thead><tbody>' + classRows + "</tbody></table>" +
      '<p class="sub">Classification uses like-for-like YoY when 2025 coverage is at least ' + m.thresholds.minCoverage +
      "%; otherwise it uses November versus the prior L3M. High growth is at least " + m.thresholds.highGrowth +
      "% and critical decline is at or below " + m.thresholds.critical + "%.</p>" +

      "<h2>4. Management actions</h2>" +
      groupBlock("Priority 1 — Act now", p1) +
      groupBlock("Priority 2 — Resolve this cycle", p2) +
      groupBlock("Priority 3 — Protect and monitor", p3) +
      groupBlock("Priority 4 — Data and measurement", p4) +

      "<h2>5. Data quality and measurement limits</h2>" +
      '<div class="note"><strong>Promotion ROI is not measurable.</strong> The source records promotion programme names but no approved spend, start or end date, participating outlet list, baseline sales, or gross margin. Before/during/after uplift and ROI are therefore reported as <em>Not Yet Measurable</em>. Budget utilisation is not ROI.</div>' +
      '<div class="note"><strong>December is partial.</strong> Only ' + m.decReported + " of " + m.outletCount + " outlets reported a numeric December value by the cut-off. Missing December values are not treated as zero and no annualisation is presented as actual sales.</div>" +
      '<div class="note"><strong>No event source.</strong> ' + (m.eventCount ? m.eventCount + " event rows were uploaded locally." : "The workbook has no event sheet and no event file has been uploaded, so event status is No Event Data.") + "</div>" +
      '<div class="note"><strong>Budget level.</strong> Budget and claims exist only at Customer Group / budget-account level. Outlet-level budget does not exist in the source and is not fabricated.</div>' +
      '<div class="ok"><strong>Reconciliation.</strong> Group totals are derived from de-duplicated Customer Code rows. Group Jan–Nov 2026 totals ' + esc(U.money(m.groupReconciliation.groupsJanNov, { full: true })) +
      " equal the outlet total " + esc(U.money(m.groupReconciliation.customersJanNov, { full: true })) + ".</div>" +

      '<p class="sub" style="margin-top:22px">Sources: Monitoring MT (outlet master, L3M, December MTD), Sheet2 (2026 monthly sales), Data 2025 (FY 2025 and matched baseline), Budget (group-level allocation and claims), Promo (programme log), Performa SPG and Copy of Performa SPG Nov (roster). By SKU and Input Data are excluded because they cover a broader non-MT universe.</p>' +
      "</body></html>";
  };
})();
