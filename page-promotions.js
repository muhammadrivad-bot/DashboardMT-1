/* ============================================================
   Lezza MT Intelligence 2026 — Trade Promotion & Budget
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var CH = CHARTS;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  P.promotions = function (data, state) {
    var m = data.meta;
    var f = state.filters;
    var q = U.norm(f.search);
    var regionFilter = f.budgetRegion || "";
    var statusFilter = f.budgetStatus || "";

    var accounts = data.budgetAccounts.filter(function (b) {
      if (regionFilter && b.region !== regionFilter) return false;
      if (statusFilter && b.status !== statusFilter) return false;
      if (q && U.norm(b.account + " " + (b.region || "")).indexOf(q) === -1) return false;
      return true;
    });
    accounts = ui.sortList(accounts, state.sort.promotion);

    var budgetTotal = U.sum(accounts.map(function (b) { return b.budget; }));
    var claimTotal = U.sum(accounts.map(function (b) { return b.claim; }));
    var util = budgetTotal ? (claimTotal / budgetTotal) * 100 : null;
    var remaining = budgetTotal - claimTotal;
    var sisa = U.sum(accounts.map(function (b) { return b.sisa; }));
    var matchedAccounts = accounts.filter(function (b) { return b.hasMt; }).length;
    var activePromoGroups = data.groups.filter(function (g) { return g.promoProgramCount > 0; }).length;

    var regions = U.unique(data.budgetAccounts.map(function (b) { return b.region; })).sort();
    var statuses = ["On Track", "At Risk", "Over Budget", "Underutilised", "Critically Low"];

    var filterBar = '<div class="toolbar">' +
      ui.searchField(f.search, "Search budget account or region…") +
      ui.selectField("budgetRegion", "Region", regions, regionFilter, "All regions") +
      ui.selectField("budgetStatus", "Budget status", statuses, statusFilter, "All statuses") +
      '<div class="toolbar-end">' + ui.exportButtons("promotion") + "</div></div>";

    var headActions = ui.exportButtons("promotion") +
      '<button class="btn sm" type="button" data-action="export-report"><svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6M9 8h3"/></svg>Report</button>';

    var kpis = '<div class="kpi-grid kpi-6">' +
      ui.kpi({ label: "Total promo budget 2026", tone: "blue", value: esc(U.money(m.budgetTotal)), sub: "Allocated " + esc(U.money(m.alokasiTotal)) + " + DUP", foot: "Group-level accounts only. No outlet-level allocation exists." }) +
      ui.kpi({ label: "Claims to date", tone: "amber", value: esc(U.money(m.claimTotal)), sub: U.pctPlain(m.budgetUtilization, 1) + " utilisation", foot: "Claim Masuk from the Budget sheet." }) +
      ui.kpi({ label: "Remaining — actual claims", tone: m.budgetRemainingActual < 0 ? "red" : "green", value: esc(U.money(m.budgetRemainingActual)), sub: "Budget minus actual claims", foot: "This is the operational remaining budget." }) +
      ui.kpi({ label: "Source sisa budget", tone: "grey", value: esc(U.money(m.sisaTotal)), sub: "Estimate basis", foot: "Source sisa uses estimated budget claim (" + esc(U.money(m.estimasiTotal)) + "), not actual claims." }) +
      ui.kpi({ label: "Promotion programmes", tone: "blue", value: String(m.promoProgramCount), sub: m.promoMappedNames + " names mapped · " + m.promoUnmatchedNames + " unmatched", foot: "516 unique programme names across 935 rows." }) +
      ui.kpi({ label: "Groups with promo activity", tone: "green", value: String(activePromoGroups), sub: "of " + m.groupCount + " groups", foot: matchedAccounts + " of " + m.budgetAccountsTotal + " budget accounts match an MT group." }) +
      "</div>";

    var rows = accounts.map(function (b) {
      return '<tr class="' + (b.hasMt ? "clickable" : "") + '" ' + (b.hasMt ? 'data-action="open-group" data-group="' + esc(b.groupName) + '"' : 'data-action="open-budget" data-account="' + esc(b.account) + '"') + ">" +
        "<td><span class=\"cell-strong\">" + esc(b.account) + "</span>" + (b.hasMt ? '<div class="sub">MT group matched</div>' : '<div class="sub red">No MT outlet mapping</div>') + "</td>" +
        "<td>" + esc(b.region || "—") + "</td>" +
        '<td class="num">' + (b.hasMt ? ui.moneyCell(b.janNov) : '<span class="cell-muted">—</span>') + "</td>" +
        '<td class="num">' + ui.moneyCell(b.budget, "Alokasi " + U.money(b.alokasi) + " + DUP " + U.money(b.dup)) + "</td>" +
        '<td class="num">' + ui.moneyCell(b.claim) + "</td>" +
        "<td>" + ui.utilBar(b.utilization) + "</td>" +
        '<td class="num">' + (b.remainingActual < 0 ? '<span class="red bold">' + esc(U.money(b.remainingActual)) + "</span>" : ui.moneyCell(b.remainingActual)) + "</td>" +
        '<td class="num">' + ui.moneyCell(b.sisa) + "</td>" +
        "<td>" + ui.budgetBadge(b.status) + "</td>" +
        '<td class="num">' + (b.promos || (b.hasMt ? 0 : "—")) + "</td>" +
        '<td class="num">' + (b.hasMt ? b.spgOutlets : "—") + "</td></tr>";
    }).join("");

    var totalRow = '<tr class="subtotal"><td>Total · ' + accounts.length + " accounts</td><td>—</td>" +
      '<td class="num">' + esc(U.money(U.sum(accounts.map(function (b) { return b.janNov || 0; })))) + "</td>" +
      '<td class="num">' + esc(U.money(budgetTotal)) + "</td>" +
      '<td class="num">' + esc(U.money(claimTotal)) + "</td>" +
      '<td class="num">' + U.pctPlain(util, 1) + "</td>" +
      '<td class="num">' + esc(U.money(remaining)) + "</td>" +
      '<td class="num">' + esc(U.money(sisa)) + "</td>" +
      "<td>—</td><td class=\"num\">—</td><td class=\"num\">—</td></tr>";

    ui.setExport("promotion", "Trade Promotion & Budget Effectiveness 2026",
      ["Budget Account", "Region", "MT Jan–Nov 2026", "Budget (Alokasi + DUP)", "Claims", "Utilisation %", "Remaining (actual)", "Source sisa", "Budget status", "Promo programmes", "SPG outlets"],
      accounts.map(function (b) {
        return [b.account, b.region, b.hasMt ? Math.round(b.janNov) : "", Math.round(b.budget), Math.round(b.claim),
          b.utilization === null ? "" : U.round(b.utilization, 1), Math.round(b.remainingActual), Math.round(b.sisa),
          b.status, b.promos, b.hasMt ? b.spgOutlets : ""];
      }),
      "Group-level budget only. Source sisa uses estimated claims; actual remaining uses Claim Masuk.");

    var compareItems = data.budgetAccounts.slice(0, 12).map(function (b) {
      return { label: b.account, a: b.budget, b: b.claim };
    });

    var statusBuckets = {
      "On Track": { value: 0, count: 0, color: CORE.config.palette.green },
      "At Risk": { value: 0, count: 0, color: CORE.config.palette.amber },
      "Over Budget": { value: 0, count: 0, color: CORE.config.palette.red },
      "Underutilised": { value: 0, count: 0, color: CORE.config.palette.blue },
      "Critically Low": { value: 0, count: 0, color: CORE.config.palette.grey }
    };
    data.budgetAccounts.forEach(function (b) {
      if (statusBuckets[b.status]) {
        statusBuckets[b.status].value += b.budget;
        statusBuckets[b.status].count++;
      }
    });

    var promoGroups = data.groups.filter(function (g) { return g.promoProgramCount > 0; })
      .sort(function (a, b) { return b.promoProgramCount - a.promoProgramCount; }).slice(0, 12);

    var activationTable = '<div class="table-wrap"><table class="table"><thead><tr><th>Group</th><th class="num">Programmes</th><th class="num">Outlets with promo</th><th class="num">Jan–Nov</th><th class="num">Budget used</th><th>SPG</th></tr></thead><tbody>' +
      promoGroups.map(function (g) {
        return '<tr class="clickable" data-action="open-group" data-group="' + esc(g.name) + '">' +
          "<td><span class=\"cell-strong\">" + esc(g.name) + "</span></td>" +
          '<td class="num">' + g.promoProgramCount + "</td>" +
          '<td class="num">' + g.promoOutlets + " / " + g.customers + "</td>" +
          '<td class="num">' + esc(U.money(g.janNov)) + "</td>" +
          '<td class="num">' + (g.budget ? U.pctPlain(g.utilization, 1) : "—") + "</td>" +
          '<td class="num">' + g.spgOutlets + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    return ui.pageHead("Trade Promotion & Budget Effectiveness", "Activation, allocation, claims, and utilisation are measurable. Promotion ROI and before/during/after uplift are not, because the source lacks the required fields.", headActions) +
      filterBar + kpis +
      '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "Budget versus claims — largest accounts",
        sub: "Top 12 budget accounts · navy = budget, red = actual claims",
        body: CH.compareBars({ items: compareItems, aLabel: "Budget", bLabel: "Claims", colorA: CORE.config.palette.navy2, colorB: CORE.config.palette.red, rowHeight: 36 }) +
          '<div class="chart-note">A utilisation label above 100% means claims exceed the allocated budget. Claims are actual Claim Masuk values, not estimates.</div>'
      }) +
      ui.card({
        title: "Budget status distribution",
        sub: "By budget value across all budget accounts",
        body: CH.donut({
          segments: Object.keys(statusBuckets).map(function (k) {
            return { label: k, value: statusBuckets[k].value, color: statusBuckets[k].color, display: statusBuckets[k].count + " acct" };
          }),
          centerValue: U.pctPlain(m.budgetUtilization, 0), centerLabel: "UTILISED"
        }) +
          '<div class="chart-note">On Track 60–90% · At Risk 90–100% · Over Budget above 100% · Underutilised below 60%. Critically Low is below 30% but shown separately.</div>'
      }) +
      "</div>" +
      '<div class="grid grid-2" style="margin-bottom:14px">' +
      ui.card({
        title: "Effectiveness not yet measurable",
        sub: "Strict data position — no fabricated ROI",
        body: ui.notice("<strong>ROI cannot be calculated from this workbook.</strong> The Promo sheet contains only a customer/group name and a programme name. It has no approved spend, start date, end date, participating outlets, baseline sales, or gross margin. Before/during/after uplift and ROI are therefore unavailable.", "danger") +
          '<div class="divider"></div>' +
          '<div class="check-list">' +
          '<div class="check-item"><span class="ok">✓</span><span><strong>Available:</strong> programme names, customer/group mapping, activation counts, group-level budget, claims, and utilisation.</span></div>' +
          '<div class="check-item"><span class="bad">✗</span><span><strong>Missing:</strong> promo-level approved spend and actual spend allocation.</span></div>' +
          '<div class="check-item"><span class="bad">✗</span><span><strong>Missing:</strong> promotion start and end dates, and participating outlet list.</span></div>' +
          '<div class="check-item"><span class="bad">✗</span><span><strong>Missing:</strong> pre-promotion baseline and post-promotion sales by outlet.</span></div>' +
          '<div class="check-item"><span class="bad">✗</span><span><strong>Missing:</strong> gross margin or cost of goods, without which a monetary ROI is invalid.</span></div>' +
          "</div>" +
          '<div class="divider"></div>' +
          '<div class="small muted">Recommended minimum fields to enable measurement: promo ID, customer code, start date, end date, approved spend, actual spend, baseline sales window, and gross margin percentage.</div>'
      }) +
      ui.card({
        title: "Promotion mapping coverage",
        sub: "How much of the promo log can be tied to the Modern Trade master",
        body: '<div class="metric-list">' +
          '<div class="metric-row"><span class="label">Unique programme names</span><span class="value">' + m.promoProgramCount + "</span></div>" +
          '<div class="metric-row"><span class="label">Customer/group names mapped</span><span class="value">' + m.promoMappedNames + " / " + (m.promoMappedNames + m.promoUnmatchedNames) + "</span></div>" +
          '<div class="metric-row"><span class="label">Mapping rate</span><span class="meter blue"><span style="width:' + (m.promoMappedNames + m.promoUnmatchedNames ? (m.promoMappedNames / (m.promoMappedNames + m.promoUnmatchedNames)) * 100 : 0) + '%"></span></span><span class="value">' + U.pctPlain(m.promoMappedNames + m.promoUnmatchedNames ? (m.promoMappedNames / (m.promoMappedNames + m.promoUnmatchedNames)) * 100 : 0, 0) + "</span></div>" +
          '<div class="metric-row"><span class="label">Programme-group links</span><span class="value">' + m.promoGroupProgramCount + "</span></div>" +
          '<div class="metric-row"><span class="label">Unmatched names</span><span class="value red">' + m.promoUnmatchedNames + "</span></div>" +
          "</div>" +
          '<div class="divider"></div>' +
          '<div class="small muted">Unmatched sample: ' + esc(data.promotions.unmatchedSample.join(", ")) + "</div>" +
          '<div class="divider"></div>' +
          ui.notice("Programme counts are not additive across groups when the same programme name is linked to more than one customer or group. They represent programme-group links, not unique programmes.", "info")
      }) +
      "</div>" +
      ui.card({
        title: "Budget accounts",
        sub: accounts.length + " accounts in the current filter · group-level allocation only",
        tight: true,
        tools: '<span class="badge grey">' + matchedAccounts + " matched to MT</span>",
        body: '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("Budget Account", "account", "promotion") +
          ui.th("Region", "region", "promotion") +
          ui.th("MT Jan–Nov 2026", "janNov", "promotion", { num: true }) +
          ui.th("Budget", "budget", "promotion", { num: true }) +
          ui.th("Claims", "claim", "promotion", { num: true }) +
          ui.th("Utilisation", "utilization", "promotion", { num: true }) +
          ui.th("Remaining", "remainingActual", "promotion", { num: true }) +
          ui.th("Source sisa", "sisa", "promotion", { num: true }) +
          ui.th("Status", "status", "promotion") +
          ui.th("Promos", "promos", "promotion", { num: true }) +
          ui.th("SPG", "spgOutlets", "promotion", { num: true }) +
          '</tr></thead><tbody>' + (rows || '<tr><td colspan="11">' + ui.emptyState("No budget accounts match", "Adjust the search, region, or status filter.") + "</td></tr>") +
          totalRow + "</tbody></table></div>" +
          '<div class="table-footer"><span>Budget = Alokasi Budget (14%) + DUP (17%). Remaining is budget minus actual Claim Masuk. Source sisa is the workbook value based on estimated claims. Accounts without an MT outlet mapping keep their budget but show no sales.</span></div>'
      }) +
      '<div style="height:14px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({ title: "Largest promotion portfolios", sub: "Programme-group links in the current MT master", tight: true, body: activationTable }) +
      ui.card({
        title: "Budget definitions and reconciliation",
        sub: "Why two remaining-budget figures exist",
        body: '<div class="notes">' +
          '<div class="note"><strong>Budget</strong> = Alokasi Budget (14%) ' + esc(U.money(m.alokasiTotal)) + " + DUP (17%) " + esc(U.money(m.dupTotal)) + " = " + esc(U.money(m.budgetTotal)) + ".</div>" +
          '<div class="note"><strong>Claims</strong> are actual Claim Masuk: ' + esc(U.money(m.claimTotal)) + " (" + U.pctPlain(m.budgetUtilization, 1) + " of budget).</div>" +
          '<div class="note"><strong>Actual remaining</strong> = budget minus actual claims = ' + esc(U.money(m.budgetRemainingActual)) + ". Use this for operational control.</div>" +
          '<div class="note"><strong>Source sisa</strong> = ' + esc(U.money(m.sisaTotal)) + " and is based on estimated budget claims of " + esc(U.money(m.estimasiTotal)) + ". It is not the same basis as actual claims.</div>" +
          '<div class="note"><strong>Outlet allocation</strong> does not exist in the source. Any outlet-level budget shown elsewhere in this dashboard would be a pro-rata estimate and is not presented as actual.</div>' +
          '<div class="note"><strong>Effectiveness</strong> is not measurable without spend, period, baseline, and margin data. Budget utilisation is not ROI.</div>' +
          "</div>"
      }) +
      "</div>";
  };
})();
