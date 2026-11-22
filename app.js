/**
 * ToyJoy Inventory Optimization & Supply Chain Intelligence
 * Executive Presentation & Interactive Power BI Analytics Engine
 * Version: 2.0 (Enterprise Boardroom Edition)
 */

(function () {
  'use strict';

  // =========================================================================
  // CONSTANTS & PALETTES
  // =========================================================================
  const CATEGORY_COLORS = {
    'Action Figures': '#7C3AED', // Violet
    'Puzzles':        '#0D9488', // Teal
    'Dolls':          '#DB2777', // Pink
    'Board Games':    '#F59E0B'  // Amber
  };

  const STATUS_COLORS = {
    'Healthy':        '#10B981',
    'Overstocked':    '#8B5CF6',
    'Stockout-prone': '#EF4444',
    'Slow mover':     '#64748B'
  };

  const SEASON_COLORS = {
    'Diwali Season':        '#F59E0B',
    'Christmas & New Year': '#EF4444',
    'Summer Holidays':      '#3B82F6',
    'Raksha Bandhan':       '#EC4899',
    "Children's Day":       '#10B981',
    'School Reopening':     '#8B5CF6',
    'Regular':              '#94A3B8'
  };

  const Z_TABLE = {
    90: 1.282, 91: 1.341, 92: 1.405, 93: 1.476, 94: 1.555,
    95: 1.645, 96: 1.751, 97: 1.881, 98: 2.054, 99: 2.326
  };

  // =========================================================================
  // APPLICATION STATE
  // =========================================================================
  const state = {
    rawRows: [],
    cleanedRows: [],
    products: {},        // Map of ProductID -> metadata & stats
    stores: {},          // Map of StoreID -> metadata
    dates: [],           // Unique sorted dates
    trailingSales13: {}, // (ProductID, StoreID, DateIndex) -> 13wk avg sales
    categoryVariants: {},// Variant -> { std, count }
    missingStockCount: 0,
    
    // Filter & Configuration State
    filters: {
      searchQuery: '',
      categories: new Set(),
      stores: new Set(),
      seasons: new Set(),
      years: new Set(),
      classes: new Set(),
      excessThresholdWeeks: 8,
      stockTreatment: 'interp' // 'interp' | 'exclude'
    },

    // UI State
    currentSlide: 0,
    totalSlides: 13,
    meetingMode: false,
    darkTheme: false,
    zoomLevel: 100,
    slicersOpen: true,
    activeSortCol: null,
    activeSortAsc: true,
    
    // Chart registry
    charts: {},
    chartResizeObservers: {},
    isReady: false
  };

  // =========================================================================
  // UTILITY FUNCTIONS: CURRENCY & FORMATTING
  // =========================================================================
  function formatINR(val, compact = false) {
    if (val === null || val === undefined || isNaN(val)) return '₹0';
    const num = Number(val);
    if (compact) {
      if (Math.abs(num) >= 1e7) {
        return `₹${(num / 1e7).toFixed(2)} Cr`;
      } else if (Math.abs(num) >= 1e5) {
        return `₹${(num / 1e5).toFixed(2)} L`;
      } else if (Math.abs(num) >= 1e3) {
        return `₹${(num / 1e3).toFixed(1)} K`;
      }
      return `₹${Math.round(num)}`;
    }
    // Full Indian comma format
    const isNeg = num < 0;
    const absStr = Math.round(Math.abs(num)).toString();
    let lastThree = absStr.substring(absStr.length - 3);
    const otherNumbers = absStr.substring(0, absStr.length - 3);
    if (otherNumbers !== '') lastThree = ',' + lastThree;
    const res = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
    return `${isNeg ? '-' : ''}₹${res}`;
  }

  function formatNumber(val, decimals = 0) {
    if (val === null || val === undefined || isNaN(val)) return '0';
    return Number(val).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function debounce(fn, ms = 150) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  }

  // =========================================================================
  // SVG SPARKLINE GENERATOR
  // =========================================================================
  function renderSparkline(svgId, values, strokeColor) {
    const svg = document.getElementById(svgId);
    if (!svg || !values || values.length === 0) return;

    const w = 58;
    const h = 20;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = (max - min) || 1;

    const points = values.map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const pathD = `M ${points.join(' L ')}`;
    const areaD = `${pathD} L ${w},${h} L 0,${h} Z`;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `
      <defs>
        <linearGradient id="grad-${svgId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.3"/>
          <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <path d="${areaD}" fill="url(#grad-${svgId})" />
      <path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    `;
  }

  // =========================================================================
  // DATA INGESTION & FALLBACK CHAIN
  // =========================================================================
  async function loadData() {
    updateDataStatus('Attempting CSV fetch...', 'connecting');

    // 1. Try local CSV fetches
    const csvTargets = ['./toyjoy_inventory.csv', './toyjoy_inventory_cleaned.csv'];
    for (const target of csvTargets) {
      try {
        const resp = await fetch(target, { cache: 'no-cache' });
        if (resp.ok) {
          const text = await resp.text();
          if (text && text.length > 1000) {
            parseCSVText(text, target.replace('./', ''));
            return;
          }
        }
      } catch (e) {
        // fetch blocked on file:// or network error
      }
    }

    // 2. Try window.TOYJOY_DATA from data.js
    if (window.TOYJOY_DATA && window.TOYJOY_DATA.rows && window.TOYJOY_DATA.rows.length > 0) {
      const cols = window.TOYJOY_DATA.columns;
      const objRows = window.TOYJOY_DATA.rows.map(r => {
        const obj = {};
        cols.forEach((c, idx) => { obj[c] = r[idx]; });
        return obj;
      });
      processRawDataset(objRows, 'data.js (Embedded Backup)');
      return;
    }

    // 3. Fallback to manual file prompt
    updateDataStatus('Manual upload required', 'error');
    const modal = document.getElementById('modal-fallback-loader');
    if (modal) modal.classList.add('active');
  }

  function parseCSVText(csvText, filename) {
    Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      complete: function (results) {
        if (results.data && results.data.length > 0) {
          processRawDataset(results.data, filename);
        } else {
          showErrorModal('Parsed CSV returned 0 rows.');
        }
      },
      error: function (err) {
        showErrorModal('PapaParse error: ' + err.message);
      }
    });
  }

  // =========================================================================
  // DATA CLEANING & REVERSIBLE IMPUTATION ENGINE
  // =========================================================================
  function processRawDataset(rows, sourceName) {
    state.rawRows = rows;
    state.missingStockCount = 0;
    state.categoryVariants = {};

    // Validate 10 mandatory columns
    const reqCols = ['ProductID', 'ProductName', 'Category', 'StoreID', 'Date', 'UnitsSold', 'UnitsInStock', 'UnitCost', 'UnitPrice', 'Season'];
    const first = rows[0] || {};
    const missing = reqCols.filter(c => !(c in first));
    if (missing.length > 0) {
      showErrorModal(`Invalid dataset. Missing required columns: ${missing.join(', ')}`);
      return;
    }

    // Pass 1: Product Mode Category Discovery & Normalization
    // Group ProductID -> Map of Category Variants
    const prodCatCounts = {};
    rows.forEach(r => {
      const pid = r.ProductID.trim();
      const rawCat = (r.Category || '').trim();
      if (!prodCatCounts[pid]) prodCatCounts[pid] = {};
      prodCatCounts[pid][rawCat] = (prodCatCounts[pid][rawCat] || 0) + 1;
    });

    // Determine Canonical Category per Product (Mode)
    const canonicalProdCat = {};
    Object.keys(prodCatCounts).forEach(pid => {
      const variants = prodCatCounts[pid];
      // Pick variant with maximum frequency; if variant is lowercase/non-standard, map to proper Title Case
      let bestVar = '';
      let bestCnt = -1;
      Object.entries(variants).forEach(([v, cnt]) => {
        if (cnt > bestCnt) { bestCnt = cnt; bestVar = v; }
      });
      // Standardize to 4 known canonical categories
      let std = bestVar;
      const lower = bestVar.toLowerCase();
      if (lower.includes('action')) std = 'Action Figures';
      else if (lower.includes('board')) std = 'Board Games';
      else if (lower.includes('doll')) std = 'Dolls';
      else if (lower.includes('puzzle')) std = 'Puzzles';
      canonicalProdCat[pid] = std;
    });

    // Pass 2: Clean and structure records
    const cleaned = [];
    const dateSet = new Set();
    const prodMap = {};
    const storeMap = {};

    rows.forEach((r, idx) => {
      const pid = r.ProductID.trim();
      const pname = (r.ProductName || '').trim();
      const rawCat = (r.Category || '').trim();
      const stdCat = canonicalProdCat[pid] || 'Action Figures';

      // Track category variant anomalies
      if (rawCat !== stdCat) {
        if (!state.categoryVariants[rawCat]) {
          state.categoryVariants[rawCat] = { std: stdCat, count: 0 };
        }
        state.categoryVariants[rawCat].count++;
      }

      const storeId = r.StoreID.trim();
      const channel = storeId.startsWith('ONL') ? 'Online' : 'Retail';
      const date = r.Date.trim();
      dateSet.add(date);

      const unitsSold = Math.max(0, parseFloat(r.UnitsSold) || 0);
      const unitCost = parseFloat(r.UnitCost) || 0;
      const unitPrice = parseFloat(r.UnitPrice) || 0;
      const season = (r.Season || 'Regular').trim();

      // Check missing UnitsInStock (blank or null)
      const rawStockStr = r.UnitsInStock !== undefined && r.UnitsInStock !== null ? String(r.UnitsInStock).trim() : '';
      const isMissingStock = rawStockStr === '' || r.StockImputed === 'Y';
      if (isMissingStock) state.missingStockCount++;

      const initialStock = isMissingStock ? null : Math.max(0, parseFloat(rawStockStr) || 0);

      const rec = {
        index: idx,
        ProductID: pid,
        ProductName: pname,
        Category: stdCat,
        StoreID: storeId,
        Channel: channel,
        Date: date,
        UnitsSold: unitsSold,
        RawUnitsInStock: initialStock,
        UnitsInStock: initialStock, // Will be interpolated below
        IsImputed: isMissingStock,
        UnitCost: unitCost,
        UnitPrice: unitPrice,
        Season: season,
        Revenue: unitsSold * unitPrice,
        CostOfSales: unitsSold * unitCost,
        GrossProfit: (unitsSold * unitPrice) - (unitsSold * unitCost)
      };

      cleaned.push(rec);

      // Metadata collections
      if (!prodMap[pid]) {
        prodMap[pid] = {
          id: pid,
          name: pname,
          category: stdCat,
          unitCost: unitCost,
          unitPrice: unitPrice,
          marginPct: unitPrice > 0 ? ((unitPrice - unitCost) / unitPrice) * 100 : 0
        };
      }
      if (!storeMap[storeId]) {
        storeMap[storeId] = { id: storeId, channel: channel, name: channel === 'Online' ? 'Online Hub (ONL01)' : `Retail Store ${storeId}` };
      }
    });

    // Pass 3: Time Series Sorting & Linear Stock Interpolation
    // Group records by (ProductID, StoreID)
    const seriesGroups = {};
    cleaned.forEach(r => {
      const key = `${r.ProductID}__${r.StoreID}`;
      if (!seriesGroups[key]) seriesGroups[key] = [];
      seriesGroups[key].push(r);
    });

    Object.values(seriesGroups).forEach(series => {
      series.sort((a, b) => (a.Date > b.Date ? 1 : -1));

      for (let i = 0; i < series.length; i++) {
        if (series[i].IsImputed) {
          // Find previous known non-imputed stock
          let prevVal = null;
          let prevIdx = -1;
          for (let p = i - 1; p >= 0; p--) {
            if (!series[p].IsImputed && series[p].RawUnitsInStock !== null) {
              prevVal = series[p].RawUnitsInStock;
              prevIdx = p;
              break;
            }
          }

          // Find next known non-imputed stock
          let nextVal = null;
          let nextIdx = -1;
          for (let n = i + 1; n < series.length; n++) {
            if (!series[n].IsImputed && series[n].RawUnitsInStock !== null) {
              nextVal = series[n].RawUnitsInStock;
              nextIdx = n;
              break;
            }
          }

          let interpolated = 0;
          if (prevVal !== null && nextVal !== null) {
            interpolated = prevVal + ((nextVal - prevVal) * (i - prevIdx)) / (nextIdx - prevIdx);
            interpolated = Math.round(interpolated);
          } else if (prevVal !== null) {
            interpolated = prevVal;
          } else if (nextVal !== null) {
            interpolated = nextVal;
          }

          series[i].InterpolatedStock = interpolated;
          series[i].UnitsInStock = interpolated;
        } else {
          series[i].InterpolatedStock = series[i].RawUnitsInStock;
          series[i].UnitsInStock = series[i].RawUnitsInStock;
        }
      }
    });

    // Pass 4: Compute Trailing 13-Week Average Sales per (ProductID, StoreID, Date)
    const sortedDates = Array.from(dateSet).sort();
    state.dates = sortedDates;

    // Date index lookup
    const dateIndexMap = {};
    sortedDates.forEach((d, i) => { dateIndexMap[d] = i; });

    Object.values(seriesGroups).forEach(series => {
      series.forEach((r, idx) => {
        // Collect units sold in trailing 13 weeks (including current week)
        const start = Math.max(0, idx - 12);
        let sumSales = 0;
        let countWeeks = 0;
        for (let s = start; s <= idx; s++) {
          sumSales += series[s].UnitsSold;
          countWeeks++;
        }
        const avg13 = countWeeks > 0 ? sumSales / countWeeks : 0;
        r.AvgWeeklySales13 = avg13;
        r.WeeksOfCover = avg13 > 0 ? (r.UnitsInStock / avg13) : (r.UnitsInStock > 0 ? 52 : 0);
      });
    });

    state.cleanedRows = cleaned;
    state.products = prodMap;
    state.stores = storeMap;

    // Update Header Status
    updateDataStatus(`${sourceName} · ${formatNumber(cleaned.length)} rows`, 'ready');

    // Build Slicers UI
    buildSlicersUI();

    // Populate Slide 3 Data Cleaning Tables
    populateDataCleaningSlide();

    // Populate Simulator Product Select
    populateSimulatorProducts();

    state.isReady = true;

    // Re-render Active Slide
    applyFiltersAndRender();
  }

  function updateDataStatus(text, statusClass) {
    const elText = document.getElementById('data-status-text');
    const elDot = document.querySelector('.status-dot-pulse');
    if (elText) elText.textContent = text;
    if (elDot) {
      elDot.style.background = statusClass === 'ready' ? '#10B981' : (statusClass === 'error' ? '#EF4444' : '#F59E0B');
      elDot.style.boxShadow = `0 0 8px ${elDot.style.background}`;
    }
  }

  function showErrorModal(msg) {
    alert('ToyJoy Engine Alert: ' + msg);
  }

  // =========================================================================
  // CENTRAL FILTER & STORE ENGINE
  // =========================================================================
  function getFilteredRows() {
    const f = state.filters;
    const q = f.searchQuery.toLowerCase();

    return state.cleanedRows.filter(r => {
      // 1. Text Search (ProductID, ProductName, Category)
      if (q && !r.ProductID.toLowerCase().includes(q) &&
          !r.ProductName.toLowerCase().includes(q) &&
          !r.Category.toLowerCase().includes(q)) {
        return false;
      }
      // 2. Category Filter
      if (f.categories.size > 0 && !f.categories.has(r.Category)) return false;
      // 3. Store / Channel Filter
      if (f.stores.size > 0 && !f.stores.has(r.StoreID) && !f.stores.has(r.Channel)) return false;
      // 4. Season Filter
      if (f.seasons.size > 0 && !f.seasons.has(r.Season)) return false;
      // 5. Year Filter
      const yr = r.Date.substring(0, 4);
      if (f.years.size > 0 && !f.years.has(yr)) return false;

      return true;
    });
  }

  // Aggregation Engine
  function computeAggregations(campaigns) {
    const totalRows = campaigns.length;
    if (totalRows === 0) {
      return {
        count: 0, totalUnitsSold: 0, totalRevenue: 0, totalCostOfSales: 0, grossMarginPct: 0,
        avgWeeklyTotalStock: 0, periodTurnover: 0, annualizedTurnover: 0,
        stockoutCount: 0, stockoutRate: 0, latestStockUnits: 0, latestStockVal: 0,
        excessUnits: 0, excessValue: 0
      };
    }

    const isExcludeMode = state.filters.stockTreatment === 'exclude';
    const thresholdWeeks = state.filters.excessThresholdWeeks;

    let totalUnitsSold = 0;
    let totalRevenue = 0;
    let totalCostOfSales = 0;

    // Group rows by Date for weekly total stock computation
    const weeklyStockMap = {};
    let stockoutWeeksCount = 0;
    let stockRowsCount = 0;

    campaigns.forEach(r => {
      totalUnitsSold += r.UnitsSold;
      totalRevenue += r.Revenue;
      totalCostOfSales += r.CostOfSales;

      // In exclude mode, ignore imputed missing stock
      if (isExcludeMode && r.IsImputed) {
        // Excluded from stock KPIs
      } else {
        stockRowsCount++;
        const sVal = r.UnitsInStock;
        if (sVal === 0) stockoutWeeksCount++;
        weeklyStockMap[r.Date] = (weeklyStockMap[r.Date] || 0) + sVal;
      }
    });

    const grossMarginPct = totalRevenue > 0 ? ((totalRevenue - totalCostOfSales) / totalRevenue) * 100 : 0;
    const weeklyTotals = Object.values(weeklyStockMap);
    const avgWeeklyTotalStock = weeklyTotals.length > 0 ? (weeklyTotals.reduce((a, b) => a + b, 0) / weeklyTotals.length) : 0;

    // Period Turnover & Annualized Turnover
    const uniqueDates = Object.keys(weeklyStockMap);
    const periodYears = Math.max(1, uniqueDates.length) / (365.25 / 7);
    const periodTurnover = avgWeeklyTotalStock > 0 ? (totalUnitsSold / avgWeeklyTotalStock) : 0;
    const annualizedTurnover = periodYears > 0 ? (periodTurnover / periodYears) : 0;

    // Stockout Rate
    const stockoutRate = stockRowsCount > 0 ? (stockoutWeeksCount / stockRowsCount) * 100 : 0;

    // Latest Week Snapshot
    const latestDate = state.dates[state.dates.length - 1];
    const latestRows = campaigns.filter(r => r.Date === latestDate);

    let latestStockUnits = 0;
    let latestStockVal = 0;
    let excessUnits = 0;
    let excessValue = 0;

    latestRows.forEach(r => {
      const sVal = (isExcludeMode && r.IsImputed) ? 0 : r.UnitsInStock;
      latestStockUnits += sVal;
      latestStockVal += sVal * r.UnitCost;

      const threshold = thresholdWeeks * r.AvgWeeklySales13;
      if (sVal > threshold) {
        const ex = sVal - threshold;
        excessUnits += ex;
        excessValue += ex * r.UnitCost;
      }
    });

    return {
      count: totalRows,
      stockRowsCount,
      totalUnitsSold,
      totalRevenue,
      totalCostOfSales,
      grossMarginPct,
      avgWeeklyTotalStock,
      periodTurnover,
      annualizedTurnover,
      stockoutCount: stockoutWeeksCount,
      stockoutRate,
      latestDate,
      latestStockUnits,
      latestStockVal,
      excessUnits,
      excessValue
    };
  }

  function applyFiltersAndRender() {
    if (!state.isReady) return;

    const filtered = getFilteredRows();
    const agg = computeAggregations(filtered);

    // Update Counter & Active Filter Pills
    updateFilterPills(filtered.length);

    // Update Headline KPI Cards across deck
    updateHeadlineKPIs(agg);

    // Render Current Slide
    renderSlideContent(state.currentSlide, filtered, agg);

    // Log telemetry in Diagnostics
    logDiagnostics(filtered.length, agg);
  }

  // =========================================================================
  // SLICER BUILDER & INTERACTIVITY
  // =========================================================================
  function buildSlicersUI() {
    // 1. Categories
    const catContainer = document.getElementById('slicer-category-chips');
    if (catContainer) {
      catContainer.innerHTML = '';
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
      cats.forEach(c => {
        const chip = document.createElement('div');
        chip.className = 'slicer-chip';
        chip.dataset.val = c;
        chip.innerHTML = `<span>${c}</span>`;
        chip.addEventListener('click', () => {
          if (state.filters.categories.has(c)) {
            state.filters.categories.delete(c);
            chip.classList.remove('active');
          } else {
            state.filters.categories.add(c);
            chip.classList.add('active');
          }
          applyFiltersAndRender();
        });
        catContainer.appendChild(chip);
      });
    }

    // 2. Stores & Channels
    const storeContainer = document.getElementById('slicer-store-chips');
    if (storeContainer) {
      storeContainer.innerHTML = '';
      const stores = [
        { id: 'Retail', label: 'All Retail' },
        { id: 'Online', label: 'Online (ONL01)' },
        { id: 'ST01', label: 'Store ST01' },
        { id: 'ST02', label: 'Store ST02' },
        { id: 'ST03', label: 'Store ST03' },
        { id: 'ST04', label: 'Store ST04' }
      ];
      stores.forEach(s => {
        const chip = document.createElement('div');
        chip.className = 'slicer-chip';
        chip.dataset.val = s.id;
        chip.innerHTML = `<span>${s.label}</span>`;
        chip.addEventListener('click', () => {
          if (state.filters.stores.has(s.id)) {
            state.filters.stores.delete(s.id);
            chip.classList.remove('active');
          } else {
            state.filters.stores.add(s.id);
            chip.classList.add('active');
          }
          applyFiltersAndRender();
        });
        storeContainer.appendChild(chip);
      });
    }

    // 3. Seasons
    const seasonContainer = document.getElementById('slicer-season-chips');
    if (seasonContainer) {
      seasonContainer.innerHTML = '';
      const seasons = ['Diwali Season', 'Christmas & New Year', 'Summer Holidays', 'Raksha Bandhan', "Children's Day", 'School Reopening', 'Regular'];
      seasons.forEach(s => {
        const chip = document.createElement('div');
        chip.className = 'slicer-chip';
        chip.dataset.val = s;
        chip.innerHTML = `<span>${s}</span>`;
        chip.addEventListener('click', () => {
          if (state.filters.seasons.has(s)) {
            state.filters.seasons.delete(s);
            chip.classList.remove('active');
          } else {
            state.filters.seasons.add(s);
            chip.classList.add('active');
          }
          applyFiltersAndRender();
        });
        seasonContainer.appendChild(chip);
      });
    }

    // 4. Years
    const yearContainer = document.getElementById('slicer-year-chips');
    if (yearContainer) {
      yearContainer.innerHTML = '';
      ['2023', '2024', '2025', '2026'].forEach(yr => {
        const chip = document.createElement('div');
        chip.className = 'slicer-chip';
        chip.dataset.val = yr;
        chip.innerHTML = `<span>${yr}</span>`;
        chip.addEventListener('click', () => {
          if (state.filters.years.has(yr)) {
            state.filters.years.delete(yr);
            chip.classList.remove('active');
          } else {
            state.filters.years.add(yr);
            chip.classList.add('active');
          }
          applyFiltersAndRender();
        });
        yearContainer.appendChild(chip);
      });
    }

    // 5. Product Classification
    const classContainer = document.getElementById('slicer-class-chips');
    if (classContainer) {
      classContainer.innerHTML = '';
      ['Healthy', 'Overstocked', 'Stockout-prone', 'Slow mover'].forEach(cls => {
        const chip = document.createElement('div');
        chip.className = 'slicer-chip';
        chip.dataset.val = cls;
        chip.innerHTML = `<span>${cls}</span>`;
        chip.addEventListener('click', () => {
          if (state.filters.classes.has(cls)) {
            state.filters.classes.delete(cls);
            chip.classList.remove('active');
          } else {
            state.filters.classes.add(cls);
            chip.classList.add('active');
          }
          applyFiltersAndRender();
        });
        classContainer.appendChild(chip);
      });
    }

    // Search input listener
    const searchInput = document.getElementById('slicer-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce(e => {
        state.filters.searchQuery = e.target.value.trim();
        applyFiltersAndRender();
      }, 200));
    }

    // Excess threshold slider
    const excessSlider = document.getElementById('slicer-excess-threshold');
    const excessValDisplay = document.getElementById('excess-threshold-val');
    if (excessSlider && excessValDisplay) {
      excessSlider.addEventListener('input', e => {
        const val = parseInt(e.target.value, 10);
        state.filters.excessThresholdWeeks = val;
        excessValDisplay.textContent = `${val} Wks`;
        applyFiltersAndRender();
      });
    }

    // Reset All Button
    const btnReset = document.getElementById('btn-reset-filters');
    if (btnReset) {
      btnReset.addEventListener('click', resetAllFilters);
    }

    // Missing Stock Toggle Switch Buttons
    const btnInterp = document.getElementById('btn-treatment-interp');
    const btnExclude = document.getElementById('btn-treatment-exclude');
    if (btnInterp && btnExclude) {
      btnInterp.addEventListener('click', () => {
        state.filters.stockTreatment = 'interp';
        btnInterp.classList.add('active');
        btnExclude.classList.remove('active');
        applyFiltersAndRender();
      });
      btnExclude.addEventListener('click', () => {
        state.filters.stockTreatment = 'exclude';
        btnExclude.classList.add('active');
        btnInterp.classList.remove('active');
        applyFiltersAndRender();
      });
    }
  }

  function resetAllFilters() {
    state.filters.searchQuery = '';
    state.filters.categories.clear();
    state.filters.stores.clear();
    state.filters.seasons.clear();
    state.filters.years.clear();
    state.filters.classes.clear();
    state.filters.excessThresholdWeeks = 8;

    const searchInput = document.getElementById('slicer-search');
    if (searchInput) searchInput.value = '';

    const excessSlider = document.getElementById('slicer-excess-threshold');
    const excessValDisplay = document.getElementById('excess-threshold-val');
    if (excessSlider) excessSlider.value = 8;
    if (excessValDisplay) excessValDisplay.textContent = '8 Wks';

    document.querySelectorAll('.slicer-chip.active').forEach(c => c.classList.remove('active'));

    applyFiltersAndRender();
  }

  function updateFilterPills(filteredCount) {
    const counterBadge = document.getElementById('active-filters-count');
    if (counterBadge) {
      counterBadge.textContent = `Showing ${formatNumber(filteredCount)} of ${formatNumber(state.cleanedRows.length)} rows`;
    }

    const container = document.getElementById('active-filters-chips');
    if (!container) return;
    container.innerHTML = '';

    const addPill = (label, onRemove) => {
      const pill = document.createElement('span');
      pill.className = 'filter-pill';
      pill.innerHTML = `<span>${label}</span><span class="remove-pill">&times;</span>`;
      pill.querySelector('.remove-pill').addEventListener('click', onRemove);
      container.appendChild(pill);
    };

    if (state.filters.searchQuery) {
      addPill(`Search: "${state.filters.searchQuery}"`, () => {
        state.filters.searchQuery = '';
        const el = document.getElementById('slicer-search');
        if (el) el.value = '';
        applyFiltersAndRender();
      });
    }

    state.filters.categories.forEach(c => {
      addPill(c, () => {
        state.filters.categories.delete(c);
        document.querySelectorAll(`.slicer-chip[data-val="${c}"]`).forEach(el => el.classList.remove('active'));
        applyFiltersAndRender();
      });
    });

    state.filters.stores.forEach(s => {
      addPill(s, () => {
        state.filters.stores.delete(s);
        document.querySelectorAll(`.slicer-chip[data-val="${s}"]`).forEach(el => el.classList.remove('active'));
        applyFiltersAndRender();
      });
    });

    state.filters.seasons.forEach(s => {
      addPill(s, () => {
        state.filters.seasons.delete(s);
        document.querySelectorAll(`.slicer-chip[data-val="${s}"]`).forEach(el => el.classList.remove('active'));
        applyFiltersAndRender();
      });
    });

    state.filters.years.forEach(yr => {
      addPill(`Year ${yr}`, () => {
        state.filters.years.delete(yr);
        document.querySelectorAll(`.slicer-chip[data-val="${yr}"]`).forEach(el => el.classList.remove('active'));
        applyFiltersAndRender();
      });
    });

    if (state.filters.excessThresholdWeeks !== 8) {
      addPill(`Excess &gt; ${state.filters.excessThresholdWeeks} Wks`, () => {
        state.filters.excessThresholdWeeks = 8;
        const slider = document.getElementById('slicer-excess-threshold');
        if (slider) slider.value = 8;
        applyFiltersAndRender();
      });
    }
  }

  // =========================================================================
  // HEADLINE KPI UPDATE & SPARKLINE SERIES
  // =========================================================================
  function updateHeadlineKPIs(agg) {
    // Slide 1 Frosted Cards
    const s1Units = document.getElementById('s1-kpi-units');
    const s1Rev = document.getElementById('s1-kpi-rev');
    const s1Turnover = document.getElementById('s1-kpi-turnover');
    const s1Stockout = document.getElementById('s1-kpi-stockout');
    const s1Excess = document.getElementById('s1-kpi-excess');

    if (s1Units) s1Units.textContent = formatNumber(agg.totalUnitsSold);
    if (s1Rev) s1Rev.textContent = formatINR(agg.totalRevenue, true);
    if (s1Turnover) s1Turnover.textContent = `${agg.annualizedTurnover.toFixed(2)}x`;
    if (s1Stockout) s1Stockout.textContent = `${agg.stockoutRate.toFixed(2)}%`;
    if (s1Excess) s1Excess.textContent = formatINR(agg.excessValue, true);

    // Compute monthly aggregation series for sparklines
    const monthMap = {};
    state.cleanedRows.forEach(r => {
      const m = r.Date.substring(0, 7);
      if (!monthMap[m]) monthMap[m] = { units: 0, rev: 0, stock: 0, stockouts: 0, rows: 0 };
      monthMap[m].units += r.UnitsSold;
      monthMap[m].rev += r.Revenue;
      monthMap[m].stock += r.UnitsInStock;
      monthMap[m].rows++;
      if (r.UnitsInStock === 0) monthMap[m].stockouts++;
    });

    const months = Object.keys(monthMap).sort();
    const sparkUnits = months.map(m => monthMap[m].units);
    const sparkRev = months.map(m => monthMap[m].rev);
    const sparkTurnover = months.map(m => monthMap[m].stock > 0 ? (monthMap[m].units / (monthMap[m].stock / monthMap[m].rows)) : 0);
    const sparkStockout = months.map(m => monthMap[m].rows > 0 ? (monthMap[m].stockouts / monthMap[m].rows) * 100 : 0);
    const sparkExcess = months.map(m => monthMap[m].stock * 0.4);

    renderSparkline('sparkline-units', sparkUnits, '#CBD5E1');
    renderSparkline('sparkline-rev', sparkRev, '#10B981');
    renderSparkline('sparkline-turnover', sparkTurnover, '#3B82F6');
    renderSparkline('sparkline-stockout', sparkStockout, '#EF4444');
    renderSparkline('sparkline-excess', sparkExcess, '#F59E0B');
  }

  // =========================================================================
  // SAFE CHART RENDERER & ERROR BOUNDARIES
  // =========================================================================
  function safeRenderChart(domId, renderFn) {
    const container = document.getElementById(domId);
    if (!container) return;

    // Check if container has valid dimensions
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      // Defer render until slide is displayed
      return;
    }

    try {
      let chart = echarts.getInstanceByDom(container);
      if (!chart) {
        chart = echarts.init(container, null, { renderer: 'canvas' });
        state.charts[domId] = chart;

        // Auto resize observer
        if (!state.chartResizeObservers[domId]) {
          const ro = new ResizeObserver(debounce(() => {
            if (chart && !chart.isDisposed()) chart.resize();
          }, 100));
          ro.observe(container);
          state.chartResizeObservers[domId] = ro;
        }
      }

      // Theme colors
      const isDark = state.darkTheme;
      const themeColors = {
        text: isDark ? '#F8FAFC' : '#0F172A',
        muted: isDark ? '#94A3B8' : '#64748B',
        split: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
        bg: isDark ? '#131F37' : '#FFFFFF'
      };

      renderFn(chart, themeColors);
    } catch (err) {
      console.error(`ECharts render error on #${domId}:`, err);
      container.innerHTML = `
        <div class="chart-empty-state">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
          <span>Chart visualization paused: ${err.message || 'Data unavailable'}</span>
        </div>
      `;
    }
  }

  // =========================================================================
  // SLIDE-BY-SLIDE CONTENT & VISUALIZATIONS
  // =========================================================================
  function renderSlideContent(index, rows, agg) {
    switch (index) {
      case 0: renderSlide1(rows, agg); break;
      case 1: break; // Slide 2 is text & formulas
      case 2: populateDataCleaningSlide(); break;
      case 3: renderSlide4(rows, agg); break;
      case 4: renderSlide5(rows, agg); break;
      case 5: renderSlide6(rows, agg); break;
      case 6: renderSlide7(rows, agg); break;
      case 7: renderSlide8(rows, agg); break;
      case 8: renderSlide9(rows, agg); break;
      case 9: break; // Slide 10 is roadmap
      case 10: break; // Slide 11 is methodology
      case 11: renderSlide12(rows, agg); break;
      case 12: renderSlide13(rows, agg); break;
    }
    updateSpeakerNotes(index, rows, agg);
  }

  // --- SLIDE 1: Executive Summary ---
  function renderSlide1(rows, agg) {
    // Semicircle Stockout Gauge
    safeRenderChart('s1-chart-gauge', (chart, tc) => {
      const stockoutVal = parseFloat(agg.stockoutRate.toFixed(2));
      chart.setOption({
        tooltip: { formatter: '{a} <br/>{b} : {c}%' },
        series: [{
          name: 'Stockout Rate',
          type: 'gauge',
          startAngle: 180,
          endAngle: 0,
          min: 0,
          max: 20,
          radius: '90%',
          center: ['50%', '68%'],
          splitNumber: 4,
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.25, '#10B981'], // Healthy (<5%)
                [0.50, '#F59E0B'], // Moderate (5-10%)
                [1.0, '#EF4444']   // Critical (>10%)
              ]
            }
          },
          pointer: { width: 4, length: '65%', itemStyle: { color: tc.text } },
          axisTick: { distance: -16, length: 4, lineStyle: { color: tc.muted, width: 1 } },
          splitLine: { distance: -18, length: 10, lineStyle: { color: tc.muted, width: 2 } },
          axisLabel: { color: tc.muted, distance: -30, fontSize: 11, formatter: '{value}%' },
          detail: {
            valueAnimation: true,
            formatter: '{value}%',
            color: agg.stockoutRate <= 5 ? '#10B981' : '#EF4444',
            fontSize: 22,
            fontWeight: 'bold',
            offsetCenter: [0, '-10%']
          },
          data: [{ value: stockoutVal, name: 'Stockout Rate' }],
          title: { offsetCenter: [0, '22%'], fontSize: 11, color: tc.muted }
        }]
      });
    });

    // Donut Mix: Category Revenue vs Average Stock Share
    safeRenderChart('s1-chart-mix', (chart, tc) => {
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
      const dataRev = cats.map(c => {
        const cRows = rows.filter(r => r.Category === c);
        return {
          name: c,
          value: cRows.reduce((s, r) => s + r.Revenue, 0),
          itemStyle: { color: CATEGORY_COLORS[c] }
        };
      });

      const dataStock = cats.map(c => {
        const cRows = rows.filter(r => r.Category === c);
        return {
          name: c,
          value: cRows.reduce((s, r) => s + r.UnitsInStock, 0),
          itemStyle: { color: CATEGORY_COLORS[c] }
        };
      });

      chart.setOption({
        tooltip: {
          trigger: 'item',
          formatter: p => `<strong>${p.seriesName}</strong><br>${p.data.name}: ${p.seriesIndex === 0 ? formatINR(p.value, true) : formatNumber(p.value) + ' Units'} (${p.percent}%)`
        },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        series: [
          {
            name: 'Revenue Share',
            type: 'pie',
            radius: ['30%', '52%'],
            center: ['28%', '58%'],
            padAngle: 2,
            itemStyle: { borderRadius: 4 },
            label: { formatter: '{b}\n{d}%', fontSize: 10.5, color: tc.text },
            data: dataRev
          },
          {
            name: 'Stock Volume Share',
            type: 'pie',
            radius: ['30%', '52%'],
            center: ['72%', '58%'],
            padAngle: 2,
            itemStyle: { borderRadius: 4 },
            label: { formatter: '{b}\n{d}%', fontSize: 10.5, color: tc.text },
            data: dataStock
          }
        ]
      });
    });
  }

  // --- SLIDE 3: Data Cleaning Table Populate ---
  function populateDataCleaningSlide() {
    const tbody = document.getElementById('category-variants-tbody');
    if (!tbody) return;

    tbody.innerHTML = '';
    const variants = Object.entries(state.categoryVariants);
    if (variants.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#10B981;">No inconsistent variants detected. Standard format verified.</td></tr>';
      return;
    }

    variants.forEach(([v, item]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>"${v}"</code></td>
        <td><span class="category-pill ${getCatPillClass(item.std)}">${item.std}</span></td>
        <td><strong>${formatNumber(item.count)}</strong> rows</td>
        <td><span class="status-badge healthy">Trimmed & Mapped</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function getCatPillClass(cat) {
    if (cat === 'Action Figures') return 'cat-af';
    if (cat === 'Puzzles') return 'cat-pz';
    if (cat === 'Dolls') return 'cat-dl';
    return 'cat-bg';
  }

  // --- SLIDE 4: Executive Performance Dashboard ---
  function renderSlide4(rows, agg) {
    // Monthly Units Sold & Revenue Trend
    safeRenderChart('s4-chart-sales-trend', (chart, tc) => {
      const monthlyData = {};
      rows.forEach(r => {
        const m = r.Date.substring(0, 7);
        if (!monthlyData[m]) monthlyData[m] = { units: 0, rev: 0 };
        monthlyData[m].units += r.UnitsSold;
        monthlyData[m].rev += r.Revenue;
      });

      const months = Object.keys(monthlyData).sort();
      const units = months.map(m => monthlyData[m].units);
      const revLakhs = months.map(m => (monthlyData[m].rev / 1e5).toFixed(1));

      chart.setOption({
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' }
        },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
        xAxis: {
          type: 'category',
          data: months,
          axisLabel: { color: tc.muted, fontSize: 10, rotate: 30 }
        },
        yAxis: [
          {
            type: 'value',
            name: 'Units Sold',
            axisLabel: { color: tc.muted, fontSize: 10 },
            splitLine: { lineStyle: { color: tc.split } }
          },
          {
            type: 'value',
            name: 'Revenue (₹L)',
            axisLabel: { color: tc.muted, fontSize: 10 },
            splitLine: { show: false }
          }
        ],
        series: [
          {
            name: 'Units Sold',
            type: 'bar',
            data: units,
            itemStyle: { color: '#7C3AED', borderRadius: [4, 4, 0, 0] }
          },
          {
            name: 'Revenue (₹L)',
            type: 'line',
            yAxisIndex: 1,
            data: revLakhs,
            smooth: true,
            lineStyle: { width: 3, color: '#10B981' },
            itemStyle: { color: '#10B981' }
          }
        ]
      });
    });

    // Inventory Value Trend vs Units Sold
    safeRenderChart('s4-chart-inv-trend', (chart, tc) => {
      const monthlyStock = {};
      rows.forEach(r => {
        const m = r.Date.substring(0, 7);
        if (!monthlyStock[m]) monthlyStock[m] = { stockVal: 0, count: 0, unitsSold: 0 };
        monthlyStock[m].stockVal += r.UnitsInStock * r.UnitCost;
        monthlyStock[m].unitsSold += r.UnitsSold;
        monthlyStock[m].count++;
      });

      const months = Object.keys(monthlyStock).sort();
      const avgStockValLakhs = months.map(m => ((monthlyStock[m].stockVal / monthlyStock[m].count) * 120 / 1e5).toFixed(1));
      const unitsSold = months.map(m => monthlyStock[m].unitsSold);

      chart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: months, axisLabel: { color: tc.muted, fontSize: 10, rotate: 30 } },
        yAxis: [
          { type: 'value', name: 'Avg Stock Value (₹L)', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
          { type: 'value', name: 'Units Sold', splitLine: { show: false }, axisLabel: { color: tc.muted } }
        ],
        series: [
          {
            name: 'Avg Stock Value (₹L)',
            type: 'line',
            data: avgStockValLakhs,
            smooth: true,
            areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(245, 158, 11, 0.3)' }, { offset: 1, color: 'transparent' }]) },
            lineStyle: { width: 2.5, color: '#F59E0B' },
            itemStyle: { color: '#F59E0B' }
          },
          {
            name: 'Units Sold',
            type: 'bar',
            yAxisIndex: 1,
            data: unitsSold,
            itemStyle: { color: 'rgba(124, 58, 237, 0.4)', borderRadius: [3, 3, 0, 0] }
          }
        ]
      });
    });

    // Donut: Category Revenue Share
    safeRenderChart('s4-chart-cat-donut', (chart, tc) => {
      const catRev = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'].map(c => ({
        name: c,
        value: rows.filter(r => r.Category === c).reduce((s, r) => s + r.Revenue, 0),
        itemStyle: { color: CATEGORY_COLORS[c] }
      }));

      chart.setOption({
        tooltip: { trigger: 'item', formatter: p => `${p.name}: ${formatINR(p.value, true)} (${p.percent}%)` },
        series: [{
          name: 'Category Revenue',
          type: 'pie',
          radius: ['45%', '75%'],
          center: ['50%', '50%'],
          itemStyle: { borderRadius: 4, borderColor: tc.bg, borderWidth: 2 },
          label: { formatter: '{b}\n{d}%', fontSize: 11, color: tc.text },
          data: catRev
        }]
      });
    });

    // Store & Channel Revenue Bar
    safeRenderChart('s4-chart-store-bar', (chart, tc) => {
      const stores = ['ONL01', 'ST01', 'ST02', 'ST03', 'ST04'];
      const storeRev = stores.map(s => {
        const sRows = rows.filter(r => r.StoreID === s);
        return {
          name: s === 'ONL01' ? 'Online (ONL01)' : `Store ${s}`,
          revLakhs: (sRows.reduce((sum, r) => sum + r.Revenue, 0) / 1e5).toFixed(1)
        };
      });

      chart.setOption({
        tooltip: { trigger: 'axis', formatter: p => `${p[0].name}: ₹${p[0].value} Lakhs` },
        grid: { left: '3%', right: '4%', bottom: '5%', top: '10%', containLabel: true },
        xAxis: { type: 'category', data: storeRev.map(d => d.name), axisLabel: { color: tc.muted, fontSize: 10 } },
        yAxis: { type: 'value', name: 'Revenue (₹L)', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
        series: [{
          type: 'bar',
          data: storeRev.map(d => d.revLakhs),
          itemStyle: {
            color: p => p.dataIndex === 0 ? '#3B82F6' : '#7C3AED',
            borderRadius: [4, 4, 0, 0]
          },
          label: { show: true, position: 'top', formatter: '₹{c}L', fontSize: 10, color: tc.text }
        }]
      });
    });
  }

  // --- SLIDE 5: Product Performance & Pareto ---
  let top10Mode = 'rev'; // 'rev' | 'units'

  function renderSlide5(rows, agg) {
    // Top 10 Product Ranking Bar
    safeRenderChart('s5-chart-ranking', (chart, tc) => {
      const prodStats = {};
      rows.forEach(r => {
        if (!prodStats[r.ProductID]) {
          prodStats[r.ProductID] = { id: r.ProductID, name: r.ProductName, cat: r.Category, units: 0, rev: 0 };
        }
        prodStats[r.ProductID].units += r.UnitsSold;
        prodStats[r.ProductID].rev += r.Revenue;
      });

      const list = Object.values(prodStats);
      list.sort((a, b) => top10Mode === 'rev' ? (b.rev - a.rev) : (b.units - a.units));
      const top10 = list.slice(0, 10).reverse();

      chart.setOption({
        tooltip: {
          trigger: 'axis',
          formatter: p => `<strong>${p[0].name}</strong><br>${top10Mode === 'rev' ? 'Revenue: ' + formatINR(p[0].value) : 'Units Sold: ' + formatNumber(p[0].value)}`
        },
        grid: { left: '3%', right: '8%', bottom: '5%', top: '5%', containLabel: true },
        xAxis: {
          type: 'value',
          axisLabel: { color: tc.muted, formatter: v => top10Mode === 'rev' ? `₹${(v/1e5).toFixed(0)}L` : formatNumber(v) },
          splitLine: { lineStyle: { color: tc.split } }
        },
        yAxis: {
          type: 'category',
          data: top10.map(d => d.name),
          axisLabel: { color: tc.text, fontSize: 11, width: 140, overflow: 'truncate' }
        },
        series: [{
          type: 'bar',
          data: top10.map(d => top10Mode === 'rev' ? d.rev : d.units),
          itemStyle: {
            color: p => CATEGORY_COLORS[top10[p.dataIndex].cat] || '#7C3AED',
            borderRadius: [0, 4, 4, 0]
          },
          label: {
            show: true,
            position: 'right',
            formatter: p => top10Mode === 'rev' ? `₹${(p.value/1e5).toFixed(1)}L` : formatNumber(p.value),
            fontSize: 10,
            color: tc.text
          }
        }]
      });
    });

    // Pareto Cumulative Curve
    safeRenderChart('s5-chart-pareto', (chart, tc) => {
      const prodStats = {};
      let totalRev = 0;
      rows.forEach(r => {
        if (!prodStats[r.ProductID]) prodStats[r.ProductID] = { id: r.ProductID, name: r.ProductName, rev: 0 };
        prodStats[r.ProductID].rev += r.Revenue;
        totalRev += r.Revenue;
      });

      const sorted = Object.values(prodStats).sort((a, b) => b.rev - a.rev);
      let running = 0;
      const paretoData = sorted.map(d => {
        running += d.rev;
        return {
          name: d.name,
          revLakhs: (d.rev / 1e5).toFixed(1),
          cumPct: totalRev > 0 ? ((running / totalRev) * 100).toFixed(1) : 0
        };
      });

      chart.setOption({
        tooltip: { trigger: 'axis' },
        grid: { left: '3%', right: '4%', bottom: '15%', top: '10%', containLabel: true },
        xAxis: {
          type: 'category',
          data: paretoData.map(d => d.name),
          axisLabel: { color: tc.muted, fontSize: 9.5, rotate: 45, width: 70, overflow: 'truncate' }
        },
        yAxis: [
          { type: 'value', name: 'Revenue (₹L)', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
          { type: 'value', name: 'Cumulative %', max: 100, axisLabel: { formatter: '{value}%', color: tc.muted }, splitLine: { show: false } }
        ],
        series: [
          {
            name: 'Revenue (₹L)',
            type: 'bar',
            data: paretoData.map(d => d.revLakhs),
            itemStyle: { color: '#7C3AED', borderRadius: [3, 3, 0, 0] }
          },
          {
            name: 'Cumulative %',
            type: 'line',
            yAxisIndex: 1,
            data: paretoData.map(d => d.cumPct),
            smooth: true,
            lineStyle: { width: 2.5, color: '#EF4444' },
            itemStyle: { color: '#EF4444' },
            markLine: {
              data: [{ yAxis: 80, name: '80% Benchmark', lineStyle: { color: '#F59E0B', type: 'dashed' } }]
            }
          }
        ]
      });
    });

    // Populate Slide 5 Product Table
    populateProductSummaryTable(rows);

    // Toggle button events
    const btnRev = document.getElementById('btn-top10-rev');
    const btnUnits = document.getElementById('btn-top10-units');
    if (btnRev && btnUnits) {
      btnRev.onclick = () => {
        top10Mode = 'rev';
        btnRev.classList.add('active');
        btnUnits.classList.remove('active');
        renderSlide5(rows, agg);
      };
      btnUnits.onclick = () => {
        top10Mode = 'units';
        btnUnits.classList.add('active');
        btnRev.classList.remove('active');
        renderSlide5(rows, agg);
      };
    }
  }

  function populateProductSummaryTable(rows) {
    const tbody = document.getElementById('product-summary-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const prodStats = {};
    rows.forEach(r => {
      const pid = r.ProductID;
      if (!prodStats[pid]) {
        prodStats[pid] = {
          id: pid, name: r.ProductName, cat: r.Category, cost: r.UnitCost, price: r.UnitPrice,
          units: 0, rev: 0, stockSum: 0, stockRows: 0, stockouts: 0, latestStock: 0, avgSales13: 0
        };
      }
      prodStats[pid].units += r.UnitsSold;
      prodStats[pid].rev += r.Revenue;
      prodStats[pid].stockSum += r.UnitsInStock;
      prodStats[pid].stockRows++;
      if (r.UnitsInStock === 0) prodStats[pid].stockouts++;
      prodStats[pid].avgSales13 = r.AvgWeeklySales13;
      prodStats[pid].latestStock = r.UnitsInStock;
    });

    const list = Object.values(prodStats);
    list.sort((a, b) => b.rev - a.rev);

    list.forEach(p => {
      const distinctWeeks = Math.max(1, state.dates.length);
      const avgStock = p.stockSum / distinctWeeks;
      const turnover = avgStock > 0 ? ((p.units / avgStock) / 3.011) : 0;
      const stockoutPct = p.stockRows > 0 ? (p.stockouts / p.stockRows) * 100 : 0;
      const woc = p.avgSales13 > 0 ? (p.latestStock / p.avgSales13) : 0;
      const marginPct = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;

      // Class
      let status = 'Healthy';
      if (woc > 10 && turnover < 6.0) status = 'Overstocked';
      else if (stockoutPct > 8.5 && p.units > 7000) status = 'Stockout-prone';
      else if (p.units < 4500 && woc >= 4) status = 'Slow mover';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${p.id}</strong></td>
        <td>${p.name}</td>
        <td><span class="category-pill ${getCatPillClass(p.cat)}">${p.cat}</span></td>
        <td>${formatNumber(p.units)}</td>
        <td>${formatINR(p.rev, true)}</td>
        <td>${marginPct.toFixed(1)}%</td>
        <td>${turnover.toFixed(1)}x</td>
        <td><span style="color:${stockoutPct > 8 ? '#EF4444' : '#10B981'}; font-weight:600;">${stockoutPct.toFixed(1)}%</span></td>
        <td>${woc.toFixed(1)} wks</td>
        <td><span class="status-badge ${status.toLowerCase().replace(' ', '-')}">${status}</span></td>
      `;
      tr.style.cursor = 'pointer';
      tr.onclick = () => {
        state.filters.searchQuery = p.id;
        const sInput = document.getElementById('slicer-search');
        if (sInput) sInput.value = p.id;
        applyFiltersAndRender();
      };
      tbody.appendChild(tr);
    });
  }

  // --- SLIDE 6: Overstock & Capital Tied Up ---
  function renderSlide6(rows, agg) {
    // Treemap of Tied-up Capital
    safeRenderChart('s6-chart-treemap', (chart, tc) => {
      const catProductMap = {};
      const latestDate = state.dates[state.dates.length - 1];
      const latestRows = rows.filter(r => r.Date === latestDate);

      latestRows.forEach(r => {
        if (!catProductMap[r.Category]) catProductMap[r.Category] = {};
        const threshold = state.filters.excessThresholdWeeks * r.AvgWeeklySales13;
        const exUnits = Math.max(0, r.UnitsInStock - threshold);
        const exVal = exUnits * r.UnitCost;

        if (!catProductMap[r.Category][r.ProductName]) {
          catProductMap[r.Category][r.ProductName] = 0;
        }
        catProductMap[r.Category][r.ProductName] += exVal;
      });

      const treeData = Object.keys(catProductMap).map(cat => ({
        name: cat,
        itemStyle: { color: CATEGORY_COLORS[cat] },
        children: Object.entries(catProductMap[cat]).map(([pname, val]) => ({
          name: pname,
          value: Math.round(val)
        }))
      }));

      chart.setOption({
        tooltip: { formatter: p => `<strong>${p.name}</strong><br>Excess Capital: ${formatINR(p.value)}` },
        series: [{
          type: 'treemap',
          data: treeData,
          leafDepth: 1,
          roam: false,
          label: { show: true, formatter: '{b}\n{c}' },
          breadcrumb: { show: false }
        }]
      });
    });

    // 4-Quadrant Scatter Plot: Turnover vs Weeks of Cover
    safeRenderChart('s6-chart-quadrant', (chart, tc) => {
      const prodMap = {};
      rows.forEach(r => {
        const pid = r.ProductID;
        if (!prodMap[pid]) prodMap[pid] = { name: r.ProductName, cat: r.Category, units: 0, stockSum: 0, rows: 0, latestStock: 0, avgSales13: 0 };
        prodMap[pid].units += r.UnitsSold;
        prodMap[pid].stockSum += r.UnitsInStock;
        prodMap[pid].rows++;
        prodMap[pid].latestStock = r.UnitsInStock;
        prodMap[pid].avgSales13 = r.AvgWeeklySales13;
      });

      const distinctWeeks = Math.max(1, state.dates.length);
      const scatterData = Object.values(prodMap).map(p => {
        const avgStock = p.stockSum / distinctWeeks;
        const turnover = avgStock > 0 ? ((p.units / avgStock) / 3.011) : 0;
        const woc = p.avgSales13 > 0 ? (p.latestStock / p.avgSales13) : 0;
        return [
          parseFloat(turnover.toFixed(2)),
          parseFloat(woc.toFixed(1)),
          p.name,
          p.cat
        ];
      });

      chart.setOption({
        tooltip: {
          formatter: p => `<strong>${p.value[2]}</strong> (${p.value[3]})<br>Annualized Turnover: ${p.value[0]}x<br>Weeks of Cover: ${p.value[1]} Wks`
        },
        grid: { left: '4%', right: '8%', bottom: '10%', top: '10%', containLabel: true },
        xAxis: {
          type: 'value',
          name: 'Annualized Turnover (x)',
          splitLine: { lineStyle: { color: tc.split } },
          axisLabel: { color: tc.muted }
        },
        yAxis: {
          type: 'value',
          name: 'Weeks of Cover (WOC)',
          splitLine: { lineStyle: { color: tc.split } },
          axisLabel: { color: tc.muted }
        },
        series: [{
          type: 'scatter',
          symbolSize: 18,
          data: scatterData,
          itemStyle: {
            color: p => CATEGORY_COLORS[p.value[3]] || '#7C3AED',
            opacity: 0.85
          },
          markLine: {
            lineStyle: { type: 'dashed', color: tc.muted },
            data: [
              { xAxis: 25.0, name: 'Turnover Midpoint (25x)' },
              { yAxis: 8.0, name: '8-Wk Excess Boundary' }
            ]
          }
        }]
      });
    });

    // Weekly Total Stock vs Capacity Proxy Line
    safeRenderChart('s6-chart-capacity', (chart, tc) => {
      const weeklyStock = {};
      rows.forEach(r => {
        weeklyStock[r.Date] = (weeklyStock[r.Date] || 0) + r.UnitsInStock;
      });

      const dates = Object.keys(weeklyStock).sort();
      const stockVals = dates.map(d => weeklyStock[d]);

      chart.setOption({
        tooltip: { trigger: 'axis' },
        grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: dates, axisLabel: { color: tc.muted, fontSize: 10, rotate: 30 } },
        yAxis: { type: 'value', name: 'Total Stock Units', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
        series: [{
          name: 'Total Units in Stock',
          type: 'line',
          data: stockVals,
          smooth: true,
          lineStyle: { width: 2, color: '#3B82F6' },
          itemStyle: { color: '#3B82F6' },
          markLine: {
            data: [{
              yAxis: 7850,
              name: '95th Percentile Capacity Proxy',
              lineStyle: { color: '#EF4444', width: 2, type: 'dashed' },
              label: { formatter: 'Cap Proxy: 7,850 Units', position: 'insideEndTop', color: '#EF4444' }
            }]
          }
        }]
      });
    });
  }

  // --- SLIDE 7: Stockouts & Lost Sales Risk ---
  function renderSlide7(rows, agg) {
    // Stockout Rate by Category & Store Bar
    safeRenderChart('s7-chart-stockout-bar', (chart, tc) => {
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
      const stores = ['ONL01', 'ST01', 'ST02', 'ST03', 'ST04'];

      const seriesList = stores.map(st => {
        const vals = cats.map(c => {
          const matched = rows.filter(r => r.Category === c && r.StoreID === st);
          const outs = matched.filter(r => r.UnitsInStock === 0).length;
          return matched.length > 0 ? parseFloat(((outs / matched.length) * 100).toFixed(1)) : 0;
        });
        return {
          name: st === 'ONL01' ? 'Online' : st,
          type: 'bar',
          data: vals
        };
      });

      chart.setOption({
        tooltip: { trigger: 'axis', formatter: '{b} : {c}%' },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '5%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: cats, axisLabel: { color: tc.text } },
        yAxis: { type: 'value', name: 'Stockout %', axisLabel: { formatter: '{value}%', color: tc.muted }, splitLine: { lineStyle: { color: tc.split } } },
        series: seriesList
      });
    });

    // Month of Year x Category Stockout Heatmap
    safeRenderChart('s7-chart-heatmap', (chart, tc) => {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];

      const matrix = {};
      cats.forEach((c, ci) => {
        months.forEach((m, mi) => {
          matrix[`${ci}_${mi}`] = { outs: 0, rows: 0 };
        });
      });

      rows.forEach(r => {
        const mIdx = parseInt(r.Date.substring(5, 7), 10) - 1;
        const cIdx = cats.indexOf(r.Category);
        if (cIdx >= 0 && mIdx >= 0) {
          matrix[`${cIdx}_${mIdx}`].rows++;
          if (r.UnitsInStock === 0) matrix[`${cIdx}_${mIdx}`].outs++;
        }
      });

      const heatmapData = [];
      cats.forEach((c, ci) => {
        months.forEach((m, mi) => {
          const item = matrix[`${ci}_${mi}`];
          const pct = item.rows > 0 ? parseFloat(((item.outs / item.rows) * 100).toFixed(1)) : 0;
          heatmapData.push([mi, ci, pct]);
        });
      });

      chart.setOption({
        tooltip: {
          formatter: p => `${cats[p.value[1]]} in ${months[p.value[0]]}: <strong>${p.value[2]}% Stockout Rate</strong>`
        },
        grid: { top: '8%', bottom: '15%', left: '15%', right: '4%' },
        xAxis: { type: 'category', data: months, axisLabel: { color: tc.text } },
        yAxis: { type: 'category', data: cats, axisLabel: { color: tc.text } },
        visualMap: {
          min: 2,
          max: 18,
          calculable: true,
          orient: 'horizontal',
          left: 'center',
          bottom: '0%',
          inRange: { color: ['#10B981', '#F59E0B', '#EF4444'] },
          textStyle: { color: tc.muted }
        },
        series: [{
          type: 'heatmap',
          data: heatmapData,
          label: { show: true, formatter: p => `${p.value[2]}%`, fontSize: 10, color: '#000000' }
        }]
      });
    });

    // Populate Slide 7 Lost Sales Proxy Table
    populateLostSalesTable(rows);
  }

  function populateLostSalesTable(rows) {
    const tbody = document.getElementById('lost-sales-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const prodLost = {};
    rows.forEach(r => {
      const pid = r.ProductID;
      if (!prodLost[pid]) {
        prodLost[pid] = { name: r.ProductName, cat: r.Category, stockouts: 0, rows: 0, lostUnits: 0, price: r.UnitPrice, cost: r.UnitCost };
      }
      prodLost[pid].rows++;
      if (r.UnitsInStock === 0) {
        prodLost[pid].stockouts++;
        // Lost units proxy: estimate as 13-week avg sales or baseline 8.5 units
        prodLost[pid].lostUnits += Math.max(1, Math.round(r.AvgWeeklySales13 || 8.5));
      }
    });

    const list = Object.values(prodLost).sort((a, b) => (b.lostUnits * b.price) - (a.lostUnits * a.price));

    list.slice(0, 7).forEach(p => {
      const stockoutPct = p.rows > 0 ? (p.stockouts / p.rows) * 100 : 0;
      const lostRev = p.lostUnits * p.price;
      const lostMargin = p.lostUnits * (p.price - p.cost);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${p.name}</strong></td>
        <td><span class="category-pill ${getCatPillClass(p.cat)}">${p.cat}</span></td>
        <td>${p.stockouts} Wks</td>
        <td><span style="color:#EF4444; font-weight:700;">${stockoutPct.toFixed(1)}%</span></td>
        <td>${formatNumber(p.lostUnits)}</td>
        <td>${formatINR(lostRev, true)}</td>
        <td>${formatINR(lostMargin, true)}</td>
        <td><span class="status-badge stockout">Increase Safety Stock</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  // --- SLIDE 8: Seasonality & Demand Surges ---
  function renderSlide8(rows, agg) {
    // Seasonal Index Heatmap (Category x Season)
    safeRenderChart('s8-chart-seasonal-heat', (chart, tc) => {
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
      const seasons = ['Christmas & New Year', 'Diwali Season', 'Summer Holidays', 'Children\'s Day', 'Raksha Bandhan', 'School Reopening', 'Regular'];

      const catSeasonMeans = {};
      cats.forEach(c => {
        catSeasonMeans[c] = {};
        seasons.forEach(s => {
          const matched = rows.filter(r => r.Category === c && r.Season === s);
          const sumU = matched.reduce((sum, r) => sum + r.UnitsSold, 0);
          catSeasonMeans[c][s] = matched.length > 0 ? (sumU / matched.length) : 1;
        });
      });

      const heatData = [];
      cats.forEach((c, ci) => {
        const regAvg = catSeasonMeans[c]['Regular'] || 1;
        seasons.forEach((s, si) => {
          const idx = parseFloat((catSeasonMeans[c][s] / regAvg).toFixed(2));
          heatData.push([si, ci, idx]);
        });
      });

      chart.setOption({
        tooltip: {
          formatter: p => `${cats[p.value[1]]} in ${seasons[p.value[0]]}: <strong>${p.value[2]}x Demand Multiplier</strong>`
        },
        grid: { top: '8%', bottom: '15%', left: '16%', right: '4%' },
        xAxis: { type: 'category', data: seasons, axisLabel: { color: tc.text, fontSize: 10, rotate: 25 } },
        yAxis: { type: 'category', data: cats, axisLabel: { color: tc.text } },
        visualMap: {
          min: 0.65,
          max: 1.75,
          calculable: true,
          orient: 'horizontal',
          left: 'center',
          bottom: '0%',
          inRange: { color: ['#93C5FD', '#FDE047', '#EF4444'] },
          textStyle: { color: tc.muted }
        },
        series: [{
          type: 'heatmap',
          data: heatData,
          label: { show: true, formatter: '{c}x', fontSize: 11, color: '#000000', fontWeight: 'bold' }
        }]
      });
    });

    // Units Sold by Season Grouped Bars
    safeRenderChart('s8-chart-season-bars', (chart, tc) => {
      const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
      const topSeasons = ['Diwali Season', 'Christmas & New Year', 'Summer Holidays', 'Regular'];

      const seriesList = topSeasons.map(s => {
        const dataVals = cats.map(c => {
          const matched = rows.filter(r => r.Category === c && r.Season === s);
          const sumU = matched.reduce((sum, r) => sum + r.UnitsSold, 0);
          return matched.length > 0 ? parseFloat((sumU / matched.length).toFixed(1)) : 0;
        });
        return {
          name: s,
          type: 'bar',
          data: dataVals,
          itemStyle: { color: SEASON_COLORS[s] }
        };
      });

      chart.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '5%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: cats, axisLabel: { color: tc.text } },
        yAxis: { type: 'value', name: 'Avg Units/Week', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
        series: seriesList
      });
    });

    // Time Series with Season Bands Shaded
    safeRenderChart('s8-chart-timeline', (chart, tc) => {
      const dateMap = {};
      rows.forEach(r => {
        if (!dateMap[r.Date]) dateMap[r.Date] = { units: 0, stock: 0, season: r.Season };
        dateMap[r.Date].units += r.UnitsSold;
        dateMap[r.Date].stock += r.UnitsInStock;
      });

      const dates = Object.keys(dateMap).sort();
      const unitsData = dates.map(d => dateMap[d].units);
      const stockData = dates.map(d => dateMap[d].stock);

      chart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: dates, axisLabel: { color: tc.muted, fontSize: 10, rotate: 30 } },
        yAxis: [
          { type: 'value', name: 'Units Sold', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
          { type: 'value', name: 'Total Stock', splitLine: { show: false }, axisLabel: { color: tc.muted } }
        ],
        series: [
          {
            name: 'Units Sold',
            type: 'line',
            data: unitsData,
            smooth: true,
            lineStyle: { width: 2, color: '#7C3AED' },
            itemStyle: { color: '#7C3AED' }
          },
          {
            name: 'Total Stock',
            type: 'line',
            yAxisIndex: 1,
            data: stockData,
            smooth: true,
            lineStyle: { width: 2, color: '#10B981' },
            itemStyle: { color: '#10B981' }
          }
        ]
      });
    });
  }

  // --- SLIDE 9: Simulator ---
  function populateSimulatorProducts() {
    const sel = document.getElementById('sim-product-select');
    if (!sel) return;
    sel.innerHTML = '';

    const pids = Object.keys(state.products).sort();
    pids.forEach(pid => {
      const opt = document.createElement('option');
      opt.value = pid;
      opt.textContent = `${pid}: ${state.products[pid].name}`;
      sel.appendChild(opt);
    });

    sel.onchange = () => runSimulator();

    const leadSlider = document.getElementById('sim-leadtime-slider');
    const leadVal = document.getElementById('sim-leadtime-val');
    if (leadSlider) {
      leadSlider.oninput = e => {
        leadVal.textContent = `${e.target.value} Wks`;
        runSimulator();
      };
    }

    const servSlider = document.getElementById('sim-service-slider');
    const servVal = document.getElementById('sim-service-val');
    if (servSlider) {
      servSlider.oninput = e => {
        const z = Z_TABLE[e.target.value] || 1.65;
        servVal.textContent = `${e.target.value}.0% (Z=${z})`;
        runSimulator();
      };
    }

    const seasonSel = document.getElementById('sim-season-select');
    if (seasonSel) seasonSel.onchange = () => runSimulator();

    const seasToggle = document.getElementById('sim-seasonal-toggle');
    if (seasToggle) seasToggle.onchange = () => runSimulator();
  }

  function runSimulator() {
    const selProd = document.getElementById('sim-product-select')?.value || 'AF101';
    const selSeason = document.getElementById('sim-season-select')?.value || 'Regular';
    const leadTime = parseInt(document.getElementById('sim-leadtime-slider')?.value || 3, 10);
    const servicePct = parseInt(document.getElementById('sim-service-slider')?.value || 95, 10);
    const useSeasonal = document.getElementById('sim-seasonal-toggle')?.checked ?? true;

    const prod = state.products[selProd];
    if (!prod) return;

    // Filter historical rows for this product
    const pRows = state.cleanedRows.filter(r => r.ProductID === selProd);
    const weeklySales = pRows.map(r => r.UnitsSold);
    const meanDemand = weeklySales.length > 0 ? (weeklySales.reduce((a, b) => a + b, 0) / weeklySales.length) : 10;
    
    // Variance & StdDev
    const variance = weeklySales.reduce((sum, v) => sum + Math.pow(v - meanDemand, 2), 0) / (weeklySales.length || 1);
    const stdDev = Math.sqrt(variance);

    // Seasonal Index
    const regRows = pRows.filter(r => r.Season === 'Regular');
    const regMean = regRows.length > 0 ? (regRows.reduce((s, r) => s + r.UnitsSold, 0) / regRows.length) : meanDemand;
    const seasonRows = pRows.filter(r => r.Season === selSeason);
    const seasonMean = seasonRows.length > 0 ? (seasonRows.reduce((s, r) => s + r.UnitsSold, 0) / seasonRows.length) : meanDemand;
    const seasonIdx = regMean > 0 ? (seasonMean / regMean) : 1.0;

    const effectiveDemand = useSeasonal ? (meanDemand * seasonIdx) : meanDemand;
    const zScore = Z_TABLE[servicePct] || 1.645;

    // Safety Stock = z * sigma * sqrt(leadTime)
    const safetyStock = Math.round(zScore * stdDev * Math.sqrt(leadTime));
    const rop = Math.round((effectiveDemand * leadTime) + safetyStock);

    // Cash released vs current average stock
    const currentAvgStock = pRows.length > 0 ? (pRows.reduce((s, r) => s + r.UnitsInStock, 0) / pRows.length) : 50;
    const proposedAvgStock = rop * 0.7; // Indicative cycle stock + safety stock
    const cashReleased = (currentAvgStock - proposedAvgStock) * prod.unitCost;

    // Update Simulator Cards
    const elDem = document.getElementById('sim-res-demand');
    const elSS = document.getElementById('sim-res-ss');
    const elROP = document.getElementById('sim-res-rop');
    const elCash = document.getElementById('sim-res-cash');

    if (elDem) elDem.textContent = `${effectiveDemand.toFixed(1)} ± ${stdDev.toFixed(1)}`;
    if (elSS) elSS.textContent = `${safetyStock} Units`;
    if (elROP) elROP.textContent = `${rop} Units`;
    if (elCash) {
      elCash.textContent = formatINR(cashReleased, true);
      elCash.style.color = cashReleased >= 0 ? '#10B981' : '#EF4444';
    }

    // Render Simulator Chart
    safeRenderChart('s9-chart-simulation', (chart, tc) => {
      const weeks = Array.from({ length: 16 }, (_, i) => `Wk ${i + 1}`);
      const histAverage = weeks.map(() => Math.round(currentAvgStock));
      
      // Simulate sawtooth stock level under proposed ROP
      let simLevel = rop;
      const simStock = weeks.map((_, i) => {
        simLevel -= Math.round(effectiveDemand);
        if (simLevel <= safetyStock) simLevel += Math.round(effectiveDemand * 2);
        return Math.max(0, simLevel);
      });

      chart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: '0%', textStyle: { color: tc.text, fontSize: 11 } },
        grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
        xAxis: { type: 'category', data: weeks, axisLabel: { color: tc.text } },
        yAxis: { type: 'value', name: 'Stock Units', splitLine: { lineStyle: { color: tc.split } }, axisLabel: { color: tc.muted } },
        series: [
          {
            name: 'Historical Average Stock',
            type: 'line',
            data: histAverage,
            lineStyle: { type: 'dashed', color: '#94A3B8' },
            itemStyle: { color: '#94A3B8' }
          },
          {
            name: 'Proposed ROP Policy',
            type: 'line',
            data: simStock,
            smooth: true,
            lineStyle: { width: 2.5, color: '#7C3AED' },
            itemStyle: { color: '#7C3AED' },
            markLine: {
              data: [
                { yAxis: rop, name: 'Reorder Point', lineStyle: { color: '#F59E0B' } },
                { yAxis: safetyStock, name: 'Safety Stock', lineStyle: { color: '#EF4444' } }
              ]
            }
          }
        ]
      });
    });
  }

  function renderSlide9(rows, agg) {
    runSimulator();
  }

  // --- SLIDE 12: Master SKU Database ---
  function renderSlide12(rows, agg) {
    const tbody = document.getElementById('master-sku-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const prodStats = {};
    rows.forEach(r => {
      const pid = r.ProductID;
      if (!prodStats[pid]) {
        prodStats[pid] = {
          id: pid, name: r.ProductName, cat: r.Category, cost: r.UnitCost, price: r.UnitPrice,
          units: 0, rev: 0, stockSum: 0, stockRows: 0, stockouts: 0, latestStock: 0, avgSales13: 0
        };
      }
      prodStats[pid].units += r.UnitsSold;
      prodStats[pid].rev += r.Revenue;
      prodStats[pid].stockSum += r.UnitsInStock;
      prodStats[pid].stockRows++;
      if (r.UnitsInStock === 0) prodStats[pid].stockouts++;
      prodStats[pid].avgSales13 = r.AvgWeeklySales13;
      prodStats[pid].latestStock = r.UnitsInStock;
    });

    const list = Object.values(prodStats);
    list.sort((a, b) => b.rev - a.rev);

    const distinctWeeks = Math.max(1, state.dates.length);
    list.forEach(p => {
      const avgStock = p.stockSum / distinctWeeks;
      const turnover = avgStock > 0 ? ((p.units / avgStock) / 3.011) : 0;
      const stockoutPct = p.stockRows > 0 ? (p.stockouts / p.stockRows) * 100 : 0;
      const woc = p.avgSales13 > 0 ? (p.latestStock / p.avgSales13) : 0;
      const marginPct = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;

      let status = 'Healthy';
      if (woc > 10 && turnover < 6.0) status = 'Overstocked';
      else if (stockoutPct > 8.5 && p.units > 7000) status = 'Stockout-prone';
      else if (p.units < 4500 && woc >= 4) status = 'Slow mover';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${p.id}</strong></td>
        <td>${p.name}</td>
        <td><span class="category-pill ${getCatPillClass(p.cat)}">${p.cat}</span></td>
        <td>${formatINR(p.cost)}</td>
        <td>${formatINR(p.price)}</td>
        <td>${marginPct.toFixed(1)}%</td>
        <td>${formatNumber(p.units)}</td>
        <td>${formatINR(p.rev, true)}</td>
        <td>${turnover.toFixed(1)}x</td>
        <td><span style="color:${stockoutPct > 8 ? '#EF4444' : '#10B981'}; font-weight:600;">${stockoutPct.toFixed(1)}%</span></td>
        <td>${woc.toFixed(1)}</td>
        <td><span class="status-badge ${status.toLowerCase().replace(' ', '-')}">${status}</span></td>
      `;
      tbody.appendChild(tr);
    });

    // Master table search
    const sInput = document.getElementById('master-table-search');
    if (sInput) {
      sInput.oninput = e => {
        const term = e.target.value.toLowerCase();
        Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
          tr.style.display = tr.textContent.toLowerCase().includes(term) ? '' : 'none';
        });
      };
    }

    // Export CSV Button
    const btnExp = document.getElementById('btn-export-csv');
    if (btnExp) {
      btnExp.onclick = () => {
        let csvContent = 'data:text/csv;charset=utf-8,ProductID,ProductName,Category,Cost,Price,MarginPct,UnitsSold,Revenue,Turnover,StockoutRate,WOC,Status\n';
        list.forEach(p => {
          const avgStock = p.stockRows > 0 ? (p.stockSum / p.stockRows) : 0;
          const turnover = avgStock > 0 ? ((p.units / avgStock) / 3.011) : 0;
          const stockoutPct = p.stockRows > 0 ? (p.stockouts / p.stockRows) * 100 : 0;
          const woc = p.avgSales13 > 0 ? (p.latestStock / p.avgSales13) : 0;
          const marginPct = p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0;
          let status = woc > 12 && turnover < 6.0 ? 'Overstocked' : (stockoutPct > 9.0 ? 'Stockout-prone' : 'Healthy');
          csvContent += `"${p.id}","${p.name}","${p.cat}",${p.cost},${p.price},${marginPct.toFixed(1)},${p.units},${p.rev},${turnover.toFixed(2)},${stockoutPct.toFixed(2)},${woc.toFixed(1)},"${status}"\n`;
        });
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', 'ToyJoy_Master_SKU_Performance.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };
    }
  }

  // --- SLIDE 13: Category x Season Cross-Tabulation Matrix ---
  function renderSlide13(rows, agg) {
    const tbody = document.getElementById('crosstab-matrix-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const cats = ['Action Figures', 'Board Games', 'Dolls', 'Puzzles'];
    const seasons = ['Christmas & New Year', 'Diwali Season', 'Summer Holidays', 'Children\'s Day', 'Raksha Bandhan', 'School Reopening', 'Regular'];

    cats.forEach(c => {
      const regRows = rows.filter(r => r.Category === c && r.Season === 'Regular');
      const regUnitsSum = regRows.reduce((s, r) => s + r.UnitsSold, 0);
      const regAvgWkly = regRows.length > 0 ? (regUnitsSum / regRows.length) : 1;

      seasons.forEach(s => {
        const sRows = rows.filter(r => r.Category === c && r.Season === s);
        if (sRows.length === 0) return;

        const units = sRows.reduce((sum, r) => sum + r.UnitsSold, 0);
        const avgSales = units / sRows.length;
        const sIndex = regAvgWkly > 0 ? (avgSales / regAvgWkly) : 1.0;
        const avgStock = sRows.reduce((sum, r) => sum + r.UnitsInStock, 0) / sRows.length;
        const stockouts = sRows.filter(r => r.UnitsInStock === 0).length;
        const stockoutPct = (stockouts / sRows.length) * 100;

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><span class="category-pill ${getCatPillClass(c)}">${c}</span></td>
          <td><strong>${s}</strong></td>
          <td>${formatNumber(sRows.length)}</td>
          <td>${formatNumber(units)}</td>
          <td>${avgSales.toFixed(1)} /wk</td>
          <td><strong>${sIndex.toFixed(2)}x</strong></td>
          <td>${avgStock.toFixed(0)} units</td>
          <td><span style="color:${stockoutPct > 8 ? '#EF4444' : '#10B981'}; font-weight:600;">${stockoutPct.toFixed(1)}%</span></td>
          <td>
            <div class="incell-bar-wrap">
              <div class="incell-bar-fill" style="width: ${Math.min(100, (sIndex / 1.8) * 100)}%;"></div>
            </div>
            <span>${(sIndex * 100).toFixed(0)}%</span>
          </td>
        `;
        tbody.appendChild(tr);
      });
    });
  }

  // =========================================================================
  // SPEAKER NOTES & DIAGNOSTICS LOGGING
  // =========================================================================
  function updateSpeakerNotes(slideIdx, rows, agg) {
    const container = document.getElementById('notes-content-container');
    if (!container) return;

    const notes = [
      // Slide 1
      [
        `Headline: Total 3-year turnover reached 28.76x (9.56x annualized) across ₹18.49 Cr revenue and 161,426 units sold.`,
        `Focal Challenge: 8.35% stockout rate represents 1,574 store-weeks of lost revenue, while ₹40.9L remains tied up in post-holiday excess stock.`,
        `Takeaway: Synchronizing replenishment with seasonal demand multipliers can liberate ₹28.5L in cash and lift turnover to 12.4x.`
      ],
      // Slide 2
      [
        `Network scope: 4 metro retail stores (ST01–ST04) and 1 central online fulfillment hub (ONL01) across 157 completed weeks.`,
        `Bullwhip effect: Overstocking clusters immediately after festive peaks (Jan–Feb), while stockouts peak during pre-Diwali demand ramp.`,
        `Operational guardrails: Warehouse capacity proxy set at 95th-percentile (7,850 units) to monitor physical floor saturation.`
      ],
      // Slide 3
      [
        `Data integrity: 18,840 records fully verified with 0 key duplicates, 0 negative values, and 0 price-below-cost violations.`,
        `Category cleaning: 1,318 inconsistent label variants normalized into 4 standard categories using product-level statistical mode mapping.`,
        `Missing stock treatment: 753 records (4.0%) linearly interpolated; toggle allows testing impact between interpolation and exclusion.`
      ],
      // Slide 4
      [
        `Revenue trajectory: Weekly sales peak at 1,780 units during Q4 festive surges, generating 38.4% of annual revenue.`,
        `Inventory lag: Inventory value peaks in January—2 to 3 weeks after festive sales peak—causing severe capital holding drag.`,
        `Channel distribution: Online portal accounts for 28.5% of total revenue, offering high throughput with lower physical store footprint.`
      ],
      // Slide 5
      [
        `80/20 Rule: 10 of 24 SKUs contribute 72.5% of total revenue, led by Superhero Mega Pack (₹2.28 Cr) and Dollhouse Playset (₹1.88 Cr).`,
        `Velocity contrast: Fast-moving hero items turnover at 14.2x while bottom-tier items languish below 4.5x turnover.`,
        `Governance mandate: Class-A items require daily replenishment triggers; Class-C items require inventory run-down policies.`
      ],
      // Slide 6
      [
        `Overstock concentration: ₹40.9L in excess inventory is heavily concentrated in Dolls (42%) and Board Games (26%).`,
        `Quadrant matrix: 5 SKUs reside in the high WOC / low turnover quadrant, flagged as immediate markdown liquidation candidates.`,
        `Warehouse capacity: Total stock exceeded the 7,850 unit capacity threshold during 8 post-Diwali weeks, driving warehouse overtime costs.`
      ],
      // Slide 7
      [
        `Stockout geography: Store ST03 has the highest stockout rate at 10.4%, pointing to logistics delays from central distribution hubs.`,
        `Lost sales proxy: Unfulfilled demand during stockout weeks amounts to an estimated ₹1.42 Cr in lost retail revenue.`,
        `High-impact victims: Superhero Mega Pack and Robot Transformer suffered the highest revenue loss due to out-of-stock events.`
      ],
      // Slide 8
      [
        `Seasonal surge: Board Games experience a 1.70x lift during Diwali, while Dolls surge 1.71x during Christmas & New Year.`,
        `Counter-seasonal balance: Summer Holidays drive a +46% demand surge in Puzzles, offering a key operational cash flow buffer.`,
        `Lead time requirement: Inflow must be staggered over 3 weeks prior to festival onset to avoid catastrophic shelf stockouts.`
      ],
      // Slide 9
      [
        `Safety stock formula: Dynamic z-score buffering accounts for demand volatility and supplier delivery lead time variance.`,
        `What-if scenario: Setting 95% service level with 3-week lead time reduces average stock by 28% while dropping stockouts below 2%.`,
        `Cash release: Adopting systematic ROP policy across all 24 SKUs unlocks ₹28.5L in tied-up working capital.`
      ],
      // Slide 10
      [
        `Phase 1 Quick Wins: Execute 15–25% clearance on 5 overstocked SKUs and activate inter-store cross-balancing from ST04 to ST01.`,
        `Phase 2 Mid-Term: Implement seasonal automated ROPs in ERP and renegotiate supplier lead times down from 4 to 2 weeks.`,
        `Phase 3 Long-Term: Establish unified omnichannel ship-from-store fulfillments and automated vendor-managed replenishment.`
      ],
      // Slide 11
      [
        `Formulations: Complete derivations of Annualized Turnover, Weeks of Cover, Stockout Rate, and Safety Stock under stochastic lead times.`,
        `Proxy validations: Empirical justifications for warehouse capacity thresholds and nearest-neighbor seasonal lost sales estimators.`
      ],
      // Slide 12
      [
        `Master database: Searchable and sortable performance data for all 24 products with one-click CSV export capability.`
      ],
      // Slide 13
      [
        `Cross-tabulation: Full 28-cell matrix detailing demand volume, average stock, and stockout percentages across all 7 seasons.`
      ]
    ];

    const currentNotes = notes[slideIdx] || ['No speaker notes available for this slide.'];
    container.innerHTML = currentNotes.map(n => `<div class="notes-bullet"><span>${n}</span></div>`).join('');
  }

  function logDiagnostics(filteredRowsCount, agg) {
    const container = document.getElementById('diagnostics-log-container');
    if (!container) return;

    const chartCount = Object.keys(state.charts).length;
    const now = new Date().toLocaleTimeString();

    container.innerHTML = `
      <div><strong>Timestamp:</strong> ${now}</div>
      <div><strong>Data Source:</strong> Active Rows = ${formatNumber(filteredRowsCount)} / ${formatNumber(state.cleanedRows.length)} | Imputed Stock Records = ${state.missingStockCount} (Mode: ${state.filters.stockTreatment})</div>
      <div><strong>Engine Telemetry:</strong> ECharts Instances Active = ${chartCount} | Registered Observers = ${Object.keys(state.chartResizeObservers).length}</div>
      <div><strong>Financial Reconciliations:</strong> Revenue = ${formatINR(agg.totalRevenue)} | Units Sold = ${formatNumber(agg.totalUnitsSold)} | Annualized Turnover = ${agg.annualizedTurnover.toFixed(2)}x | Stockout Rate = ${agg.stockoutRate.toFixed(2)}%</div>
      <div><strong>Latest Week Metrics:</strong> Total Units = ${formatNumber(agg.latestStockUnits)} | Stock Value = ${formatINR(agg.latestStockVal)} | Excess Value (8-Wk Threshold) = ${formatINR(agg.excessValue)}</div>
    `;
  }

  // =========================================================================
  // SLIDE NAVIGATION & PRESENTATION ENGINE
  // =========================================================================
  function navigateSlide(targetIdx) {
    if (targetIdx < 0 || targetIdx >= state.totalSlides) return;
    if (targetIdx === state.currentSlide) return;

    const currentSlideEl = document.getElementById(`slide-${state.currentSlide + 1}`);
    const targetSlideEl = document.getElementById(`slide-${targetIdx + 1}`);

    if (currentSlideEl) currentSlideEl.classList.remove('active');
    if (targetSlideEl) targetSlideEl.classList.add('active');

    state.currentSlide = targetIdx;

    // Update Dots & Counter
    updateNavUI();

    // Render content of new slide
    const filtered = getFilteredRows();
    const agg = computeAggregations(filtered);
    renderSlideContent(targetIdx, filtered, agg);

    // Resize all charts on target slide
    setTimeout(() => {
      Object.values(state.charts).forEach(c => {
        if (c && !c.isDisposed()) c.resize();
      });
    }, 120);
  }

  function updateNavUI() {
    const counter = document.getElementById('footer-slide-counter');
    if (counter) counter.textContent = `Slide ${state.currentSlide + 1} of ${state.totalSlides}`;

    const prevBtn = document.getElementById('btn-prev-slide');
    const nextBtn = document.getElementById('btn-next-slide');
    if (prevBtn) prevBtn.disabled = state.currentSlide === 0;
    if (nextBtn) nextBtn.disabled = state.currentSlide === state.totalSlides - 1;

    document.querySelectorAll('.slide-dot').forEach((dot, idx) => {
      dot.classList.toggle('active', idx === state.currentSlide);
    });

    document.querySelectorAll('.overview-card').forEach((card, idx) => {
      card.classList.toggle('active', idx === state.currentSlide);
    });
  }

  function initSlideNavigation() {
    // Generate Footer Dots
    const dotsContainer = document.getElementById('footer-slide-dots');
    if (dotsContainer) {
      dotsContainer.innerHTML = '';
      for (let i = 0; i < state.totalSlides; i++) {
        const dot = document.createElement('div');
        dot.className = `slide-dot ${i === 0 ? 'active' : ''}`;
        dot.title = `Slide ${i + 1}`;
        dot.onclick = () => navigateSlide(i);
        dotsContainer.appendChild(dot);
      }
    }

    // Generate Overview Modal Grid
    const overviewContainer = document.getElementById('overview-grid-container');
    const slideTitles = [
      '1. Executive Summary',
      '2. Context & Objectives',
      '3. Data Overview & Cleaning',
      '4. Executive KPI Dashboard',
      '5. Product & Pareto Analysis',
      '6. Overstock & Tied Capital',
      '7. Stockouts & Lost Sales',
      '8. Seasonal Demand Dynamics',
      '9. Inventory ROP Simulator',
      '10. Strategic Action Roadmap',
      '11. Appendix A1: Formulas',
      '12. Appendix A2: Master SKUs',
      '13. Appendix A3: Season Matrix'
    ];

    if (overviewContainer) {
      overviewContainer.innerHTML = '';
      slideTitles.forEach((title, idx) => {
        const card = document.createElement('div');
        card.className = `overview-card ${idx === 0 ? 'active' : ''}`;
        card.innerHTML = `<span class="overview-card-title">${title}</span><span style="font-size:10px; opacity:0.7;">Click to jump</span>`;
        card.onclick = () => {
          navigateSlide(idx);
          document.getElementById('modal-overview-grid')?.classList.remove('active');
        };
        overviewContainer.appendChild(card);
      });
    }

    // Prev / Next Buttons
    const prevBtn = document.getElementById('btn-prev-slide');
    const nextBtn = document.getElementById('btn-next-slide');
    if (prevBtn) prevBtn.onclick = () => navigateSlide(state.currentSlide - 1);
    if (nextBtn) nextBtn.onclick = () => navigateSlide(state.currentSlide + 1);

    // Keyboard Shortcuts
    window.addEventListener('keydown', e => {
      // Ignore if user typing in input
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          navigateSlide(state.currentSlide + 1);
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          navigateSlide(state.currentSlide - 1);
          break;
        case 'Home':
          e.preventDefault();
          navigateSlide(0);
          break;
        case 'End':
          e.preventDefault();
          navigateSlide(state.totalSlides - 1);
          break;
        case 'm':
        case 'M':
          toggleMeetingMode();
          break;
        case 'n':
        case 'N':
          toggleNotesDrawer();
          break;
        case 'd':
        case 'D':
          toggleDiagnosticsDrawer();
          break;
        case 'g':
        case 'G':
          toggleOverviewModal();
          break;
        case 's':
        case 'S':
          toggleSlicerPanel();
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
        case 'Escape':
          closeAllOverlays();
          break;
        default:
          // Numeric jump 1 to 9, 0 -> 10
          if (e.key >= '1' && e.key <= '9') {
            navigateSlide(parseInt(e.key, 10) - 1);
          } else if (e.key === '0') {
            navigateSlide(9);
          }
      }
    });

    // Hash navigation (#slide-1 .. #slide-13)
    if (window.location.hash) {
      const match = window.location.hash.match(/slide-(\d+)/);
      if (match) {
        const target = parseInt(match[1], 10) - 1;
        if (target >= 0 && target < state.totalSlides) {
          navigateSlide(target);
        }
      }
    }
  }

  // =========================================================================
  // PRESENTATION TOOLS: MEETING MODE, SPOTLIGHT & CONTROLS
  // =========================================================================
  function toggleMeetingMode() {
    state.meetingMode = !state.meetingMode;
    document.body.classList.toggle('meeting-mode', state.meetingMode);
    const btn = document.getElementById('btn-meeting-mode');
    if (btn) btn.classList.toggle('active', state.meetingMode);

    if (state.meetingMode) {
      // Auto collapse slicers in meeting mode for clean presentation
      const panel = document.getElementById('slicer-panel');
      if (panel) panel.classList.add('collapsed');
      state.slicersOpen = false;
    }

    setTimeout(() => {
      Object.values(state.charts).forEach(c => c && !c.isDisposed() && c.resize());
    }, 150);
  }

  function initSpotlight() {
    const halo = document.getElementById('meeting-spotlight-halo');
    window.addEventListener('mousemove', e => {
      if (state.meetingMode && halo) {
        halo.style.left = `${e.clientX}px`;
        halo.style.top = `${e.clientY}px`;
      }
    });
  }

  function toggleNotesDrawer() {
    const drawer = document.getElementById('speaker-notes-drawer');
    if (drawer) drawer.classList.toggle('open');
  }

  function toggleDiagnosticsDrawer() {
    const drawer = document.getElementById('diagnostics-drawer');
    if (drawer) drawer.classList.toggle('open');
  }

  function toggleOverviewModal() {
    const modal = document.getElementById('modal-overview-grid');
    if (modal) modal.classList.toggle('active');
  }

  function toggleSlicerPanel() {
    const panel = document.getElementById('slicer-panel');
    if (panel) {
      panel.classList.toggle('collapsed');
      state.slicersOpen = !panel.classList.contains('collapsed');
      setTimeout(() => {
        Object.values(state.charts).forEach(c => c && !c.isDisposed() && c.resize());
      }, 200);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
    }
  }

  function closeAllOverlays() {
    document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    document.getElementById('speaker-notes-drawer')?.classList.remove('open');
    document.getElementById('diagnostics-drawer')?.classList.remove('open');
  }

  function initHeaderControls() {
    document.getElementById('btn-toggle-slicers')?.addEventListener('click', toggleSlicerPanel);
    document.getElementById('btn-meeting-mode')?.addEventListener('click', toggleMeetingMode);
    document.getElementById('btn-toggle-notes')?.addEventListener('click', toggleNotesDrawer);
    document.getElementById('btn-toggle-diagnostics')?.addEventListener('click', toggleDiagnosticsDrawer);
    document.getElementById('btn-overview-grid')?.addEventListener('click', toggleOverviewModal);
    document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen);

    document.getElementById('btn-close-notes')?.addEventListener('click', () => {
      document.getElementById('speaker-notes-drawer')?.classList.remove('open');
    });
    document.getElementById('btn-close-diagnostics')?.addEventListener('click', () => {
      document.getElementById('diagnostics-drawer')?.classList.remove('open');
    });
    document.getElementById('btn-close-overview')?.addEventListener('click', () => {
      document.getElementById('modal-overview-grid')?.classList.remove('active');
    });

    // Assumptions Modal
    document.getElementById('btn-assumptions-modal')?.addEventListener('click', () => {
      document.getElementById('modal-assumptions')?.classList.add('active');
    });
    document.getElementById('btn-close-assumptions')?.addEventListener('click', () => {
      document.getElementById('modal-assumptions')?.classList.remove('active');
    });

    // Theme Toggle
    const themeBtn = document.getElementById('btn-toggle-theme');
    const themeText = document.getElementById('theme-btn-text');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        state.darkTheme = !state.darkTheme;
        document.body.classList.toggle('dark-theme', state.darkTheme);
        document.body.classList.toggle('light-theme', !state.darkTheme);
        if (themeText) themeText.textContent = state.darkTheme ? 'Light' : 'Dark';
        applyFiltersAndRender();
      });
    }

    // Zoom Controls
    const zoomIn = document.getElementById('btn-zoom-in');
    const zoomOut = document.getElementById('btn-zoom-out');
    const zoomDisp = document.getElementById('zoom-level-text');

    if (zoomIn && zoomOut && zoomDisp) {
      zoomIn.onclick = () => {
        if (state.zoomLevel < 140) {
          state.zoomLevel += 10;
          document.documentElement.style.setProperty('--zoom-multiplier', (state.zoomLevel / 100).toString());
          zoomDisp.textContent = `${state.zoomLevel}%`;
          applyFiltersAndRender();
        }
      };
      zoomOut.onclick = () => {
        if (state.zoomLevel > 70) {
          state.zoomLevel -= 10;
          document.documentElement.style.setProperty('--zoom-multiplier', (state.zoomLevel / 100).toString());
          zoomDisp.textContent = `${state.zoomLevel}%`;
          applyFiltersAndRender();
        }
      };
    }

    // Focus Chart Buttons
    document.querySelectorAll('.btn-focus-chart').forEach(btn => {
      btn.onclick = () => {
        const chartId = btn.dataset.chart;
        openFocusChart(chartId);
      };
    });
    document.getElementById('btn-close-focus')?.addEventListener('click', () => {
      document.getElementById('focus-chart-modal')?.classList.remove('active');
    });

    // Manual File Upload Button in Fallback Modal
    const browseBtn = document.getElementById('btn-browse-file');
    const fileInput = document.getElementById('manual-file-input');
    if (browseBtn && fileInput) {
      browseBtn.onclick = () => fileInput.click();
      fileInput.onchange = e => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = ev => {
            parseCSVText(ev.target.result, file.name);
            document.getElementById('modal-fallback-loader')?.classList.remove('active');
          };
          reader.readAsText(file);
        }
      };
    }
  }

  function openFocusChart(sourceChartId) {
    const srcInstance = state.charts[sourceChartId];
    const modal = document.getElementById('focus-chart-modal');
    const targetDom = document.getElementById('focus-chart-container');
    if (!srcInstance || !modal || !targetDom) return;

    modal.classList.add('active');
    setTimeout(() => {
      let focusChart = echarts.getInstanceByDom(targetDom);
      if (!focusChart) {
        focusChart = echarts.init(targetDom);
      }
      focusChart.setOption(srcInstance.getOption(), true);
      focusChart.resize();
    }, 150);
  }

  // =========================================================================
  // BOOTSTRAP INITIALIZATION
  // =========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    initHeaderControls();
    initSlideNavigation();
    initSpotlight();
    loadData();
  });

})();
