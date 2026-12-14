/* ============================================================
   Lezza MT Intelligence 2026 — Executive Overview
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var CH = CHARTS;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  P.overview = function (data, state) {
    var m = data.meta;
    var p = CORE.config.palette;

    var headActions = ui.settingsButton("Thresholds") +
      '<button class="btn sm" type="button" data-action="export-report"><svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Management report</button>';

    var kpis = '<div class="kpi-grid">' +
      ui.kpi({
        label: "FY 2025 sales",
        tone: "grey",
        value: esc(U.money(m.fy2025Source)),
        sub: "Full year · Data 2025 sheet",
        foot: "Matched-code FY baseline " + esc(U.money(m.fy2025Matched)) + " across " + m.matchedCodes2025 + " codes."
      }) +
      ui.kpi({
        label: "Jan–Nov 2026",
        tone: "blue",
        value: esc(U.money(m.totalJanNov)),
        sub: U.trend(m.yoyLikeForLike) + " like-for-like",
        foot: m.activeOutlets + " active outlets · " + m.activeGroups + " groups."
      }) +
      ui.kpi({
        label: "Dec MTD 2026",
        tone: "red",
        value: esc(U.money(m.totalDec)),
        sub: m.decReported + " of " + m.outletCount + " outlets reported",
        foot: "Source: Monitoring MT column H. De-duplicated by Customer Code; raw sheet sum is " + esc(U.money(m.decRawRowSum)) + ". Partial MTD only."
      }) +
      ui.kpi({
        label: "YTD 2026",
        tone: "navy",
        value: esc(U.money(m.totalYtd)),
        sub: "Jan–Nov 2026 + Dec MTD",
        foot: "Full-year 2026 will only exist after the December close."
      }) +
      ui.kpi({
        label: "YoY growth",
        tone: m.yoyLikeForLike !== null && m.yoyLikeForLike < 0 ? "red" : "green",
        value: m.yoyLikeForLike === null ? "—" : U.pctText(m.yoyLikeForLike),
        sub: m.matchedCodes2025 + " matched codes",
        foot: "Like-for-like coverage " + U.pctPlain(m.matchedCoverage, 0) + " of current sales."
      }) +
      ui.kpi({
        label: "Active groups",
        tone: "blue",
        value: String(m.activeGroups),
        sub: "of " + m.groupCount + " groups in master",
        foot: "All group totals derive from de-duplicated outlet rows."
      }) +
      ui.kpi({
        label: "Active outlets",
        tone: "blue",
        value: String(m.activeOutlets),
        sub: m.outletCount + " unique Customer Codes",
        foot: "December reporting coverage " + U.pctPlain(m.decCoverage, 0) + "."
      }) +
      ui.kpi({
        label: "Total promo budget 2026",
        tone: "amber",
        value: esc(U.money(m.budgetTotal)),
        sub: U.pctPlain(m.budgetUtilization, 1) + " claimed",
        foot: "Alokasi " + esc(U.money(m.alokasiTotal)) + " + DUP " + esc(U.money(m.dupTotal)) + "."
      }) +
      ui.kpi({
        label: "Customers with SPG",
        tone: "green",
        value: String(m.spgOutletCount),
        sub: U.pctPlain(m.spgCoverage, 1) + " of outlets · " + m.spgNameCount + " SPG",
        foot: m.eligibleNoSpg + " outlets above the SPG threshold still unassigned."
      }) +
      "</div>";

    /* Like-for-like monthly trend: matched codes only */
    var matched = data.customers.filter(function (c) { return c.lyMonthly && c.lyMonthly.some(function (v) { return v !== null; }); });
    var cur = []; var ly = [];
    for (var i = 0; i < 12; i++) { cur.push(null); ly.push(null); }
    matched.forEach(function (c) {
      for (var k = 0; k < 12; k++) {
        if (c.monthly[k] !== null) cur[k] = (cur[k] === null ? 0 : cur[k]) + c.monthly[k];
        if (c.lyMonthly[k] !== null) ly[k] = (ly[k] === null ? 0 : ly[k]) + c.lyMonthly[k];
      }
    });
    var labels = CORE.config.months.slice();
    labels[11] = m.decComplete ? "Dec" : "Dec MTD";
    if (!m.decComplete) cur[11] = m.totalDec;

    var trendChart = CH.line({
      labels: labels,
      series: [
        { name: "2026 — outlets with 2025 baseline", values: cur, color: p.navy },
        { name: "2025 — same matched outlets", values: ly, color: p.grey, dashed: true, showDots: false }
      ],
      height: 236,
      tooltipFormat: function (v) { return U.money(v, { full: true }); }
    });

    var topGroups = data.groups.slice().sort(function (a, b) { return b.janNov - a.janNov; }).slice(0, 9);
    var topTable = '<div class="table-wrap"><table class="table"><thead><tr><th>Group</th><th class="num">Jan–Nov</th><th class="num">YoY</th><th class="num">Budget used</th><th>SPG</th><th>Class</th></tr></thead><tbody>' +
      topGroups.map(function (g) {
        return '<tr class="clickable" data-action="open-group" data-group="' + esc(g.name) + '">' +
          "<td><span class=\"cell-strong\">" + esc(g.name) + '</span><div class="sub">' + g.customers + " outlets</div></td>" +
          '<td class="num">' + esc(U.money(g.janNov)) + "</td>" +
          '<td class="num">' + ui.deltaCell(g.yoy, null, 1) + "</td>" +
          '<td class="num">' + (g.budget ? ui.utilBar(g.utilization) : '<span class="muted">—</span>') + "</td>" +
          "<td>" + (g.spgOutlets ? '<span class="badge green">' + g.spgOutlets + "</span>" : '<span class="muted">—</span>') + "</td>" +
          "<td>" + ui.classBadge(g.classification) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    var insightPreview = data.insights.slice(0, 6).map(function (ins) {
      return P.insightCard ? P.insightCard(ins, true) : "";
    }).join("");

    var budgetTop = data.budgetAccounts.slice(0, 8);
    var budgetTable = '<div class="table-wrap"><table class="table"><thead><tr><th>Account</th><th class="num">Budget</th><th class="num">Claims</th><th>Utilisation</th><th>Status</th></tr></thead><tbody>' +
      budgetTop.map(function (b) {
        return "<tr><td><span class=\"cell-strong\">" + esc(b.account) + '</span><div class="sub">' + esc(b.region || "—") + "</div></td>" +
          '<td class="num">' + esc(U.money(b.budget)) + "</td>" +
          '<td class="num">' + esc(U.money(b.claim)) + "</td>" +
          "<td>" + ui.utilBar(b.utilization) + "</td>" +
          "<td>" + ui.budgetBadge(b.status) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    var duplicateRows = (m.mtDuplicateList || []).map(function (d) {
      var names = d.names.length > 1 ? d.names.join(" / ") : d.names[0];
      var groupCell = d.groups.length > 1
        ? '<span class="badge amber">Group conflict</span><div class="sub">' + esc(d.groups.join(" / ")) + "</div>"
        : esc(d.groups[0] || "—");
      return "<tr>" +
        '<td class="mono">' + esc(d.code) + "</td>" +
        '<td><span class="cell-strong">' + esc(names) + "</span></td>" +
        '<td class="num">' + d.rows + "</td>" +
        "<td>" + groupCell + "</td>" +
        '<td class="num">' + (d.dec === null ? '<span class="cell-muted">No Dec value</span>' : esc(U.money(d.dec))) + "</td>" +
        '<td class="num">' + (d.decExtra ? '<span class="red bold">' + esc(U.money(d.decExtra)) + "</span>" : '<span class="cell-muted">—</span>') + "</td></tr>";
    }).join("");

    ui.setExport("duplicates", "Duplicate Customer Codes — Monitoring MT",
      ["Customer Code", "Customer Name", "Rows in Monitoring MT", "Customer Group mapping", "December MTD value", "Duplicate-row excess"],
      (m.mtDuplicateList || []).map(function (d) {
        return [d.code, d.name, d.rows, d.group, d.dec === null ? "" : Math.round(d.dec), Math.round(d.decExtra)];
      }),
      m.mtDuplicateCodes + " Customer Codes are repeated across " + m.mtRawRows + " Monitoring MT rows. December duplicate-row excess: " + U.money(m.decDuplicateDelta, { full: true }) + ".");

    var duplicateCard = ui.card({
      title: "Duplicate Customer Codes in Monitoring MT",
      sub: "Every repeated code and customer name behind the MTD reconciliation",
      tight: true,
      tools: '<span class="badge amber">' + m.mtDuplicateCodes + " codes · " + m.mtDuplicateExtraRows + " extra rows</span>" + ui.exportButtons("duplicates"),
      body: '<div class="table-wrap tall"><table class="table"><thead><tr>' +
        "<th>Customer Code</th><th>Customer Name</th><th class=\"num\">Rows</th><th>Group mapping</th>" +
        '<th class="num">Dec MTD value</th><th class="num">Double-counted</th></tr></thead><tbody>' +
        (duplicateRows || '<tr><td colspan="6">' + ui.emptyState("No duplicate codes", "Every Customer Code appears once in Monitoring MT.") + "</td></tr>") +
        "</tbody></table></div>" +
        '<div class="table-footer"><span>These Customer Codes appear two or three times in Monitoring MT with the same sales values. The dashboard keeps one row per code; the last column is the value that would be double counted if every row were summed. A group conflict means the repeated rows carry different group labels and should be corrected in the customer master.</span></div>'
    });

    var dataHealth = [
      { label: "Monitoring MT duplicate codes", value: m.mtDuplicateCodes, note: m.mtDuplicateExtraRows + " extra rows de-duplicated by Customer Code", tone: "amber" },
      { label: "Sheet2 duplicate codes", value: m.sheet2DuplicateCodes, note: "monthly values aggregated on duplicate rows", tone: "amber" },
      { label: "Codes without monthly data", value: 2, note: "CS075000007 and CS075000025 have no Sheet2 row", tone: "red" },
      { label: "December numeric coverage", value: m.decReported + " / " + m.outletCount, note: U.pctPlain(m.decCoverage, 0) + " of outlets reported", tone: "red" },
      { label: "2025 matched codes", value: m.matchedCodes2025 + " / " + m.matchedCodes2026, note: "like-for-like coverage " + U.pctPlain(m.matchedCoverage, 0), tone: "blue" },
      { label: "Promo names mapped", value: m.promoMappedNames + " / " + (m.promoMappedNames + m.promoUnmatchedNames), note: m.promoUnmatchedNames + " names unmatched to the MT master", tone: "amber" },
      { label: "Event source", value: m.eventCount ? m.eventCount + " events" : "No Event Data", note: m.eventCount ? "uploaded locally" : "no event sheet exists in the workbook", tone: m.eventCount ? "green" : "grey" }
    ];

    return ui.pageHead("Executive Overview", "Modern Trade performance for 2026 with a 10 December cut-off. Every metric is derived from the workbook; unavailable measures are labelled rather than estimated.", headActions) +
      kpis +
      '<div class="grid grid-2" style="margin-bottom:14px">' +
      ui.notice("<strong>December is partial.</strong> Reported December MTD is " + esc(U.money(m.totalDec)) + " from " + m.decReported + " of " + m.outletCount + " outlets over the first 10 days. It is not annualised or compared like-for-like with a full month.", "warn") +
      ui.notice("<strong>Promotion ROI is not measurable.</strong> The source records " + m.promoProgramCount + " programme names but has no promo-level spend, start/end dates, baseline, or gross margin. Effectiveness is therefore reported as <em>Not Yet Measurable</em>.", "danger") +
      "</div>" +
      '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "Like-for-like monthly trend",
        sub: "2026 versus 2025 for the " + matched.length + " outlets with a matched 2025 baseline",
        body: trendChart,
        tools: '<span class="badge grey">Matched codes only</span>'
      }) +
      ui.card({
        title: "Group classification",
        sub: "Latest complete month is November 2026",
        body: CH.donut({
          segments: [
            { label: "High Performer", value: m.classCounts["High Performer"], color: p.green, display: String(m.classCounts["High Performer"]) },
            { label: "Growth Opportunity", value: m.classCounts["Growth Opportunity"], color: p.blue, display: String(m.classCounts["Growth Opportunity"]) },
            { label: "Improvement Required", value: m.classCounts["Improvement Required"], color: p.amber, display: String(m.classCounts["Improvement Required"]) },
            { label: "Critical/Declining", value: m.classCounts["Critical/Declining"], color: p.red, display: String(m.classCounts["Critical/Declining"]) },
            { label: "Insufficient Data", value: m.classCounts["Insufficient Data"], color: p.grey, display: String(m.classCounts["Insufficient Data"]) }
          ],
          centerValue: String(m.groupCount), centerLabel: "GROUPS"
        }) +
        '<div class="chart-note">Classification uses like-for-like YoY when 2025 coverage is at least ' + m.thresholds.minCoverage + '%; otherwise the latest month versus prior L3M. Thresholds: high growth ≥ ' + m.thresholds.highGrowth + "%, critical ≤ " + m.thresholds.critical + "%."
      }) +
      "</div>" +
      '<div class="grid grid-1-2" style="margin-bottom:14px">' +
      ui.card({ title: "Largest groups", sub: "Jan–Nov 2026 revenue", body: CH.bars({ items: topGroups.map(function (g) { return { label: g.name, value: g.janNov, sub: U.pctText(g.yoy) }; }), rowHeight: 27 }) }) +
      ui.card({ title: "Top groups at a glance", sub: "Click any row to open group detail", tight: true, body: topTable }) +
      "</div>" +
      '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "Management priorities",
        sub: "Highest-priority evidence from the current dataset",
        tools: '<button class="btn sm" data-action="nav" data-route="action">Open action plan</button>',
        body: '<div class="insight-list">' + insightPreview + "</div>"
      }) +
      ui.card({
        title: "Data health",
        sub: "Coverage, duplicates, and source gaps",
        body: '<div class="metric-list">' + dataHealth.map(function (h) {
          return '<div class="metric-row"><span class="label">' + esc(h.label) + '<div class="tiny muted">' + esc(h.note) + "</div></span>" +
            '<span class="badge ' + h.tone + '">' + esc(String(h.value)) + "</span></div>";
        }).join("") + "</div>"
      }) +
      "</div>" +
      '<div class="grid grid-2" style="margin-bottom:14px">' +
      ui.card({ title: "Budget absorption — largest accounts", sub: "Group-level budget is the only budget level available", tight: true, tools: '<button class="btn sm" data-action="nav" data-route="promotions">Open promotions</button>', body: budgetTable }) +
      ui.card({
        title: "December MTD pulse",
        sub: "Partial MTD · source: Monitoring MT column H",
        body: '<div class="metric-list">' +
          '<div class="metric-row"><span class="label">Reported sales (de-duplicated)</span><span class="value">' + esc(U.money(m.totalDec)) + "</span></div>" +
          '<div class="metric-row"><span class="label">Raw sheet sum incl. duplicate rows</span><span class="value">' + esc(U.money(m.decRawRowSum)) + "</span></div>" +
          '<div class="metric-row"><span class="label">Duplicate-row excess excluded</span><span class="value red bold">' + esc(U.money(m.decDuplicateDelta)) + "</span></div>" +
          '<div class="metric-row"><span class="label">Outlets reported</span><span class="value">' + m.decReported + " of " + m.outletCount + "</span></div>" +
          '<div class="metric-row"><span class="label">Reporting coverage</span><span class="meter red"><span style="width:' + Math.min(100, m.decCoverage).toFixed(1) + '%"></span></span><span class="value">' + U.pctPlain(m.decCoverage, 0) + "</span></div>" +
          '<div class="metric-row"><span class="label">Outlets with no December value</span><span class="value">' + (m.outletCount - m.decReported) + "</span></div>" +
          '<div class="metric-row"><span class="label">Budget remaining (actual claims)</span><span class="value">' + esc(U.money(m.budgetRemainingActual)) + "</span></div>" +
          '<div class="metric-row"><span class="label">Source sisa budget (estimate basis)</span><span class="value">' + esc(U.money(m.sisaTotal)) + "</span></div>" +
          "</div>" +
          '<div class="chart-note"><strong>December reconciliation.</strong> ' + m.decRawNumericRows + " numeric December cells appear across " + m.mtRawRows + " master rows, but only " + m.decReported + " unique Customer Codes hold a value. The raw sheet sum (" + esc(U.money(m.decRawRowSum)) + ") double counts " + esc(U.money(m.decDuplicateDelta)) + " from repeated code rows; the dashboard reports the de-duplicated " + esc(U.money(m.totalDec)) + ".</div>" +
          '<div class="chart-note">The source sisa budget is based on estimated claims (' + esc(U.money(m.estimasiTotal)) + "), not actual claims. Both views are shown; neither should be presented as the other.</div>"
      }) +
      "</div>" +
      '<div style="height:14px"></div>' +
      duplicateCard +
      '<div style="height:14px"></div>' +
      ui.notice("<strong>Source discipline.</strong> FY 2025 uses the <strong>Data 2025</strong> sheet. 2026 monthly sales use <strong>Sheet2</strong>. December MTD uses only <strong>Monitoring MT</strong> column H, de-duplicated by Customer Code. Budget uses <strong>Budget</strong> at Customer Group level only. 'By SKU' and 'Input Data' are excluded because they cover a broader non-MT universe and would double count.", "info") +
      '<div style="height:14px"></div>' +
      '<div class="row"><span class="muted small">Cut-off ' + esc(CORE.config.cutoffLabel) + " · " + esc(m.source === "live" ? "Live Google Sheets" : "Verified cached snapshot") + " · " + m.outletCount + " outlets · " + m.groupCount + " groups</span><span class=\"spacer\"></span>" +
      '<button class="btn sm" data-action="export" data-format="csv" data-table="groups">Export group table</button>' +
      '<button class="btn sm" data-action="nav" data-route="groups">Open group performance</button></div>';
  };
})();
