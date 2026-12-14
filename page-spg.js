/* ============================================================
   Lezza MT Intelligence 2026 — Event & SPG Monitoring
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var P = window.PAGES;
  var ui = P.ui;
  var esc = ui.esc;

  var EVENT_TONE = {
    "Running": "green",
    "Upcoming": "blue",
    "Completed": "grey",
    "No Event Data": "grey"
  };

  function eventBadge(status) {
    return ui.badge(status || "No Event Data", EVENT_TONE[status] || "grey");
  }

  function tabs(state) {
    var items = [
      { id: "recommendations", label: "SPG allocation" },
      { id: "roster", label: "SPG roster" },
      { id: "events", label: "Event monitoring" }
    ];
    return '<div class="tabs no-print">' + items.map(function (it) {
      return '<button type="button" data-action="spg-tab" data-tab="' + it.id + '" class="' +
        (state.spgTab === it.id ? "active" : "") + '">' + it.label + "</button>";
    }).join("") + "</div>";
  }

  P.spg = function (data, state) {
    var m = data.meta;
    var threshold = data.spg.threshold;

    var recs = data.customers.map(function (c) {
      var r = DATA.spgRecommendation(c, threshold);
      return {
        priority: r.priority,
        priorityLabel: r.label,
        action: r.action,
        basisMonth: r.basisMonth,
        basisSales: r.basisSales,
        gap: r.gap,
        decAssessment: r.decAssessment,
        dec: r.decProvisional,
        nov: c.nov,
        name: c.name,
        code: c.code,
        group: c.group,
        region: c.region,
        currentSpg: c.spgNames.length ? c.spgNames.join(", ") : "Not assigned",
        hasSpg: c.hasSpg,
        classification: c.classification,
        customer: c
      };
    });

    var p1 = recs.filter(function (r) { return r.priority === 1; });
    var p2 = recs.filter(function (r) { return r.priority === 2; });
    var p3 = recs.filter(function (r) { return r.priority === 3; });
    var eligible = recs.filter(function (r) { return r.priority > 0; });
    var provisional = recs.filter(function (r) {
      return !r.hasSpg && r.dec !== null && r.dec >= threshold;
    }).sort(function (a, b) { return b.dec - a.dec; });

    var headActions = ui.settingsButton("SPG threshold") +
      '<button class="btn sm" type="button" data-action="nav" data-route="data"><svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>Upload event data</button>';

    var kpis = '<div class="kpi-grid kpi-6">' +
      ui.kpi({ label: "Monthly SPG threshold", tone: "navy", value: esc(U.money(threshold)), sub: "IDR per month · configurable", foot: "Eligibility uses the latest complete month, November 2026." }) +
      ui.kpi({ label: "Priority 1", tone: "red", value: String(p1.length), sub: "≥ 2× threshold, unassigned", foot: "Deploy immediately; sales already justify coverage." }) +
      ui.kpi({ label: "Priority 2", tone: "amber", value: String(p2.length), sub: "≥ threshold, unassigned", foot: "Assign in the next allocation cycle." }) +
      ui.kpi({ label: "Priority 3", tone: "blue", value: String(p3.length), sub: "Retain or watchlist", foot: "Includes assigned outlets and near-threshold watchlist." }) +
      ui.kpi({ label: "Outlets with SPG", tone: "green", value: String(m.spgOutletCount), sub: U.pctPlain(m.spgCoverage, 1) + " of outlets", foot: m.spgNameCount + " SPG personnel currently cover Modern Trade outlets." }) +
      ui.kpi({ label: "Eligible, unassigned", tone: "red", value: String(m.eligibleNoSpg), sub: "Above threshold · no SPG", foot: "Priority 1 and 2 outlets requiring an assignment decision." }) +
      "</div>";

    var body;
    if (state.spgTab === "roster") {
      body = P.spgRoster(data, state);
    } else if (state.spgTab === "events") {
      body = P.spgEvents(data, state);
    } else {
      body = P.spgRecommendations(data, state, recs, provisional, eligible, threshold);
    }

    return ui.pageHead("Event & SPG Monitoring", "Deployment coverage, allocation priorities, and event status. SPG eligibility uses the latest complete month; December is shown only as a provisional reading.", headActions) +
      kpis +
      tabs(state) +
      body +
      ui.notice("<strong>Method.</strong> The SPG recommendation compares November 2026 sales with the configured monthly threshold of " +
        esc(U.money(threshold)) + ". Priority 1 is at least twice the threshold and unassigned; Priority 2 is at or above the threshold and unassigned; Priority 3 is assigned coverage or a near-threshold watchlist. A separate, clearly labelled provisional table tests December MTD against the same threshold using only the first 10 days of data.", "info");
  };

  /* ---------------- Recommendations ---------------- */
  P.spgRecommendations = function (data, state, recs, provisional, eligible, threshold) {
    var q = U.norm(state.filters.search);
    var scope = state.spgScope || "eligible";
    var list = recs.filter(function (r) {
      if (scope === "eligible" && r.priority === 0) return false;
      if (scope === "unassigned" && r.hasSpg) return false;
      if (scope === "assigned" && !r.hasSpg) return false;
      if (scope === "provisional" && !(r.dec !== null && r.dec >= threshold)) return false;
      if (q) {
        var hay = U.norm(r.name + " " + r.code + " " + r.group + " " + r.region);
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list = ui.sortList(list, state.sort.spg);

    var scopeToggle = '<div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">' +
      '<span class="muted small">Scope:</span>' +
      '<div class="segmented">' +
      '<button type="button" data-action="spg-scope" data-scope="eligible" class="' + (scope === "eligible" ? "active" : "") + '">Eligible only</button>' +
      '<button type="button" data-action="spg-scope" data-scope="unassigned" class="' + (scope === "unassigned" ? "active" : "") + '">Unassigned</button>' +
      '<button type="button" data-action="spg-scope" data-scope="assigned" class="' + (scope === "assigned" ? "active" : "") + '">Assigned</button>' +
      '<button type="button" data-action="spg-scope" data-scope="provisional" class="' + (scope === "provisional" ? "active" : "") + '">Dec above threshold</button>' +
      '<button type="button" data-action="spg-scope" data-scope="all" class="' + (scope === "all" ? "active" : "") + '">All outlets</button>' +
      "</div>" + ui.searchField(state.filters.search, "Search outlet, code, group, or region…") +
      '<span class="spacer"></span><span class="badge grey">' + list.length + " outlets</span>" +
      '<button class="btn sm" data-action="export" data-format="csv" data-table="spg">CSV</button>' +
      '<button class="btn sm" data-action="export" data-format="xlsx" data-table="spg">Excel</button></div>';

    var rows = list.map(function (r) {
      var novCell = r.basisSales === null ? '<span class="cell-muted">No complete month</span>' : ui.moneyCell(r.basisSales);
      var gapCell = r.gap === null ? '<span class="cell-muted">—</span>' :
        (r.gap === 0 ? '<span class="badge green">At / above threshold</span>' : esc(U.money(r.gap)) + '<div class="sub">to threshold</div>');
      var decCell = r.dec === null ? '<span class="cell-muted">—</span><div class="sub">no Dec report</div>' :
        '<span class="' + (r.dec >= threshold ? "cell-strong" : "cell-muted") + '">' + esc(U.money(r.dec)) + "</span><div class=\"sub\">" + esc(r.decAssessment) + "</div>";
      return '<tr class="clickable" data-action="open-customer" data-code="' + esc(r.code) + '">' +
        '<td>' + ui.priorityBadge(r.priority) + "</td>" +
        "<td><span class=\"cell-strong\">" + esc(r.name) + '</span><div class="sub mono">' + esc(r.code) + "</div></td>" +
        "<td>" + esc(r.group) + "</td>" +
        "<td>" + esc(r.region) + "</td>" +
        '<td class="num">' + novCell + "</td>" +
        '<td class="num">' + gapCell + "</td>" +
        '<td class="num">' + decCell + "</td>" +
        "<td>" + (r.hasSpg ? '<span class="badge green">' + esc(r.currentSpg) + "</span>" : '<span class="cell-muted">Not assigned</span>') + "</td>" +
        '<td><div class="small">' + esc(r.action) + "</div>" + ui.classBadge(r.classification) + "</td></tr>";
    }).join("");

    var totalEligibleNov = U.sum(eligible.map(function (r) { return r.basisSales === null ? 0 : r.basisSales; }));
    var subtotal = '<tr class="subtotal"><td>Total · ' + list.length + " outlets</td><td>—</td><td>—</td><td>—</td>" +
      '<td class="num">' + esc(U.money(U.sum(list.map(function (r) { return r.basisSales === null ? 0 : r.basisSales; })))) + "</td>" +
      '<td class="num">—</td><td class="num">' + esc(U.money(U.sum(list.map(function (r) { return r.dec === null ? 0 : r.dec; })))) + "</td>" +
      '<td>—</td><td>—</td></tr>';

    ui.setExport("spg", "SPG Allocation Recommendation 2026",
      ["Priority", "Customer Code", "Customer Name", "Customer Group", "Region", "Nov 2026 sales (basis)", "Gap to threshold", "Dec MTD 2026 (provisional)", "Dec assessment", "Current SPG", "Recommended action", "Classification"],
      list.map(function (r) {
        return [r.priorityLabel, r.code, r.name, r.group, r.region,
          r.basisSales === null ? "" : Math.round(r.basisSales),
          r.gap === null ? "" : Math.round(r.gap),
          r.dec === null ? "" : Math.round(r.dec), r.decAssessment,
          r.hasSpg ? r.currentSpg : "Not assigned", r.action, r.classification];
      }),
      "Basis: November 2026, latest complete month. Threshold " + U.money(threshold, { full: true }) + ". December is provisional 1–10 Dec MTD.");

    var provisionalRows = provisional.slice(0, 10).map(function (r) {
      return '<tr class="clickable" data-action="open-customer" data-code="' + esc(r.code) + '">' +
        "<td><span class=\"cell-strong\">" + esc(r.name) + '</span><div class="sub mono">' + esc(r.code) + "</div></td>" +
        "<td>" + esc(r.group) + "</td>" +
        '<td class="num">' + esc(U.money(r.dec)) + "</td>" +
        '<td class="num">' + esc(U.money(r.nov)) + "</td>" +
        '<td class="num">' + ui.deltaCell(r.customer.novVsL3M, null, 1) + "</td></tr>";
    }).join("");

    var provisionalCard = '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "Provisional December reading",
        sub: "Outlets above the threshold in the first 10 days with no current SPG",
        tight: true,
        tools: '<span class="badge red">' + provisional.length + " outlets</span>",
        body: provisional.length ?
          '<div class="table-wrap"><table class="table"><thead><tr><th>Outlet</th><th>Group</th><th class="num">Dec MTD</th><th class="num">Nov 2026</th><th class="num">Nov vs L3M</th></tr></thead><tbody>' +
            provisionalRows + "</tbody></table></div>" +
            '<div class="table-footer"><span>Dec MTD is a 10-day partial value and is not annualised. It supports a provisional conversation only; the allocation decision remains based on November.</span></div>'
          : ui.emptyState("No provisional exceptions", "No unassigned outlet is above the threshold on December MTD data at cut-off.")
      }) +
      ui.card({
        title: "Decision rule",
        sub: "How the priority is assigned",
        body: '<div class="notes" style="grid-template-columns:minmax(0,1fr)">' +
          '<div class="note"><strong>Priority 1</strong> — November sales are at least 2× the threshold and no SPG is assigned. Deploy immediately.</div>' +
          '<div class="note"><strong>Priority 2</strong> — November sales are at or above the threshold and no SPG is assigned. Assign in the next cycle.</div>' +
          '<div class="note"><strong>Priority 3</strong> — the outlet already has an SPG (retain and monitor) or is within 75% of the threshold (watchlist).</div>' +
          '<div class="note"><strong>Not Eligible</strong> — November sales are below 75% of the threshold or no complete-month value exists.</div>' +
          '<div class="note"><strong>Threshold</strong> — ' + esc(U.money(threshold)) + " per month. Change it from the page header and all priorities recalculate.</div>" +
          "</div>"
      }) +
      "</div>";

    return provisionalCard +
      ui.card({
        title: "SPG allocation recommendation",
        sub: "Ranked by priority using November 2026 as the latest complete month",
        tight: true,
        tools: '<span class="badge grey">' + list.length + " outlets in view</span>",
        body: scopeToggle +
          '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("Priority", "priority", "spg") +
          ui.th("Outlet", "name", "spg") +
          ui.th("Group", "group", "spg") +
          ui.th("Region", "region", "spg") +
          ui.th("Nov 2026 (basis)", "basisSales", "spg", { num: true }) +
          ui.th("Gap to threshold", "gap", "spg", { num: true }) +
          ui.th("Dec MTD (provisional)", "dec", "spg", { num: true }) +
          ui.th("Current SPG", "currentSpg", "spg") +
          ui.thPlain("Recommended action") +
          "</tr></thead><tbody>" +
          (rows || "<tr><td colspan=\"9\">" + ui.emptyState("No outlets in this scope", "Switch the scope or clear the search filter.") + "</td></tr>") +
          subtotal + "</tbody></table></div>" +
          '<div class="table-footer"><span>Eligible outlet November sales total ' + esc(U.money(totalEligibleNov)) +
          ". Priority counts are not sales additive; each outlet is counted once.</span></div>"
      });
  };

  /* ---------------- SPG roster ---------------- */
  P.spgRoster = function (data, state) {
    var rows = [];
    data.spg.current.byName.forEach(function (item) {
      var codes = Array.from(item.codes);
      var mtCodes = codes.filter(function (code) { return data.byCode.has(code); });
      var mtNov = U.sum(mtCodes.map(function (code) {
        var c = data.byCode.get(code);
        return c && c.nov !== null ? c.nov : 0;
      }));
      var groups = U.unique(mtCodes.map(function (code) {
        var c = data.byCode.get(code);
        return c ? c.group : "";
      }));
      rows.push({
        name: item.name,
        region: item.region,
        rosterOutlets: codes.length,
        mtOutlets: mtCodes.length,
        mtSales: mtNov,
        sourceSales: item.sales,
        groupCount: groups.length,
        groups: groups.slice(0, 4).join(", ")
      });
    });
    rows = ui.sortList(rows, state.sort.spgRoster);

    var q = U.norm(state.filters.search);
    if (q) {
      rows = rows.filter(function (r) { return U.norm(r.name + " " + r.region).indexOf(q) > -1; });
    }

    ui.setExport("spgRoster", "SPG Roster Coverage 2026",
      ["SPG Name", "Region", "Roster outlets", "MT outlets covered", "MT Nov 2026 sales (codes served)", "SPG roster sales (source)", "Customer groups"],
      rows.map(function (r) {
        return [r.name, r.region, r.rosterOutlets, r.mtOutlets, Math.round(r.mtSales), Math.round(r.sourceSales), r.groups];
      }),
      "MT sales are attributed to each SPG name serving the code and are not additive across personnel. Roster sales come from the source SPG sheet and include non-MT outlets.");

    var tableRows = rows.map(function (r) {
      return "<tr>" +
        "<td><span class=\"cell-strong\">" + esc(r.name) + '</span><div class="sub">' + esc(r.groups || "No MT group") + "</div></td>" +
        "<td>" + esc(r.region || "—") + "</td>" +
        '<td class="num">' + r.rosterOutlets + "</td>" +
        '<td class="num">' + r.mtOutlets + "</td>" +
        '<td class="num">' + ui.moneyCell(r.mtSales) + "</td>" +
        '<td class="num">' + ui.moneyCell(r.sourceSales) + "</td>" +
        '<td class="num">' + r.groupCount + "</td></tr>";
    }).join("");

    var coverageRows = [
      { label: "SPG personnel in current roster", value: data.spg.rosterNames },
      { label: "SPG personnel covering MT outlets", value: data.spg.mtNameCount },
      { label: "MT outlets with SPG coverage", value: data.spg.mtOutlets },
      { label: "MT outlets with an inactive SPG", value: data.spg.inactiveOutlets },
      { label: "MT outlets with an upcoming SPG", value: data.spg.upcomingOutlets },
      { label: "Roster outlets outside the MT master", value: Math.max(0, data.spg.rosterOutlets - data.spg.mtOutlets) }
    ];

    return '<div class="grid grid-2-1" style="margin-bottom:14px">' +
      ui.card({
        title: "SPG coverage summary",
        sub: "Current Performa SPG roster matched to the Modern Trade master",
        body: '<div class="metric-list">' + coverageRows.map(function (r) {
          return '<div class="metric-row"><span class="label">' + esc(r.label) + '</span><span class="value">' + r.value + "</span></div>";
        }).join("") + "</div>" +
          '<div class="divider"></div>' +
          ui.notice("The SPG workbook covers a wider universe than Modern Trade. Only " + data.spg.mtOutlets +
            " of " + data.spg.rosterOutlets + " roster outlets match a Modern Trade customer code, so roster sales are not interchangeable with MT sales.", "warn")
      }) +
      ui.card({
        title: "Roster status definitions",
        sub: "Derived from the current and November rosters",
        body: '<div class="notes" style="grid-template-columns:minmax(0,1fr)">' +
          '<div class="note"><strong>Assigned</strong> — an SPG name exists in the current roster and the outlet has November sales.</div>' +
          '<div class="note"><strong>Upcoming</strong> — an SPG name exists in the current roster but the outlet has no November sales yet.</div>' +
          '<div class="note"><strong>Inactive</strong> — the outlet had an SPG in the November roster but none in the current roster.</div>' +
          '<div class="note"><strong>Not Assigned</strong> — no SPG appears in either roster.</div>' +
          '<div class="note">No assignment start or end date exists in the source, so tenure cannot be measured.</div>' +
          "</div>"
      }) +
      "</div>" +
      ui.card({
        title: "SPG roster",
        sub: "Personnel, outlet coverage, and sales attributable to served Modern Trade codes",
        tight: true,
        tools: ui.exportButtons("spgRoster") + '<span class="badge grey">' + rows.length + " personnel</span>",
        body: '<div class="row" style="margin-bottom:10px">' + ui.searchField(state.filters.search, "Search SPG name or region…") + "</div>" +
          '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("SPG name", "name", "spgRoster") +
          ui.th("Region", "region", "spgRoster") +
          ui.th("Roster outlets", "rosterOutlets", "spgRoster", { num: true }) +
          ui.th("MT outlets", "mtOutlets", "spgRoster", { num: true }) +
          ui.th("MT Nov 2026 sales", "mtSales", "spgRoster", { num: true }) +
          ui.th("Roster sales (source)", "sourceSales", "spgRoster", { num: true }) +
          ui.th("Groups", "groupCount", "spgRoster", { num: true }) +
          "</tr></thead><tbody>" +
          (tableRows || "<tr><td colspan=\"7\">" + ui.emptyState("No SPG personnel match", "Clear the search filter.") + "</td></tr>") +
          "</tbody></table></div>" +
          '<div class="table-footer"><span>MT sales attribute the full November value of a served code to each SPG name. When one outlet is served by more than one person, the value is repeated and is not additive across the roster.</span></div>'
      });
  };

  /* ---------------- Events ---------------- */
  P.spgEvents = function (data, state) {
    var events = data.events.list.slice();
    var q = U.norm(state.filters.search);
    if (q) {
      events = events.filter(function (e) {
        return U.norm([e.name, e.code, e.group, e.eventName, e.notes].join(" ")).indexOf(q) > -1;
      });
    }
    events = ui.sortList(events, state.sort.events);

    ui.setExport("events", "Event Monitoring 2026",
      ["Customer Code", "Customer Name", "Customer Group", "Event Name", "Start", "End", "Status", "Notes"],
      events.map(function (e) {
        return [e.code, e.name, e.group, e.eventName, e.start, e.end, e.computedStatus, e.notes];
      }),
      events.length ? "Event status is derived from start and end dates relative to the 10 Dec 2026 cut-off." : "No event source exists in the workbook and no event file has been uploaded.");

    if (!data.events.count) {
      return '<div class="grid grid-2-1" style="margin-bottom:14px">' +
        ui.card({
          title: "No event source available",
          sub: "The workbook contains no event sheet and no event file has been uploaded",
          body: ui.emptyState("No Event Data", "Event status is therefore reported as No Event Data for every outlet. Upload an event calendar to activate running, upcoming, and completed status.", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') +
            '<div class="row" style="margin-top:12px;justify-content:center">' +
            '<button class="btn sm" data-action="download-event-template">Download event template</button>' +
            '<button class="btn sm primary" data-action="nav" data-route="data">Open upload center</button></div>'
        }) +
        ui.card({
          title: "What is required",
          sub: "Minimum fields to activate monitoring",
          body: '<div class="notes" style="grid-template-columns:minmax(0,1fr)">' +
            '<div class="note"><strong>Customer Code</strong> — must match the Modern Trade master.</div>' +
            '<div class="note"><strong>Event Name</strong> — the activity or programme being monitored.</div>' +
            '<div class="note"><strong>Start Date</strong> and <strong>End Date</strong> — used to derive Running, Upcoming, or Completed against the cut-off.</div>' +
            '<div class="note"><strong>Optional</strong> — customer name, group, and notes for reporting context.</div>' +
            '<div class="note">Without dates, an event cannot be placed in the running, upcoming, or completed states.</div>' +
            "</div>"
        }) +
        "</div>" +
        ui.notice("<strong>No fabricated events.</strong> The dashboard does not infer events from promotion programme names, because a promotion record has no start date, end date, or outlet participation list in the source.", "info");
    }

    var running = data.events.running;
    var upcoming = data.events.upcoming;
    var completed = data.events.completed;

    var rows = events.map(function (e) {
      return '<tr class="clickable" data-action="open-customer" data-code="' + esc(e.code) + '">' +
        "<td><span class=\"cell-strong\">" + esc(e.eventName) + '</span><div class="sub">' + esc(e.notes || "") + "</div></td>" +
        "<td>" + esc(e.name) + '<div class="sub mono">' + esc(e.code) + "</div></td>" +
        "<td>" + esc(e.group || "—") + "</td>" +
        "<td>" + esc(U.dateText(e.start)) + "</td>" +
        "<td>" + esc(e.end ? U.dateText(e.end) : "—") + "</td>" +
        "<td>" + eventBadge(e.computedStatus) + "</td></tr>";
    }).join("");

    return '<div class="kpi-grid kpi-4" style="margin-bottom:14px">' +
      ui.kpi({ label: "Events in source", value: String(data.events.count), sub: "Uploaded locally", foot: "No event sheet exists in the workbook." }) +
      ui.kpi({ label: "Running at cut-off", tone: "green", value: String(running), sub: "Start passed · end not reached" }) +
      ui.kpi({ label: "Upcoming", tone: "blue", value: String(upcoming), sub: "Start after 10 Dec 2026" }) +
      ui.kpi({ label: "Completed", tone: "grey", value: String(completed), sub: "End before the cut-off" }) +
      "</div>" +
      ui.card({
        title: "Event monitoring",
        sub: "Status is calculated against the 10 December 2026 cut-off",
        tight: true,
        tools: '<div class="row">' + ui.exportButtons("events") +
          '<button class="btn sm" data-action="download-event-template">Template</button>' +
          '<button class="btn sm" data-action="nav" data-route="data">Add events</button></div>',
        body: '<div class="row" style="margin-bottom:10px">' + ui.searchField(state.filters.search, "Search event, outlet, code, or group…") + "</div>" +
          '<div class="table-wrap tall"><table class="table"><thead><tr>' +
          ui.th("Event", "eventName", "events") +
          ui.th("Outlet", "name", "events") +
          ui.th("Group", "group", "events") +
          ui.th("Start", "start", "events") +
          ui.th("End", "end", "events") +
          ui.th("Status", "computedStatus", "events") +
          "</tr></thead><tbody>" +
          (rows || "<tr><td colspan=\"6\">" + ui.emptyState("No events match", "Clear the search filter.") + "</td></tr>") +
          "</tbody></table></div>" +
          '<div class="table-footer"><span>Event status is generated only from uploaded start and end dates. It is not inferred from promotion names or sales patterns.</span></div>'
      }) +
      '<div style="height:14px"></div>' +
      ui.notice("<strong>Event data is local.</strong> Uploaded events are stored in this browser only. They are not written back to Google Sheets and are not shared with other users unless the backup file is restored on their device.", "info");
  };
})();
