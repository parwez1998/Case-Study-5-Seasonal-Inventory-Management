(function () {
  'use strict';

  const CAT_ORDER = ['Action Figures', 'Puzzles', 'Dolls', 'Board Games'];
  const CAT_COLORS = {
    'Action Figures': '#7C3AED',
    'Puzzles': '#0D9488',
    'Dolls': '#DB2777',
    'Board Games': '#F59E0B'
  };
  const STORE_ORDER = ['ONL01', 'ST01', 'ST02', 'ST03', 'ST04'];
  const SEASON_ORDER = ['Regular', 'Summer Holidays', 'School Reopening', 'Raksha Bandhan', "Children's Day", 'Diwali Season', 'Christmas & New Year'];
  const HEALTH_ORDER = ['Overstocked', 'Stockout-Prone', 'Healthy', 'Slow Mover'];
  const HEALTH_CLASS = {
    'Overstocked': 'health-overstocked',
    'Stockout-Prone': 'health-stockout',
    'Healthy': 'health-healthy',
    'Slow Mover': 'health-slow'
  };
  const Z_TABLE = { 90: 1.282, 90.5: 1.311, 91: 1.341, 91.5: 1.372, 92: 1.405, 92.5: 1.440, 93: 1.476, 93.5: 1.514, 94: 1.555, 94.5: 1.598, 95: 1.645, 95.5: 1.695, 96: 1.751, 96.5: 1.812, 97: 1.881, 97.5: 1.960, 98: 2.054, 98.5: 2.170, 99: 2.326, 99.5: 2.576 };

  const CAT_MAP = {
    'action figures': 'Action Figures',
    'puzzles': 'Puzzles',
    '3d puzzles & jigsaws': 'Puzzles',
    'dolls': 'Dolls',
    'board games': 'Board Games'
  };

  const JARGON = {
    turnover: { plain: 'How Fast Stock Sells (Turnover)', tech: 'Inventory Turnover Rate' },
    stockout: { plain: 'How Often Shelves Are Empty', tech: 'Stockout Rate (%)' },
    excess: { plain: 'Cash Tied Up in Extra Stock', tech: 'Excess Inventory Value' },
    woc: { plain: 'Weeks of Stock on Hand', tech: 'Weeks of Cover (WOC)' },
    safety: { plain: 'Buffer Stock / When to Reorder', tech: 'Safety Stock & Reorder Point' }
  };

  const GLOSSARY = [
    { term: 'How Fast Stock Sells (Turnover)', tech: 'Inventory Turnover Rate', def: 'Total units sold divided by average stock held. Higher means cash cycles back faster.', ex: 'ToyJoy sold 161,426 units on ~5,613 avg weekly stock (28.8× over 3 years).' },
    { term: 'How Often Shelves Are Empty', tech: 'Stockout Rate', def: 'Share of store-weeks where ending stock hit 0 units.', ex: '1,574 of 18,840 store-weeks (8.35%) ended empty.' },
    { term: 'Cash Tied Up in Extra Stock', tech: 'Excess Inventory Value', def: 'Cost of unsold units sitting above the target weeks-of-cover limit (default 8 weeks).', ex: 'Space Rangers Figure holds ~₹18.6L above 8 weeks of cover.' },
    { term: 'Weeks of Stock on Hand', tech: 'Weeks of Cover (WOC)', def: 'Current stock divided by average weekly sales over the last 13 weeks.', ex: '160 units on hand ÷ 20 sold/week = 8 weeks of cover.' },
    { term: 'Buffer Stock & When to Reorder', tech: 'Safety Stock & Reorder Point', def: 'Extra cushion kept for delivery delays or sudden demand spikes, plus the stock level that triggers a new order.', ex: 'Ordering when stock hits the trigger prevents empty festival shelves.' },
    { term: 'Storage Ceiling Proxy', tech: 'Warehouse Capacity (95th Percentile)', def: 'Usual upper stock ceiling per store based on the 95th percentile of historical weekly units.', ex: 'Across all 5 channels, the combined ceiling is ~8,499 units.' }
  ];

  const SLIDE_NOTES = [
    { title: '1. Case Overview', script: 'ToyJoy faces a classic two-sided stock problem: slow toys sit in storage tying up cash, while fast-moving toys run empty during festivals. Over the next 11 slides we show where the cash is stuck, where sales are lost, and exact Monday actions.', q: 'Why use 3 years of weekly data?', a: 'Three full holiday cycles let us separate one-off blips from repeatable Diwali, Christmas, and Summer surges.' },
    { title: '2. Executive Summary', script: 'Across 3 years, ToyJoy sold 161,426 toys worth about ₹18.5 Cr. Yet shelves ran empty in 8.35% of store-weeks (above our 5% target), and ~₹41 lakh sits in extra stock above 8 weeks of cover.', q: 'Which issue hurts us more right now?', a: 'Both feed each other: slow toys consume warehouse space and cash that should fund peak-season winners.' },
    { title: '3. Our Data & Cleaning', script: 'We verified 18,840 weekly rows across 24 toys, 5 channels, and 157 weeks with zero duplicates. We standardized 1,318 category typos and documented 753 blank stock rows with a live toggle.', q: 'What happens if we exclude the 753 blank stock rows?', a: 'Only stock-based metrics adjust slightly; Total Units Sold and Revenue stay 100% identical.' },
    { title: '4. Inventory & Sales KPI Dashboard', script: 'Sales spike sharply every Diwali and Christmas while total network stock climbs near our 95th-percentile storage ceiling. Online (ONL01) moves volume fastest per store.', q: 'Are stores actually running out of physical space?', a: 'Total units approach the ~8,500-unit network ceiling right before peaks, squeezing room for top sellers.' },
    { title: '5. Product Performance', script: 'A small group of fast-moving toys drives the bulk of revenue, while several high-cost items sell slowly. Click any bar or table row to isolate that toy across the whole deck.', q: 'Should we drop the bottom-ranked toys?', a: 'Not all at once—first pause reorders and clear excess units on the slowest high-cost items.' },
    { title: '6. Overstock & Cash Tied Up (Q1)', script: 'At an 8-week cover limit, just 5 slow-moving toys tie up over 85% of excess cash—led by Space Rangers Figure (~₹18.6L) and Dollhouse Playset (~₹7.0L). Adjust the slider to test tighter limits.', q: 'Why 8 weeks as the default limit?', a: 'With 1–2 week supplier lead times, 8 weeks is nearly 2 months of stock—plenty of buffer outside peak builds.' },
    { title: '7. Stockouts & Lost Sales Risk (Q2)', script: 'Princess Doll Set (184 empty weeks) and Superhero Mega Pack (178) run out most often. The heatmap shows stockouts cluster around festival and school-reopening peaks.', q: 'Is "Estimated Missed Sales" exact?', a: 'No—unrecorded walk-away demand cannot be seen directly, so we label it clearly as a proxy based on nearby in-stock weeks.' },
    { title: '8. Seasonal Demand Patterns (Q3)', script: 'Diwali and Christmas lift demand 2×–3× over regular weeks. Right now, stock often dips mid-festival instead of building 3–4 weeks ahead.', q: 'When should festive stock arrive?', a: 'Build buffer 3–4 weeks before Diwali and Christmas so shelves stay full through the peak.' },
    { title: '9. Reorder Simulator (Q5)', script: 'Pick any toy and test shorter delivery times or higher service targets. You can immediately see the buffer stock, reorder trigger, and cash impact.', q: 'Is this a guaranteed forecast?', a: 'No—it is an indicative planning tool assuming stable lead times and normal weekly demand spread.' },
    { title: '10. Inventory Adjustment Playbook (Q4)', script: 'Instead of one blanket rule, we split toys into three playbooks: pause & clear overstocked items, pre-build festive stars, and rebalance excess retail stock to ONL01.', q: 'Why move stock to Online instead of discounting everywhere?', a: 'ONL01 sells faster, so transferring excess units recovers full margin before markdowns are needed.' },
    { title: '11. Implementation Roadmap', script: 'Quick wins in the first 30 days free ₹20–30L in cash and restock chronic stockout items. Months 3–6 lock in automated seasonal triggers and supplier SLAs.', q: 'What can store managers start on Monday?', a: 'Pause reorders on the top 5 overstocked toys and prioritize shelf replenishment for the top 5 stockout toys.' },
    { title: '12. Recommendations & Assumptions', script: 'Every recommendation links directly to its evidence and underlying assumptions A1–A10, plus the three real-world gaps we still need from operations.', q: 'What data should we collect next?', a: 'Vendor-level lead times, warehouse square footage, and lost-sale click/basket logs.' }
  ];

  const state = {
    rawRows: [],
    rows: [],
    latestDate: '',
    allDates: [],
    catVariants: [],
    blankStockCount: 0,
    productStats: new Map(),
    storeP95: {},
    filters: {
      categories: new Set(),
      productId: '',
      productSearch: '',
      stores: new Set(),
      seasons: new Set(),
      years: new Set(),
      healths: new Set(),
      stockTreatment: 'interp'
    },
    currentSlide: 0,
    totalSlides: 12,
    explainSimply: true,
    darkTheme: false,
    meetingMode: false,
    zoom: 1,
    s4Freq: 'monthly',
    s5Metric: 'revenue',
    s5TableMode: false,
    s5Sort: { col: 'revenue', asc: false },
    s6Threshold: 8,
    s6View: 'bar',
    s7Group: 'product',
    charts: {},
    observers: {},
    tourStep: 0
  };

  function safeDiv(a, b) { return (!b || !isFinite(a / b)) ? null : a / b; }

  function fmtINR(v, compact = false) {
    if (v === null || v === undefined || !isFinite(v)) return 'n/a';
    const neg = v < 0, a = Math.abs(v);
    if (compact) {
      if (a >= 1e7) return `${neg ? '-' : ''}₹${(a / 1e7).toFixed(2)} Cr`;
      if (a >= 1e5) return `${neg ? '-' : ''}₹${(a / 1e5).toFixed(2)} L`;
      if (a >= 1e3) return `${neg ? '-' : ''}₹${(a / 1e3).toFixed(1)} K`;
      return `${neg ? '-' : ''}₹${Math.round(a)}`;
    }
    return `${neg ? '-' : ''}₹${Math.round(a).toLocaleString('en-IN')}`;
  }

  function fmtNum(v) { return (v === null || v === undefined || !isFinite(v)) ? 'n/a' : Math.round(v).toLocaleString('en-IN'); }
  function fmtPct(v, d = 1) { return (v === null || v === undefined || !isFinite(v)) ? 'n/a' : `${v.toFixed(d)}%`; }

  function ttCard(title, sub, items) {
    return `<div style="min-width:190px;max-width:280px;font-family:Inter,sans-serif;">
      <div style="font-weight:700;font-size:12.5px;margin-bottom:2px;white-space:normal;">${title}</div>
      ${sub ? `<div style="font-size:11px;color:#64748B;margin-bottom:6px;white-space:normal;">${sub}</div>` : ''}
      <div style="display:flex;flex-direction:column;gap:3px;">
        ${items.map(it => `<div style="display:flex;justify-content:space-between;gap:12px;font-size:11.5px;">
          <span style="color:#475569;">${it.color ? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${it.color};margin-right:5px;"></span>` : ''}${it.label}</span>
          <strong style="font-variant-numeric:tabular-nums;">${it.value}</strong>
        </div>`).join('')}
      </div>
    </div>`;
  }

  function themeColors() {
    return state.darkTheme
      ? { text: '#CBD5E1', title: '#F8FAFC', grid: 'rgba(148,163,184,0.14)', bg: 'transparent' }
      : { text: '#475569', title: '#0F172A', grid: 'rgba(15,23,42,0.08)', bg: 'transparent' };
  }

  function renderChart(id, optBuilder, hasData = true) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!hasData) {
      if (state.charts[id]) { state.charts[id].dispose(); delete state.charts[id]; }
      el.innerHTML = `<div class="chart-empty-state"><strong>No matching records</strong><span style="font-size:12px;">Clear or adjust filters to view this chart.</span></div>`;
      return;
    }
    if (el.querySelector('.chart-empty-state')) el.innerHTML = '';
    try {
      let inst = echarts.getInstanceByDom(el);
      if (!inst) {
        inst = echarts.init(el);
        state.charts[id] = inst;
        if (!state.observers[id] && typeof ResizeObserver !== 'undefined') {
          const ro = new ResizeObserver(() => { const c = state.charts[id]; if (c && el.clientWidth > 0 && el.clientHeight > 0) c.resize(); });
          ro.observe(el);
          state.observers[id] = ro;
        }
      }
      const opt = optBuilder(themeColors());
      inst.setOption(opt, true);
      if (el.clientWidth > 0 && el.clientHeight > 0) inst.resize();
    } catch (err) {
      el.innerHTML = `<div class="chart-empty-state"><strong>Chart render issue</strong><span style="font-size:11px;">${err.message}</span></div>`;
    }
  }

  function renderStory(id, cfg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = `
      <div class="story-key-card">
        <span class="story-key-label">${cfg.keyLabel}</span>
        <span class="story-key-value">${cfg.keyValue}</span>
        <span class="story-key-sub">${cfg.keySub}</span>
      </div>
      <div class="simple-words-box"><strong>In simple words:</strong> ${cfg.simpleWords}</div>
      <div>
        <span class="story-section-hdr">What the data shows</span>
        <ul class="story-bullets">${cfg.bullets.map(b => `<li>${b}</li>`).join('')}</ul>
      </div>
      <div class="story-why"><strong>Why it matters:</strong> ${cfg.why}</div>
      <div class="story-action-box">
        <span class="action-chip">${cfg.actionLabel || 'What to do on Monday'}</span>
        <span class="story-action-text">${cfg.actionText}</span>
      </div>`;
  }

  function processRawRows(raw) {
    const varMap = new Map();
    let blanks = 0;
    const grouped = new Map();
    const dateSet = new Set();

    raw.forEach(r => {
      const pid = String(r.ProductID || '').trim();
      const pname = String(r.ProductName || '').trim();
      const rawCat = String(r.Category || '');
      const stdCat = CAT_MAP[rawCat.trim().toLowerCase()] || 'Other';
      if (rawCat !== stdCat) varMap.set(`${rawCat}|||${stdCat}`, (varMap.get(`${rawCat}|||${stdCat}`) || 0) + 1);
      const store = String(r.StoreID || '').trim();
      const date = String(r.Date || '').trim();
      dateSet.add(date);
      const sold = Number(r.UnitsSold) || 0;
      const rawStockStr = String(r.UnitsInStock === undefined || r.UnitsInStock === null ? '' : r.UnitsInStock).trim();
      const rawStock = rawStockStr === '' ? null : Number(rawStockStr);
      if (rawStock === null) blanks++;
      const cost = Number(r.UnitCost) || 0;
      const price = Number(r.UnitPrice) || 0;
      const season = String(r.Season || 'Regular').trim() || 'Regular';
      const channel = store === 'ONL01' ? 'Online' : 'Retail';

      const key = `${pid}|${store}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push({
        ProductID: pid, ProductName: pname, RawCategory: rawCat, Category: stdCat,
        StoreID: store, Channel: channel, Date: date, Year: date.slice(0, 4), Month: date.slice(0, 7),
        UnitsSold: sold, RawStock: rawStock, InterpStock: rawStock, IsImputed: rawStock === null,
        UnitCost: cost, UnitPrice: price, Revenue: sold * price, COGS: sold * cost, Season: season
      });
    });

    const allDates = [...dateSet].sort();
    state.allDates = allDates;
    state.latestDate = allDates[allDates.length - 1];
    const last13Set = new Set(allDates.slice(-13));

    const rows = [];
    const prodAgg = new Map();
    const storeWk = new Map();

    grouped.forEach(arr => {
      arr.sort((a, b) => a.Date.localeCompare(b.Date));
      // Linear interpolation for missing UnitsInStock
      const n = arr.length;
      for (let i = 0; i < n; i++) {
        if (arr[i].InterpStock === null) {
          let prev = i - 1;
          while (prev >= 0 && arr[prev].InterpStock === null) prev--;
          let next = i + 1;
          while (next < n && arr[next].InterpStock === null) next++;
          if (prev >= 0 && next < n) {
            const frac = (i - prev) / (next - prev);
            arr[i].InterpStock = Math.round(arr[prev].InterpStock + frac * (arr[next].InterpStock - arr[prev].InterpStock));
          } else if (prev >= 0) {
            arr[i].InterpStock = arr[prev].InterpStock;
          } else if (next < n) {
            arr[i].InterpStock = arr[next].InterpStock;
          } else {
            arr[i].InterpStock = 0;
          }
        }
      }

      // Same-season nearest in-stock demand proxy for stockouts
      const seasonInStock = new Map();
      arr.forEach((row, idx) => {
        if (row.InterpStock > 0) {
          if (!seasonInStock.has(row.Season)) seasonInStock.set(row.Season, []);
          seasonInStock.get(row.Season).push({ idx, sold: row.UnitsSold });
        }
      });

      arr.forEach((row, idx) => {
        let missedUnits = 0;
        if (row.InterpStock === 0) {
          const candidates = seasonInStock.get(row.Season) || [];
          if (candidates.length) {
            const nearest = [...candidates].sort((a, b) => Math.abs(a.idx - idx) - Math.abs(b.idx - idx)).slice(0, 4);
            const avgExp = nearest.reduce((s, x) => s + x.sold, 0) / nearest.length;
            missedUnits = Math.max(0, Math.round(avgExp - row.UnitsSold));
          }
        }
        row.MissedUnitsProxy = missedUnits;
        row.MissedRevProxy = missedUnits * row.UnitPrice;
        rows.push(row);

        const sk = `${row.StoreID}|${row.Date}`;
        storeWk.set(sk, (storeWk.get(sk) || 0) + row.InterpStock);

        if (!prodAgg.has(row.ProductID)) {
          prodAgg.set(row.ProductID, {
            ProductID: row.ProductID, ProductName: row.ProductName, Category: row.Category,
            UnitCost: row.UnitCost, UnitPrice: row.UnitPrice,
            sold: 0, rev: 0, cogs: 0, stockSum: 0, stockCount: 0, soCount: 0, weeks: 0,
            latestStock: 0, sold13: 0, missedRev: 0, psLatest: new Map(), ps13: new Map()
          });
        }
        const p = prodAgg.get(row.ProductID);
        p.sold += row.UnitsSold;
        p.rev += row.Revenue;
        p.cogs += row.COGS;
        p.stockSum += row.InterpStock;
        p.stockCount++;
        if (row.InterpStock === 0) p.soCount++;
        p.weeks++;
        p.missedRev += row.MissedRevProxy;
        if (row.Date === state.latestDate) {
          p.latestStock += row.InterpStock;
          p.psLatest.set(row.StoreID, row.InterpStock);
        }
        if (last13Set.has(row.Date)) {
          p.sold13 += row.UnitsSold;
          p.ps13.set(row.StoreID, (p.ps13.get(row.StoreID) || 0) + row.UnitsSold / 13);
        }
      });
    });

    // Store 95th percentile capacity proxy
    STORE_ORDER.forEach(st => {
      const vals = allDates.map(d => storeWk.get(`${st}|${d}`) || 0).sort((a, b) => a - b);
      const idx95 = Math.floor(0.95 * (vals.length - 1));
      state.storeP95[st] = vals[idx95] || 0;
    });

    // Classify Product Health
    const revs = [...prodAgg.values()].map(p => p.rev).sort((a, b) => a - b);
    const medRev = revs[Math.floor(revs.length / 2)] || 0;

    prodAgg.forEach(p => {
      const avgWk13 = p.sold13 / 13;
      const woc = avgWk13 > 0 ? p.latestStock / avgWk13 : 99;
      const soRate = (p.soCount / p.weeks) * 100;
      const avgStock = p.stockSum / p.weeks;
      const turn = avgStock > 0 ? p.sold / avgStock : 0;
      p.woc = woc;
      p.soRate = soRate;
      p.turn = turn;
      if (soRate >= 12) p.health = 'Stockout-Prone';
      else if (woc > 12) p.health = 'Overstocked';
      else if (p.rev < medRev * 0.65) p.health = 'Slow Mover';
      else p.health = 'Healthy';
    });

    rows.forEach(r => {
      r.ProductHealth = prodAgg.get(r.ProductID).health;
    });

    state.rawRows = raw;
    state.rows = rows;
    state.productStats = prodAgg;
    state.blankStockCount = blanks;
    state.catVariants = [...varMap.entries()].map(([k, count]) => {
      const [rawLabel, std] = k.split('|||');
      return { rawLabel, std, count };
    }).sort((a, b) => b.count - a.count);
  }

  function getStockVal(row) {
    if (state.filters.stockTreatment === 'exclude' && row.IsImputed) return null;
    return row.InterpStock;
  }

  function getFilteredRows() {
    const f = state.filters;
    const q = f.productSearch.trim().toLowerCase();
    return state.rows.filter(r => {
      if (f.categories.size && !f.categories.has(r.Category)) return false;
      if (f.productId && r.ProductID !== f.productId) return false;
      if (q && !r.ProductName.toLowerCase().includes(q) && !r.ProductID.toLowerCase().includes(q)) return false;
      if (f.stores.size && !f.stores.has(r.StoreID)) return false;
      if (f.seasons.size && !f.seasons.has(r.Season)) return false;
      if (f.years.size && !f.years.has(r.Year)) return false;
      if (f.healths.size && !f.healths.has(r.ProductHealth)) return false;
      return true;
    });
  }

  function computeSummary(rows) {
    let units = 0, rev = 0, cogs = 0, stockSum = 0, stockRows = 0, soRows = 0;
    const wkStock = new Map();
    const activeDates = new Set();
    const activeStores = new Set();

    rows.forEach(r => {
      units += r.UnitsSold;
      rev += r.Revenue;
      cogs += r.COGS;
      activeDates.add(r.Date);
      activeStores.add(r.StoreID);
      const st = getStockVal(r);
      if (st !== null) {
        stockSum += st;
        stockRows++;
        if (st === 0) soRows++;
        wkStock.set(r.Date, (wkStock.get(r.Date) || 0) + st);
      }
    });

    const sortedDates = [...activeDates].sort();
    const latestD = sortedDates[sortedDates.length - 1];
    const last13 = new Set(sortedDates.slice(-13));

    const avgWkNetworkStock = wkStock.size ? [...wkStock.values()].reduce((s, v) => s + v, 0) / wkStock.size : 0;
    const turnover = safeDiv(units, avgWkNetworkStock);
    const stockoutRate = safeDiv(soRows * 100, stockRows);
    const marginPct = safeDiv((rev - cogs) * 100, rev);

    // Latest week stock & excess value at state.s6Threshold weeks
    let latestUnits = 0, latestCost = 0;
    const psLatest = new Map(), ps13 = new Map(), psCost = new Map();
    rows.forEach(r => {
      const st = getStockVal(r);
      if (r.Date === latestD && st !== null) {
        latestUnits += st;
        latestCost += st * r.UnitCost;
        const k = `${r.ProductID}|${r.StoreID}`;
        psLatest.set(k, st);
        psCost.set(k, r.UnitCost);
      }
      if (last13.has(r.Date)) {
        const k = `${r.ProductID}|${r.StoreID}`;
        ps13.set(k, (ps13.get(k) || 0) + r.UnitsSold / Math.max(1, last13.size));
      }
    });

    let excessUnits = 0, excessValue = 0;
    psLatest.forEach((st, k) => {
      const avg13 = ps13.get(k) || 0;
      const ex = Math.max(0, Math.round(st - state.s6Threshold * avg13));
      excessUnits += ex;
      excessValue += ex * (psCost.get(k) || 0);
    });

    const capCeiling = [...activeStores].reduce((s, st) => s + (state.storeP95[st] || 0), 0);
    return { units, rev, cogs, marginPct, turnover, stockoutRate, soRows, stockRows, latestUnits, latestCost, excessUnits, excessValue, latestD, capCeiling, sortedDates };
  }

  function buildSlicers() {
    const rows = state.rows;
    const renderChipSet = (elId, items, setRef, colorMap = null) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.innerHTML = items.map(({ key, label, count }) => {
        const active = setRef.has(key) ? 'active' : '';
        const dot = colorMap && colorMap[key] ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${colorMap[key]};margin-right:4px;"></span>` : '';
        return `<button class="chip ${active}" data-key="${key}">${dot}${label || key} <span style="opacity:0.65;">(${fmtNum(count)})</span></button>`;
      }).join('');
      el.querySelectorAll('.chip').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.key;
          if (setRef.has(k)) setRef.delete(k); else setRef.add(k);
          updateAll();
        };
      });
    };

    const countBy = fn => {
      const m = new Map();
      rows.forEach(r => { const k = fn(r); m.set(k, (m.get(k) || 0) + 1); });
      return m;
    };

    const catC = countBy(r => r.Category);
    renderChipSet('slicer-category', CAT_ORDER.map(k => ({ key: k, count: catC.get(k) || 0 })), state.filters.categories, CAT_COLORS);

    const stC = countBy(r => r.StoreID);
    renderChipSet('slicer-store', STORE_ORDER.map(k => ({ key: k, label: k === 'ONL01' ? 'ONL01 (Online)' : k, count: stC.get(k) || 0 })), state.filters.stores);

    // Quick Channel toggle (Retail vs Online)
    const chEl = document.getElementById('slicer-channel-quick');
    if (chEl) {
      const retailAll = ['ST01', 'ST02', 'ST03', 'ST04'];
      const isOnline = state.filters.stores.size === 1 && state.filters.stores.has('ONL01');
      const isRetail = retailAll.every(s => state.filters.stores.has(s)) && !state.filters.stores.has('ONL01');
      chEl.innerHTML = `<button class="chip ${isRetail ? 'active' : ''}" id="ch-retail">Retail Only</button><button class="chip ${isOnline ? 'active' : ''}" id="ch-online">Online Only</button>`;
      document.getElementById('ch-retail').onclick = () => {
        state.filters.stores.clear();
        if (!isRetail) retailAll.forEach(s => state.filters.stores.add(s));
        updateAll();
      };
      document.getElementById('ch-online').onclick = () => {
        state.filters.stores.clear();
        if (!isOnline) state.filters.stores.add('ONL01');
        updateAll();
      };
    }

    const seC = countBy(r => r.Season);
    renderChipSet('slicer-season', SEASON_ORDER.map(k => ({ key: k, count: seC.get(k) || 0 })), state.filters.seasons);

    const yrC = countBy(r => r.Year);
    renderChipSet('slicer-year', [...yrC.keys()].sort().map(k => ({ key: k, count: yrC.get(k) || 0 })), state.filters.years);

    const hlC = countBy(r => r.ProductHealth);
    renderChipSet('slicer-health', HEALTH_ORDER.map(k => ({ key: k, count: hlC.get(k) || 0 })), state.filters.healths);

    // Product select
    const sel = document.getElementById('slicer-product-select');
    if (sel && sel.options.length <= 1) {
      [...state.productStats.values()].sort((a, b) => a.ProductName.localeCompare(b.ProductName)).forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.ProductID;
        opt.textContent = `${p.ProductName} (${p.ProductID})`;
        sel.appendChild(opt);
      });
      const simSel = document.getElementById('sim-product');
      if (simSel) {
        [...state.productStats.values()].sort((a, b) => b.rev - a.rev).forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.ProductID;
          opt.textContent = `${p.ProductName} (${p.Category})`;
          simSel.appendChild(opt);
        });
      }
    }
    if (sel) sel.value = state.filters.productId;
  }

  function updateFilterBanner(filtered) {
    document.getElementById('filter-counter').innerHTML = `Showing <strong>${fmtNum(filtered.length)}</strong> of ${fmtNum(state.rows.length)} records`;
    const pills = [];
    const f = state.filters;
    f.categories.forEach(c => pills.push({ label: c, clear: () => f.categories.delete(c) }));
    if (f.productId) pills.push({ label: state.productStats.get(f.productId)?.ProductName || f.productId, clear: () => { f.productId = ''; } });
    if (f.productSearch) pills.push({ label: `"${f.productSearch}"`, clear: () => { f.productSearch = ''; document.getElementById('slicer-product-search').value = ''; } });
    f.stores.forEach(s => pills.push({ label: s, clear: () => f.stores.delete(s) }));
    f.seasons.forEach(s => pills.push({ label: s, clear: () => f.seasons.delete(s) }));
    f.years.forEach(y => pills.push({ label: y, clear: () => f.years.delete(y) }));
    f.healths.forEach(h => pills.push({ label: h, clear: () => f.healths.delete(h) }));
    const el = document.getElementById('active-pills');
    el.innerHTML = pills.map((p, i) => `<span class="active-pill" data-idx="${i}">${p.label} ×</span>`).join('');
    el.querySelectorAll('.active-pill').forEach(sp => {
      sp.onclick = () => { pills[Number(sp.dataset.idx)].clear(); updateAll(); };
    });
  }

  function applyExplainMode() {
    const btn = document.getElementById('btn-explain');
    btn.textContent = `Explain Simply: ${state.explainSimply ? 'ON' : 'OFF'}`;
    btn.classList.toggle('active-green', state.explainSimply);
    document.querySelectorAll('[data-jargon]').forEach(el => {
      const k = el.getAttribute('data-jargon');
      if (JARGON[k]) el.textContent = state.explainSimply ? JARGON[k].plain : JARGON[k].tech;
    });
  }

  function renderSlide2(rows, s) {
    const kpiGrid = document.getElementById('s2-kpi-grid');
    const wkMap = new Map();
    rows.forEach(r => wkMap.set(r.Date, (wkMap.get(r.Date) || 0) + r.UnitsSold));
    const sparkVals = [...wkMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-20).map(x => x[1]);
    const sparkSvg = vals => {
      if (vals.length < 2) return '';
      const mn = Math.min(...vals), mx = Math.max(...vals), rng = mx - mn || 1;
      const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${24 - ((v - mn) / rng) * 20}`).join(' ');
      return `<svg width="100%" height="26" viewBox="0 0 100 26" preserveAspectRatio="none"><polyline fill="none" stroke="#6D28D9" stroke-width="2" points="${pts}"/></svg>`;
    };

    const cards = [
      { lbl: 'Total Units Sold', val: fmtNum(s.units), sub: `Across ${s.sortedDates.length} weeks`, tip: 'Total units sold across filtered rows.' },
      { lbl: 'Total Revenue', val: fmtINR(s.rev, true), sub: `Exact: ${fmtINR(s.rev)}`, tip: `Gross margin: ${fmtPct(s.marginPct)}` },
      { lbl: state.explainSimply ? 'How Fast Stock Sells' : 'Turnover Rate', val: s.turnover ? `${s.turnover.toFixed(1)}×` : 'n/a', sub: '3-yr units / avg stock', tip: 'Total units sold divided by average weekly network stock.' },
      { lbl: state.explainSimply ? 'Empty-Shelf Rate' : 'Stockout Rate', val: fmtPct(s.stockoutRate, 2), sub: `${fmtNum(s.soRows)} empty store-wks`, tip: 'Target is under 5.0%.' },
      { lbl: state.explainSimply ? 'Cash in Extra Stock' : 'Excess Stock Value', val: fmtINR(s.excessValue, true), sub: `Above ${state.s6Threshold}-wk cover (${fmtNum(s.excessUnits)} u)`, tip: `Latest stock value at cost: ${fmtINR(s.latestCost)}` }
    ];
    kpiGrid.innerHTML = cards.map(c => `<div class="kpi-card" title="${c.tip}"><span class="kpi-label">${c.lbl}</span><span class="kpi-value">${c.val}</span><span class="kpi-sub">${c.sub}</span>${sparkSvg(sparkVals)}</div>`).join('');

    renderChart('s2-gauge', tc => ({
      series: [{
        type: 'gauge', startAngle: 180, endAngle: 0, min: 0, max: 15, splitNumber: 5,
        axisLine: { lineStyle: { width: 18, color: [[5 / 15, '#059669'], [8 / 15, '#D97706'], [1, '#DC2626']] } },
        pointer: { itemStyle: { color: '#0F172A' } },
        axisTick: { show: false }, splitLine: { length: 12, lineStyle: { color: '#FFF', width: 2 } },
        axisLabel: { color: tc.text, fontSize: 11, distance: 22, formatter: v => `${v}%` },
        detail: { valueAnimation: true, formatter: v => `${v.toFixed(2)}%`, color: tc.title, fontSize: 22, fontWeight: 800, offsetCenter: [0, '18%'] },
        data: [{ value: s.stockoutRate ? Number(s.stockoutRate.toFixed(2)) : 0, name: 'Target < 5%' }],
        title: { offsetCenter: [0, '42%'], fontSize: 12, color: tc.text }
      }]
    }), s.stockRows > 0);

    document.getElementById('s2-findings').innerHTML = `
      <li><strong>Revenue &amp; Volume:</strong> ToyJoy sold <strong>${fmtNum(s.units)}</strong> units generating <strong>${fmtINR(s.rev, true)}</strong> (${fmtPct(s.marginPct)} gross margin).</li>
      <li><strong>Empty Shelves Above Target:</strong> Stock hit zero in <strong>${fmtPct(s.stockoutRate, 2)}</strong> of store-weeks (${fmtNum(s.soRows)} times), well above the 5% target.</li>
      <li><strong>Cash Stuck in Slow Toys:</strong> Latest stock holds <strong>${fmtINR(s.latestCost, true)}</strong> (${fmtNum(s.latestUnits)} units), with <strong>${fmtINR(s.excessValue, true)}</strong> sitting above ${state.s6Threshold} weeks of cover.</li>
      <li><strong>Peak Timing Gap:</strong> Diwali and Christmas multiply weekly demand, yet shelves frequently empty mid-festival instead of building buffer 3–4 weeks early.</li>`;
  }

  function renderSlide3() {
    document.getElementById('s3-scorecard').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Total Weekly Rows</span><span class="kpi-value">18,840</span><span class="kpi-sub">24 toys × 5 stores × 157 wks</span></div>
      <div class="kpi-card"><span class="kpi-label">Date Range</span><span class="kpi-value" style="font-size:18px;">Nov 2023 – Nov 2026</span><span class="kpi-sub">2023-11-26 to 2026-11-22</span></div>
      <div class="kpi-card"><span class="kpi-label">Category Typos Fixed</span><span class="kpi-value">1,318</span><span class="kpi-sub">Standardized to 4 categories</span></div>
      <div class="kpi-card"><span class="kpi-label">Blank Stock Rows</span><span class="kpi-value">${fmtNum(state.blankStockCount)}</span><span class="kpi-sub">Mode: ${state.filters.stockTreatment === 'interp' ? 'Interpolated' : 'Excluded'}</span></div>`;

    const cols = [
      ['ProductID', 'String', 'Unique product code (note: listed twice in brief table as a typo)', 'Groups store rows per toy'],
      ['ProductName', 'String', 'Toy name (24 unique products)', 'Identifies winners & slow movers'],
      ['Category', 'String', 'Action Figures, Puzzles, Dolls, Board Games', 'Enables category budget & space caps'],
      ['StoreID', 'String', 'ST01–ST04 (Retail) and ONL01 (Online)', 'Compares store vs online speed'],
      ['Date', 'DateTime', 'Week-ending date (157 weeks)', 'Tracks trends & seasonal peaks'],
      ['UnitsSold', 'Integer', 'Units sold that week', 'Measures real customer demand'],
      ['UnitsInStock', 'Integer', 'Ending stock on hand (753 blanks)', 'Detects stockouts & overstock'],
      ['UnitCost', 'Float', 'Cost per unit in INR', 'Values cash tied up in storage'],
      ['UnitPrice', 'Float', 'Selling price per unit in INR', 'Computes revenue & gross margin'],
      ['Season', 'String', 'Regular or festival/holiday period', 'Guides pre-peak stock builds']
    ];
    document.getElementById('s3-dict-body').innerHTML = cols.map(c => `<tr><td><strong>${c[0]}</strong></td><td>${c[1]}</td><td>${c[2]}</td><td>${c[3]}</td></tr>`).join('');
    document.getElementById('s3-cat-body').innerHTML = state.catVariants.map(v => `<tr><td><code>${v.rawLabel}</code></td><td>${v.std}</td><td>${fmtNum(v.count)}</td></tr>`).join('');
    document.getElementById('s3-derived-note').innerHTML = `<strong>Derived Fields <span class="derived-pill">derived</span>:</strong> Channel (Retail vs Online), Revenue, Cost of Sales, Gross Margin %, Inventory Value at Cost, Weeks of Cover, Excess Units, Excess Inventory Value, Stockout Flag, Seasonal Index, Product Health Class.`;
  }

  function renderSlide4(rows, s) {
    const bucketMap = new Map();
    rows.forEach(r => {
      const k = state.s4Freq === 'monthly' ? r.Month : r.Date;
      if (!bucketMap.has(k)) bucketMap.set(k, { units: 0, rev: 0, stock: 0, stockN: 0 });
      const b = bucketMap.get(k);
      b.units += r.UnitsSold;
      b.rev += r.Revenue;
      const st = getStockVal(r);
      if (st !== null) { b.stock += st; b.stockN++; }
    });
    const keys = [...bucketMap.keys()].sort();
    const uArr = keys.map(k => bucketMap.get(k).units);
    const rArr = keys.map(k => Math.round(bucketMap.get(k).rev));
    const stArr = keys.map(k => {
      const b = bucketMap.get(k);
      return state.s4Freq === 'monthly' ? Math.round(safeDiv(b.stock, b.stockN / Math.max(1, rows.length / state.allDates.length)) || 0) : b.stock;
    });

    renderChart('s4-trend', tc => ({
      tooltip: { trigger: 'axis', formatter: ps => ttCard(ps[0].axisValue, state.s4Freq === 'monthly' ? 'Monthly total' : 'Weekly total', [{ color: '#0D9488', label: 'Units Sold', value: fmtNum(ps[0].value) }, { color: '#6D28D9', label: 'Revenue', value: fmtINR(ps[1]?.value || 0) }]) },
      grid: { left: 48, right: 56, top: 20, bottom: 26 },
      xAxis: { type: 'category', data: keys, axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: [{ type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } }, { type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { show: false } }],
      series: [
        { name: 'Units', type: 'bar', data: uArr, itemStyle: { color: 'rgba(13,148,136,0.75)', borderRadius: [3, 3, 0, 0] } },
        { name: 'Revenue', type: 'line', yAxisIndex: 1, smooth: true, showSymbol: false, data: rArr, lineStyle: { color: '#6D28D9', width: 2.5 } }
      ]
    }), keys.length > 0);

    // Weekly stock vs capacity ceiling
    const wkMap = new Map();
    rows.forEach(r => {
      const st = getStockVal(r);
      if (st !== null) wkMap.set(r.Date, (wkMap.get(r.Date) || 0) + st);
    });
    const wkKeys = [...wkMap.keys()].sort();
    renderChart('s4-value', tc => ({
      tooltip: { trigger: 'axis', formatter: ps => ttCard(ps[0].axisValue, 'Network stock vs 95th-pct ceiling', [{ color: '#7C3AED', label: 'Stock Units', value: fmtNum(ps[0].value) }, { color: '#DC2626', label: 'Capacity Proxy', value: fmtNum(s.capCeiling) }]) },
      grid: { left: 48, right: 20, top: 26, bottom: 26 },
      xAxis: { type: 'category', data: wkKeys, axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [{ type: 'line', showSymbol: false, areaStyle: { color: 'rgba(124,58,237,0.14)' }, lineStyle: { color: '#7C3AED', width: 2 }, markLine: { silent: true, lineStyle: { color: '#DC2626', type: 'dashed' }, data: [{ yAxis: Math.round(s.capCeiling), label: { formatter: 'Warehouse capacity limit', position: 'insideEndTop' } }] }, data: wkKeys.map(k => wkMap.get(k)) }]
    }), wkKeys.length > 0);

    const catRev = CAT_ORDER.map(c => ({ name: c, value: Math.round(rows.filter(r => r.Category === c).reduce((a, b) => a + b.Revenue, 0)), itemStyle: { color: CAT_COLORS[c] } })).filter(x => x.value > 0);
    renderChart('s4-cat', tc => ({
      tooltip: { trigger: 'item', formatter: p => ttCard(p.name, `${p.percent}% of revenue`, [{ color: p.color, label: 'Revenue', value: fmtINR(p.value) }]) },
      series: [{ type: 'pie', radius: ['48%', '76%'], label: { color: tc.text, fontSize: 11, formatter: '{b}\n{d}%' }, data: catRev }]
    }), catRev.length > 0);

    const chMap = new Map();
    rows.forEach(r => chMap.set(r.StoreID, (chMap.get(r.StoreID) || 0) + r.Revenue));
    const chData = STORE_ORDER.map(st => ({ name: st === 'ONL01' ? 'ONL01 (Online)' : st, raw: st, val: Math.round(chMap.get(st) || 0) }));
    renderChart('s4-channel', tc => ({
      tooltip: { trigger: 'axis', formatter: p => ttCard(p[0].name, 'Channel revenue', [{ label: 'Revenue', value: fmtINR(p[0].value) }]) },
      grid: { left: 56, right: 16, top: 14, bottom: 26 },
      xAxis: { type: 'category', data: chData.map(x => x.name), axisLabel: { color: tc.text, fontSize: 10.5 } },
      yAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [{ type: 'bar', data: chData.map(x => ({ value: x.val, itemStyle: { color: x.raw === 'ONL01' ? '#0D9488' : '#6D28D9', borderRadius: [4, 4, 0, 0] } })) }]
    }), rows.length > 0);

    const topCat = [...catRev].sort((a, b) => b.value - a.value)[0];
    const onlRev = chMap.get('ONL01') || 0;
    renderStory('s4-story', {
      keyLabel: 'Online (ONL01) Share', keyValue: fmtPct(safeDiv(onlRev * 100, s.rev)), keySub: `${fmtINR(onlRev, true)} from 1 online channel`,
      simpleWords: `${topCat ? topCat.name : 'Top category'} leads revenue, while Online (ONL01) sells more than any single retail store.`,
      bullets: [`Total Revenue: <strong>${fmtINR(s.rev, true)}</strong> across ${fmtNum(s.units)} units.`, `Network stock nears the <strong>${fmtNum(s.capCeiling)}-unit</strong> capacity proxy before peaks.`],
      why: 'Shows whether store space is keeping pace with seasonal sales or getting crowded out.',
      actionLabel: 'What to do on Monday', actionText: 'Protect Online (ONL01) stock first and clear slow retail units before the next holiday build.'
    });
  }

  function renderSlide5(rows) {
    const pMap = new Map();
    rows.forEach(r => {
      if (!pMap.has(r.ProductID)) pMap.set(r.ProductID, { id: r.ProductID, name: r.ProductName, cat: r.Category, sold: 0, rev: 0, cogs: 0, stockSum: 0, n: 0, so: 0, health: r.ProductHealth });
      const p = pMap.get(r.ProductID);
      p.sold += r.UnitsSold; p.rev += r.Revenue; p.cogs += r.COGS; p.n++;
      const st = getStockVal(r);
      if (st !== null) { p.stockSum += st; if (st === 0) p.so++; }
    });
    const list = [...pMap.values()].map(p => ({ ...p, soRate: safeDiv(p.so * 100, p.n) || 0, turn: safeDiv(p.sold, p.stockSum / Math.max(1, p.n)) || 0 }));
    const key = state.s5Metric === 'revenue' ? 'rev' : 'sold';
    const sorted = [...list].sort((a, b) => b[key] - a[key]);
    const chartList = (sorted.length <= 20 ? sorted : [...sorted.slice(0, 10), ...sorted.slice(-10)]).slice().reverse();

    renderChart('s5-rank', tc => ({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: p => { const d = chartList[p[0].dataIndex]; return ttCard(d.name, `${d.cat} · ${d.health}`, [{ color: CAT_COLORS[d.cat], label: 'Revenue', value: fmtINR(d.rev) }, { label: 'Units Sold', value: fmtNum(d.sold) }, { label: 'Stockout Rate', value: fmtPct(d.soRate) }]); } },
      grid: { left: 195, right: 20, top: 14, bottom: 24 },
      xAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10.5, formatter: v => state.s5Metric === 'revenue' ? fmtINR(v, true) : fmtNum(v) }, splitLine: { lineStyle: { color: tc.grid } } },
      yAxis: { type: 'category', data: chartList.map(d => d.name.slice(0, 26) + (d.name.length > 26 ? '…' : '')), axisLabel: { color: tc.text, fontSize: 10, interval: 0 } },
      series: [{ type: 'bar', barCategoryGap: '28%', data: chartList.map(d => ({ value: Math.round(d[key]), itemStyle: { color: CAT_COLORS[d.cat], borderRadius: [0, 4, 4, 0] } })) }]
    }), chartList.length > 0);

    // Pareto cumulative revenue share
    const byRev = [...list].sort((a, b) => b.rev - a.rev);
    const totRev = byRev.reduce((s, x) => s + x.rev, 0) || 1;
    let cum = 0;
    const cumPct = byRev.map(x => { cum += x.rev; return Number(((cum / totRev) * 100).toFixed(1)); });
    renderChart('s5-pareto', tc => ({
      tooltip: { trigger: 'axis', formatter: p => { const d = byRev[p[0].dataIndex]; return ttCard(d.name, d.cat, [{ label: 'Revenue', value: fmtINR(d.rev) }, { label: 'Cumulative %', value: `${cumPct[p[0].dataIndex]}%` }]); } },
      grid: { left: 52, right: 44, top: 18, bottom: 26 },
      xAxis: { type: 'category', data: byRev.map((_, i) => `#${i + 1}`), axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: [{ type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { lineStyle: { color: tc.grid } } }, { type: 'value', max: 100, axisLabel: { color: tc.text, fontSize: 10, formatter: '{value}%' }, splitLine: { show: false } }],
      series: [
        { type: 'bar', data: byRev.map(d => ({ value: Math.round(d.rev), itemStyle: { color: CAT_COLORS[d.cat] } })) },
        { type: 'line', yAxisIndex: 1, smooth: true, data: cumPct, lineStyle: { color: '#F59E0B', width: 2.5 }, itemStyle: { color: '#F59E0B' } }
      ]
    }), byRev.length > 0);

    // Table
    const q = (document.getElementById('s5-search')?.value || '').toLowerCase();
    const tblRows = [...list].filter(x => !q || x.name.toLowerCase().includes(q) || x.id.toLowerCase().includes(q)).sort((a, b) => {
      const col = state.s5Sort.col, dir = state.s5Sort.asc ? 1 : -1;
      return typeof a[col] === 'string' ? a[col].localeCompare(b[col]) * dir : (a[col] - b[col]) * dir;
    });
    document.getElementById('s5-table').innerHTML = `<table class="bi-table"><thead><tr><th data-col="name">Product</th><th data-col="cat">Category</th><th data-col="sold">Units</th><th data-col="rev">Revenue</th><th data-col="soRate">Stockout %</th><th data-col="health">Health</th></tr></thead><tbody>${tblRows.map(r => `<tr data-pid="${r.id}"><td title="${r.name}">${r.name}</td><td>${r.cat}</td><td>${fmtNum(r.sold)}</td><td>${fmtINR(r.rev)}</td><td>${fmtPct(r.soRate)}</td><td><span class="health-chip ${HEALTH_CLASS[r.health]}">${r.health}</span></td></tr>`).join('')}</tbody></table>`;
    document.querySelectorAll('#s5-table th').forEach(th => {
      th.onclick = () => { const c = th.dataset.col; state.s5Sort = { col: c, asc: state.s5Sort.col === c ? !state.s5Sort.asc : false }; renderSlide5(rows); };
    });
    document.querySelectorAll('#s5-table tbody tr').forEach(tr => {
      tr.onclick = () => { state.filters.productId = state.filters.productId === tr.dataset.pid ? '' : tr.dataset.pid; updateAll(); };
    });

    const top8Share = cumPct[Math.min(7, cumPct.length - 1)] || 0;
    renderStory('s5-story', {
      keyLabel: 'Top 8 Toys Share', keyValue: `${top8Share}%`, keySub: `Of ${fmtINR(totRev, true)} total revenue`,
      simpleWords: `Just 8 toys generate ${top8Share}% of total sales, while bottom-ranked high-cost items tie up cash.`,
      bullets: [`Top earner: <strong>${byRev[0]?.name || 'n/a'}</strong> (${fmtINR(byRev[0]?.rev || 0, true)}).`, `Click "Show All 24 Table" above to sort and filter every toy.`],
      why: 'Focusing replenishment on top revenue drivers protects most of ToyJoy’s profit.',
      actionLabel: 'What to do on Monday', actionText: 'Protect inventory on the top 8 revenue toys and stop auto-reordering bottom slow movers.'
    });
  }

  function renderSlide6(rows, s) {
    const latestD = s.latestD;
    const last13 = new Set(s.sortedDates.slice(-13));
    const pMap = new Map();
    rows.forEach(r => {
      if (!pMap.has(r.ProductID)) pMap.set(r.ProductID, { id: r.ProductID, name: r.ProductName, cat: r.Category, cost: r.UnitCost, sold: 0, stockSum: 0, n: 0, psLat: new Map(), ps13: new Map() });
      const p = pMap.get(r.ProductID);
      p.sold += r.UnitsSold; p.n++;
      const st = getStockVal(r);
      if (st !== null) {
        p.stockSum += st;
        if (r.Date === latestD) p.psLat.set(r.StoreID, st);
      }
      if (last13.has(r.Date)) p.ps13.set(r.StoreID, (p.ps13.get(r.StoreID) || 0) + r.UnitsSold / Math.max(1, last13.size));
    });

    const items = [...pMap.values()].map(p => {
      let exU = 0, exV = 0, totLat = 0, tot13 = 0;
      p.psLat.forEach((st, stId) => {
        const a13 = p.ps13.get(stId) || 0;
        const ex = Math.max(0, Math.round(st - state.s6Threshold * a13));
        exU += ex; exV += ex * p.cost; totLat += st; tot13 += a13;
      });
      const woc = tot13 > 0 ? totLat / tot13 : 0;
      const turn = safeDiv(p.sold, p.stockSum / Math.max(1, p.n)) || 0;
      return { ...p, exU, exV, woc, turn, totLat };
    }).sort((a, b) => b.exV - a.exV);

    const topEx = items.filter(x => x.exV > 0).slice(0, 10).reverse();
    if (state.s6View === 'bar') {
      renderChart('s6-excess', tc => ({
        tooltip: { trigger: 'axis', formatter: p => { const d = topEx[p[0].dataIndex]; return ttCard(d.name, d.cat, [{ color: CAT_COLORS[d.cat], label: 'Excess Value', value: fmtINR(d.exV) }, { label: 'Excess Units', value: fmtNum(d.exU) }, { label: 'Weeks of Cover', value: `${d.woc.toFixed(1)} wks` }]); } },
        grid: { left: 185, right: 20, top: 12, bottom: 24 },
        xAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { lineStyle: { color: tc.grid } } },
        yAxis: { type: 'category', data: topEx.map(d => d.name.slice(0, 24)), axisLabel: { color: tc.text, fontSize: 10, interval: 0 } },
        series: [{ type: 'bar', data: topEx.map(d => ({ value: Math.round(d.exV), itemStyle: { color: CAT_COLORS[d.cat], borderRadius: [0, 4, 4, 0] } })) }]
      }), topEx.length > 0);
    } else {
      renderChart('s6-excess', () => ({
        tooltip: { formatter: p => ttCard(p.name, 'Excess Value at Cost', [{ label: 'Value', value: fmtINR(p.value) }]) },
        series: [{ type: 'treemap', roam: false, label: { show: true, formatter: '{b}' }, data: items.filter(x => x.exV > 0).map(x => ({ name: x.name, value: Math.round(x.exV), itemStyle: { color: CAT_COLORS[x.cat] } })) }]
      }), items.some(x => x.exV > 0));
    }

    renderChart('s6-scatter', tc => ({
      tooltip: { formatter: p => { const d = p.data.raw; return ttCard(d.name, d.cat, [{ color: CAT_COLORS[d.cat], label: 'Turnover', value: `${d.turn.toFixed(1)}×` }, { label: 'Weeks of Cover', value: `${d.woc.toFixed(1)} wks` }, { label: 'Excess Cash', value: fmtINR(d.exV) }]); } },
      grid: { left: 48, right: 20, top: 24, bottom: 26 },
      xAxis: { type: 'value', name: 'Turnover', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      yAxis: { type: 'value', name: 'Weeks', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [{ type: 'scatter', symbolSize: d => Math.max(10, Math.min(30, Math.sqrt(d[2] / 4000))), markLine: { silent: true, lineStyle: { color: '#DC2626', type: 'dashed' }, data: [{ yAxis: state.s6Threshold, label: { formatter: `${state.s6Threshold}-week overstock line`, position: 'insideEndTop' } }] }, data: items.map(x => ({ value: [Number(x.turn.toFixed(1)), Number(x.woc.toFixed(1)), Math.round(x.exV)], raw: x, itemStyle: { color: CAT_COLORS[x.cat] } })) }]
    }), items.length > 0);

    const top5Sum = items.slice(0, 5).reduce((a, b) => a + b.exV, 0);
    const totEx = items.reduce((a, b) => a + b.exV, 0);
    renderStory('s6-story', {
      keyLabel: `Cash Above ${state.s6Threshold} Weeks`, keyValue: fmtINR(totEx, true), keySub: `${fmtNum(items.reduce((a, b) => a + b.exU, 0))} excess units across ${items.filter(x => x.exV > 0).length} toys`,
      simpleWords: `Just 5 toys hold ${fmtPct(safeDiv(top5Sum * 100, totEx))} of all extra cash (${fmtINR(top5Sum, true)}).`,
      bullets: [`Top cash trap: <strong>${items[0]?.name || 'n/a'}</strong> (${fmtINR(items[0]?.exV || 0, true)}).`, `Drag the slider above to test tighter 4–6 week stock limits.`],
      why: 'Answers Q1: Releasing this cash funds fast-moving toys without borrowing.',
      actionLabel: 'What to do on Monday', actionText: 'Freeze new POs and launch 15–25% clearance bundles on the top 5 overstocked toys.'
    });
  }

  function renderSlide7(rows) {
    const grpFn = state.s7Group === 'product' ? r => r.ProductName : state.s7Group === 'category' ? r => r.Category : r => r.StoreID;
    const gMap = new Map();
    rows.forEach(r => {
      const k = grpFn(r);
      if (!gMap.has(k)) gMap.set(k, { k, n: 0, so: 0, missed: 0, cat: r.Category });
      const g = gMap.get(k);
      const st = getStockVal(r);
      if (st !== null) {
        g.n++;
        if (st === 0) g.so++;
      }
      g.missed += r.MissedRevProxy;
    });
    const list = [...gMap.values()].map(x => ({ ...x, rate: safeDiv(x.so * 100, x.n) || 0 })).sort((a, b) => b.rate - a.rate).slice(0, 10).reverse();

    renderChart('s7-rate', tc => ({
      tooltip: { trigger: 'axis', formatter: p => { const d = list[p[0].dataIndex]; return ttCard(d.k, `${fmtNum(d.so)} empty weeks of ${fmtNum(d.n)}`, [{ label: 'Stockout Rate', value: fmtPct(d.rate, 2) }]); } },
      grid: { left: 165, right: 18, top: 12, bottom: 22 },
      xAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: '{value}%' }, splitLine: { lineStyle: { color: tc.grid } } },
      yAxis: { type: 'category', data: list.map(d => d.k.slice(0, 22)), axisLabel: { color: tc.text, fontSize: 10, interval: 0 } },
      series: [{ type: 'bar', data: list.map(d => ({ value: Number(d.rate.toFixed(2)), itemStyle: { color: d.rate > 8 ? '#DC2626' : '#F59E0B', borderRadius: [0, 4, 4, 0] } })) }]
    }), list.length > 0);

    const missedList = [...gMap.values()].sort((a, b) => b.missed - a.missed).slice(0, 8).reverse();
    renderChart('s7-missed', tc => ({
      tooltip: { trigger: 'axis', formatter: p => { const d = missedList[p[0].dataIndex]; return ttCard(d.k, 'Proxy estimate (nearest in-stock season weeks)', [{ label: 'Est. Missed Sales', value: fmtINR(d.missed) }]); } },
      grid: { left: 155, right: 18, top: 12, bottom: 22 },
      xAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { lineStyle: { color: tc.grid } } },
      yAxis: { type: 'category', data: missedList.map(d => d.k.slice(0, 20)), axisLabel: { color: tc.text, fontSize: 10, interval: 0 } },
      series: [{ type: 'bar', data: missedList.map(d => ({ value: Math.round(d.missed), itemStyle: { color: '#7C3AED', borderRadius: [0, 4, 4, 0] } })) }]
    }), missedList.length > 0);

    // Month x Category heatmap
    const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
    const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hmData = [];
    months.forEach((m, mi) => {
      CAT_ORDER.forEach((c, ci) => {
        const sub = rows.filter(r => r.Date.slice(5, 7) === m && r.Category === c);
        let n = 0, so = 0;
        sub.forEach(r => { const st = getStockVal(r); if (st !== null) { n++; if (st === 0) so++; } });
        hmData.push([mi, ci, n ? Number(((so / n) * 100).toFixed(1)) : 0]);
      });
    });
    renderChart('s7-heatmap', tc => ({
      tooltip: { formatter: p => ttCard(`${mNames[p.value[0]]} · ${CAT_ORDER[p.value[1]]}`, 'Empty-shelf weeks %', [{ label: 'Stockout Rate', value: `${p.value[2]}%` }]) },
      grid: { left: 105, right: 18, top: 10, bottom: 24 },
      xAxis: { type: 'category', data: mNames, axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: { type: 'category', data: CAT_ORDER, axisLabel: { color: tc.text, fontSize: 10 } },
      visualMap: { min: 0, max: 18, show: false, inRange: { color: ['#ECFDF5', '#FDE68A', '#DC2626'] } },
      series: [{ type: 'heatmap', data: hmData, label: { show: true, fontSize: 9.5, formatter: p => `${p.value[2]}%` } }]
    }), rows.length > 0);

    const totMissed = [...gMap.values()].reduce((a, b) => a + b.missed, 0);
    const worst = list[list.length - 1];
    renderStory('s7-story', {
      keyLabel: 'Est. Missed Sales (Proxy)', keyValue: fmtINR(totMissed, true), keySub: 'Indicative proxy from nearby in-stock weeks',
      simpleWords: `${worst ? worst.k : 'Top toys'} runs empty ${worst ? fmtPct(worst.rate) : ''} of weeks, costing an estimated ${fmtINR(totMissed, true)} in missed sales.`,
      bullets: [`Top stockout risks cluster in Dolls and Action Figures.`, `Toggle "Group by" above to compare Products, Categories, and Stores.`],
      why: 'Answers Q2: Empty shelves on popular toys send ready buyers to competitors.',
      actionLabel: 'What to do on Monday', actionText: 'Increase weekly safety stock for Princess Doll Set, Superhero Mega Pack, and Classic Ludo.'
    });
  }

  function renderSlide8(rows) {
    const regAvg = new Map();
    CAT_ORDER.forEach(c => {
      const sub = rows.filter(r => r.Category === c && r.Season === 'Regular');
      regAvg.set(c, sub.length ? sub.reduce((s, r) => s + r.UnitsSold, 0) / sub.length : 1);
    });
    const hmData = [];
    SEASON_ORDER.forEach((se, si) => {
      CAT_ORDER.forEach((c, ci) => {
        const sub = rows.filter(r => r.Season === se && r.Category === c);
        const avg = sub.length ? sub.reduce((s, r) => s + r.UnitsSold, 0) / sub.length : 0;
        const idx = regAvg.get(c) > 0 ? Number((avg / regAvg.get(c)).toFixed(2)) : 1;
        hmData.push([si, ci, idx]);
      });
    });
    renderChart('s8-heatmap', tc => ({
      tooltip: { formatter: p => ttCard(`${SEASON_ORDER[p.value[0]]} · ${CAT_ORDER[p.value[1]]}`, 'Demand index vs Regular = 1.0×', [{ label: 'Seasonal Index', value: `${p.value[2]}×` }]) },
      grid: { left: 105, right: 16, top: 10, bottom: 48 },
      xAxis: { type: 'category', data: SEASON_ORDER.map(s => s.replace(' & New Year', '').replace(' Holidays', '')), axisLabel: { color: tc.text, fontSize: 9.5, rotate: 20, interval: 0 } },
      yAxis: { type: 'category', data: CAT_ORDER, axisLabel: { color: tc.text, fontSize: 10, interval: 0 } },
      visualMap: { min: 0.8, max: 3.0, show: false, inRange: { color: ['#F1F5F9', '#DDD6FE', '#6D28D9'] } },
      series: [{ type: 'heatmap', data: hmData, label: { show: true, fontSize: 9, formatter: p => `${Number(p.value[2]).toFixed(1)}×` } }]
    }), rows.length > 0);

    const seAvg = SEASON_ORDER.map(se => {
      const sub = rows.filter(r => r.Season === se);
      const wks = new Set(sub.map(r => r.Date)).size || 1;
      return Math.round(sub.reduce((s, r) => s + r.UnitsSold, 0) / wks);
    });
    renderChart('s8-bars', tc => ({
      tooltip: { trigger: 'axis', formatter: p => ttCard(p[0].name, 'Average weekly network sales', [{ label: 'Units / Week', value: fmtNum(p[0].value) }]) },
      grid: { left: 48, right: 16, top: 14, bottom: 44 },
      xAxis: { type: 'category', data: SEASON_ORDER.map(s => s.replace(' & New Year', '').replace(' Holidays', '')), axisLabel: { color: tc.text, fontSize: 9.5, rotate: 18 } },
      yAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [{ type: 'bar', data: seAvg.map((v, i) => ({ value: v, itemStyle: { color: SEASON_ORDER[i].includes('Diwali') || SEASON_ORDER[i].includes('Christmas') ? '#F59E0B' : '#6D28D9', borderRadius: [4, 4, 0, 0] } })) }]
    }), rows.length > 0);

    // Weekly timeline with stock vs sales
    const wkMap = new Map();
    rows.forEach(r => {
      if (!wkMap.has(r.Date)) wkMap.set(r.Date, { sold: 0, stock: 0, season: r.Season });
      const w = wkMap.get(r.Date);
      w.sold += r.UnitsSold;
      const st = getStockVal(r);
      if (st !== null) w.stock += st;
    });
    const wks = [...wkMap.keys()].sort();
    renderChart('s8-timeline', tc => ({
      tooltip: { trigger: 'axis', formatter: ps => { const d = wkMap.get(ps[0].axisValue); return ttCard(ps[0].axisValue, `Season: ${d.season}`, [{ color: '#0D9488', label: 'Weekly Sales', value: fmtNum(d.sold) }, { color: '#7C3AED', label: 'Ending Stock', value: fmtNum(d.stock) }]); } },
      grid: { left: 48, right: 20, top: 20, bottom: 26 },
      xAxis: { type: 'category', data: wks, axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [
        { name: 'Weekly Sales', type: 'line', showSymbol: false, data: wks.map(k => wkMap.get(k).sold), lineStyle: { color: '#0D9488', width: 2.2 } },
        { name: 'Ending Stock', type: 'line', showSymbol: false, data: wks.map(k => wkMap.get(k).stock), lineStyle: { color: '#7C3AED', width: 2 } }
      ]
    }), wks.length > 0);

    const maxSeIdx = seAvg.indexOf(Math.max(...seAvg));
    renderStory('s8-story', {
      keyLabel: 'Strongest Peak Season', keyValue: SEASON_ORDER[maxSeIdx] || 'Diwali', keySub: `${fmtNum(seAvg[maxSeIdx] || 0)} avg units/week`,
      simpleWords: `Festival weeks sell 2× to 3× faster than normal weeks, but ending stock drops mid-festival instead of building ahead.`,
      bullets: [`Diwali & Christmas drive the sharpest spikes across Action Figures and Dolls.`, `Regular weeks average ${fmtNum(seAvg[0] || 0)} units/week.`],
      why: 'Answers Q3: Buying on last week’s average leaves ToyJoy short right when festivals start.',
      actionLabel: 'What to do on Monday', actionText: 'Schedule pre-Diwali and pre-Christmas stock builds 3–4 weeks ahead of peak dates.'
    });
  }

  function renderSlide9() {
    const pid = document.getElementById('sim-product')?.value || 'AF101';
    const stId = document.getElementById('sim-store')?.value || 'ALL';
    const lt = Number(document.getElementById('sim-lt')?.value || 2);
    const sl = Number(document.getElementById('sim-sl')?.value || 95);
    const rp = Number(document.getElementById('sim-rp')?.value || 2);
    const useSeason = document.getElementById('sim-seasonal')?.checked !== false;

    document.getElementById('sim-lt-lbl').textContent = `${lt} wks`;
    document.getElementById('sim-sl-lbl').textContent = `${sl}%`;
    document.getElementById('sim-rp-lbl').textContent = `${rp} wks`;

    const sub = state.rows.filter(r => r.ProductID === pid && (stId === 'ALL' || r.StoreID === stId));
    const wkSold = new Map();
    let curStock = 0, unitCost = 0;
    sub.forEach(r => {
      wkSold.set(r.Date, (wkSold.get(r.Date) || 0) + r.UnitsSold);
      unitCost = r.UnitCost;
      if (r.Date === state.latestDate) curStock += (getStockVal(r) || 0);
    });
    const vals = [...wkSold.values()];
    const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 10;
    const sd = vals.length > 1 ? Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) : mean * 0.35;
    const z = Z_TABLE[sl] || 1.645;
    const uplift = useSeason ? 1.85 : 1.0;

    const safetyReg = Math.round(z * sd * Math.sqrt(lt));
    const ropReg = Math.round(mean * lt + safetyReg);
    const ropPeak = Math.round(mean * uplift * lt + safetyReg * Math.sqrt(uplift));
    const orderQty = Math.max(1, Math.round(mean * (lt + rp) * (useSeason ? 1.35 : 1)));
    const targetAvg = safetyReg + orderQty / 2;
    const cashDiff = (targetAvg - curStock) * unitCost;
    const riskPct = Math.max(0.5, 100 - sl);

    document.getElementById('sim-metrics').innerHTML = `
      <div class="sim-kpi"><span class="sim-kpi-lbl">${state.explainSimply ? 'Buffer Stock' : 'Safety Stock'}</span><span class="sim-kpi-val">${fmtNum(safetyReg)} u</span><span class="sim-kpi-sub">${sl}% service target</span></div>
      <div class="sim-kpi"><span class="sim-kpi-lbl">${state.explainSimply ? 'Reorder Trigger (Reg / Peak)' : 'Reorder Point'}</span><span class="sim-kpi-val">${fmtNum(ropReg)} / ${fmtNum(ropPeak)}</span><span class="sim-kpi-sub">Units on hand</span></div>
      <div class="sim-kpi"><span class="sim-kpi-lbl">Suggested Order Qty</span><span class="sim-kpi-val">${fmtNum(orderQty)} u</span><span class="sim-kpi-sub">Every ${rp}w review</span></div>
      <div class="sim-kpi"><span class="sim-kpi-lbl">Projected Empty Risk</span><span class="sim-kpi-val">${riskPct.toFixed(1)}%</span><span class="sim-kpi-sub">Target &lt;5%</span></div>
      <div class="sim-kpi"><span class="sim-kpi-lbl">Cash Impact vs Now</span><span class="sim-kpi-val" style="color:${cashDiff <= 0 ? '#059669' : '#D97706'}">${cashDiff <= 0 ? 'Frees ' : 'Adds '}${fmtINR(Math.abs(cashDiff), true)}</span><span class="sim-kpi-sub">Now: ${fmtNum(curStock)} u</span></div>`;

    // 16-week indicative simulation
    const simCurve = [];
    let inv = curStock || ropReg + orderQty;
    let pending = [];
    for (let w = 1; w <= 16; w++) {
      pending = pending.filter(o => { if (o.arr === w) { inv += o.qty; return false; } return true; });
      const activeRop = (useSeason && w >= 9 && w <= 12) ? ropPeak : ropReg;
      const dem = Math.round(mean * ((useSeason && w >= 9 && w <= 12) ? uplift : 1));
      if (w % rp === 0 && inv <= activeRop && pending.length === 0) pending.push({ arr: w + lt, qty: orderQty });
      inv = Math.max(0, inv - dem);
      simCurve.push(inv);
    }

    renderChart('s9-sim-chart', tc => ({
      tooltip: { trigger: 'axis', formatter: p => ttCard(`Week ${p[0].axisValue}`, 'Indicative simulation', [{ color: '#6D28D9', label: 'Projected Stock', value: `${fmtNum(p[0].value)} units` }]) },
      grid: { left: 48, right: 24, top: 24, bottom: 24 },
      xAxis: { type: 'category', data: simCurve.map((_, i) => `W${i + 1}`), axisLabel: { color: tc.text, fontSize: 10 } },
      yAxis: { type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { lineStyle: { color: tc.grid } } },
      series: [{ type: 'line', smooth: false, data: simCurve, lineStyle: { color: '#6D28D9', width: 2.5 }, markLine: { silent: true, data: [{ yAxis: ropReg, lineStyle: { color: '#059669', type: 'dashed' }, label: { formatter: 'Reorder point', position: 'insideEndTop' } }, { yAxis: safetyReg, lineStyle: { color: '#DC2626', type: 'dashed' }, label: { formatter: 'Buffer stock', position: 'insideEndTop' } }] } }]
    }), true);

    const pname = state.productStats.get(pid)?.ProductName || pid;
    renderStory('s9-story', {
      keyLabel: 'Simulated Trigger', keyValue: `${fmtNum(ropReg)} u`, keySub: `${pname} (${stId})`,
      simpleWords: `Reorder ${fmtNum(orderQty)} units whenever stock drops to ${fmtNum(ropReg)} (or ${fmtNum(ropPeak)} before festivals).`,
      bullets: [`Keeps <strong>${fmtNum(safetyReg)} units</strong> of buffer stock for ${lt}-week supplier delays.`, `Current stock is <strong>${fmtNum(curStock)} units</strong> (${cashDiff <= 0 ? 'over-buffered' : 'needs build'}).`],
      why: 'Answers Q5: Replaces guesswork with clear, repeatable reorder triggers.',
      actionLabel: 'What to do on Monday', actionText: `Set ${fmtNum(ropReg)} units as the regular reorder alert for ${pname}.`
    });
  }

  function renderSlide10(rows) {
    const hMap = new Map();
    HEALTH_ORDER.forEach(h => hMap.set(h, { h, sold: 0, stockVal: 0, prods: new Set() }));
    rows.forEach(r => {
      const g = hMap.get(r.ProductHealth);
      g.sold += r.UnitsSold;
      g.prods.add(r.ProductID);
      if (r.Date === state.latestDate) {
        const st = getStockVal(r);
        if (st !== null) g.stockVal += st * r.UnitCost;
      }
    });
    const groups = HEALTH_ORDER.map(h => hMap.get(h));

    document.getElementById('s10-playbooks').innerHTML = `
      <div class="play-card amber"><strong>1. Overstocked Slow Movers</strong><span><strong>Rule:</strong> Pause POs + 15–25% clearance bundles when stock &gt; 8 weeks cover.</span><span style="color:var(--text-muted);">Measure: Weeks of cover drops below 8; frees ₹20–30L cash.</span></div>
      <div class="play-card red"><strong>2. Festive Stockout Stars</strong><span><strong>Rule:</strong> Build 3–4 weeks before Diwali &amp; Xmas; raise weekly restock targets.</span><span style="color:var(--text-muted);">Measure: Empty-shelf rate drops from 8.4% to &lt;5%.</span></div>
      <div class="play-card green"><strong>3. Store-to-Online Rebalancing</strong><span><strong>Rule:</strong> Shift surplus units from slower ST03/ST04 stores to ONL01 &amp; ST01.</span><span style="color:var(--text-muted);">Measure: Higher sell-through without cutting full retail price.</span></div>`;

    renderChart('s10-impact', tc => ({
      tooltip: { trigger: 'axis', formatter: p => ttCard(p[0].name, 'Cash vs Sales comparison', [{ color: '#7C3AED', label: 'Latest Stock Value', value: fmtINR(p[0].value) }, { color: '#0D9488', label: '3-Yr Units Sold', value: fmtNum(p[1]?.value || 0) }]) },
      grid: { left: 56, right: 56, top: 20, bottom: 26 },
      xAxis: { type: 'category', data: groups.map(g => g.h), axisLabel: { color: tc.text, fontSize: 10.5 } },
      yAxis: [{ type: 'value', axisLabel: { color: tc.text, fontSize: 10, formatter: v => fmtINR(v, true) }, splitLine: { lineStyle: { color: tc.grid } } }, { type: 'value', axisLabel: { color: tc.text, fontSize: 10 }, splitLine: { show: false } }],
      series: [
        { name: 'Stock Value', type: 'bar', data: groups.map(g => Math.round(g.stockVal)), itemStyle: { color: '#7C3AED', borderRadius: [4, 4, 0, 0] } },
        { name: 'Units Sold', type: 'bar', yAxisIndex: 1, data: groups.map(g => g.sold), itemStyle: { color: '#0D9488', borderRadius: [4, 4, 0, 0] } }
      ]
    }), rows.length > 0);

    const ovVal = hMap.get('Overstocked')?.stockVal || 0;
    renderStory('s10-story', {
      keyLabel: 'Overstocked Group Cash', keyValue: fmtINR(ovVal, true), keySub: `${hMap.get('Overstocked')?.prods.size || 0} products in Overstocked class`,
      simpleWords: `Overstocked toys hold ${fmtINR(ovVal, true)} of inventory while generating a small fraction of unit sales.`,
      bullets: [`Stockout-prone toys drive high demand yet run dry during peak weeks.`, `Rebalancing retail-to-online recovers margin before discounting.`],
      why: 'Answers Q4: Matching the playbook to each product group avoids across-the-board cuts.',
      actionLabel: 'What to do on Monday', actionText: 'Assign each of the 24 SKUs to its group owner and start weekly Monday stock reviews.'
    });
  }

  function renderSlideByIndex(idx, rows, s) {
    if (idx === 1) renderSlide2(rows, s);
    else if (idx === 2) renderSlide3();
    else if (idx === 3) renderSlide4(rows, s);
    else if (idx === 4) renderSlide5(rows);
    else if (idx === 5) renderSlide6(rows, s);
    else if (idx === 6) renderSlide7(rows);
    else if (idx === 7) renderSlide8(rows);
    else if (idx === 8) renderSlide9();
    else if (idx === 9) renderSlide10(rows);
  }

  let cachedFiltered = [];
  let cachedSummary = null;

  function updateAll() {
    cachedFiltered = getFilteredRows();
    cachedSummary = computeSummary(cachedFiltered);
    buildSlicers();
    updateFilterBanner(cachedFiltered);
    applyExplainMode();
    renderSlideByIndex(state.currentSlide, cachedFiltered, cachedSummary);
    renderNotes();
  }

  function goToSlide(idx) {
    if (idx < 0 || idx >= state.totalSlides) return;
    state.currentSlide = idx;
    document.querySelectorAll('.slide').forEach((el, i) => el.classList.toggle('active', i === idx));
    document.getElementById('slide-counter').textContent = `Slide ${idx + 1} / ${state.totalSlides}`;
    document.querySelectorAll('.slide-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
    renderSlideByIndex(idx, cachedFiltered, cachedSummary);
    renderNotes();
    requestAnimationFrame(() => {
      Object.keys(state.charts).forEach(k => {
        const el = document.getElementById(k);
        if (el && el.offsetParent !== null && state.charts[k]) state.charts[k].resize();
      });
    });
  }
  window.tjGoSlide = goToSlide;

  function renderNotes() {
    const n = SLIDE_NOTES[state.currentSlide] || SLIDE_NOTES[0];
    document.getElementById('notes-content').innerHTML = `
      <div><strong>${n.title}</strong></div>
      <div style="background:var(--bg-card-subtle);padding:10px;border-radius:6px;"><strong>What to say:</strong><br>${n.script}</div>
      <div style="border-left:3px solid var(--color-accent);padding-left:10px;"><strong>Likely Manager Question:</strong><br><em>"${n.q}"</em><br><br><strong>Suggested Answer:</strong><br>${n.a}</div>`;
  }

  function openFocusModal(chartId) {
    const src = state.charts[chartId];
    if (!src) return;
    document.getElementById('focus-modal').classList.add('open');
    const fc = document.getElementById('focus-chart-container');
    let inst = echarts.getInstanceByDom(fc);
    if (inst) inst.dispose();
    inst = echarts.init(fc);
    inst.setOption(src.getOption(), true);
    inst.resize();
  }

  function showDiagnostics() {
    const checks = Object.keys(state.charts).map(k => {
      const el = document.getElementById(k);
      const w = el ? el.clientWidth : 0, h = el ? el.clientHeight : 0;
      const warn = el && el.offsetParent !== null && (w < 100 || h < 100);
      return `<tr><td><code>${k}</code></td><td>${w} × ${h}px</td><td><span class="badge-pill ${warn ? 'badge-red' : 'badge-green'}">${warn ? 'Under 100px' : 'OK'}</span></td></tr>`;
    }).join('');
    document.getElementById('diag-body').innerHTML = `<p style="font-size:13px;">Active rows: <strong>${fmtNum(cachedFiltered.length)}</strong> / ${fmtNum(state.rows.length)} · Active slide: <strong>${state.currentSlide + 1}</strong></p><table class="bi-table"><thead><tr><th>Chart ID</th><th>Size</th><th>Status</th></tr></thead><tbody>${checks || '<tr><td colspan="3">No charts initialized yet on current slide.</td></tr>'}</tbody></table>`;
    document.getElementById('diag-modal').classList.add('open');
  }

  function wireUI() {
    const dots = document.getElementById('slide-dots');
    const ovGrid = document.getElementById('overview-grid');
    SLIDE_NOTES.forEach((n, i) => {
      const d = document.createElement('span');
      d.className = 'slide-dot' + (i === 0 ? ' active' : '');
      d.onclick = () => goToSlide(i);
      dots.appendChild(d);
      const t = document.createElement('div');
      t.className = 'overview-tile';
      t.innerHTML = `<span class="badge-pill badge-violet">Slide ${i + 1}</span><strong style="font-size:12.5px;">${n.title}</strong>`;
      t.onclick = () => { goToSlide(i); document.getElementById('overview-modal').classList.remove('open'); };
      ovGrid.appendChild(t);
    });

    document.getElementById('glossary-body').innerHTML = GLOSSARY.map(g => `<div style="border-bottom:1px solid var(--border-subtle);padding-bottom:8px;"><strong>${g.term}</strong> <span style="font-size:11.5px;color:var(--text-dim);">(${g.tech})</span><p style="font-size:12.5px;margin:3px 0;">${g.def}</p><span style="font-size:12px;color:var(--color-accent);">ToyJoy example: ${g.ex}</span></div>`).join('');

    document.getElementById('btn-prev-slide').onclick = () => goToSlide(state.currentSlide - 1);
    document.getElementById('btn-next-slide').onclick = () => goToSlide(state.currentSlide + 1);
    document.getElementById('btn-reset-filters').onclick = () => {
      state.filters.categories.clear(); state.filters.productId = ''; state.filters.productSearch = '';
      state.filters.stores.clear(); state.filters.seasons.clear(); state.filters.years.clear(); state.filters.healths.clear();
      document.getElementById('slicer-product-search').value = '';
      updateAll();
    };
    document.getElementById('slicer-product-search').oninput = e => { state.filters.productSearch = e.target.value; updateAll(); };
    document.getElementById('slicer-product-select').onchange = e => { state.filters.productId = e.target.value; updateAll(); };
    document.getElementById('chk-exclude-blank').onchange = e => { state.filters.stockTreatment = e.target.checked ? 'exclude' : 'interp'; updateAll(); };
    document.getElementById('btn-s3-interp').onclick = () => { state.filters.stockTreatment = 'interp'; document.getElementById('chk-exclude-blank').checked = false; updateAll(); };
    document.getElementById('btn-s3-excl').onclick = () => { state.filters.stockTreatment = 'exclude'; document.getElementById('chk-exclude-blank').checked = true; updateAll(); };

    document.getElementById('btn-s4-freq').onclick = () => { state.s4Freq = state.s4Freq === 'monthly' ? 'weekly' : 'monthly'; document.getElementById('btn-s4-freq').textContent = `View: ${state.s4Freq === 'monthly' ? 'Monthly' : 'Weekly'}`; renderSlide4(cachedFiltered, cachedSummary); };
    document.getElementById('btn-s5-metric').onclick = () => { state.s5Metric = state.s5Metric === 'revenue' ? 'units' : 'revenue'; document.getElementById('btn-s5-metric').textContent = `Metric: ${state.s5Metric === 'revenue' ? 'Revenue' : 'Units'}`; renderSlide5(cachedFiltered); };
    document.getElementById('btn-s5-view').onclick = () => {
      state.s5TableMode = !state.s5TableMode;
      document.getElementById('s5-charts-col').style.display = state.s5TableMode ? 'none' : 'flex';
      document.getElementById('s5-table-col').style.display = state.s5TableMode ? 'flex' : 'none';
      document.getElementById('btn-s5-view').textContent = state.s5TableMode ? 'Show Charts' : 'Show All 24 Table';
    };
    document.getElementById('s5-search').oninput = () => renderSlide5(cachedFiltered);
    document.getElementById('btn-s5-export').onclick = () => {
      const csv = ['ProductID,ProductName,Category,StoreID,Date,UnitsSold,UnitsInStock,UnitCost,UnitPrice,Season', ...cachedFiltered.slice(0, 5000).map(r => `${r.ProductID},"${r.ProductName}",${r.Category},${r.StoreID},${r.Date},${r.UnitsSold},${r.InterpStock},${r.UnitCost},${r.UnitPrice},${r.Season}`)].join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'toyjoy_filtered.csv'; a.click();
    };

    document.getElementById('s6-threshold').oninput = e => {
      state.s6Threshold = Number(e.target.value);
      document.getElementById('s6-thresh-val').textContent = `${state.s6Threshold} weeks`;
      cachedSummary = computeSummary(cachedFiltered);
      renderSlide6(cachedFiltered, cachedSummary);
    };
    document.getElementById('btn-s6-view').onclick = () => { state.s6View = state.s6View === 'bar' ? 'treemap' : 'bar'; document.getElementById('btn-s6-view').textContent = `View: ${state.s6View === 'bar' ? 'Bar Ranking' : 'Treemap'}`; renderSlide6(cachedFiltered, cachedSummary); };
    document.getElementById('btn-s7-group').onclick = () => {
      state.s7Group = state.s7Group === 'product' ? 'category' : state.s7Group === 'category' ? 'store' : 'product';
      document.getElementById('btn-s7-group').textContent = `Group by: ${state.s7Group[0].toUpperCase() + state.s7Group.slice(1)}`;
      renderSlide7(cachedFiltered);
    };
    ['sim-product', 'sim-store', 'sim-lt', 'sim-sl', 'sim-rp', 'sim-seasonal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', renderSlide9);
    });

    document.getElementById('btn-explain').onclick = () => { state.explainSimply = !state.explainSimply; updateAll(); };
    document.getElementById('btn-glossary').onclick = () => document.getElementById('glossary-modal').classList.add('open');
    document.getElementById('btn-close-glossary').onclick = () => document.getElementById('glossary-modal').classList.remove('open');
    document.getElementById('btn-slicers').onclick = () => document.getElementById('slicer-panel').classList.toggle('hidden');
    document.getElementById('btn-zoom-in').onclick = () => { state.zoom = Math.min(1.25, +(state.zoom + 0.05).toFixed(2)); document.documentElement.style.setProperty('--zoom-multiplier', state.zoom); document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`; };
    document.getElementById('btn-zoom-out').onclick = () => { state.zoom = Math.max(0.85, +(state.zoom - 0.05).toFixed(2)); document.documentElement.style.setProperty('--zoom-multiplier', state.zoom); document.getElementById('zoom-label').textContent = `${Math.round(state.zoom * 100)}%`; };
    document.getElementById('btn-meet').onclick = () => { state.meetingMode = !state.meetingMode; document.body.classList.toggle('meeting-mode', state.meetingMode); document.getElementById('slicer-panel').classList.toggle('hidden', state.meetingMode); };
    document.getElementById('btn-theme').onclick = () => { state.darkTheme = !state.darkTheme; document.body.classList.toggle('dark-theme', state.darkTheme); renderSlideByIndex(state.currentSlide, cachedFiltered, cachedSummary); };
    document.getElementById('btn-notes').onclick = () => document.getElementById('notes-drawer').classList.toggle('open');
    document.getElementById('btn-close-notes').onclick = () => document.getElementById('notes-drawer').classList.remove('open');
    document.getElementById('btn-overview').onclick = () => document.getElementById('overview-modal').classList.add('open');
    document.getElementById('btn-close-overview').onclick = () => document.getElementById('overview-modal').classList.remove('open');
    document.getElementById('btn-help').onclick = () => document.getElementById('help-modal').classList.add('open');
    document.getElementById('btn-close-help').onclick = () => document.getElementById('help-modal').classList.remove('open');
    document.getElementById('btn-close-diag').onclick = () => document.getElementById('diag-modal').classList.remove('open');
    document.getElementById('btn-close-focus').onclick = () => document.getElementById('focus-modal').classList.remove('open');
    document.getElementById('btn-print').onclick = () => window.print();
    document.getElementById('btn-fullscreen').onclick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); };
    document.querySelectorAll('.btn-focus').forEach(b => { b.onclick = () => openFocusModal(b.dataset.chart); });

    document.addEventListener('mousemove', e => {
      const sp = document.getElementById('meeting-spotlight');
      if (state.meetingMode && sp) { sp.style.left = `${e.clientX}px`; sp.style.top = `${e.clientY}px`; }
    });

    document.addEventListener('keydown', e => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); goToSlide(state.currentSlide + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goToSlide(state.currentSlide - 1); }
      else if (e.key >= '1' && e.key <= '9') goToSlide(Number(e.key) - 1);
      else if (e.key.toLowerCase() === 'm') document.getElementById('btn-meet').click();
      else if (e.key.toLowerCase() === 'n') document.getElementById('btn-notes').click();
      else if (e.key.toLowerCase() === 'g') document.getElementById('btn-overview').click();
      else if (e.key.toLowerCase() === 'd') showDiagnostics();
      else if (e.key.toLowerCase() === 'f') document.getElementById('btn-fullscreen').click();
      else if (e.key === '?') document.getElementById('help-modal').classList.add('open');
      else if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    });

    // Tour
    const tourSteps = [
      { t: '1. Plain-English Mode', b: 'Toggle "Explain Simply" in the header at any time to switch between executive language and technical inventory terms.' },
      { t: '2. Click to Focus', b: 'Use the left filter rail—or click any table row—to isolate a single toy, category, store, or season across all 12 slides.' },
      { t: '3. Story Panels & Simulator', b: 'Every analysis slide pairs charts with a live Story Panel, plus an interactive Reorder Simulator on Slide 9.' },
      { t: '4. Video Call Ready', b: 'Press M for Meeting Mode (spotlight + larger text), N for Speaker Notes, or PDF for a clean 12-page 16:9 export.' }
    ];
    const showTour = sIdx => {
      state.tourStep = sIdx;
      document.getElementById('tour-title').textContent = tourSteps[sIdx].t;
      document.getElementById('tour-text').textContent = tourSteps[sIdx].b;
      document.getElementById('tour-step-lbl').textContent = `Step ${sIdx + 1} of 4`;
      document.getElementById('btn-next-tour').textContent = sIdx === 3 ? 'Done' : 'Next →';
      document.getElementById('tour-overlay').classList.add('open');
    };
    document.getElementById('btn-next-tour').onclick = () => {
      if (state.tourStep < 3) showTour(state.tourStep + 1);
      else { document.getElementById('tour-overlay').classList.remove('open'); localStorage.setItem('tj_tour_done', '1'); }
    };
    document.getElementById('btn-skip-tour').onclick = () => { document.getElementById('tour-overlay').classList.remove('open'); localStorage.setItem('tj_tour_done', '1'); };
    document.getElementById('btn-restart-tour').onclick = () => { document.getElementById('help-modal').classList.remove('open'); showTour(0); };

    const checkHash = () => { const m = window.location.hash.match(/^#slide-(\d+)$/); if (m) goToSlide(Number(m[1]) - 1); };
    window.addEventListener('hashchange', checkHash);
  }

  function startApp(rawObjects, sourceLabel) {
    processRawRows(rawObjects);
    document.getElementById('data-status-text').textContent = `Data source: ${sourceLabel} · ${fmtNum(state.rows.length)} rows`;
    wireUI();
    cachedFiltered = getFilteredRows();
    cachedSummary = computeSummary(cachedFiltered);
    const m = window.location.hash.match(/^#slide-(\d+)$/);
    if (m) state.currentSlide = Math.max(0, Math.min(state.totalSlides - 1, Number(m[1]) - 1));
    updateAll();
    goToSlide(state.currentSlide);
  }

  function init() {
    fetch('./toyjoy_inventory.csv')
      .then(res => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.text(); })
      .then(csvText => {
        const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
        startApp(parsed.data, 'toyjoy_inventory.csv (CSV)');
      })
      .catch(() => {
        if (window.TOYJOY_DATA && Array.isArray(window.TOYJOY_DATA.rows)) {
          const cols = window.TOYJOY_DATA.columns;
          const objs = window.TOYJOY_DATA.rows.map(arr => {
            const o = {};
            cols.forEach((c, i) => { o[c] = arr[i]; });
            return o;
          });
          startApp(objs, 'data.js (offline backup)');
        } else {
          document.getElementById('drop-zone').classList.add('open');
          document.getElementById('csv-file-input').onchange = e => {
            const file = e.target.files[0];
            if (!file) return;
            Papa.parse(file, { header: true, skipEmptyLines: true, complete: r => { document.getElementById('drop-zone').classList.remove('open'); startApp(r.data, file.name); } });
          };
        }
      });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
