# Lezza MT Intelligence 2026

Static, self-contained dashboard for Modern Trade customer performance and trade
promotion intelligence, built from the Lezza MT workbook. Report cut-off:
**10 December 2026**.

## Pages

1. Executive Overview
2. Customer Group Performance
3. Customer Outlet Performance
4. Monthly Sales Analytics
5. Trade Promotion & Budget Effectiveness
6. Event & SPG Monitoring
7. Management Action Plan
8. Data Management

## Data sources

| Source | Used for |
|---|---|
| `Monitoring MT` | Outlet master, region, L3M average, **December MTD (column H)** |
| `Sheet2` | 2026 monthly sales |
| `Data 2025` | FY 2025 like-for-like baseline |
| `Budget` | Customer Group level budget and claims |
| `Promo` | Promotion reference list |
| `Performa SPG`, `Copy of Performa SPG Nov` | SPG roster comparison |

`By SKU` and `Input Data` are deliberately excluded: they cover a wider non-MT
universe and would double count.

## Reporting rules

- **December MTD** is read only from `Monitoring MT`, column H, de-duplicated by
  Customer Code. It is partial (1–10 December) and is never annualised or
  compared like-for-like with a full month.
- `Monitoring MT` repeats **18 Customer Codes** across **19 extra rows**. Summing
  the raw column gives **IDR 719,153,314**; summing one row per outlet gives the
  reported **IDR 705,186,245**. The difference (**IDR 13,967,069**) is shown as a
  reconciliation, never as the headline.
- Group totals are summed from de-duplicated outlet rows, so group and outlet
  totals reconcile by construction.
- A blank cell means missing data, not zero. A reported zero stays zero.
- Unavailable measures (promotion ROI, outlet-level budget, event data, SPG
  assignment dates) are labelled as unavailable rather than estimated.

## Live vs snapshot mode

- `index.html` loads the bundled `snapshot.js` first, so the dashboard renders
  instantly and works offline.
- Live mode pulls the Google Sheets gviz feed in the browser. The sheet IDs are
  public read-only document IDs; no secrets are embedded.
- `snapshot.json` is the HTTP fallback when `snapshot.js` is unavailable.

Refresh the bundled snapshot after workbook updates:

```bash
python3 scripts/build_snapshot.py
```

## Deployment

GitHub Pages, branch `main`, folder `/ (root)`.

### Flat bundle (recommended)

The GitHub web uploader flattens folders when loose files are dragged in, which
breaks `js/` and `data/` paths. Use the flat bundle instead:

```bash
python3 scripts/build_deploy.py
```

Then upload **every file inside `deploy/`** to the repository root. All assets
sit side by side with `index.html`, so paths cannot break.

Expected root after upload:

```
index.html
styles.css
.nojekyll
README.md
app.js  charts.js  core.js  data.js  pages.js
page-action.js  page-data.js  page-drawers.js  page-monthly.js
page-overview.js  page-performance.js  page-promotions.js  page-spg.js
snapshot.js  snapshot.json
```

`.nojekyll` cannot be uploaded through the web UI. Create it with
**Add file → Create new file**, name it `.nojekyll`, leave it empty, and commit.

### Nested layout (alternative)

If you use Git or GitHub Desktop instead of the web uploader, you can upload the
source tree as-is (`index.html`, `styles.css`, `js/`, `data/`). The dashboard
resolves both layouts.

### After deploying

1. **Settings → Pages**: source = `Deploy from a branch`, branch `main`, folder
   `/ (root)`.
2. Open `https://<user>.github.io/<repo>/`.
3. Hard refresh once. Asset URLs carry `?v=20261214e` for cache busting; bump the
   version in `index.html` after changing any asset.

## Custom domain

Not configured yet. When the domain is chosen:

1. Create a `CNAME` file at the published root containing only the domain, e.g.
   `mt.lezza.co.id`.
2. Add a `CNAME` DNS record from that host to `<user>.github.io`.
3. Set the same domain under **Settings → Pages → Custom domain**.
4. Enable **Enforce HTTPS** once the DNS check passes.

The site uses relative paths, so it works at a domain root without changes.

## Local preview

```bash
python3 -m http.server 8765
# then open http://localhost:8765/index.html?source=snapshot
```

`?source=snapshot` forces the bundled snapshot; `?source=live` forces the live
Google Sheets feed.
