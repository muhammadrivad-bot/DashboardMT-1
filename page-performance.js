/* ============================================================
   Lezza MT Intelligence 2026 — Customer Group & Outlet pages
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var CH = CHARTS;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  /* ================= Customer Group ================= */
  P.performanceGroups = function (data, state) {
    var f = state.filters;
    var t = data.meta.thresholds;
    var groups = ui.filteredGroups(data, f);
    groups = ui.sortList(groups, state.sort.groups);

    var totalFy = U.sum(groups.map(function (g) { return g.lyTotal; }));
    var totalJn = U.sum(groups.map(function (g) { return g.janNov; }));
    var totalDec = U.sum(groups.map(function (g) { return g.dec; }));
    var totalYtd = U.sum(groups.map(function (g) { return g.ytd; }));
    var totalMatchedCurrent = U.sum(groups.map(function (g) { return g.matchedCurrent; }));
    var totalMatchedLy = U.sum(groups.map(function (g) { return g.lyJanNov; }));
    var totalYoy = totalMatchedLy ? U.delta(totalMatchedCurrent, totalMatchedLy) : null;
    var totalBudget = U.sum(groups.map(function (g) { return g.budget || 0; }));
    var totalClaim = U.sum(groups.map(function (g) { return g.claim || 0; }));
    var totalRemaining = totalBudget - totalClaim;
    var totalSpg = U.sum(groups.map(function (g) { return g.spgOutlets; }));
    var totalPromoLinks = U.sum(groups.map(function (g) { return g.promoProgramCount; }));
    var totalOutlets = U.sum(groups.map(function (g) { return g.customers; }));
    var totalDecReported = U.sum(groups.map(function (g) { return g.decCount; }));

    var headActions = ui.exportButtons("groups") + ui.settingsButton("Thresholds") +
      '<button class="btn sm" type="button" data-action="export-report"><svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Report</button>';

    var filterBar = '<div class="toolbar">' +
      ui.searchField(f.search, "Search group, customer, or code…") +
      ui.selectField("group", "Customer Group", ui.groupOptions(data), f.group, "All groups") +
      ui.selectField("region", "Region", ui.regionOptions(data), f.region, "All regions") +
      ui.selectField("classification", "Classification", ui.classificationOptions(), f.classification, "All classes") +
      '<div class="toolbar-end">' + ui.exportButtons("groups") + "</div></div>";

    var kpis = '<div class="kpi-grid kpi-4">' +
      ui.kpi({ label: "Groups in view", tone: "blue", value: groups.length + '<span class="muted" style="font-size:13px;font-weight:600"> / ' + data.meta.groupCount + "</span>", sub: totalOutlets + " outlets aggregated", foot: "Group totals derive from de-duplicated outlet rows." }) +
      ui.kpi({ label: "Jan–Nov 2026", value: esc(U.money(totalJn)), sub: U.trend(totalYoy) + " like-for-like", foot: "Matched 2025 coverage " + U.pctPlain(totalJn ? (totalMatchedCurrent / totalJn) * 100 : 0, 0) + "." }) +
      ui.kpi({ label: "Dec MTD 2026", tone: "red", value: esc(U.money(totalDec)), sub: totalDecReported + " of " + totalOutlets + " outlets reported", foot: "Partial period; not comparable to a full month." }) +
      ui.kpi({ label: "Promo budget used", tone: totalClaim > totalBudget ? "red" : "amber", value: esc(U.money(totalClaim)), sub: esc(U.pctPlain(totalBudget ? (totalClaim / totalBudget) * 100 : null, 1)) + " of " + esc(U.money(totalBudget)), foot: "Group-level budget only; no outlet-level allocation exists." }) +
      "</div>";

    var rows = groups.map(function (g) {
      var expanded = !!state.expandedGroups[g.name];
      var decCell = g.decCount ? ui.moneyCell(g.dec, g.decCount + " of " + g.customers + " outlets reported") : '<span class="cell-muted">—</span><div class="sub">No December report</div>';
      var growthCell = ui.deltaCell(g.yoy, "coverage " + U.pctPlain(g.coverage, 0) + (g.dataRisk ? " · data risk" : ""), 1);
      var promoCell = g.promoProgramCount ? '<span class="badge blue">' + g.promoProgramCount + " programs</span>" +
        '<div class="sub">' + g.promoOutlets + " outlets with promo</div>" : '<span class="cell-muted">No promo</span>';
      var budgetCell;
      if (g.budget) {
        budgetCell = '<span class="cell-strong" title="' + esc(U.money(g.claim, { full: true })) + '">' + esc(U.money(g.claim)) + "</span>" +
          "<div>" + ui.utilBar(g.utilization) + "</div>";
      } else {
        budgetCell = '<span class="cell-muted">—</span><div class="sub">No group budget</div>';
      }
      var remainingCell;
      if (g.budget) {
        remainingCell = '<span class="' + (g.budgetRemaining < 0 ? "red bold" : "cell-strong") + '" title="' + esc(U.money(g.budgetRemaining, { full: true })) + '">' +
          esc(U.money(g.budgetRemaining)) + "</span>" +
          '<div class="sub">Source sisa ' + esc(U.money(g.sisa)) + "</div>";
      } else {
        remainingCell = '<span class="cell-muted">—</span>';
      }
      var spgCell = g.spgOutlets ? '<span class="cell-strong">' + g.spgOutlets + " outlets</span>" +
        '<div class="sub">' + g.spgNameCount + " SPG" + (g.spgInactive ? " · " + g.spgInactive + " inactive" : "") + "</div>" :
        '<span class="cell-muted">Not assigned</span>';

      var outletRows = g.codes.map(function (code) { return data.byCode.get(code); })
        .filter(Boolean)
        .sort(function (a, b) { return b.janNov - a.janNov; });
      var topOutlets = outletRows.slice(0, 60);
      var detailRows = topOutlets.map(function (c) {
        return '<tr class="clickable" data-action="open-customer" data-code="' + esc(c.code) + '">' +
          "<td><span class=\"cell-strong\">" + esc(c.name) + '</span><div class="sub mono">' + esc(c.code) + "</div></td>" +
          "<td>" + esc(c.region) + "</td>" +
          '<td class="num">' + ui.moneyCell(c.janNov) + "</td>" +
          '<td class="num">' + (c.nov === null ? "—" : esc(U.money(c.nov))) + "</td>" +
          '<td class="num">' + (c.dec === null ? '<span class="muted">—</span>' : esc(U.money(c.dec))) + "</td>" +
          '<td class="num">' + ui.deltaCell(c.yoy, null, 1) + "</td>" +
          "<td>" + ui.spgBadge(c.spgStatus) + "</td>" +
          "<td>" + ui.classBadge(c.classification) + "</td></tr>";
      }).join("");

      var detail = '<tr class="expanded"><td colspan="10" style="padding:0;background:#f7faff;border-bottom:1px solid var(--line)">' +
        '<div style="padding:12px 16px 14px">' +
        '<div class="row" style="margin-bottom:8px"><strong style="font-size:12px">' + esc(g.name) + " outlet drilldown</strong>" +
        '<span class="badge grey">' + g.customers + " outlets</span>" +
        '<span class="badge blue">' + esc(g.regionLabel) + "</span>" +
        '<span style="flex:1"></span>' +
        '<button class="btn sm" data-action="view-group-outlets" data-group="' + esc(g.name) + '">View all in Outlets</button>' +
        '<button class="btn sm" data-action="open-group" data-group="' + esc(g.name) + '">Group detail</button></div>' +
        '<div class="table-wrap" style="max-height:340px;border:1px solid var(--line);border-radius:8px">' +
        '<table class="table detail-table"><thead><tr><th>Outlet</th><th>Region</th><th class="num">Jan–Nov 2026</th><th class="num">Nov 2026</th><th class="num">Dec MTD</th><th class="num">YoY</th><th>SPG</th><th>Class</th></tr></thead>' +
        "<tbody>" + (detailRows || '<tr><td colspan="8" class="muted" style="padding:16px">No outlet rows in the current filter.</td></tr>') + "</tbody></table></div>" +
        (g.customers > 60 ? '<div class="sub" style="margin-top:6px">Showing the 60 largest outlets of ' + g.customers + ". Use “View all in Outlets” for the full list.</div>" : "") +
        "</div></td></tr>";

      return '<tr class="clickable' + (expanded ? " expanded" : "") + '" data-action="open-group" data-group="' + esc(g.name) + '">' +
        '<td><div class="group-cell"><button class="expand" type="button" data-action="toggle-group" data-group="' + esc(g.name) + '" aria-label="Toggle outlet drilldown">' + (expanded ? "−" : "+") + "</button>" +
        '<div><div class="cell-strong">' + esc(g.name) + '</div><div class="sub">' + g.customers + " outlets · " + esc(g.regionLabel) + " · " + ui.classBadge(g.classification) + "</div></div></div></td>" +
        '<td class="num">' + ui.moneyCell(g.lyTotal, g.matchedCodes + " matched codes") + "</td>" +
        '<td class="num">' + ui.moneyCell(g.janNov) + "</td>" +
        '<td class="num">' + decCell + "</td>" +
        '<td class="num">' + ui.moneyCell(g.ytd) + "</td>" +
        '<td class="num">' + growthCell + "</td>" +
        "<td>" + promoCell + "</td>" +
        '<td class="num">' + budgetCell + "</td>" +
        '<td class="num">' + remainingCell + "</td>" +
        "<td>" + spgCell + "</td></tr>" + (expanded ? detail : "");
    }).join("");

    var totalRow = '<tr class="subtotal">' +
      "<td>Total · " + groups.length + " groups</td>" +
      '<td class="num">' + esc(U.money(totalFy)) + '<div class="sub">matched 2025 codes</div></td>' +
      '<td class="num">' + esc(U.money(totalJn)) + "</td>" +
      '<td class="num">' + esc(U.money(totalDec)) + '<div class="sub">' + totalDecReported + " outlets</div></td>" +
      '<td class="num">' + esc(U.money(totalYtd)) + "</td>" +
      '<td class="num">' + U.trend(totalYoy) + '<div class="sub">coverage ' + U.pctPlain(totalJn ? (totalMatchedCurrent / totalJn) * 100 : 0, 0) + "</div></td>" +
      '<td><span class="badge blue">' + totalPromoLinks + " program links</span></td>" +
      '<td class="num">' + esc(U.money(totalClaim)) + '<div class="sub">' + U.pctPlain(totalBudget ? (totalClaim / totalBudget) * 100 : null, 1) + " used</div></td>" +
      '<td class="num">' + esc(U.money(totalRemaining)) + '<div class="sub">source sisa ' + esc(U.money(U.sum(groups.map(function (g) { return g.sisa; })))) + "</div></td>" +
      '<td class="num">' + totalSpg + " outlets</td></tr>";

    ui.setExport("groups", "Customer Group Performance 2026",
      ["Customer Group", "Outlets", "FY 2025 (matched codes)", "Jan–Nov 2026", "Dec MTD 2026", "YTD 2026", "YoY %", "2025 coverage %", "Promo programs", "Budget", "Claims", "Utilisation %", "Remaining (actual)", "Source sisa", "SPG outlets", "SPG personnel", "Classification"],
      groups.map(function (g) {
        return [g.name, g.customers, Math.round(g.lyTotal || 0), Math.round(g.janNov), Math.round(g.dec), Math.round(g.ytd),
          g.yoy === null ? "" : U.round(g.yoy, 2), U.round(g.coverage, 1), g.promoProgramCount,
          Math.round(g.budget || 0), Math.round(g.claim || 0), g.utilization === null ? "" : U.round(g.utilization, 1),
          Math.round(g.budgetRemaining || 0), Math.round(g.sisa || 0), g.spgOutlets, g.spgNameCount, g.classification];
      }),
      "Cut-off " + CORE.config.cutoffLabel + " · FY 2025 from Data 2025 matched codes · group budget only");

    return ui.pageHead("Customer Group Performance", "Primary Modern Trade view. Group totals are built from de-duplicated outlet rows so every group reconciles to the outlet table.", headActions) +
      filterBar + kpis +
      ui.notice("<strong>How to read this table.</strong> FY 2025 and Growth use only 2025 customer codes matched to the 2026 master (" + data.meta.matchedCodes2025 + " codes; " + U.pctPlain(data.meta.matchedCoverage, 0) + " of Jan–Nov 2026 sales). Groups with low coverage are flagged as master-data risk. December is partial and is never treated as a full month.", "info") +
      '<div style="height:12px"></div>' +
      ui.card({
        title: "Customer Group summary",
        sub: groups.length + " groups · click a row for group detail, or use + to expand outlet drilldown",
        tight: true,
        tools: '<span class="badge grey">' + data.meta.outletCount + " outlets reconciles</span>",
        body: '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("Customer Group", "name", "groups") +
          ui.th("FY 2025", "lyTotal", "groups", { num: true }) +
          ui.th("Jan–Nov 2026", "janNov", "groups", { num: true }) +
          ui.th("Dec MTD 2026", "dec", "groups", { num: true }) +
          ui.th("YTD 2026", "ytd", "groups", { num: true }) +
          ui.th("Growth vs LY", "yoy", "groups", { num: true }) +
          ui.th("Promo Activation", "promoProgramCount", "groups") +
          ui.th("Budget Used", "claim", "groups", { num: true }) +
          ui.th("Remaining Budget", "budgetRemaining", "groups", { num: true }) +
          ui.th("SPG", "spgOutlets", "groups", { num: true }) +
          '</tr></thead><tbody>' + (rows || '<tr><td colspan="10">' + ui.emptyState("No groups match the filters", "Clear the search or classification filter to see all groups.") + "</td></tr>") +
          totalRow + "</tbody></table></div>" +
          '<div class="table-footer"><span>Group totals reconcile to ' + totalOutlets + " outlet rows. Budget is group-level only; remaining budget is shown on both an actual-claim and source-estimate basis.</span></div>"
      }) +
      '<div style="height:14px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({ title: "Largest groups by Jan–Nov 2026", sub: "Top 10 in the current filter", body: CH.bars({ items: groups.slice().sort(function (a, b) { return b.janNov - a.janNov; }).slice(0, 10).map(function (g) { return { label: g.name, value: g.janNov, sub: U.pctText(g.yoy) }; }), rowHeight: 27 }) }) +
      ui.card({ title: "Classification distribution", sub: "Thresholds are configurable", body: CH.donut({ segments: [
        { label: "High Performer", value: data.meta.classCounts["High Performer"], color: CORE.config.palette.green, display: String(data.meta.classCounts["High Performer"]) },
        { label: "Growth Opportunity", value: data.meta.classCounts["Growth Opportunity"], color: CORE.config.palette.blue, display: String(data.meta.classCounts["Growth Opportunity"]) },
        { label: "Improvement Required", value: data.meta.classCounts["Improvement Required"], color: CORE.config.palette.amber, display: String(data.meta.classCounts["Improvement Required"]) },
        { label: "Critical/Declining", value: data.meta.classCounts["Critical/Declining"], color: CORE.config.palette.red, display: String(data.meta.classCounts["Critical/Declining"]) },
        { label: "Insufficient Data", value: data.meta.classCounts["Insufficient Data"], color: CORE.config.palette.grey, display: String(data.meta.classCounts["Insufficient Data"]) }
      ], centerValue: String(data.meta.groupCount), centerLabel: "GROUPS" }) }) +
      "</div>";
  };

  /* ================= Outlets ================= */
  P.outlets = function (data, state) {
    var f = state.filters;
    var list = ui.filteredCustomers(data, f);
    var sort = state.sort.outlets;
    list = ui.sortList(list, sort);

    var pageSize = state.outletPageSize;
    var totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    var page = Math.min(Math.max(1, state.outletPage), totalPages);
    var start = (page - 1) * pageSize;
    var pageRows = list.slice(start, start + pageSize);

    var totalJn = U.sum(list.map(function (c) { return c.janNov; }));
    var totalNov = U.sum(list.map(function (c) { return c.nov === null ? 0 : c.nov; }));
    var totalDec = U.sum(list.map(function (c) { return c.dec === null ? 0 : c.dec; }));
    var decReported = list.filter(function (c) { return c.dec !== null; }).length;
    var matched = list.filter(function (c) { return c.lyJanNov !== null; });
    var matchedYoy = U.delta(U.sum(matched.map(function (c) { return c.janNov; })), U.sum(matched.map(function (c) { return c.lyJanNov; }))) ;
    var spgCount = list.filter(function (c) { return c.hasSpg; }).length;

    var filterBar = '<div class="toolbar">' +
      ui.searchField(f.search, "Search outlet name, code, or group…") +
      ui.selectField("group", "Customer Group", ui.groupOptions(data), f.group, "All groups") +
      ui.selectField("region", "Region", ui.regionOptions(data), f.region, "All regions") +
      ui.selectField("classification", "Classification", ui.classificationOptions(), f.classification, "All classes") +
      ui.selectField("spg", "SPG status", ui.spgOptions(), f.spg, "All SPG statuses") +
      '<div class="toolbar-end">' + ui.exportButtons("outlets") + "</div></div>";

    var headActions = ui.exportButtons("outlets") +
      '<button class="btn sm" type="button" data-action="export-report"><svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Report</button>';

    var kpis = '<div class="kpi-grid kpi-4">' +
      ui.kpi({ label: "Outlets in view", tone: "blue", value: list.length + '<span class="muted" style="font-size:13px;font-weight:600"> / ' + data.meta.outletCount + "</span>", sub: data.meta.activeOutlets + " active this year", foot: "De-duplicated by Customer Code." }) +
      ui.kpi({ label: "Jan–Nov 2026", value: esc(U.money(totalJn)), sub: matched.length + " with 2025 baseline", foot: "Nov 2026 " + U.money(totalNov) + "." }) +
      ui.kpi({ label: "Dec MTD 2026", tone: "red", value: esc(U.money(totalDec)), sub: decReported + " of " + list.length + " reported", foot: "Partial 1–10 Dec period." }) +
      ui.kpi({ label: "Like-for-like YoY", tone: matchedYoy !== null && matchedYoy < 0 ? "red" : "green", value: matchedYoy === null ? "—" : U.pctText(matchedYoy), sub: spgCount + " outlets with SPG", foot: "Only matched 2025 codes are compared." }) +
      "</div>";

    var rows = pageRows.map(function (c) {
      return '<tr class="clickable" data-action="open-customer" data-code="' + esc(c.code) + '">' +
        "<td><span class=\"cell-strong\">" + esc(c.name) + '</span><div class="sub mono">' + esc(c.code) + "</div></td>" +
        "<td>" + esc(c.group) + "</td>" +
        "<td>" + esc(c.region) + "</td>" +
        '<td class="num">' + ui.moneyCell(c.janNov) + "</td>" +
        '<td class="num">' + ui.moneyCell(c.nov) + "</td>" +
        '<td class="num">' + (c.dec === null ? '<span class="cell-muted">—</span><div class="sub">No report</div>' : ui.moneyCell(c.dec, c.decSource === "upload" ? "uploaded" : "partial")) + "</td>" +
        '<td class="num">' + ui.deltaCell(c.yoy, c.lyJanNov !== null ? "matched code" : "no 2025 code", 1) + "</td>" +
        '<td class="num">' + ui.deltaCell(c.novVsL3M, "vs Aug–Oct", 1) + "</td>" +
        '<td><div class="row" style="gap:6px;flex-wrap:nowrap">' + CH.spark(c.monthly, { width: 90, height: 24 }) +
        '<span class="tiny muted">CV ' + (c.cv === null ? "—" : c.cv.toFixed(0) + "%") + "</span></div>" +
        '<div class="sub">' + c.positiveMonths + " up months · " + c.consecutiveDeclines + " consecutive declines</div></td>" +
        "<td>" + (c.promoPrograms.length ? '<span class="badge blue">' + c.promoPrograms.length + "</span>" : '<span class="cell-muted">—</span>') + "</td>" +
        "<td>" + ui.spgBadge(c.spgStatus) + "</td>" +
        "<td>" + ui.classBadge(c.classification) + "</td></tr>";
    }).join("");

    ui.setExport("outlets", "Customer Outlet Performance 2026",
      ["Customer Code", "Customer Name", "Customer Group", "Region", "Jan–Nov 2026", "Nov 2026", "Dec MTD 2026", "YTD 2026", "YoY %", "Nov vs L3M %", "CV %", "Consecutive declines", "Positive months", "Missing months", "SPG status", "SPG names", "Classification"],
      list.map(function (c) {
        return [c.code, c.name, c.group, c.region, Math.round(c.janNov), Math.round(c.nov || 0), c.dec === null ? "" : Math.round(c.dec),
          Math.round(c.ytd), c.yoy === null ? "" : U.round(c.yoy, 2), c.novVsL3M === null ? "" : U.round(c.novVsL3M, 2),
          c.cv === null ? "" : U.round(c.cv, 1), c.consecutiveDeclines, c.positiveMonths, c.missingMonths,
          c.spgStatus, c.spgNames.join("; "), c.classification];
      }),
      "Cut-off " + CORE.config.cutoffLabel + " · " + list.length + " outlets in filter");

    var pager = '<div class="table-footer"><span>Showing ' + (list.length ? start + 1 : 0) + "–" + Math.min(start + pageSize, list.length) + " of " + list.length + " outlets</span>" +
      '<div class="pager"><label class="tiny muted" style="display:flex;align-items:center;gap:5px">Rows' +
      '<select class="select" data-page-size style="padding:3px 6px;min-height:26px"><option' + (pageSize === 50 ? " selected" : "") + '>50</option><option' + (pageSize === 100 ? " selected" : "") + '>100</option><option' + (pageSize === 200 ? " selected" : "") + ">200</option></select></label>" +
      '<button data-action="outlet-page" data-page-no="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ">Prev</button>" +
      "<span>Page " + page + " of " + totalPages + "</span>" +
      '<button data-action="outlet-page" data-page-no="' + (page + 1) + '"' + (page >= totalPages ? " disabled" : "") + ">Next</button></div></div>";

    return ui.pageHead("Customer Outlet Performance", "Every outlet is de-duplicated by Customer Code. Use filters, sorting, and row drilldown to inspect customer-level performance.", headActions) +
      filterBar + kpis +
      ui.card({
        title: "Outlet performance",
        sub: "Click any row to open the customer profile, monthly trend, and management evidence",
        tight: true,
        tools: '<span class="badge grey">' + totalPages + " pages</span>",
        body: '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("Outlet", "name", "outlets") +
          ui.th("Group", "group", "outlets") +
          ui.th("Region", "region", "outlets") +
          ui.th("Jan–Nov 2026", "janNov", "outlets", { num: true }) +
          ui.th("Nov 2026", "nov", "outlets", { num: true }) +
          ui.th("Dec MTD 2026", "dec", "outlets", { num: true }) +
          ui.th("YoY", "yoy", "outlets", { num: true }) +
          ui.th("Nov vs L3M", "novVsL3M", "outlets", { num: true }) +
          ui.th("Sales consistency", "cv", "outlets") +
          ui.thPlain("Promo", { num: true }) +
          ui.th("SPG", "spgStatus", "outlets") +
          ui.th("Classification", "classification", "outlets") +
          '</tr></thead><tbody>' + (rows || '<tr><td colspan="12">' + ui.emptyState("No outlets match the filters", "Adjust the search, group, region, classification, or SPG filter.") + "</td></tr>") +
          "</tbody></table></div>" + pager
      }) +
      '<div style="height:14px"></div>' +
      ui.notice("<strong>December is partial.</strong> Only " + data.meta.decReported + " of " + data.meta.outletCount + " outlets have a numeric December value at the 10 Dec 2026 cut-off. Outlet rows without December data show a dash; they are not treated as zero. Sales consistency uses Jan–Nov 2026 only and excludes missing months from the standard deviation and coefficient of variation.", "warn");
  };
})();
