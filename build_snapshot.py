#!/usr/bin/env python3
"""Rebuild the bundled Lezza MT snapshot from the public Google Sheets.

The dashboard prefers the live gviz source. This script refreshes the offline
fallback so a static deployment (or a blocked network) still shows the latest
captured MTD value. MTD is read only from the "Monitoring MT" sheet, column H.
"""

import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone, timedelta

MAIN_ID = "19bQceNYFkkqvfdzbSAtFk78jrul-5H4Zim4DDFWHkCo"
SPG_ID = "18fTd6PLLoRcOcRHrJGUKDBEap8xdbebqZFL95GoNO1I"

SHEETS = {
    "mt": {"id": MAIN_ID, "sheet": "Monitoring MT", "range": "A3:I"},
    "sheet2": {"id": MAIN_ID, "sheet": "Sheet2", "range": "B2:S"},
    "data2025": {"id": MAIN_ID, "sheet": "Data 2025", "range": "A2:O"},
    "budget": {"id": MAIN_ID, "sheet": "Budget", "range": "B2:AD"},
    "promo": {"id": MAIN_ID, "sheet": "Promo", "range": "B1:C"},
    "spgCurrent": {"id": SPG_ID, "sheet": "Performa SPG", "range": "A3:K"},
    "spgNov": {"id": SPG_ID, "sheet": "Copy of Performa SPG Nov", "range": "A3:K"},
}

PREFIX = "google.visualization.Query.setResponse("


def fetch_gviz(spec):
    url = (
        "https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:json&sheet={sheet}&range={range}"
    ).format(
        id=spec["id"],
        sheet=urllib.parse.quote(spec["sheet"]),
        range=urllib.parse.quote(spec["range"]),
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    raw = urllib.request.urlopen(req, timeout=45).read().decode("utf-8")
    marker = raw.find(PREFIX)
    if marker < 0:
        raise RuntimeError("Unexpected gviz response for %s" % spec["sheet"])
    payload = json.loads(raw[marker + len(PREFIX):].rstrip(");\n "))
    rows = []
    for row in payload.get("table", {}).get("rows", []):
        rows.append([cell.get("v") if isinstance(cell, dict) and "v" in cell else None for cell in (row.get("c") or [])])
    return rows


def mtd_summary(rows):
    seen = {}
    raw_sum = 0
    raw_numeric = 0
    for row in rows:
        code = row[1] if len(row) > 1 else None
        if not code:
            continue
        value = row[7] if len(row) > 7 else None
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            raw_sum += value
            raw_numeric += 1
        if str(code).strip() not in seen:
            seen[str(code).strip()] = value
    unique = [v for v in seen.values() if isinstance(v, (int, float)) and not isinstance(v, bool)]
    return {
        "rows": len(rows),
        "uniqueCodes": len(seen),
        "rawNumericRows": raw_numeric,
        "rawSum": round(raw_sum),
        "uniqueNumericRows": len(unique),
        "dedupSum": round(sum(unique)),
    }


def main():
    tables = {}
    stats = {}
    for key, spec in SHEETS.items():
        rows = fetch_gviz(spec)
        tables[key] = {"rows": rows, "labels": []}
        stats[key] = len(rows)
        print("%-12s %6d rows" % (key, len(rows)))

    mtd = mtd_summary(tables["mt"]["rows"])
    print("MTD source       Monitoring MT column H")
    print("MTD raw rows     %d (%.0f)" % (mtd["rawNumericRows"], mtd["rawSum"]))
    print("MTD de-duplicated %d (%.0f)" % (mtd["uniqueNumericRows"], mtd["dedupSum"]))
    print("Duplicate excess %.0f" % (mtd["rawSum"] - mtd["dedupSum"]))

    now = datetime.now(timezone(timedelta(hours=7))).replace(microsecond=0).isoformat()
    snapshot = {
        "meta": {
            "generatedAt": now,
            "cutoff": "2026-12-10",
            "mainSheetId": MAIN_ID,
            "spgSheetId": SPG_ID,
            "note": "Cached real-data snapshot from Monitoring MT, Sheet2, Data 2025, Budget, Promo, and Performa SPG. Live mode is preferred.",
            "mtdSource": "Monitoring MT column H",
            "mtdDedup": mtd["dedupSum"],
            "mtdRawRows": mtd["rawSum"],
        },
        "tables": tables,
    }

    with open("data/snapshot.json", "w", encoding="utf-8") as fh:
        json.dump(snapshot, fh, separators=(",", ":"), ensure_ascii=False)
    with open("data/snapshot.js", "w", encoding="utf-8") as fh:
        fh.write("window.__LEZZA_SNAPSHOT__ = ")
        json.dump(snapshot, fh, separators=(",", ":"), ensure_ascii=False)
        fh.write(";\n")
    print("Wrote data/snapshot.json and data/snapshot.js")


if __name__ == "__main__":
    main()
