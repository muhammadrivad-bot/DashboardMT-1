/* ============================================================
   Lezza MT Intelligence 2026 — data layer
   Normalisation · de-duplication · aggregation · classification
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var DATA = {};

  function rowsOf(raw, key) {
    var t = raw && raw.tables ? raw.tables[key] : null;
    return t && Array.isArray(t.rows) ? t.rows : [];
  }

  function isHeader(row, matcher) {
    if (!row) return true;
    var joined = row.slice(0, 4).map(function (v) { return U.clean(v).toLowerCase(); }).join("|");
    return matcher.test(joined);
  }

  function arr12() {
    return [null, null, null, null, null, null, null, null, null, null, null, null];
  }

  function sumPresent(values) {
    var total = 0, count = 0;
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (typeof v === "number" && isFinite(v)) { total += v; count++; }
    }
    return { total: total, count: count };
  }

  function meanPresent(values) {
    var s = sumPresent(values);
    return s.count ? s.total / s.count : null;
  }

  function stdDev(values) {
    var s = sumPresent(values);
    if (s.count < 2) return null;
    var mean = s.total / s.count;
    var variance = 0;
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (typeof v === "number" && isFinite(v)) variance += Math.pow(v - mean, 2);
    }
    return Math.sqrt(variance / s.count);
  }

  function classify(metrics, t) {
    var yoy = metrics.yoy;
    var l3 = metrics.novVsL3M;
    var coverage = metrics.coverage;
    var reliable = yoy !== null && (coverage === null || coverage >= t.minCoverage);
    var cls, basis, confidence;

    if (reliable) {
      basis = "YoY like-for-like";
      if (yoy >= t.highGrowth) {
        cls = l3 !== null && l3 < -8 ? "Growth Opportunity" : "High Performer";
        confidence = "High";
      } else if (yoy >= t.lowGrowth) {
        cls = "Growth Opportunity";
        confidence = "Medium";
      } else if (yoy > t.critical) {
        cls = "Improvement Required";
        confidence = "Medium";
      } else {
        cls = "Critical/Declining";
        confidence = "High";
      }
    } else if (l3 !== null) {
      basis = "Latest month vs prior L3M";
      confidence = "Low — no reliable LY baseline";
      if (l3 >= 2) cls = "Growth Opportunity";
      else if (l3 <= -15) cls = "Critical/Declining";
      else cls = "Improvement Required";
    } else {
      basis = "Insufficient data";
      cls = "Insufficient Data";
      confidence = "None";
    }

    var dataRisk = false;
    if (yoy !== null && coverage !== null && coverage < t.minCoverage && Math.abs(yoy) > 30) {
      dataRisk = true;
      confidence = "Master-data risk";
    }

    return { classification: cls, basis: basis, confidence: confidence, dataRisk: dataRisk };
  }

  DATA.eventStatus = function (event, cutoffISO) {
    if (!event || !event.start) return "No Event Data";
    var cutoff = U.parseDate(cutoffISO || CORE.config.cutoff);
    var start = U.parseDate(event.start);
    var end = U.parseDate(event.end || event.start);
    if (!start) return "No Event Data";
    if (start > cutoff) return "Upcoming";
    if (end && end < cutoff) return "Completed";
    return "Running";
  };

  /* ---------------- Main build ---------------- */
  DATA.build = function (raw, local, previousData) {
    var thresholds = Object.assign({}, CORE.config.thresholdsDefault, (local && local.thresholds) || {});
    var spgThreshold = local && typeof local.spgThreshold === "number" ? local.spgThreshold : CORE.config.spgThresholdDefault;
    var generatedAt = raw && raw.meta && raw.meta.generatedAt ? raw.meta.generatedAt : new Date().toISOString();

    /* ---- Monitoring MT master (de-duplicated by Customer Code) ---- */
    var mtMap = new Map();
    var mtDuplicateMap = new Map();
    var mtDuplicateCodes = 0;
    var mtRawRows = 0;
    var decRawRowSum = 0;
    var decRawNumericRows = 0;
    rowsOf(raw, "mt").forEach(function (r) {
      var code = U.clean(r[1]);
      if (!code) return;
      mtRawRows++;
      var rec = {
        code: code,
        group: U.clean(r[2]) || "Non Group",
        name: U.clean(r[3]) || code,
        region: (U.clean(r[4]) || "LAINNYA").toUpperCase(),
        avg2026: U.num(r[5]),
        avgL3M: U.num(r[6]),
        dec: U.num(r[7]),
        pctL3M: U.num(r[8])
      };
      if (rec.dec !== null) { decRawRowSum += rec.dec; decRawNumericRows++; }

      var dup = mtDuplicateMap.get(code);
      if (!dup) {
        dup = { code: code, rows: 0, names: [], groups: [], dec: null, decRaw: 0, decExtra: 0 };
        mtDuplicateMap.set(code, dup);
      }
      dup.rows++;
      if (rec.name && dup.names.indexOf(rec.name) === -1) dup.names.push(rec.name);
      if (rec.group && dup.groups.indexOf(rec.group) === -1) dup.groups.push(rec.group);
      if (rec.dec !== null) {
        dup.decRaw += rec.dec;
        if (dup.dec === null) dup.dec = rec.dec;
        else dup.decExtra += rec.dec;
      }

      var prev = mtMap.get(code);
      if (!prev) {
        mtMap.set(code, rec);
      } else {
        if (prev.group === "Non Group" && rec.group !== "Non Group") {
          prev.group = rec.group;
          prev.name = rec.name;
        }
        if (!prev.name && rec.name) prev.name = rec.name;
        if (prev.dec === null && rec.dec !== null) prev.dec = rec.dec;
        if (prev.avg2026 === null && rec.avg2026 !== null) prev.avg2026 = rec.avg2026;
        if (prev.avgL3M === null && rec.avgL3M !== null) prev.avgL3M = rec.avgL3M;
        if (!prev.region || prev.region === "LAINNYA") prev.region = rec.region || prev.region;
      }
    });

    var mtDuplicates = Array.from(mtDuplicateMap.values()).filter(function (d) { return d.rows > 1; })
      .map(function (d) {
        return {
          code: d.code,
          name: d.names.join(" / "),
          names: d.names,
          group: d.groups.join(" / "),
          groups: d.groups,
          rows: d.rows,
          dec: d.dec,
          decRaw: d.decRaw,
          decExtra: d.decExtra
        };
      })
      .sort(function (a, b) {
        return (b.decExtra - a.decExtra) || (b.rows - a.rows) || a.code.localeCompare(b.code);
      });
    mtDuplicateCodes = mtDuplicates.length;
    var mtDuplicateExtraRows = mtRawRows - mtMap.size;

    /* ---- Sheet2 monthly sales (sum duplicate code rows; preserve true zero) ---- */
    var monthlyMap = new Map();
    var sheet2DuplicateCodes = 0;
    var sheet2RawRows = 0;
    rowsOf(raw, "sheet2").forEach(function (r) {
      if (isHeader(r, /customer code|customer group/)) return;
      var code = U.clean(r[0]);
      if (!code) return;
      sheet2RawRows++;
      var months = monthlyMap.get(code);
      if (!months) { months = arr12(); monthlyMap.set(code, months); }
      else sheet2DuplicateCodes++;
      for (var m = 0; m < 12; m++) {
        var v = U.num(r[3 + m]);
        if (v !== null) months[m] = (months[m] === null ? 0 : months[m]) + v;
      }
    });

    /* ---- Local monthly uploads (append / replace) ---- */
    var uploadMonths = {};
    var uploadStats = { appliedRows: 0, skippedUnknown: 0 };
    var uploads = (local && Array.isArray(local.uploads)) ? local.uploads.slice().sort(function (a, b) {
      return String(a.uploadedAt || "").localeCompare(String(b.uploadedAt || ""));
    }) : [];

    var uploadedCodes = new Set();
    uploads.forEach(function (up) {
      if (!up || !Array.isArray(up.rows)) return;
      var per = new Map();
      up.rows.forEach(function (row) {
        var m = Number(row.month);
        var code = U.clean(row.code);
        var sales = U.num(row.sales);
        if (!code || !isFinite(m) || m < 0 || m > 11 || sales === null) return;
        var key = m + "|" + code;
        per.set(key, (per.get(key) || 0) + sales);
        uploadMonths[m] = true;
      });
      per.forEach(function (sales, key) {
        var parts = key.split("|");
        var m = Number(parts[0]);
        var code = parts[1];
        if (!mtMap.has(code)) { uploadStats.skippedUnknown++; return; }
        uploadStats.appliedRows++;
        uploadedCodes.add(code);
        var months = monthlyMap.get(code);
        if (!months) { months = arr12(); monthlyMap.set(code, months); }
        if (up.mode === "append") {
          months[m] = (months[m] === null ? 0 : months[m]) + sales;
        } else {
          months[m] = sales;
        }
      });
    });

    var decUploaded = !!uploadMonths[11];

    /* ---- 2025 baseline by code ---- */
    var map2025 = new Map();
    rowsOf(raw, "data2025").forEach(function (r) {
      if (isHeader(r, /customer code|customer group/)) return;
      var code = U.clean(r[0]);
      if (!code) return;
      var months = arr12();
      for (var m = 0; m < 12; m++) months[m] = U.num(r[3 + m]);
      var jn = sumPresent(months.slice(0, 11)).total;
      var total = sumPresent(months).total;
      map2025.set(code, {
        code: code,
        group: U.clean(r[1]),
        name: U.clean(r[2]),
        monthly: months,
        janNov: jn,
        total: total,
        nov: months[10]
      });
    });

    /* ---- Budget by account (group level only) ---- */
    var budgetMap = new Map();
    rowsOf(raw, "budget").forEach(function (r) {
      if (!r) return;
      if (U.norm(r[0]) === "region" && U.norm(r[1]) === "account") return;
      var account = U.clean(r[1]);
      if (!account) return;
      var alokasi = U.num(r[26]) || 0;
      var dup = U.num(r[25]) || 0;
      budgetMap.set(U.norm(account), {
        account: account,
        region: U.clean(r[0]),
        omzet2025: U.num(r[2]),
        omzet2026: U.num(r[3]),
        biayaPromo: U.num(r[23]) || 0,
        promoFund: U.num(r[17]) || 0,
        claim: U.num(r[24]) || 0,
        dup: dup,
        alokasi: alokasi,
        estimasi: U.num(r[27]) || 0,
        sisa: U.num(r[28]) || 0,
        budget: alokasi + dup
      });
    });

    /* ---- Promotion programs ---- */
    var customerByName = new Map();
    var groupNameMap = new Map();
    mtMap.forEach(function (rec) {
      customerByName.set(U.norm(rec.name), rec.code);
      if (!groupNameMap.has(U.norm(rec.group))) groupNameMap.set(U.norm(rec.group), rec.group);
    });

    var promoPrograms = new Set();
    var promoMappedNames = new Set();
    var promoUnmatchedNames = new Set();
    var groupPromoMap = new Map();      // norm(group) -> Set(program)
    var customerPromoMap = new Map();   // code -> Set(program)

    function addProgram(map, key, program) {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(program);
    }

    rowsOf(raw, "promo").forEach(function (r) {
      if (isHeader(r, /customer name|promo name/)) return;
      var name = U.clean(r[0]);
      var program = U.clean(r[1]);
      if (!name || !program) return;
      promoPrograms.add(program);
      var custCode = customerByName.get(U.norm(name));
      var groupName = groupNameMap.get(U.norm(name));
      if (custCode) {
        promoMappedNames.add(name);
        addProgram(customerPromoMap, custCode, program);
        var rec = mtMap.get(custCode);
        if (rec) addProgram(groupPromoMap, U.norm(rec.group), program);
      } else if (groupName) {
        promoMappedNames.add(name);
        addProgram(groupPromoMap, U.norm(groupName), program);
      } else {
        promoUnmatchedNames.add(name);
      }
    });

    /* ---- SPG rosters ---- */
    function buildSpg(tableKey) {
      var byCode = new Map();     // code -> Set(names)
      var byName = new Map();     // name -> {name, region, codes:Set, sales}
      var rowCount = 0;
      var salesTotal = 0;
      rowsOf(raw, tableKey).forEach(function (r) {
        if (U.norm(r[0]) === "region") return;
        var code = U.clean(r[2]);
        var spg = U.clean(r[1]);
        if (!code && !spg) return;
        rowCount++;
        var sales = U.num(r[7]);
        if (sales === null) sales = U.num(r[4]);
        if (code && spg) {
          if (!byCode.has(code)) byCode.set(code, new Set());
          byCode.get(code).add(spg);
        }
        if (spg) {
          if (!byName.has(spg)) byName.set(spg, { name: spg, region: U.clean(r[0]), codes: new Set(), sales: 0 });
          var item = byName.get(spg);
          if (code) item.codes.add(code);
          if (sales !== null) item.sales += sales;
        }
        if (sales !== null) salesTotal += sales;
      });
      return { byCode: byCode, byName: byName, rowCount: rowCount, salesTotal: salesTotal };
    }

    var spgCurrent = buildSpg("spgCurrent");
    var spgNov = buildSpg("spgNov");

    /* ---- Event data (uploaded locally; no source sheet exists) ---- */
    var eventByCode = new Map();
    var events = (local && Array.isArray(local.events)) ? local.events : [];
    events.forEach(function (ev) {
      if (!ev || !ev.code) return;
      var status = DATA.eventStatus(ev);
      if (!eventByCode.has(ev.code)) eventByCode.set(ev.code, []);
      eventByCode.get(ev.code).push(Object.assign({}, ev, { computedStatus: status }));
    });

    /* ---- Customer outlets ---- */
    var customers = [];
    mtMap.forEach(function (mt, code) {
      var months = monthlyMap.get(code);
      var monthly = months ? months.slice() : arr12();
      var decFromUpload = decUploaded && monthly[11] !== null;
      var dec = decFromUpload ? monthly[11] : mt.dec;
      var decSource = decFromUpload ? "upload" : (mt.dec !== null ? "mtd" : "none");

      var jnStats = sumPresent(monthly.slice(0, 11));
      var janNov = jnStats.total;
      var presentMonths = jnStats.count;
      var mean = presentMonths ? janNov / presentMonths : null;
      var sd = stdDev(monthly.slice(0, 11));
      var cv = mean && sd !== null ? (sd / Math.abs(mean)) * 100 : null;

      var positiveMonths = 0;
      for (var i = 1; i < 11; i++) {
        if (monthly[i] !== null && monthly[i - 1] !== null && monthly[i] > monthly[i - 1]) positiveMonths++;
      }
      var consecutiveDeclines = 0;
      for (var j = 10; j >= 1; j--) {
        if (monthly[j] !== null && monthly[j - 1] !== null && monthly[j] < monthly[j - 1]) consecutiveDeclines++;
        else break;
      }

      var nov = monthly[10];
      var oct = monthly[9];
      var sep = monthly[8];
      var priorL3M = meanPresent([monthly[7], monthly[8], monthly[9]]);
      var l3mCurrent = meanPresent([monthly[8], monthly[9], monthly[10]]);

      var ly = map2025.get(code) || null;
      var lyJanNov = ly ? ly.janNov : null;
      var lyNov = ly ? ly.nov : null;
      var yoy = lyJanNov !== null ? U.delta(janNov, lyJanNov) : null;
      var coverage = ly ? 100 : 0;
      var novVsL3M = priorL3M ? U.delta(nov, priorL3M) : null;
      var novVsOct = oct ? U.delta(nov, oct) : null;

      var spgNames = Array.from(spgCurrent.byCode.get(code) || []);
      var spgNovNames = Array.from(spgNov.byCode.get(code) || []);
      var spgStatus;
      if (spgNames.length) {
        spgStatus = nov !== null && nov > 0 ? "Assigned" : "Upcoming";
      } else if (spgNovNames.length) {
        spgStatus = "Inactive";
      } else {
        spgStatus = "Not Assigned";
      }

      var evts = eventByCode.get(code) || [];
      var latestEvent = evts.length ? evts.slice().sort(function (a, b) {
        return String(b.start || "").localeCompare(String(a.start || ""));
      })[0] : null;

      var c = {
        code: code,
        group: mt.group,
        name: mt.name,
        region: mt.region,
        avg2026: mt.avg2026,
        dec: dec,
        decSource: decSource,
        decAvailable: dec !== null,
        monthly: monthly,
        janNov: janNov,
        decValue: dec,
        ytd: janNov + (dec !== null ? dec : 0),
        nov: nov,
        oct: oct,
        sep: sep,
        aug: monthly[7],
        priorL3M: priorL3M,
        l3mCurrent: l3mCurrent,
        novVsL3M: novVsL3M,
        novVsOct: novVsOct,
        mean: mean,
        sd: sd,
        cv: cv,
        positiveMonths: positiveMonths,
        consecutiveDeclines: consecutiveDeclines,
        presentMonths: presentMonths,
        missingMonths: 11 - presentMonths,
        lyJanNov: lyJanNov,
        lyNov: lyNov,
        lyTotal: ly ? ly.total : null,
        lyMonthly: ly ? ly.monthly : arr12(),
        yoy: yoy,
        coverage: coverage,
        promoPrograms: Array.from(customerPromoMap.get(code) || []),
        spgNames: spgNames,
        spgNovNames: spgNovNames,
        spgStatus: spgStatus,
        hasSpg: spgNames.length > 0,
        event: latestEvent,
        eventStatus: latestEvent ? latestEvent.computedStatus : "No Event Data",
        hasMonthlySource: !!months
      };

      var cls = classify(c, thresholds);
      c.classification = cls.classification;
      c.classBasis = cls.basis;
      c.classConfidence = cls.confidence;
      c.dataRisk = cls.dataRisk;
      customers.push(c);
    });

    /* ---- Groups derived from customers (reconciliation guaranteed) ---- */
    var groupMap = new Map();
    customers.forEach(function (c) {
      var key = c.group;
      var g = groupMap.get(key);
      if (!g) {
        g = {
          name: key,
          key: key,
          regions: new Set(),
          customers: 0,
          codes: [],
          monthly: arr12(),
          monthCounts: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          janNov: 0,
          dec: 0,
          decCount: 0,
          ytd: 0,
          nov: 0,
          oct: 0,
          sep: 0,
          priorL3M: null,
          novVsL3M: null,
          novVsOct: null,
          lyJanNov: 0,
          lyTotal: 0,
          matchedCurrent: 0,
          matchedCodes: 0,
          coverage: 0,
          yoy: null,
          promoPrograms: new Set(),
          promoOutlets: 0,
          spgOutlets: 0,
          spgInactive: 0,
          spgNames: new Set(),
          eventRunning: 0,
          eventUpcoming: 0,
          eventCompleted: 0,
          budget: null,
          claim: 0,
          sisa: 0,
          budgetRemaining: null,
          utilization: null
        };
        groupMap.set(key, g);
      }
      g.regions.add(c.region);
      g.customers++;
      g.codes.push(c.code);
      g.janNov += c.janNov;
      g.ytd += c.ytd;
      g.dec += c.dec !== null ? c.dec : 0;
      if (c.dec !== null) g.decCount++;
      if (c.nov !== null) g.nov += c.nov;
      if (c.oct !== null) g.oct += c.oct;
      if (c.sep !== null) g.sep += c.sep;
      if (c.lyJanNov !== null) {
        g.lyJanNov += c.lyJanNov;
        g.matchedCurrent += c.janNov;
        g.matchedCodes++;
        g.lyTotal += c.lyTotal || 0;
      }
      if (c.promoPrograms.length) { g.promoOutlets++; c.promoPrograms.forEach(function (p) { g.promoPrograms.add(p); }); }
      if (c.hasSpg) {
        g.spgOutlets++;
        c.spgNames.forEach(function (n) { g.spgNames.add(n); });
      }
      if (c.spgStatus === "Inactive") g.spgInactive++;
      if (c.eventStatus === "Running") g.eventRunning++;
      if (c.eventStatus === "Upcoming") g.eventUpcoming++;
      if (c.eventStatus === "Completed") g.eventCompleted++;
      for (var m = 0; m < 12; m++) {
        if (c.monthly[m] !== null) {
          g.monthly[m] = (g.monthly[m] === null ? 0 : g.monthly[m]) + c.monthly[m];
          g.monthCounts[m]++;
        }
      }
    });

    var groups = [];
    groupMap.forEach(function (g) {
      g.priorL3M = meanPresent([g.monthly[7], g.monthly[8], g.monthly[9]]);
      g.novVsL3M = g.priorL3M ? U.delta(g.nov, g.priorL3M) : null;
      g.novVsOct = g.oct ? U.delta(g.nov, g.oct) : null;
      g.coverage = g.janNov ? (g.matchedCurrent / g.janNov) * 100 : 0;
      g.yoy = g.lyJanNov ? U.delta(g.matchedCurrent, g.lyJanNov) : null;
      g.regionLabel = g.regions.size === 1 ? Array.from(g.regions)[0] : g.regions.size > 1 ? "Multi-region" : "—";
      g.regionList = Array.from(g.regions).sort();
      g.promoProgramCount = g.promoPrograms.size;
      g.spgNameCount = g.spgNames.size;
      g.programs = Array.from(g.promoPrograms);

      var b = budgetMap.get(U.norm(g.name));
      if (b) {
        g.budget = b.budget;
        g.alokasi = b.alokasi;
        g.dup = b.dup;
        g.claim = b.claim;
        g.estimasi = b.estimasi;
        g.sisa = b.sisa;
        g.budgetAccount = b.account;
        g.budgetRegion = b.region;
        g.budgetRemaining = b.budget - b.claim;
        g.utilization = b.budget ? (b.claim / b.budget) * 100 : null;
        g.budgetStatus = DATA.budgetStatus(g);
      }

      var cls = classify(g, thresholds);
      g.classification = cls.classification;
      g.classBasis = cls.basis;
      g.classConfidence = cls.confidence;
      g.dataRisk = cls.dataRisk;
      groups.push(g);
    });

    /* ---- Budget accounts (including accounts without MT sales) ---- */
    var groupByNorm = new Map();
    groups.forEach(function (g) { groupByNorm.set(U.norm(g.name), g); });
    var budgetAccounts = [];
    budgetMap.forEach(function (b, key) {
      var g = groupByNorm.get(key) || null;
      var utilization = b.budget ? (b.claim / b.budget) * 100 : null;
      budgetAccounts.push({
        account: b.account,
        region: b.region,
        omzet2025: b.omzet2025,
        omzet2026: b.omzet2026,
        budget: b.budget,
        alokasi: b.alokasi,
        dup: b.dup,
        claim: b.claim,
        estimasi: b.estimasi,
        sisa: b.sisa,
        biayaPromo: b.biayaPromo,
        promoFund: b.promoFund,
        remainingActual: b.budget - b.claim,
        utilization: utilization,
        hasMt: !!g,
        groupName: g ? g.name : null,
        janNov: g ? g.janNov : null,
        nov: g ? g.nov : null,
        promos: g ? g.promoPrograms.size : 0,
        spgOutlets: g ? g.spgOutlets : 0,
        status: DATA.budgetStatus({ budget: b.budget, claim: b.claim, utilization: utilization })
      });
    });

    /* ---- Events list ---- */
    var eventList = events.map(function (ev) {
      var c = customers.find(function (x) { return x.code === ev.code; });
      return Object.assign({}, ev, {
        group: c ? c.group : ev.group || "",
        name: c ? c.name : ev.name || ev.code,
        computedStatus: DATA.eventStatus(ev)
      });
    });

    /* ---- Dataset-level aggregates ---- */
    var totalJanNov = U.sum(customers.map(function (c) { return c.janNov; }));
    var totalDec = U.sum(customers.map(function (c) { return c.dec === null ? 0 : c.dec; }));
    var totalYtd = U.sum(customers.map(function (c) { return c.ytd; }));
    var decReported = customers.filter(function (c) { return c.dec !== null; }).length;
    var activeOutlets = customers.filter(function (c) { return c.janNov > 0; }).length;
    var activeGroups = groups.filter(function (g) { return g.janNov > 0; }).length;

    var matched = customers.filter(function (c) { return c.lyJanNov !== null; });
    var matchedCurrentJn = U.sum(matched.map(function (c) { return c.janNov; }));
    var matchedLyJn = U.sum(matched.map(function (c) { return c.lyJanNov; }));
    var matchedLyTotal = U.sum(matched.map(function (c) { return c.lyTotal || 0; }));
    var fy2025Source = U.sum(Array.from(map2025.values()).map(function (x) { return x.total; }));
    var jn2025Source = U.sum(Array.from(map2025.values()).map(function (x) { return x.janNov; }));
    var yoyLikeForLike = matchedLyJn ? U.delta(matchedCurrentJn, matchedLyJn) : null;

    var budgetTotal = U.sum(budgetAccounts.map(function (b) { return b.budget; }));
    var claimTotal = U.sum(budgetAccounts.map(function (b) { return b.claim; }));
    var sisaTotal = U.sum(budgetAccounts.map(function (b) { return b.sisa; }));
    var estimasiTotal = U.sum(budgetAccounts.map(function (b) { return b.estimasi; }));
    var alokasiTotal = U.sum(budgetAccounts.map(function (b) { return b.alokasi; }));
    var dupTotal = U.sum(budgetAccounts.map(function (b) { return b.dup; }));

    var spgMtCodes = customers.filter(function (c) { return c.hasSpg; }).map(function (c) { return c.code; });
    var spgMtNames = new Set();
    customers.forEach(function (c) { c.spgNames.forEach(function (n) { spgMtNames.add(n); }); });

    var classCounts = { "High Performer": 0, "Growth Opportunity": 0, "Improvement Required": 0, "Critical/Declining": 0, "Insufficient Data": 0 };
    groups.forEach(function (g) { classCounts[g.classification] = (classCounts[g.classification] || 0) + 1; });

    var pendingSpg = customers.filter(function (c) {
      return c.nov !== null && c.nov >= spgThreshold && !c.hasSpg;
    });

    var dataset = {
      customers: customers,
      byCode: new Map(customers.map(function (c) { return [c.code, c]; })),
      groups: groups,
      groupByNorm: groupByNorm,
      budgetAccounts: budgetAccounts,
      promotions: {
        programs: Array.from(promoPrograms),
        programCount: promoPrograms.size,
        mappedNames: promoMappedNames.size,
        unmatchedNames: promoUnmatchedNames.size,
        nameCount: promoMappedNames.size + promoUnmatchedNames.size,
        groupProgramCount: Array.from(groupPromoMap.values()).reduce(function (acc, set) { return acc + set.size; }, 0),
        unmatchedSample: Array.from(promoUnmatchedNames).sort().slice(0, 12)
      },
      spg: {
        current: spgCurrent,
        nov: spgNov,
        mtOutlets: spgMtCodes.length,
        mtNames: Array.from(spgMtNames).sort(),
        mtNameCount: spgMtNames.size,
        rosterNames: spgCurrent.byName.size,
        rosterOutlets: spgCurrent.byCode.size,
        inactiveOutlets: customers.filter(function (c) { return c.spgStatus === "Inactive"; }).length,
        upcomingOutlets: customers.filter(function (c) { return c.spgStatus === "Upcoming"; }).length,
        coverage: customers.length ? (spgMtCodes.length / customers.length) * 100 : 0,
        threshold: spgThreshold,
        eligibleNoSpg: pendingSpg.length
      },
      events: {
        list: eventList,
        count: eventList.length,
        running: eventList.filter(function (e) { return e.computedStatus === "Running"; }).length,
        upcoming: eventList.filter(function (e) { return e.computedStatus === "Upcoming"; }).length,
        completed: eventList.filter(function (e) { return e.computedStatus === "Completed"; }).length,
        outletsRunning: customers.filter(function (c) { return c.eventStatus === "Running"; }).length,
        outletsUpcoming: customers.filter(function (c) { return c.eventStatus === "Upcoming"; }).length
      },
      monthly: (function () {
        var totals = arr12(), counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        customers.forEach(function (c) {
          c.monthly.forEach(function (v, i) {
            if (v !== null) { totals[i] = (totals[i] === null ? 0 : totals[i]) + v; counts[i]++; }
          });
        });
        return { totals: totals, counts: counts };
      })(),
      meta: {
        generatedAt: generatedAt,
        cutoff: CORE.config.cutoff,
        source: raw && raw.source ? raw.source : "snapshot",
        warning: raw && raw.warning ? raw.warning : "",
        outletCount: customers.length,
        groupCount: groups.length,
        activeOutlets: activeOutlets,
        activeGroups: activeGroups,
        mtRawRows: mtRawRows,
        mtDuplicateCodes: mtDuplicateCodes,
        mtDuplicateExtraRows: mtDuplicateExtraRows,
        mtDuplicateList: mtDuplicates,
        sheet2RawRows: sheet2RawRows,
        sheet2DuplicateCodes: sheet2DuplicateCodes,
        totalJanNov: totalJanNov,
        totalDec: totalDec,
        totalYtd: totalYtd,
        decReported: decReported,
        decCoverage: customers.length ? (decReported / customers.length) * 100 : 0,
        decRawRowSum: decRawRowSum,
        decRawNumericRows: decRawNumericRows,
        decDuplicateDelta: decRawRowSum - totalDec,
        mtdSource: "Monitoring MT · column H",
        decComplete: decUploaded,
        decLabel: decUploaded ? "Dec 2026" : "Dec MTD 2026",
        decPeriodLabel: decUploaded ? "Dec 2026 (uploaded full month)" : "1–10 Dec 2026 (partial)",
        fy2025Source: fy2025Source,
        jn2025Source: jn2025Source,
        fy2025Matched: matchedLyTotal,
        jn2025Matched: matchedLyJn,
        matchedCodes2025: matched.length,
        matchedCodes2026: customers.length,
        matchedCurrentJn: matchedCurrentJn,
        matchedCoverage: totalJanNov ? (matchedCurrentJn / totalJanNov) * 100 : 0,
        yoyLikeForLike: yoyLikeForLike,
        budgetTotal: budgetTotal,
        claimTotal: claimTotal,
        sisaTotal: sisaTotal,
        estimasiTotal: estimasiTotal,
        alokasiTotal: alokasiTotal,
        dupTotal: dupTotal,
        budgetUtilization: budgetTotal ? (claimTotal / budgetTotal) * 100 : null,
        budgetRemainingActual: budgetTotal - claimTotal,
        spgOutletCount: spgMtCodes.length,
        spgCoverage: customers.length ? (spgMtCodes.length / customers.length) * 100 : 0,
        spgNameCount: spgMtNames.size,
        spgRosterNames: spgCurrent.byName.size,
        spgThreshold: spgThreshold,
        eligibleNoSpg: pendingSpg.length,
        promoProgramCount: promoPrograms.size,
        promoMappedNames: promoMappedNames.size,
        promoUnmatchedNames: promoUnmatchedNames.size,
        promoGroupProgramCount: Array.from(groupPromoMap.values()).reduce(function (acc, set) { return acc + set.size; }, 0),
        classCounts: classCounts,
        thresholds: thresholds,
        uploadCount: uploads.length,
        uploadAppliedRows: uploadStats.appliedRows,
        uploadSkippedUnknown: uploadStats.skippedUnknown,
        uploadedMonths: Object.keys(uploadMonths).map(Number).sort(function (a, b) { return a - b; }),
        eventCount: eventList.length,
        eventSource: eventList.length ? "Uploaded" : "No Event Data",
        budgetAccountsMatched: budgetAccounts.filter(function (b) { return b.hasMt; }).length,
        budgetAccountsTotal: budgetAccounts.length,
        groupReconciliation: {
          groupsJanNov: U.sum(groups.map(function (g) { return g.janNov; })),
          customersJanNov: totalJanNov,
          groupsDec: U.sum(groups.map(function (g) { return g.dec; })),
          customersDec: totalDec
        }
      }
    };

    dataset.groups.sort(function (a, b) { return b.janNov - a.janNov; });
    dataset.customers.sort(function (a, b) { return b.janNov - a.janNov; });
    dataset.budgetAccounts.sort(function (a, b) { return b.budget - a.budget; });

    /* ---- Promote a known group/brand regional ordering ---- */
    var regionOrder = { "JABODETABEK": 1, "JAWA BARAT": 2, "JAWA TENGAH": 3, "JAWA TIMUR": 4, "BALI": 5 };
    dataset.regions = Array.from(new Set(customers.map(function (c) { return c.region; }))).sort(function (a, b) {
      return (regionOrder[a] || 99) - (regionOrder[b] || 99) || a.localeCompare(b);
    });

    dataset.insights = DATA.buildInsights(dataset);

    return dataset;
  };

  DATA.budgetStatus = function (g) {
    if (!g.budget) return "No Budget";
    var util = g.utilization;
    if (util === null || util === undefined) return "No Budget";
    if (util > 100) return "Over Budget";
    if (util >= 90) return "At Risk";
    if (util >= 60) return "On Track";
    if (util >= 30) return "Underutilised";
    return "Critically Low";
  };

  /* ---------------- SPG recommendation ---------------- */
  DATA.spgRecommendation = function (c, threshold) {
    var basis = c.nov;
    var has = c.hasSpg;
    var priority, label, action;
    if (basis === null) {
      priority = 0; label = "Not Eligible"; action = "No complete-month sales; validate outlet master data.";
    } else if (basis >= threshold * 2 && !has) {
      priority = 1; label = "Priority 1"; action = "Deploy SPG immediately; sales already support two times the monthly threshold.";
    } else if (basis >= threshold && !has) {
      priority = 2; label = "Priority 2"; action = "Assign an SPG in the next monthly allocation cycle.";
    } else if (basis >= threshold && has) {
      priority = 3; label = "Priority 3"; action = "Retain the current SPG and monitor productivity monthly.";
    } else if (basis >= threshold * 0.75 && !has) {
      priority = 3; label = "Priority 3"; action = "Watchlist; assign only if the run-rate holds above the threshold.";
    } else {
      priority = 0; label = "Not Eligible"; action = "November sales are below the configured monthly threshold.";
    }
    var decAssessment;
    if (c.dec === null) decAssessment = "No Dec data at cut-off";
    else if (c.dec >= threshold) decAssessment = "Above threshold in first 10 days";
    else decAssessment = "Below threshold at cut-off";
    return {
      priority: priority,
      label: label,
      action: action,
      basisMonth: "Nov 2026",
      basisSales: basis,
      gap: basis === null ? null : Math.max(0, threshold - basis),
      decAssessment: decAssessment,
      decProvisional: c.dec
    };
  };

  /* ---------------- Insight engine ---------------- */
  DATA.buildInsights = function (data) {
    var t = data.meta.thresholds;
    var insights = [];
    var money = U.money;

    function add(item) {
      if (!item.id) item.id = U.uid("ins");
      if (!item.priority) item.priority = 3;
      insights.push(item);
    }

    data.groups.forEach(function (g) {
      var material = g.janNov >= t.materialSales;
      if (!material) return;

      if (g.classification === "Critical/Declining") {
        var ev = "Jan–Nov 2026 sales " + money(g.janNov) + " versus " + money(g.lyJanNov) + " in the matched 2025 baseline (" +
          U.pctText(g.yoy) + "; coverage " + U.pctPlain(g.coverage, 0) + "). November " + money(g.nov) +
          " versus prior L3M " + U.pctText(g.novVsL3M) + ".";
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "Jan–Nov 2026 vs Jan–Nov 2025",
          priority: 1,
          tag: "Critical decline",
          evidence: ev,
          implication: "The group is losing scale faster than the Modern Trade average and may put the annual target at risk.",
          action: "Agree a recovery plan with the account owner within 14 days: validate master-data mapping, review assortment and promotion calendar, and set a monthly recovery trajectory."
        });
      } else if (g.classification === "High Performer") {
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "Jan–Nov 2026 vs Jan–Nov 2025",
          priority: 3,
          tag: "High performer",
          evidence: "Jan–Nov 2026 sales " + money(g.janNov) + " versus " + money(g.lyJanNov) + " matched 2025 (" +
            U.pctText(g.yoy) + "; coverage " + U.pctPlain(g.coverage, 0) + "). November " + money(g.nov) +
            " versus prior L3M " + U.pctText(g.novVsL3M) + ".",
          implication: "Growth is ahead of the portfolio and deserves protected supply, trade terms, and promotion support.",
          action: "Protect the current plan, document the growth drivers, and prioritise stock and SPG coverage for the next quarter."
        });
      }

      if (g.budget && g.claim > g.budget) {
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "2026 budget to date",
          priority: 1,
          tag: "Budget overrun",
          evidence: "Claims " + money(g.claim) + " against an allocated budget of " + money(g.budget) +
            " (" + U.pctPlain(g.utilization, 1) + " utilisation); overrun " + money(g.claim - g.budget) + ".",
          implication: "Further claims require either budget reallocation or a documented commercial exception.",
          action: "Freeze discretionary claims, reconcile submitted versus approved claims, and request a formal budget reallocation or recovery decision."
        });
      } else if (g.budget && g.utilization !== null && g.utilization < 50 && g.budget >= 100000000) {
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "2026 budget to date",
          priority: 2,
          tag: "Budget under-utilisation",
          evidence: "Claims " + money(g.claim) + " against an allocated budget of " + money(g.budget) +
            " (" + U.pctPlain(g.utilization, 1) + " utilisation); unclaimed capacity " + money(g.budget - g.claim) + ".",
          implication: "Planned trade investment is not reaching the market, which weakens the ability to defend or grow volume.",
          action: "Confirm whether the promotion calendar is delayed or under-executed; rephase approved activities into Q1 or release the budget to higher-return accounts."
        });
      }

      if (g.dataRisk) {
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "Jan–Nov 2026 vs Jan–Nov 2025",
          priority: 2,
          tag: "Master-data risk",
          evidence: "Reported YoY " + U.pctText(g.yoy) + " with only " + U.pctPlain(g.coverage, 0) +
            " of current sales covered by matched 2025 customer codes (" + g.matchedCodes + " of " + g.customers + " outlets).",
          implication: "The growth rate is likely distorted by customer-code or group-name misalignment rather than genuine commercial performance.",
          action: "Reconcile the 2025 and 2026 customer master before using this group's YoY in target setting; map missing codes or restate the baseline."
        });
      }

      if (g.coverage < t.minCoverage && g.janNov >= t.materialSales && !g.dataRisk) {
        add({
          scope: "Customer Group",
          name: g.name,
          code: "",
          period: "Jan–Nov 2026 vs Jan–Nov 2025",
          priority: 3,
          tag: "Baseline coverage",
          evidence: "Only " + U.pctPlain(g.coverage, 0) + " of Jan–Nov 2026 sales are covered by matched 2025 codes (" +
            g.matchedCodes + " of " + g.customers + " outlets).",
          implication: "The group YoY is directionally useful but not fully like-for-like.",
          action: "Complete the code mapping for the remaining outlets before the FY2026 close and target review."
        });
      }
    });

    /* Outlet-level actions: material declines and SPG opportunities */
    var outletDeclines = data.customers.filter(function (c) {
      return c.janNov >= 20000000 && c.nov !== null && c.novVsL3M !== null && c.novVsL3M <= -30;
    }).sort(function (a, b) { return a.novVsL3M - b.novVsL3M; }).slice(0, 4);

    outletDeclines.forEach(function (c) {
      add({
        scope: "Customer Outlet",
        name: c.name,
        code: c.code,
        period: "Nov 2026 vs prior L3M (Aug–Oct 2026)",
        priority: 2,
        tag: "Outlet slowdown",
        evidence: "November sales " + money(c.nov) + " versus a prior L3M average of " + money(c.priorL3M) +
          " (" + U.pctText(c.novVsL3M) + "); Jan–Nov 2026 " + money(c.janNov) + ".",
        implication: "The outlet is decelerating sharply into the year-end, when trade investment should be converting to volume.",
        action: "Check stock availability, price compliance, and promotion execution at the outlet; agree a January recovery action with the account owner."
      });
    });

    var spgOpps = data.customers.filter(function (c) {
      return c.nov !== null && c.nov >= data.meta.spgThreshold * 2 && !c.hasSpg;
    }).sort(function (a, b) { return b.nov - a.nov; }).slice(0, 4);

    spgOpps.forEach(function (c) {
      add({
        scope: "Customer Outlet",
        name: c.name,
        code: c.code,
        period: "Nov 2026 (latest complete month)",
        priority: 2,
        tag: "SPG gap",
        evidence: "November sales " + money(c.nov) + " exceed two times the " + money(data.meta.spgThreshold) +
          " monthly SPG threshold, yet no SPG is assigned.",
        implication: "The outlet is large enough to justify dedicated coverage but is currently unserved by the SPG programme.",
        action: "Add the outlet to the next SPG allocation cycle at Priority 1 and confirm coverage within 30 days."
      });
    });

    /* Global data-quality and measurement actions */
    add({
      scope: "Portfolio",
      name: "December MTD reporting coverage",
      code: "",
      period: "1–10 Dec 2026",
      priority: 2,
      tag: "Data coverage",
      evidence: data.meta.decReported + " of " + data.meta.outletCount + " outlets (" + U.pctPlain(data.meta.decCoverage, 0) +
        ") have a numeric December value at cut-off; reported December MTD sales are " + money(data.meta.totalDec) + ".",
      implication: "December cannot be compared like-for-like with a full month and any annualised run-rate is provisional.",
      action: "Complete December reporting for all outlets before the month closes; label all December comparisons as partial until the final close."
    });

    add({
      scope: "Portfolio",
      name: "Promotion effectiveness measurement",
      code: "",
      period: "2026 to date",
      priority: 3,
      tag: "Measurement gap",
      evidence: data.promotions.programCount + " promotion programmes are recorded, " + data.promotions.mappedNames +
        " customer/group names are mapped to the Modern Trade master, and " + data.promotions.unmatchedNames + " names remain unmatched. No promo-level spend, period, baseline, or gross-margin field exists.",
      implication: "ROI and before/during/after uplift cannot be calculated without inventing data, so promotion effectiveness is not yet measurable.",
      action: "Add promo start/end dates, approved spend, participating outlets, and baseline sales to the promotion log; capture gross margin before claiming ROI."
    });

    add({
      scope: "Portfolio",
      name: "Event monitoring coverage",
      code: "",
      period: "2026 to date",
      priority: 4,
      tag: "Event data",
      evidence: data.events.count ? data.events.count + " events uploaded locally; status is derived from start and end dates relative to the 10 Dec 2026 cut-off."
        : "No event source sheet exists in the workbook and no event file has been uploaded.",
      implication: "Event status cannot be monitored from the core source, so event-driven sales effects cannot be separated from baseline performance.",
      action: "Upload the event calendar through the Event & SPG page; include outlet code, event name, start date, and end date."
    });

    insights.sort(function (a, b) {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name);
    });

    return insights;
  };

  /* ---------------- CSV parsing / upload validation ---------------- */
  DATA.parseDelimited = function (text) {
    var clean = String(text || "").replace(/^\uFEFF/, "");
    var firstLine = clean.split(/\r?\n/)[0] || "";
    var comma = (firstLine.match(/,/g) || []).length;
    var semi = (firstLine.match(/;/g) || []).length;
    var tab = (firstLine.match(/\t/g) || []).length;
    var delim = tab > comma && tab > semi ? "\t" : semi > comma ? ";" : ",";

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(field); field = "";
      } else if (ch === "\n") {
        row.push(field); field = "";
        if (row.some(function (c) { return String(c).trim() !== ""; })) rows.push(row);
        row = [];
      } else if (ch === "\r") {
        // skip
      } else field += ch;
    }
    row.push(field);
    if (row.some(function (c) { return String(c).trim() !== ""; })) rows.push(row);
    return { rows: rows, delimiter: delim };
  };

  DATA.MONTH_ALIASES = {
    "1": 0, "jan": 0, "january": 0, "januari": 0,
    "2": 1, "feb": 1, "february": 1, "februari": 1,
    "3": 2, "mar": 2, "march": 2, "maret": 2,
    "4": 3, "apr": 3, "april": 3,
    "5": 4, "may": 4, "mei": 4,
    "6": 5, "jun": 5, "june": 5, "juni": 5,
    "7": 6, "jul": 6, "july": 6, "juli": 6,
    "8": 7, "aug": 7, "august": 7, "agu": 7, "agustus": 7,
    "9": 8, "sep": 8, "september": 8,
    "10": 9, "oct": 9, "october": 9, "okt": 9, "oktober": 9,
    "11": 10, "nov": 10, "november": 10,
    "12": 11, "dec": 11, "december": 11, "des": 11, "desember": 11
  };

  DATA.monthIndex = function (value) {
    if (value === null || value === undefined) return null;
    var key = String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key) return null;
    if (DATA.MONTH_ALIASES[key] !== undefined) return DATA.MONTH_ALIASES[key];
    var n = Number(key);
    if (isFinite(n) && n >= 1 && n <= 12) return n - 1;
    return null;
  };

  DATA.validateMonthlyUpload = function (text, options, dataset) {
    options = options || {};
    var parsed = DATA.parseDelimited(text);
    var rows = parsed.rows.slice();
    var result = {
      ok: false,
      fileName: options.fileName || "upload.csv",
      delimiter: parsed.delimiter,
      headers: rows.length ? rows[0].map(function (h) { return U.clean(h); }) : [],
      mapping: {},
      months: [],
      records: [],
      invalidRows: [],
      duplicates: [],
      unknownCodes: [],
      knownCodes: 0,
      totalSales: 0,
      issues: []
    };

    if (!rows.length) {
      result.issues.push({ level: "bad", text: "The file is empty." });
      return result;
    }

    var headers = result.headers;
    var normHeaders = headers.map(function (h) { return U.norm(h); });

    function findHeader(candidates) {
      for (var i = 0; i < normHeaders.length; i++) {
        for (var j = 0; j < candidates.length; j++) {
          if (normHeaders[i].indexOf(candidates[j]) > -1) return i;
        }
      }
      return -1;
    }

    var map = {
      code: findHeader(["customercode", "custcode", "kodecustomer", "code"]),
      group: findHeader(["customergroup", "group", "grup"]),
      name: findHeader(["customername", "nama", "outlet", "toko"]),
      month: findHeader(["month", "bulan", "periode", "period"]),
      sales: findHeader(["sales", "omzet", "penjualan", "revenue", "amount", "value"])
    };
    result.mapping = map;

    if (map.code < 0) result.issues.push({ level: "bad", text: "Customer Code column not detected." });
    if (map.sales < 0) result.issues.push({ level: "bad", text: "Sales/Omzet column not detected." });
    if (map.month < 0 && (options.month === undefined || options.month === null || options.month === "")) {
      result.issues.push({ level: "warn", text: "No Month column detected; select the month manually before applying." });
    }

    var seen = new Map();
    var monthSet = new Set();

    rows.slice(1).forEach(function (row, index) {
      var line = index + 2;
      if (!row || !row.some(function (c) { return U.clean(c) !== ""; })) return;
      var code = map.code >= 0 ? U.clean(row[map.code]) : "";
      var sales = map.sales >= 0 ? U.num(row[map.sales]) : null;
      var monthValue = map.month >= 0 ? row[map.month] : options.month;
      var month = DATA.monthIndex(monthValue);

      if (!code) { result.invalidRows.push({ line: line, reason: "Missing customer code" }); return; }
      if (sales === null) { result.invalidRows.push({ line: line, reason: "Invalid or missing sales value" }); return; }
      if (month === null) { result.invalidRows.push({ line: line, reason: "Unrecognised month: " + U.clean(monthValue) }); return; }

      var rec = {
        line: line,
        code: code,
        group: map.group >= 0 ? U.clean(row[map.group]) : "",
        name: map.name >= 0 ? U.clean(row[map.name]) : "",
        month: month,
        sales: sales
      };

      var key = code + "|" + month;
      if (seen.has(key)) {
        result.duplicates.push({ code: code, month: month, lines: [seen.get(key).line, line] });
      } else {
        seen.set(key, rec);
      }

      var known = dataset && dataset.byCode ? dataset.byCode.has(code) : true;
      if (!known) {
        result.unknownCodes.push(code);
      } else {
        result.knownCodes++;
      }

      monthSet.add(month);
      result.records.push(rec);
      result.totalSales += sales;
    });

    result.months = Array.from(monthSet).sort(function (a, b) { return a - b; });
    result.duplicates = result.duplicates.slice(0, 50);
    result.unknownCodes = U.unique(result.unknownCodes).slice(0, 50);

    if (result.duplicates.length) {
      result.issues.push({ level: "warn", text: result.duplicates.length + " duplicate customer-code / month combinations detected; rows will be aggregated on apply." });
    }
    if (result.unknownCodes.length) {
      result.issues.push({ level: "warn", text: result.unknownCodes.length + " codes are not in the current Modern Trade master and will be skipped." });
    }
    if (result.invalidRows.length) {
      result.issues.push({ level: "warn", text: result.invalidRows.length + " rows failed validation and will be skipped." });
    }
    if (!result.records.length) {
      result.issues.push({ level: "bad", text: "No valid records found." });
    }

    var blocked = result.issues.some(function (i) { return i.level === "bad"; });
    if (!blocked && result.records.length) {
      result.issues.push({ level: "ok", text: result.records.length + " valid rows across " + result.months.length + " month(s); total " + U.money(result.totalSales, { full: true }) + "." });
    }
    result.ok = !blocked && result.records.length > 0;
    return result;
  };

  DATA.validateEventUpload = function (text, options) {
    var parsed = DATA.parseDelimited(text);
    var rows = parsed.rows;
    var result = { ok: false, events: [], issues: [], headers: rows.length ? rows[0].map(U.clean) : [] };
    if (rows.length < 2) {
      result.issues.push({ level: "bad", text: "The file is empty." });
      return result;
    }
    var normHeaders = result.headers.map(U.norm);
    function find(candidates) {
      for (var i = 0; i < normHeaders.length; i++) {
        for (var j = 0; j < candidates.length; j++) {
          if (normHeaders[i].indexOf(candidates[j]) > -1) return i;
        }
      }
      return -1;
    }
    var map = {
      code: find(["customercode", "custcode", "code"]),
      group: find(["customergroup", "group"]),
      name: find(["customername", "outlet", "toko", "name"]),
      event: find(["eventname", "event", "program"]),
      start: find(["start", "mulai", "from"]),
      end: find(["end", "selesai", "to", "finish"]),
      notes: find(["notes", "note", "keterangan", "remark"])
    };
    if (map.code < 0 || map.event < 0 || map.start < 0) {
      result.issues.push({ level: "bad", text: "Customer Code, Event Name, and Start Date columns are required." });
      return result;
    }
    rows.slice(1).forEach(function (row, idx) {
      var code = U.clean(row[map.code]);
      var name = U.clean(row[map.event]);
      if (!code || !name) return;
      var start = U.clean(row[map.start]);
      var end = map.end >= 0 ? U.clean(row[map.end]) : "";
      if (!U.parseDate(start)) return;
      result.events.push({
        id: U.uid("evt"),
        code: code,
        group: map.group >= 0 ? U.clean(row[map.group]) : "",
        name: map.name >= 0 ? U.clean(row[map.name]) : "",
        eventName: name,
        start: start,
        end: end,
        notes: map.notes >= 0 ? U.clean(row[map.notes]) : "",
        uploadedAt: new Date().toISOString()
      });
    });
    if (!result.events.length) result.issues.push({ level: "bad", text: "No valid event rows found." });
    else result.issues.push({ level: "ok", text: result.events.length + " event rows validated." });
    result.ok = result.events.length > 0;
    return result;
  };

  window.DATA = DATA;
  window.LezzaData = DATA;
})();
