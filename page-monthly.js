/* ============================================================
   Lezza MT Intelligence 2026 — Monthly Sales Analytics
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var CH = CHARTS;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  function threeMonthAverage(g) {
    var vals = [g.monthly[7], g.monthly[8], g.monthly[9]];
    var present = vals.filter(function (v) { return v !== null; });
    return present.length ? U.sum(present) / present.length : null;
  }

  P.monthly = function (data, state) {
    var f = state.filters;
    var m = data.meta;
    var groups = ui.filteredGroups(data, f);
    var customers = ui.filteredCustomers(data, f);

    var sumNov = U.sum(groups.map(function (g) { return g.nov; }));
    var sumOct = U.sum(groups.map(function (g) { return g.oct; }));
    var priorAvg = U.sum(groups.map(function (g) { return threeMonthAverage(g) || 0; }));
    var novVsL3M = priorAvg ? U.delta(sumNov, priorAvg) : null;
    var novVsOct = sumOct ? U.delta(sumNov, sumOct) : null;

    var matchedNovCurrent = 0, matchedNovLy = 0;
    customers.forEach(function (c) {
      if (c.nov !== null && c.lyNov !== null && c.lyNov !== undefined) {
        matchedNovCurrent += c.nov;
        matchedNovLy += c.lyNov;
      }
    });
    var novYoy = matchedNovLy ? U.delta(matchedNovCurrent, matchedNovLy) : null;
    var decTotal = U.sum(customers.map(function (c) { return c.dec === null ? 0 : c.dec; }));
    var decReported = customers.filter(function (c) { return c.dec !== null; }).length;

    var filterBar = '<div class="toolbar">' +
      ui.searchField(f.search, "Search group or outlet…") +
      ui.selectField("group", "Customer Group", ui.groupOptions(data), f.group, "All groups") +
      ui.selectField("region", "Region", ui.regionOptions(data), f.region, "All regions") +
      '<div class="toolbar-end">' + ui.exportButtons(state.monthlyView === "consistency" ? "consistency" : "monthly") + "</div></div>";

    var headActions = ui.exportButtons(state.monthlyView === "consistency" ? "consistency" : "monthly") +
      '<button class="btn sm" data-action="export-report"><svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Report</button>';

    var kpis = '<div class="kpi-grid kpi-6">' +
      ui.kpi({ label: "Nov 2026 (complete)", tone: "blue", value: esc(U.money(sumNov)), sub: "Latest complete month", foot: "Basis for classification and SPG eligibility." }) +
      ui.kpi({ label: "Oct 2026", value: esc(U.money(sumOct)), sub: "Prior month", foot: "Full month of reported sales." }) +
      ui.kpi({ label: "Nov vs prior L3M", tone: novVsL3M !== null && novVsL3M < 0 ? "red" : "green", value: U.pctText(novVsL3M), sub: "Aug–Oct average " + esc(U.money(priorAvg)), foot: "Prior three complete months, not including November." }) +
      ui.kpi({ label: "Nov vs Oct", tone: novVsOct !== null && novVsOct < 0 ? "red" : "green", value: U.pctText(novVsOct), sub: "Month-on-month", foot: "Both complete months." }) +
      ui.kpi({ label: "Nov vs Nov 2025", tone: novYoy !== null && novYoy < 0 ? "red" : "green", value: U.pctText(novYoy), sub: "Matched codes only", foot: esc(U.money(matchedNovCurrent)) + " vs " + esc(U.money(matchedNovLy)) + "." }) +
      ui.kpi({ label: "Dec MTD 2026", tone: "red", value: esc(U.money(decTotal)), sub: decReported + " of " + customers.length + " outlets", foot: "Partial 1–10 Dec; not a full month." }) +
      "</div>";

    /* chart */
    var totals = []; var ly = [];
    for (var i = 0; i < 12; i++) { totals.push(null); ly.push(null); }
    customers.forEach(function (c) {
      for (var k = 0; k < 12; k++) {
        if (c.monthly[k] !== null) totals[k] = (totals[k] === null ? 0 : totals[k]) + c.monthly[k];
        if (c.lyMonthly && c.lyMonthly[k] !== null) ly[k] = (ly[k] === null ? 0 : ly[k]) + c.lyMonthly[k];
      }
    });
    if (!m.decComplete) totals[11] = decTotal;
    var labels = CORE.config.months.slice();
    labels[11] = m.decComplete ? "Dec" : "Dec MTD";

    var chart = CH.line({
      labels: labels,
      series: [
        { name: "2026 — all outlets", values: totals, color: CORE.config.palette.navy },
        { name: "2025 — matched codes", values: ly, color: CORE.config.palette.grey, dashed: true, showDots: false }
      ],
      height: 250,
      tooltipFormat: function (v) { return U.money(v, { full: true }); }
    });

    var viewTabs = '<div class="segmented no-print">' +
      '<button type="button" data-action="monthly-view" data-view="values" class="' + (state.monthlyView !== "consistency" ? "active" : "") + '">Monthly values</button>' +
      '<button type="button" data-action="monthly-view" data-view="consistency" class="' + (state.monthlyView === "consistency" ? "active" : "") + '">Consistency analysis</button></div>';

    var body;
    if (state.monthlyView === "consistency") {
      body = P.monthlyConsistency(data, state, customers);
    } else {
      body = P.monthlyValues(data, state, groups, labels);
    }

    return ui.pageHead("Monthly Sales Analytics", "Complete-month trend discipline: November is the latest complete month; December is partial and is labelled as such throughout.", headActions) +
      filterBar + kpis +
      ui.card({
        title: "Monthly trajectory",
        sub: "2026 all outlets versus the matched 2025 baseline · December is partial",
        tools: viewTabs,
        body: chart +
          '<div class="chart-note">The 2025 line covers only customer codes that exist in both the 2026 master and Data 2025. It is a like-for-like reference, not the full 2025 universe. December 2026 is the 1–10 December MTD value and is not a full-month run-rate.</div>'
      }) +
      '<div style="height:14px"></div>' +
      body +
      '<div style="height:14px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({
        title: "Full year versus YTD — do not mix the periods",
        sub: "Definitions used in this dashboard",
        body: '<div class="notes">' +
          '<div class="note"><strong>FY 2025</strong> is the full 12-month total from the <strong>Data 2025</strong> sheet: ' + esc(U.money(m.fy2025Source)) + " across " + data.meta.matchedCodes2026 + " matched master codes. Source total is reported; matched-code baseline is " + esc(U.money(m.fy2025Matched)) + ".</div>" +
          '<div class="note"><strong>Jan–Nov 2026</strong> is the complete eleven-month 2026 total from Sheet2: ' + esc(U.money(m.totalJanNov)) + ". This is the basis for growth classification and SPG eligibility.</div>" +
          '<div class="note"><strong>YTD 2026</strong> is Jan–Nov 2026 plus the partial December MTD: ' + esc(U.money(m.totalYtd)) + ". It is not a full-year 2026 result.</div>" +
          '<div class="note"><strong>Full-year 2026</strong> does not exist until December closes. No annualisation of 10-day December data is presented as actual sales.</div>' +
          "</div>"
      }) +
      ui.card({
        title: "Consistency method",
        sub: "Numerical evidence, not visual judgement",
        body: '<ul class="clean">' +
          "<li><strong>Monthly trend</strong> uses Jan–Nov 2026 values from Sheet2. Missing months are excluded, never converted to zero.</li>" +
          "<li><strong>Standard deviation</strong> is the population standard deviation of reported monthly values; <strong>CV</strong> is SD divided by the mean.</li>" +
          "<li><strong>Consecutive declines</strong> count adjacent reported months where the later value is lower, starting from November and stopping at the first non-decline.</li>" +
          "<li><strong>Positive-growth months</strong> count adjacent reported month pairs with an increase. True zero is retained as a value; an unavailable month is not zero.</li>" +
          "<li>The consistency view defaults to outlets with at least IDR 50M Jan–Nov sales to avoid ranking very small outlets on noise. Switch to all outlets to inspect the full universe.</li>" +
          "</ul>"
      }) +
      "</div>";
  };

  /* ---------------- Monthly values table ---------------- */
  P.monthlyValues = function (data, state, groups, labels) {
    var t = data.meta.thresholds;
    var sorted = ui.sortList(groups, state.sort.monthly);
    var headers = '<th>Customer Group</th>' + labels.map(function (l) { return '<th class="num">' + esc(l) + "</th>"; }).join("") +
      ui.th("Jan–Nov 2026", "janNov", "monthly", { num: true }) +
      ui.th("Growth vs LY", "yoy", "monthly", { num: true });

    var rows = sorted.map(function (g) {
      var cells = g.monthly.map(function (v, i) {
        if (v === null) return '<td class="num"><span class="cell-muted">—</span></td>';
        var cls = i === 11 ? ' style="color:#a10d25;font-weight:600"' : "";
        return '<td class="num"' + cls + ' title="' + esc(U.money(v, { full: true })) + '">' + esc(U.moneyShort(v)) + "</td>";
      }).join("");
      return '<tr class="clickable" data-action="open-group" data-group="' + esc(g.name) + '">' +
        "<td><span class=\"cell-strong\">" + esc(g.name) + '</span><div class="sub">' + g.customers + " outlets</div></td>" +
        cells +
        '<td class="num">' + ui.moneyCell(g.janNov) + "</td>" +
        '<td class="num">' + ui.deltaCell(g.yoy, "coverage " + U.pctPlain(g.coverage, 0), 1) + "</td></tr>";
    }).join("");

    var totalCells = "";
    for (var i = 0; i < 12; i++) {
      var v = U.sum(groups.map(function (g) { return g.monthly[i] === null ? 0 : g.monthly[i]; }));
      totalCells += '<td class="num">' + (i === 11 && !data.meta.decComplete ? esc(U.moneyShort(v)) : esc(U.moneyShort(v))) + "</td>";
    }
    var totalJn = U.sum(groups.map(function (g) { return g.janNov; }));
    var matchedCurrent = U.sum(groups.map(function (g) { return g.matchedCurrent; }));
    var matchedLy = U.sum(groups.map(function (g) { return g.lyJanNov; }));
    var totalYoy = matchedLy ? U.delta(matchedCurrent, matchedLy) : null;

    var totalRow = '<tr class="subtotal"><td>Total · ' + groups.length + " groups</td>" + totalCells +
      '<td class="num">' + esc(U.money(totalJn)) + "</td>" +
      '<td class="num">' + U.trend(totalYoy) + "</td></tr>";

    ui.setExport("monthly", "Monthly Sales Analytics 2026",
      ["Customer Group"].concat(CORE.config.months, ["Jan–Nov 2026", "YoY %", "Growth coverage %"]),
      sorted.map(function (g) {
        return [g.name].concat(g.monthly.map(function (v) { return v === null ? "" : Math.round(v); }),
          [Math.round(g.janNov), g.yoy === null ? "" : U.round(g.yoy, 2), U.round(g.coverage, 1)]);
      }),
      "Dec column is MTD unless a full December upload has been applied. Cut-off " + CORE.config.cutoffLabel + ".");

    return ui.card({
      title: "Group monthly detail",
      sub: "Complete months Jan–Nov; December is partial unless explicitly uploaded as a closed month",
      tight: true,
      tools: '<span class="badge grey">' + groups.length + " groups</span>",
      body: '<div class="table-wrap tall"><table class="table"><thead><tr>' + headers + "</tr></thead><tbody>" +
        (rows || '<tr><td colspan="15">' + ui.emptyState("No groups match the filters", "Clear the search or group filter.") + "</td></tr>") +
        totalRow + "</tbody></table></div>" +
        '<div class="table-footer"><span>Values are IDR. Hover a cell for the exact amount. The December column is ' +
        (data.meta.decComplete ? "a full uploaded month." : "the partial 1–10 December MTD, not a full month.") + "</span></div>"
    }) +
      ui.notice("<strong>L3M definition.</strong> 'Nov vs prior L3M' compares November 2026 with the average of August, September, and October 2026. It deliberately excludes November itself so the current month is tested against an independent prior baseline.", "info");
  };

  /* ---------------- Consistency table ---------------- */
  P.monthlyConsistency = function (data, state, customers) {
    var t = data.meta.thresholds;
    var scope = state.consistencyScope || "material";
    var list = customers.filter(function (c) {
      return scope === "all" ? true : c.janNov >= t.materialSales;
    });
    var sort = state.sort.consistency || { key: "cv", dir: "desc" };
    list = ui.sortList(list, sort);

    var toggle = '<div class="row" style="margin-bottom:10px"><span class="muted small">Scope:</span>' +
      '<div class="segmented"><button type="button" data-action="consistency-scope" data-scope="material" class="' + (scope === "material" ? "active" : "") + '">Material outlets (≥ ' + esc(U.money(t.materialSales)) + " Jan–Nov)</button>" +
      '<button type="button" data-action="consistency-scope" data-scope="all" class="' + (scope === "all" ? "active" : "") + '">All outlets</button></div>' +
      '<span class="spacer"></span><span class="badge grey">' + list.length + " outlets</span></div>";

    var rows = list.map(function (c) {
      return '<tr class="clickable" data-action="open-customer" data-code="' + esc(c.code) + '">' +
        "<td><span class=\"cell-strong\">" + esc(c.name) + '</span><div class="sub mono">' + esc(c.code) + "</div></td>" +
        "<td>" + esc(c.group) + "</td>" +
        "<td>" + esc(c.region) + "</td>" +
        '<td class="num">' + ui.moneyCell(c.janNov) + "</td>" +
        '<td class="num">' + esc(U.moneyShort(c.mean)) + "</td>" +
        '<td class="num">' + esc(U.moneyShort(c.sd)) + "</td>" +
        '<td class="num">' + (c.cv === null ? "—" : '<span class="badge ' + (c.cv > 120 ? "red" : c.cv > 70 ? "amber" : "green") + '">' + c.cv.toFixed(0) + "%</span>") + "</td>" +
        '<td class="num">' + c.positiveMonths + " / 10</td>" +
        '<td class="num">' + (c.consecutiveDeclines >= 3 ? '<span class="badge red">' + c.consecutiveDeclines + "</span>" : c.consecutiveDeclines) + "</td>" +
        '<td class="num">' + c.missingMonths + "</td>" +
        '<td class="num">' + ui.deltaCell(c.novVsL3M, null, 1) + "</td>" +
        "<td>" + CH.spark(c.monthly, { width: 110, height: 26 }) + "</td></tr>";
    }).join("");

    ui.setExport("consistency", "Sales Consistency Analysis 2026",
      ["Customer Code", "Customer Name", "Customer Group", "Region", "Jan–Nov 2026", "Monthly mean", "Std deviation", "CV %", "Positive months", "Consecutive declines", "Missing months", "Nov vs L3M %"],
      list.map(function (c) {
        return [c.code, c.name, c.group, c.region, Math.round(c.janNov), Math.round(c.mean || 0), Math.round(c.sd || 0),
          c.cv === null ? "" : U.round(c.cv, 1), c.positiveMonths, c.consecutiveDeclines, c.missingMonths,
          c.novVsL3M === null ? "" : U.round(c.novVsL3M, 2)];
      }),
      "Jan–Nov 2026 only. Missing months excluded; true zero retained.");

    return ui.card({
      title: "Sales consistency",
      sub: "Standard deviation, coefficient of variation, consecutive declines, and positive-growth months",
      tight: true,
      tools: '<button class="btn sm" data-action="export" data-format="csv" data-table="consistency">CSV</button>' +
        '<button class="btn sm" data-action="export" data-format="xlsx" data-table="consistency">Excel</button>',
      body: toggle + '<div class="table-wrap tall"><table class="table"><thead><tr>' +
        ui.th("Outlet", "name", "consistency") +
        ui.th("Group", "group", "consistency") +
        ui.th("Region", "region", "consistency") +
        ui.th("Jan–Nov 2026", "janNov", "consistency", { num: true }) +
        ui.th("Monthly mean", "mean", "consistency", { num: true }) +
        ui.th("Std deviation", "sd", "consistency", { num: true }) +
        ui.th("CV", "cv", "consistency", { num: true }) +
        ui.th("Positive months", "positiveMonths", "consistency", { num: true }) +
        ui.th("Consecutive declines", "consecutiveDeclines", "consistency", { num: true }) +
        ui.th("Missing months", "missingMonths", "consistency", { num: true }) +
        ui.th("Nov vs L3M", "novVsL3M", "consistency", { num: true }) +
        "<th>Trend</th></tr></thead><tbody>" +
        (rows || '<tr><td colspan="12">' + ui.emptyState("No outlets in this scope", "Switch to all outlets or clear filters.") + "</td></tr>") +
        "</tbody></table></div>" +
        '<div class="table-footer"><span>CV is coloured green below 70%, amber 70–120%, and red above 120%. Consecutive declines of 3 or more are flagged. Missing months are excluded from all statistics.</span></div>'
    });
  };
})();
