# ToyJoy Inventory Optimization & Supply Chain Intelligence Deck
### Omnichannel Multi-Store Retail & Online BI Report (2023–2026)

A boardroom-ready, interactive data visualization and intelligence suite analyzing **18,840 store-weeks** across 24 core toy SKUs, 4 retail stores (ST01–ST04), and 1 centralized online fulfillment hub (ONL01) for **ToyJoy**.

---

## 🚀 Quick Launch Instructions

This presentation requires **no build step, no Node.js, and no external web server**.

1. **Double-Click to Launch (Offline Mode):**
   - Simply double-click **`index.html`** in this folder.
   - It runs completely offline using local backup data (`data.js`) and pinned local charting libraries (`/lib/echarts.min.js`, `/lib/papaparse.min.js`).

2. **Run via Local Web Server (Direct CSV Ingestion):**
   - In VS Code: Right-click `index.html` and select **"Open with Live Server"**.
   - Or via Python terminal:
     ```bash
     python -m http.server 8000
     ```
   - Open `http://localhost:8000` in Google Chrome, Microsoft Edge, or Safari.

3. **Standalone Single-File Version:**
   - Double-click **`toyjoy-inventory-deck-single.html`** for a 100% self-contained single-file build with inlined CSS, JS, and dataset.

---

## ⌨️ Presenter Navigation & Meeting Shortcuts

Designed specifically for **video conferences (Google Meet, Zoom, Microsoft Teams)** and large conference room displays:

| Key / Control | Action | Purpose / Context |
| :--- | :--- | :--- |
| **`→` / Space / PageDown** | Next Slide | Forward presentation flow |
| **`←` / PageUp** | Previous Slide | Backward review |
| **`M`** | **Meeting Mode** | Scales typography +10%, auto-collapses slicers, and activates **Laser Spotlight Halo** |
| **`N`** | **Speaker Notes** | Opens slide-by-slide executive talking points drawer |
| **`G`** | **Overview Grid** | Opens 13-slide thumbnail navigation grid for rapid Q&A jumping |
| **`D`** | **Diagnostics Drawer** | Real-time system telemetry, active ECharts instances, and loaded row reconciliation |
| **`S`** | **Toggle Slicers** | Expands or collapses the Power BI multi-select filter panel |
| **`F`** | **Fullscreen** | Toggles browser fullscreen |
| **`A-` / `A+`** | **Global Font Zoom** | Adjusts global root typography in 10% steps |
| **`1` to `9`, `0`** | **Direct Slide Jump** | Instantly navigates to Slides 1 through 10 |
| **Esc** | **Exit Overlay** | Closes active modal, focus view, or notes drawer |

---

## 📊 Core Reconciled Metrics & Data Checklist

- **Total Audited Rows:** 18,840 verified store-weeks
- **Time Horizon:** 157 completed weeks (2023-11-26 to 2026-11-22)
- **Active SKUs:** 24 products across 4 canonical categories
- **Distribution Nodes:** 5 locations (ST01, ST02, ST03, ST04, ONL01)
- **Total Units Sold:** 161,426 units
- **Total Net Revenue:** ₹18,49,23,422.00 (₹18.49 Cr)
- **Total Cost of Sales:** ₹8,87,97,296.36
- **Gross Profit Margin:** 51.98% (~52.0%)
- **Average Weekly Total Stock:** 5,613.5 units
- **Period Inventory Turnover:** 28.76x
- **Annualized Inventory Turnover:** 9.56x / Year
- **Stockout Incidence:** 1,574 store-weeks (8.35% of total operating weeks)
- **Latest Week Snapshot Inventory Value:** ₹58,81,797.56 (~₹58.82 Lakh)
- **Latest Week Snapshot Stock Units:** 7,931 units
- **Excess Inventory Value (8-Wk Threshold):** ₹40,93,251.86 (~₹40.93 Lakh)

---

## 🛠️ Data Governance & Cleaning Implemented in JavaScript

1. **Category Normalization (Slide 3):**
   - The raw CSV contained 1,318 records with inconsistent casing, trailing whitespace, and spelling anomalies.
   - The JS engine trims whitespace, normalizes case, and maps each SKU to its canonical statistical mode category.
2. **Missing Stock Treatment Toggle (Slide 3):**
   - 753 rows (4.0%) had blank closing inventory (`UnitsInStock`).
   - **Option A (Default - Interpolate):** Linearly interpolates stock between neighboring weeks for that specific SKU and store.
   - **Option B (Exclude):** Excludes missing records from inventory sums and stockout rates while preserving sales figures.
3. **Integrity Validation:**
   - 0 duplicate product-store-date keys.
   - 0 negative quantities or prices.
   - 0 price-below-cost violations.

---

## 🔄 How to Swap in an Updated Dataset

To update the presentation with future weeks of data:
1. Export your data as a CSV with the same 10 standard columns:
   `ProductID, ProductName, Category, StoreID, Date, UnitsSold, UnitsInStock, UnitCost, UnitPrice, Season`
2. Name the file **`toyjoy_inventory.csv`** or **`toyjoy_inventory_cleaned.csv`**.
3. Place it in this folder, replacing the existing file.
4. Refresh `index.html` in your browser. All 13 slides, gauges, tables, and the simulator will instantly update.
