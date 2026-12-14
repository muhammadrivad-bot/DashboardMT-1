/* ============================================================
   Lezza MT Intelligence 2026 — drawers and settings
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var CH = CHARTS;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  function head(title, sub) {
    return '<div class="drawer-head"><div><h3>' + esc(title) + "</h3><p>" + esc(sub) + "</p></div>" +
      '<button class="icon-btn drawer-close" type="button" data-action="close-drawer" aria-label="Close">' +
      '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  }

  function metric(label, value, note) {
    return '<div class="metric-row"><span class="label">' + esc(label) +
      (note ? '<div class="tiny muted">' + esc(note) + "</div>" : "") +
      '</span><span class="value">' + value + "</span></div>";
  }

  function actionFor(c) {
    if (c.classification === "Critical/Declining") {
      return "Escalate to the account owner with a 14-day recovery plan. Validate the customer-code mapping, review assortment and promotion execution, and set a monthly recovery trajectory.";
    }
    if (c.classification === "Improvement Required") {
      return "Review the outlet plan for the next four weeks, confirm stock and price compliance, and use the promotion calendar to rebuild the run-rate before the year closes.";
    }
    if (c.classification === "Growth Opportunity") {
      return "Confirm the growth driver, protect stock and trade terms, and decide whether additional SPG coverage or promotion support can convert the opportunity into volume.";
    }
    if (c.classification === "High Performer") {
      return "Protect the current plan, document the growth drivers, and prioritise supply and SPG coverage so the run-rate is not disrupted.";
    }
    return "Complete the customer master and monthly sales mapping before drawing a performance conclusion.";
  }

  function groupInsights(data, name) {
    return data.insights.filter(function (ins) {
      return ins.scope === "Customer Group" && ins.name === name;
    });
  }

  /* ---------------- Group drawer ---------------- */
  P.groupDrawer = function (data, name) {
    var g = data.groups.find(function (x) { return x.name === name; });
    if (!g) return head("Group not found", name) + "<div class=\"drawer-body\"><p>No matching customer group.</p></div>";

    var labels = CORE.config.months.slice();
    var values = g.monthly.slice();
    if (!data.meta.decComplete && g.dec !== null) {
      values[11] = g.dec;
      labels[11] = "Dec MTD";
    }

    var top = g.codes.map(function (code) { return data.byCode.get(code); }).filter(Boolean)
      .sort(function (a, b) { return b.janNov - a.janNov; }).slice(0, 12);

    var insights = groupInsights(data, g.name);
    var promoList = g.programs.slice(0, 18);

    return head(g.name, g.customers + " outlets · " + g.regionLabel + " · " + g.classification) +
      '<div class="drawer-body">' +
      '<div class="kpi-grid kpi-4" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
        ui.kpi({ label: "Jan–Nov 2026", value: esc(U.money(g.janNov)), sub: "Complete eleven months" }) +
        ui.kpi({ label: "Dec MTD 2026", tone: "red", value: g.decCount ? esc(U.money(g.dec)) : "—", sub: g.decCount + " of " + g.customers + " outlets reported" }) +
        ui.kpi({ label: "YoY like-for-like", tone: g.yoy !== null && g.yoy < 0 ? "red" : "green", value: U.pctText(g.yoy), sub: "Coverage " + U.pctPlain(g.coverage, 0) }) +
        ui.kpi({ label: "Budget used", tone: g.budget ? (g.utilization > 100 ? "red" : "amber") : "grey", value: g.budget ? U.pctPlain(g.utilization, 1) : "No budget", sub: g.budget ? esc(U.money(g.claim)) + " of " + esc(U.money(g.budget)) : "Group-level budget only" }) +
      "</div>" +
      ui.card({
        title: "Monthly sales trajectory",
        sub: "2026 group total · December is partial unless a full month was uploaded",
        body: CH.line({
          labels: labels,
          series: [{ name: g.name + " 2026", values: values, color: CORE.config.palette.navy }],
          height: 210,
          tooltipFormat: function (v) { return U.money(v, { full: true }); },
          showLegend: false
        }) +
          '<div class="chart-note">Values are summed from de-duplicated outlet rows. Missing months remain blank and are not treated as zero.</div>'
      }) +
      '<div style="height:12px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({
        title: "Classification evidence",
        sub: "Configuration: high ≥ " + data.meta.thresholds.highGrowth + "% · critical ≤ " + data.meta.thresholds.critical + "%",
        body: '<div class="metric-list">' +
          metric("Classification", ui.classBadge(g.classification)) +
          metric("Basis", esc(g.classBasis)) +
          metric("Confidence", esc(g.classConfidence)) +
          metric("Matched 2025 codes", g.matchedCodes + " of " + g.customers) +
          metric("2025 coverage", U.pctPlain(g.coverage, 1)) +
          metric("Data risk", g.dataRisk ? '<span class="badge red">Flagged</span>' : '<span class="badge grey">Not flagged</span>') +
          metric("November vs prior L3M", U.pctText(g.novVsL3M)) +
          metric("November vs October", U.pctText(g.novVsOct)) +
          "</div>" +
          '<div class="divider"></div>' +
          '<div class="small muted">' + esc(actionFor(g)) + "</div>"
      }) +
      ui.card({
        title: "Budget and coverage",
        sub: "Group-level allocation only",
        body: g.budget ? '<div class="metric-list">' +
          metric("Budget (Alokasi + DUP)", esc(U.money(g.budget))) +
          metric("Claims", esc(U.money(g.claim))) +
          metric("Remaining (actual)", g.budgetRemaining < 0 ? '<span class="red bold">' + esc(U.money(g.budgetRemaining)) + "</span>" : esc(U.money(g.budgetRemaining))) +
          metric("Source sisa (estimate basis)", esc(U.money(g.sisa))) +
          metric("Utilisation", ui.utilBar(g.utilization)) +
          metric("Budget status", ui.budgetBadge(g.budgetStatus)) +
          "</div>" +
          '<div class="chart-note">Source sisa is based on the workbook estimate, not actual claims. No outlet-level budget exists in the source.</div>'
          : '<p class="small muted" style="margin-top:0">No budget account matches this customer group in the Budget sheet. Budget is not allocated at outlet level in the source.</p>' +
          '<div class="divider"></div>' +
          '<div class="metric-list">' +
          metric("Promotion programmes", g.promoProgramCount ? String(g.promoProgramCount) : "None") +
          metric("Outlets with promo", g.promoOutlets + " of " + g.customers) +
          metric("SPG outlets", g.spgOutlets ? String(g.spgOutlets) : "None") +
          metric("SPG personnel", g.spgNameCount ? String(g.spgNameCount) : "—") +
          metric("Inactive SPG outlets", String(g.spgInactive)) +
          "</div>"
      }) +
      "</div>" +
      '<div style="height:12px"></div>' +
      ui.card({
        title: "Largest outlets in this group",
        sub: "Top 12 by Jan–Nov 2026 sales",
        tight: true,
        body: '<div class="table-wrap" style="max-height:300px"><table class="table detail-table"><thead><tr><th>Outlet</th><th class="num">Jan–Nov</th><th class="num">YoY</th><th>SPG</th></tr></thead><tbody>' +
          top.map(function (c) {
            return '<tr class="clickable" data-action="open-customer" data-code="' + esc(c.code) + '">' +
              "<td><span class=\"cell-strong\">" + esc(c.name) + '</span><div class="sub mono">' + esc(c.code) + "</div></td>" +
              '<td class="num">' + esc(U.money(c.janNov)) + "</td>" +
              '<td class="num">' + ui.deltaCell(c.yoy, null, 1) + "</td>" +
              "<td>" + ui.spgBadge(c.spgStatus) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
      }) +
      (promoList.length ? '<div style="height:12px"></div>' + ui.card({
        title: "Promotion programmes",
        sub: "Programme names linked to this group · no spend or period data exists",
        body: '<div class="pill-list">' + promoList.map(function (p) {
          return '<span class="badge grey">' + esc(p) + "</span>";
        }).join("") + "</div>" +
          (g.programs.length > promoList.length ? '<div class="sub" style="margin-top:6px">Showing ' + promoList.length + " of " + g.programs.length + " programme links.</div>" : "")
      }) : "") +
      (insights.length ? '<div style="height:12px"></div>' + ui.card({
        title: "Management actions for this group",
        body: '<div class="insight-list">' + insights.map(function (ins) { return P.insightCard(ins, false); }).join("") + "</div>"
      }) : "") +
      '<div class="divider"></div>' +
      '<div class="row"><button class="btn sm" data-action="view-group-outlets" data-group="' + esc(g.name) + '">Open outlets in this group</button>' +
      '<span class="spacer"></span><button class="btn sm" data-action="close-drawer">Close</button></div>' +
      "</div>";
  };

  /* ---------------- Customer drawer ---------------- */
  P.customerDrawer = function (data, code) {
    var c = data.byCode.get(code);
    if (!c) return head("Outlet not found", code) + '<div class="drawer-body"><p>No matching customer code.</p></div>';

    var labels = CORE.config.months.slice();
    var values = c.monthly.slice();
    if (!data.meta.decComplete && c.dec !== null) {
      values[11] = c.dec;
      labels[11] = "Dec MTD";
    }
    var lyValues = (c.lyMonthly || []).slice();
    if (lyValues.every(function (v) { return v === null; })) lyValues = null;

    var series = [{ name: c.name + " 2026", values: values, color: CORE.config.palette.navy }];
    if (lyValues) series.push({ name: "2025 matched baseline", values: lyValues, color: CORE.config.palette.grey, dashed: true, showDots: false });

    var spgRec = DATA.spgRecommendation(c, data.meta.spgThreshold);

    return head(c.name, c.code + " · " + c.group + " · " + c.region) +
      '<div class="drawer-body">' +
      '<div class="row" style="margin-bottom:12px">' + ui.classBadge(c.classification) + ui.spgBadge(c.spgStatus) +
        (c.dataRisk ? ui.badge("Master-data risk", "red") : "") +
        '<span class="spacer"></span><span class="badge grey">' + (c.hasMonthlySource ? "Monthly source available" : "No monthly source") + "</span></div>" +
      '<div class="kpi-grid kpi-4" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
        ui.kpi({ label: "Jan–Nov 2026", value: esc(U.money(c.janNov)), sub: c.presentMonths + " of 11 months reported" }) +
        ui.kpi({ label: "Nov 2026", value: c.nov === null ? "—" : esc(U.money(c.nov)), sub: c.novVsL3M === null ? "No L3M baseline" : U.pctText(c.novVsL3M) + " vs Aug–Oct" }) +
        ui.kpi({ label: "Dec MTD 2026", tone: "red", value: c.dec === null ? "—" : esc(U.money(c.dec)), sub: c.dec === null ? "No December report" : "Partial 1–10 Dec" }) +
        ui.kpi({ label: "YoY like-for-like", tone: c.yoy !== null && c.yoy < 0 ? "red" : "green", value: c.yoy === null ? "—" : U.pctText(c.yoy), sub: c.lyJanNov === null ? "No 2025 matched code" : esc(U.money(c.lyJanNov)) + " baseline" }) +
      "</div>" +
      ui.card({
        title: "Monthly sales trajectory",
        sub: "2026 outlet sales against the matched 2025 code where available",
        body: CH.line({
          labels: labels,
          series: series,
          height: 220,
          tooltipFormat: function (v) { return U.money(v, { full: true }); }
        }) +
          '<div class="chart-note">Missing months are gaps, not zero. December is the partial 1–10 December MTD unless a full month has been uploaded.</div>'
      }) +
      '<div style="height:12px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({
        title: "Sales consistency",
        sub: "Jan–Nov 2026 only · missing months excluded",
        body: '<div class="metric-list">' +
          metric("Monthly mean", c.mean === null ? "—" : esc(U.money(c.mean))) +
          metric("Standard deviation", c.sd === null ? "—" : esc(U.money(c.sd))) +
          metric("Coefficient of variation", c.cv === null ? "—" : c.cv.toFixed(1) + "%") +
          metric("Positive-growth months", c.positiveMonths + " of 10") +
          metric("Consecutive declines", String(c.consecutiveDeclines)) +
          metric("Missing months", String(c.missingMonths)) +
          metric("Reported months", c.presentMonths + " of 11") +
          "</div>" +
          '<div class="chart-note">CV below 70% is steady, 70–120% is variable, and above 120% is highly volatile.</div>'
      }) +
      ui.card({
        title: "Classification and recommended action",
        sub: "Why this outlet sits in its current class",
        body: '<div class="metric-list">' +
          metric("Basis", esc(c.classBasis)) +
          metric("Confidence", esc(c.classConfidence)) +
          metric("2025 baseline", c.lyJanNov === null ? "No matched code" : esc(U.money(c.lyJanNov))) +
          metric("FY 2025 matched total", c.lyTotal === null ? "—" : esc(U.money(c.lyTotal))) +
          metric("Data risk", c.dataRisk ? '<span class="badge red">Flagged</span>' : '<span class="badge grey">Not flagged</span>') +
          "</div>" +
          '<div class="divider"></div>' +
          '<div class="small">' + esc(actionFor(c)) + "</div>"
      }) +
      "</div>" +
      '<div style="height:12px"></div>' +
      '<div class="grid grid-2">' +
      ui.card({
        title: "SPG coverage",
        sub: "Roster match and allocation recommendation",
        body: '<div class="metric-list">' +
          metric("Current status", ui.spgBadge(c.spgStatus)) +
          metric("Current SPG", c.spgNames.length ? esc(c.spgNames.join(", ")) : "Not assigned") +
          metric("November roster", c.spgNovNames.length ? esc(c.spgNovNames.join(", ")) : "Not present") +
          metric("Recommendation", ui.priorityBadge(spgRec.priority)) +
          metric("Basis", spgRec.basisMonth + " · " + (spgRec.basisSales === null ? "—" : esc(U.money(spgRec.basisSales)))) +
          metric("Gap to threshold", spgRec.gap === null ? "—" : esc(U.money(spgRec.gap))) +
          metric("December reading", esc(spgRec.decAssessment)) +
          "</div>" +
          '<div class="divider"></div><div class="small muted">' + esc(spgRec.action) + "</div>"
      }) +
      ui.card({
        title: "Promotion and event context",
        sub: "Programme links and event status",
        body: '<div class="metric-list">' +
          metric("Promotion programmes", c.promoPrograms.length ? String(c.promoPrograms.length) : "None") +
          metric("Event status", ui.badge(c.eventStatus || "No Event Data", c.eventStatus === "Running" ? "green" : c.eventStatus === "Upcoming" ? "blue" : "grey")) +
          metric("Latest event", c.event && c.event.eventName ? esc(c.event.eventName) : "No Event Data") +
          metric("Event period", c.event && c.event.start ? esc(U.dateText(c.event.start)) + (c.event.end ? " – " + esc(U.dateText(c.event.end)) : "") : "—") +
          "</div>" +
          (c.promoPrograms.length ? '<div class="divider"></div><div class="pill-list">' + c.promoPrograms.slice(0, 20).map(function (p) {
            return '<span class="badge grey">' + esc(p) + "</span>";
          }).join("") + "</div>" : "") +
          '<div class="chart-note">Promotion programme names do not include spend, dates, or outlets, so they cannot be converted into ROI or uplift.</div>'
      }) +
      "</div>" +
      '<div class="divider"></div>' +
      '<div class="row"><button class="btn sm" data-action="open-group" data-group="' + esc(c.group) + '">Open group detail</button>' +
      '<span class="spacer"></span><button class="btn sm" data-action="close-drawer">Close</button></div>' +
      "</div>";
  };

  /* ---------------- Budget account drawer ---------------- */
  P.budgetDrawer = function (data, account) {
    var b = data.budgetAccounts.find(function (x) { return x.account === account; });
    if (!b) return head("Budget account not found", account) + '<div class="drawer-body"><p>No matching budget account.</p></div>';

    return head(b.account, (b.region || "No region") + " · " + b.status) +
      '<div class="drawer-body">' +
      '<div class="kpi-grid kpi-4" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
        ui.kpi({ label: "Budget 2026", value: esc(U.money(b.budget)), sub: "Alokasi " + esc(U.money(b.alokasi)) + " + DUP " + esc(U.money(b.dup)) }) +
        ui.kpi({ label: "Claims", tone: "amber", value: esc(U.money(b.claim)), sub: U.pctPlain(b.utilization, 1) + " utilisation" }) +
        ui.kpi({ label: "Remaining (actual)", tone: b.remainingActual < 0 ? "red" : "green", value: esc(U.money(b.remainingActual)), sub: "Budget minus actual claims" }) +
        ui.kpi({ label: "Source sisa", tone: "grey", value: esc(U.money(b.sisa)), sub: "Estimate-based source value" }) +
      "</div>" +
      ui.card({
        title: "Budget position",
        body: '<div class="metric-list">' +
          metric("Utilisation", ui.utilBar(b.utilization)) +
          metric("Budget status", ui.budgetBadge(b.status)) +
          metric("Estimated budget claim", esc(U.money(b.estimasi))) +
          metric("Promotion cost (source)", esc(U.money(b.biayaPromo))) +
          metric("Promo fund (source)", esc(U.money(b.promoFund))) +
          metric("Omzet 2026 (source)", esc(U.money(b.omzet2026))) +
          metric("Omzet 2025 (source)", esc(U.money(b.omzet2025))) +
          "</div>" +
          '<div class="chart-note">Source sisa uses the estimated budget claim, not actual Claim Masuk. The operational remaining budget is budget minus actual claims.</div>'
      }) +
      '<div style="height:12px"></div>' +
      ui.card({
        title: "Modern Trade link",
        body: b.hasMt ? '<div class="metric-list">' +
          metric("Customer Group", esc(b.groupName)) +
          metric("MT Jan–Nov 2026", esc(U.money(b.janNov))) +
          metric("Promotion programmes", String(b.promos)) +
          metric("SPG outlets", String(b.spgOutlets)) +
          "</div>" +
          '<div class="divider"></div><button class="btn sm" data-action="open-group" data-group="' + esc(b.groupName) + '">Open group detail</button>'
          : ui.notice("This budget account has no matching Customer Group in the Modern Trade outlet master. Its budget is retained, but no MT sales can be attributed. It may represent an account outside the MT universe or a master-data naming difference.", "warn")
      }) +
      '<div class="divider"></div>' +
      ui.notice("Outlet-level budget does not exist in the source. Any allocation to an individual outlet would be an estimate and is therefore not presented as actual.", "info") +
      '<div class="row" style="margin-top:10px"><span class="spacer"></span><button class="btn sm" data-action="close-drawer">Close</button></div>' +
      "</div>";
  };

  /* ---------------- Threshold settings ---------------- */
  P.settingsModal = function (data) {
    var t = data.meta.thresholds;
    return '<div class="modal-head"><div><h3>Performance and SPG thresholds</h3>' +
      "<p>Changes apply immediately and are stored in this browser only. Classification and SPG priorities recalculate from the same source data.</p></div>" +
      '<button class="icon-btn drawer-close" data-action="close-modal" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="modal-body">' +
      '<div class="notes" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
      '<div class="field"><label>High performer growth ≥ (%)</label><input class="input" id="setHighGrowth" type="number" step="0.5" value="' + esc(t.highGrowth) + '"></div>' +
      '<div class="field"><label>Growth opportunity floor ≥ (%)</label><input class="input" id="setLowGrowth" type="number" step="0.5" value="' + esc(t.lowGrowth) + '"></div>' +
      '<div class="field"><label>Critical decline ≤ (%)</label><input class="input" id="setCritical" type="number" step="0.5" value="' + esc(t.critical) + '"></div>' +
      '<div class="field"><label>Material outlet sales (IDR)</label><input class="input" id="setMaterialSales" type="number" step="1000000" value="' + esc(t.materialSales) + '"></div>' +
      '<div class="field"><label>Minimum 2025 coverage for YoY (%)</label><input class="input" id="setMinCoverage" type="number" step="1" value="' + esc(t.minCoverage) + '"></div>' +
      '<div class="field"><label>Monthly SPG threshold (IDR)</label><input class="input" id="setSpgThreshold" type="number" step="1000000" value="' + esc(data.meta.spgThreshold) + '"></div>' +
      "</div>" +
      '<div class="divider"></div>' +
      '<div class="notes">' +
        '<div class="note"><strong>High Performer</strong> — YoY at or above the high-growth threshold, with November not sharply below the prior L3M.</div>' +
        '<div class="note"><strong>Growth Opportunity</strong> — positive but below the high-growth threshold, or above the threshold with a recent slowdown.</div>' +
        '<div class="note"><strong>Improvement Required</strong> — negative growth above the critical threshold.</div>' +
        '<div class="note"><strong>Critical/Declining</strong> — YoY at or below the critical threshold.</div>' +
        '<div class="note"><strong>Coverage rule</strong> — if matched 2025 coverage is below the minimum, classification falls back to November versus the prior L3M, and extreme YoY is flagged as master-data risk.</div>' +
        '<div class="note"><strong>SPG</strong> — Priority 1 is at least 2× the monthly threshold and unassigned; Priority 2 is at or above it and unassigned; Priority 3 is assigned coverage or a near-threshold watchlist.</div>' +
      "</div>" +
      "</div>" +
      '<div class="modal-foot"><button class="btn sm" data-action="reset-settings">Reset defaults</button>' +
      '<span class="spacer"></span><button class="btn sm" data-action="close-modal">Cancel</button>' +
      '<button class="btn sm primary" data-action="save-settings">Save thresholds</button></div>';
  };
})();
