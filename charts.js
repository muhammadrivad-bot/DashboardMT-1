/* ============================================================
   Lezza MT Intelligence 2026 — dependency-free SVG charts
   ============================================================ */
(function () {
  "use strict";

  var U = CORE.utils;
  var C = CORE.config.palette;
  var CH = {};

  function niceMax(value) {
    if (!value || value <= 0) return 1;
    var exp = Math.floor(Math.log(value) / Math.LN10);
    var base = Math.pow(10, exp);
    var n = value / base;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * base;
  }

  function fmtAxis(value, formatter) {
    if (formatter) return formatter(value);
    return U.moneyShort(value);
  }

  /* ---------------- Line chart ---------------- */
  CH.line = function (opts) {
    opts = opts || {};
    var labels = opts.labels || [];
    var series = (opts.series || []).filter(function (s) { return s && s.values; });
    var width = opts.width || 720;
    var height = opts.height || 230;
    var pad = { top: 14, right: 14, bottom: 28, left: 54 };
    var innerW = width - pad.left - pad.right;
    var innerH = height - pad.top - pad.bottom;
    var all = [];
    series.forEach(function (s) {
      s.values.forEach(function (v) { if (typeof v === "number" && isFinite(v)) all.push(v); });
    });
    if (!all.length) {
      return '<div class="empty"><p>No data available for this chart.</p></div>';
    }
    var min = Math.min.apply(null, all);
    var max = Math.max.apply(null, all);
    if (min > 0) min = 0;
    if (max <= 0) max = 1;
    var span = max - min || 1;
    var ticks = 4;

    function x(i) {
      if (labels.length <= 1) return pad.left + innerW / 2;
      return pad.left + (innerW * i) / (labels.length - 1);
    }
    function y(v) {
      return pad.top + innerH - ((v - min) / span) * innerH;
    }

    var svg = [];
    svg.push('<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" preserveAspectRatio="xMidYMid meet">');

    for (var t = 0; t <= ticks; t++) {
      var tv = min + (span * t) / ticks;
      var ty = y(tv);
      svg.push('<line class="grid-line" x1="' + pad.left + '" y1="' + ty.toFixed(1) + '" x2="' + (width - pad.right) + '" y2="' + ty.toFixed(1) + '"/>');
      svg.push('<text class="axis-label" x="' + (pad.left - 8) + '" y="' + (ty + 3).toFixed(1) + '" text-anchor="end">' + U.esc(fmtAxis(tv, opts.yFormat)) + "</text>");
    }

    labels.forEach(function (label, i) {
      var show = labels.length <= 13 || i % Math.ceil(labels.length / 12) === 0;
      if (!show) return;
      svg.push('<text class="axis-label" x="' + x(i).toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle">' + U.esc(label) + "</text>");
    });

    series.forEach(function (s) {
      var color = s.color || C.navy;
      var points = [];
      var segments = [];
      s.values.forEach(function (v, i) {
        if (typeof v === "number" && isFinite(v)) {
          points.push({ x: x(i), y: y(v), v: v, i: i });
        } else {
          if (points.length) segments.push(points);
          points = [];
        }
      });
      if (points.length) segments.push(points);

      if (s.area && segments.length) {
        var seg = segments[0];
        var d = "M" + seg[0].x.toFixed(1) + "," + (pad.top + innerH) + " ";
        seg.forEach(function (p) { d += "L" + p.x.toFixed(1) + "," + p.y.toFixed(1) + " "; });
        d += "L" + seg[seg.length - 1].x.toFixed(1) + "," + (pad.top + innerH) + " Z";
        svg.push('<path class="series-area" fill="' + color + '" d="' + d + '"/>');
      }

      segments.forEach(function (seg, segIndex) {
        var d = seg.map(function (p, idx) { return (idx === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
        var dashed = s.dashed || (s.dashedFrom !== undefined && seg[0].i >= s.dashedFrom);
        svg.push('<path class="series-line" stroke="' + color + '" d="' + d + '"' + (dashed ? ' stroke-dasharray="5 4"' : "") + "/>");
      });

      if (s.showDots !== false) {
        s.values.forEach(function (v, i) {
          if (typeof v !== "number" || !isFinite(v)) return;
          var tip = (s.name || "") + " · " + labels[i] + " · " + (opts.tooltipFormat ? opts.tooltipFormat(v) : U.money(v, { full: true }));
          svg.push('<circle class="point" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.6" fill="' + color + '"><title>' + U.esc(tip) + "</title></circle>");
        });
      }
    });

    svg.push("</svg>");
    var legend = "";
    if (opts.showLegend !== false) {
      legend = '<div class="legend">' + series.map(function (s) {
        return "<span><i style=\"background:" + (s.color || C.navy) + "\"></i>" + U.esc(s.name || "") + "</span>";
      }).join("") + "</div>";
    }
    return svg.join("") + legend;
  };

  /* ---------------- Horizontal bars ---------------- */
  CH.bars = function (opts) {
    opts = opts || {};
    var items = (opts.items || []).filter(function (it) { return it && isFinite(it.value); });
    if (!items.length) return '<div class="empty"><p>No data available for this chart.</p></div>';
    var width = opts.width || 720;
    var rowH = opts.rowHeight || 26;
    var height = items.length * rowH + 12;
    var labelW = opts.labelWidth || 176;
    var valueW = 96;
    var barW = width - labelW - valueW - 16;
    var max = Math.max.apply(null, items.map(function (it) { return Math.abs(it.value); })) || 1;
    var svg = ['<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" preserveAspectRatio="xMidYMid meet">'];
    items.forEach(function (it, i) {
      var yy = i * rowH + 8;
      var w = Math.max(2, (Math.abs(it.value) / max) * barW);
      var color = it.color || C.navy;
      var label = it.label || "";
      var tip = label + " · " + (opts.tooltipFormat ? opts.tooltipFormat(it.value) : U.money(it.value, { full: true })) + (it.sub ? " · " + it.sub : "");
      svg.push('<text class="axis-label strong" x="0" y="' + (yy + 13) + '">' + U.esc(label.length > 26 ? label.slice(0, 25) + "…" : label) + "</text>");
      svg.push('<rect class="bar" x="' + labelW + '" y="' + yy + '" width="' + w.toFixed(1) + '" height="' + (rowH - 10) + '" fill="' + color + '"><title>' + U.esc(tip) + "</title></rect>");
      svg.push('<text class="axis-label strong" x="' + (width - 2) + '" y="' + (yy + 13) + '" text-anchor="end">' + U.esc(opts.valueFormat ? opts.valueFormat(it.value) : U.moneyShort(it.value)) + "</text>");
    });
    svg.push("</svg>");
    return svg.join("");
  };

  /* ---------------- Donut ---------------- */
  CH.donut = function (opts) {
    opts = opts || {};
    var segments = (opts.segments || []).filter(function (s) { return s && s.value > 0; });
    var size = opts.size || 168;
    var radius = size / 2 - 16;
    var stroke = opts.stroke || 22;
    var cx = size / 2;
    var cy = size / 2;
    var circ = 2 * Math.PI * radius;
    var total = segments.reduce(function (a, b) { return a + b.value; }, 0);
    if (!segments.length || !total) {
      return '<div class="empty"><p>No data available for this chart.</p></div>';
    }
    var offset = 0;
    var svg = ['<svg class="chart" viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" role="img">'];
    svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="#eef2f7" stroke-width="' + stroke + '"/>');
    segments.forEach(function (seg) {
      var len = (seg.value / total) * circ;
      svg.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="none" stroke="' + (seg.color || C.navy) +
        '" stroke-width="' + stroke + '" stroke-dasharray="' + len.toFixed(2) + " " + (circ - len).toFixed(2) +
        '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 ' + cx + " " + cy + ')"><title>' +
        U.esc(seg.label + ": " + (seg.display || seg.value)) + "</title></circle>");
      offset += len;
    });
    if (opts.centerValue) {
      svg.push('<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" fill="#0b1f3a" font-size="20" font-weight="750">' + U.esc(opts.centerValue) + "</text>");
      svg.push('<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" fill="#64748b" font-size="9.5" letter-spacing=".06em">' + U.esc(opts.centerLabel || "") + "</text>");
    }
    svg.push("</svg>");
    var legend = '<div class="donut-legend">' + segments.map(function (seg) {
      return '<div class="item"><i style="background:' + (seg.color || C.navy) + '"></i><span>' + U.esc(seg.label) +
        '</span><span class="v">' + U.esc(seg.display || seg.value) + "</span></div>";
    }).join("") + "</div>";
    return '<div class="donut-wrap">' + svg.join("") + legend + "</div>";
  };

  /* ---------------- Compare bars (budget vs claim) ---------------- */
  CH.compareBars = function (opts) {
    opts = opts || {};
    var items = (opts.items || []).filter(function (it) { return it && (isFinite(it.a) || isFinite(it.b)); });
    if (!items.length) return '<div class="empty"><p>No data available for this chart.</p></div>';
    var width = opts.width || 720;
    var rowH = opts.rowHeight || 34;
    var height = items.length * rowH + 18;
    var labelW = opts.labelWidth || 176;
    var barW = width - labelW - 100;
    var max = 1;
    items.forEach(function (it) {
      max = Math.max(max, Math.abs(it.a || 0), Math.abs(it.b || 0));
    });
    var svg = ['<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" preserveAspectRatio="xMidYMid meet">'];
    items.forEach(function (it, i) {
      var top = i * rowH + 8;
      var label = it.label || "";
      svg.push('<text class="axis-label strong" x="0" y="' + (top + 18) + '">' + U.esc(label.length > 25 ? label.slice(0, 24) + "…" : label) + "</text>");
      var wa = Math.max(1, (Math.abs(it.a || 0) / max) * barW);
      var wb = Math.max(1, (Math.abs(it.b || 0) / max) * barW);
      svg.push('<rect x="' + labelW + '" y="' + (top + 2) + '" width="' + wa.toFixed(1) + '" height="9" rx="3" fill="' + (opts.colorA || C.navy2) + '"><title>' +
        U.esc((opts.aLabel || "A") + " · " + label + " · " + U.money(it.a || 0, { full: true })) + "</title></rect>");
      svg.push('<rect x="' + labelW + '" y="' + (top + 14) + '" width="' + wb.toFixed(1) + '" height="9" rx="3" fill="' + (opts.colorB || C.red) + '"><title>' +
        U.esc((opts.bLabel || "B") + " · " + label + " · " + U.money(it.b || 0, { full: true })) + "</title></rect>");
      var util = it.a ? (it.b / it.a) * 100 : null;
      svg.push('<text class="axis-label" x="' + (width - 2) + '" y="' + (top + 15) + '" text-anchor="end">' + (util === null ? "—" : util.toFixed(0) + "%") + "</text>");
    });
    svg.push("</svg>");
    var legend = '<div class="legend"><span><i style="background:' + (opts.colorA || C.navy2) + '"></i>' + U.esc(opts.aLabel || "A") +
      '</span><span><i style="background:' + (opts.colorB || C.red) + '"></i>' + U.esc(opts.bLabel || "B") + "</span></div>";
    return svg.join("") + legend;
  };

  /* ---------------- Sparkline ---------------- */
  CH.spark = function (values, opts) {
    opts = opts || {};
    var width = opts.width || 132;
    var height = opts.height || 30;
    var valid = [];
    values.forEach(function (v, i) { if (typeof v === "number" && isFinite(v)) valid.push({ i: i, v: v }); });
    if (valid.length < 2) return '<span class="muted tiny">No trend</span>';
    var min = Math.min.apply(null, valid.map(function (p) { return p.v; }));
    var max = Math.max.apply(null, valid.map(function (p) { return p.v; }));
    if (min > 0) min = 0;
    var span = max - min || 1;
    function x(i) { return (i / (values.length - 1)) * (width - 4) + 2; }
    function y(v) { return height - 3 - ((v - min) / span) * (height - 6); }
    var d = valid.map(function (p, idx) { return (idx === 0 ? "M" : "L") + x(p.i).toFixed(1) + "," + y(p.v).toFixed(1); }).join(" ");
    var last = valid[valid.length - 1];
    var color = opts.color || (last.v >= valid[0].v ? C.green : C.red);
    return '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + " " + height + '" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + x(last.i).toFixed(1) + '" cy="' + y(last.v).toFixed(1) + '" r="2.2" fill="' + color + '"/></svg>';
  };

  window.CHARTS = CH;
  window.LezzaCharts = CH;
})();
